// Serveur Yu-Gi-Oh! Draft — Node natif uniquement (http, fs, path). Zéro dépendance.
// Lance avec :  node server.js   puis ouvre http://localhost:3001
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = process.env.PORT || 3001;
const BASE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = join(BASE, "public");
const API = "https://db.ygoprodeck.com/api/v7";

// Pool secret du mode Blind Draft (chargé une fois au démarrage, hors public/).
let BLIND_POOL = [];
try {
  BLIND_POOL = JSON.parse(await readFile(join(BASE, "data", "blind-pool.json"), "utf8"));
} catch {
  console.warn("⚠️ data/blind-pool.json absent — lance `node scripts/gen-blind.mjs`");
}
// Pool des cubes importés (base alternative sélectionnable pour le Blind Draft).
let BLIND_CUBE_POOL = [];
try {
  BLIND_CUBE_POOL = JSON.parse(await readFile(join(BASE, "data", "blind-cube-pool.json"), "utf8"));
} catch { /* optionnel */ }
// Métadonnées des cubes (pour le sélecteur côté client).
let CUBE_INDEX = [];
try {
  CUBE_INDEX = (JSON.parse(await readFile(join(BASE, "public", "cubes", "index.json"), "utf8")) || [])
    .filter((c) => /^cube-/.test(c.id))
    .map((c) => ({ id: c.id, name: c.name, count: c.count }));
} catch { /* optionnel */ }

// Fréquence globale de chaque tag (pondération inverse : les tags rares sortent plus).
const BLIND_FREQ = new Map();
for (const c of [...BLIND_POOL, ...BLIND_CUBE_POOL]) for (const t of c.candidates) BLIND_FREQ.set(t.tag, (BLIND_FREQ.get(t.tag) || 0) + 1);
// Type/Attribut « en clair » par carte (monstres) pour les bonus de consistance.
const BLIND_META = new Map();
for (const c of [...BLIND_POOL, ...BLIND_CUBE_POOL]) if (!BLIND_META.has(c.id)) BLIND_META.set(c.id, { race: c.race || null, attr: c.attr || null });

// ============================================================
//  Cache cartes (passcode -> carte, setName -> cartes du set)
// ============================================================
const cardById = new Map();
const setCache = new Map();

function toCard(c) {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    frameType: c.frameType,
    img: c.card_images?.[0]?.image_url_small || c.card_images?.[0]?.image_url,
    imgBig: c.card_images?.[0]?.image_url,
  };
}

async function fetchCardsByIds(ids) {
  const missing = ids.filter((id) => !cardById.has(id));
  // requêtes par lots pour éviter une URL trop longue
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const res = await fetch(`${API}/cardinfo.php?id=${chunk.join(",")}`);
    if (res.ok) {
      const json = await res.json();
      for (const c of json.data || []) cardById.set(c.id, toCard(c));
    }
  }
  return ids.map((id) => cardById.get(id)).filter(Boolean);
}

async function fetchSetCards(setName) {
  if (setCache.has(setName)) return setCache.get(setName);
  const res = await fetch(`${API}/cardinfo.php?cardset=${encodeURIComponent(setName)}`);
  if (!res.ok) throw new Error(`Set introuvable: ${setName}`);
  const json = await res.json();
  const raw = json.data || [];
  setCache.set(setName, raw);
  for (const c of raw) cardById.set(c.id, toCard(c));
  return raw;
}

const RARE = ["secret", "ultimate", "ultra", "super"];
function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }

async function openBooster(setName) {
  const all = await fetchSetCards(setName);
  if (!all.length) throw new Error(`Aucune carte pour ${setName}`);
  const isRare = (c) =>
    (c.card_sets || []).some(
      (s) => s.set_name === setName && RARE.some((k) => s.set_rarity.toLowerCase().includes(k))
    );
  const rares = all.filter(isRare);
  const commons = all.filter((c) => !isRare(c));
  const pool = commons.length ? commons : all;
  const rarePool = rares.length ? rares : all;
  const out = [];
  for (let i = 0; i < 8; i++) out.push(rnd(pool));
  out.push(rnd(rarePool));
  return out.map(toCard);
}

// ============================================================
//  Moteur de draft (tour-par-tour, on passe le paquet au voisin)
// ============================================================
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

class Draft {
  constructor(config, packsBySeat, playerIds) {
    this.config = config;
    this.packsBySeat = packsBySeat;        // [seat][round] = pack
    this.totalRounds = packsBySeat[0]?.length || 0;
    this.round = 0;
    this.pickNumber = 1;
    this.seats = playerIds.map((id) => ({ id, pool: [], hand: null }));
    this.pending = playerIds.map(() => null);
    this.deadlines = playerIds.map(() => null); // timestamp ms pour auto-pick
    this.startRound();
  }

  static async create(config, playerIds) {
    const n = playerIds.length;
    let packsBySeat;
    if (config.mode === "cube") {
      const size = config.packSize || 15;
      const per = config.packsPerPlayer || 3;
      const cards = shuffle(await fetchCardsByIds(config.cubeList || []));
      const need = size * per * n;
      if (cards.length < need)
        throw new Error(`Cube trop petit: ${cards.length}/${need} cartes requises.`);
      packsBySeat = Array.from({ length: n }, () => []);
      let cur = 0;
      for (let r = 0; r < per; r++)
        for (let s = 0; s < n; s++) {
          packsBySeat[s].push(cards.slice(cur, cur + size));
          cur += size;
        }
    } else {
      // Composition de boosters : liste à plat des sets à ouvrir par joueur.
      let plan = [];
      if (Array.isArray(config.boosters) && config.boosters.length) {
        for (const b of config.boosters)
          for (let i = 0; i < (b.count || 0); i++) plan.push(b.set);
      } else {
        // rétro-compat : ancien format setCodes + boostersPerPlayer
        const sets = config.setCodes || [];
        const per = config.boostersPerPlayer || 3;
        for (let r = 0; r < per; r++) plan.push(sets[r % sets.length] || sets[0]);
      }
      if (!plan.length) throw new Error("Aucun booster sélectionné");
      packsBySeat = Array.from({ length: n }, () => []);
      for (let s = 0; s < n; s++)
        for (const setName of plan) packsBySeat[s].push(await openBooster(setName));
    }
    return new Draft(config, packsBySeat, playerIds);
  }

  startRound() {
    for (let s = 0; s < this.seats.length; s++)
      this.seats[s].hand = this.packsBySeat[s][this.round] || [];
    this.pickNumber = 1;
    this.armTimers();
  }

  armTimers() {
    const lim = this.config.timePerPick;
    for (let s = 0; s < this.seats.length; s++)
      this.deadlines[s] = lim > 0 && this.seats[s].hand ? Date.now() + lim * 1000 : null;
  }

  neighbor(i) {
    const n = this.seats.length;
    return this.round % 2 === 0 ? (i + 1) % n : (i - 1 + n) % n;
  }
  idx(pid) { return this.seats.findIndex((s) => s.id === pid); }

  pick(pid, cardId) {
    const i = this.idx(pid);
    if (i < 0 || !this.seats[i].hand) return false;
    const ci = this.seats[i].hand.findIndex((c) => c.id === cardId);
    if (ci < 0) return false;
    const [card] = this.seats[i].hand.splice(ci, 1);
    this.seats[i].pool.push(card);
    const rest = this.seats[i].hand;
    this.seats[i].hand = null;
    this.deadlines[i] = null;
    this.pending[this.neighbor(i)] = rest.length ? rest : null;
    this.advance();
    return true;
  }

  autoPick(i) {
    const h = this.seats[i].hand;
    if (h && h.length) this.pick(this.seats[i].id, rnd(h).id);
  }

  // expire les pioches dont le délai est dépassé
  tick() {
    const now = Date.now();
    for (let i = 0; i < this.seats.length; i++)
      if (this.deadlines[i] && now >= this.deadlines[i]) this.autoPick(i);
  }

  advance() {
    let moved = true;
    while (moved) {
      moved = false;
      for (let s = 0; s < this.seats.length; s++)
        if (this.seats[s].hand === null && this.pending[s] !== null) {
          this.seats[s].hand = this.pending[s];
          this.pending[s] = null;
          const lim = this.config.timePerPick;
          this.deadlines[s] = lim > 0 ? Date.now() + lim * 1000 : null;
          moved = true;
        }
    }
    const handsEmpty = this.seats.every((s) => !s.hand || !s.hand.length);
    const pendingEmpty = this.pending.every((p) => p === null);
    if (handsEmpty && pendingEmpty && this.round + 1 < this.totalRounds) {
      this.round++;
      this.startRound();
    } else if (this.seats.every((s) => s.hand !== null)) {
      this.pickNumber++;
    }
  }

  isComplete() {
    return (
      this.seats.every((s) => !s.hand || !s.hand.length) &&
      this.pending.every((p) => p === null) &&
      this.round + 1 >= this.totalRounds
    );
  }

  poolFor(pid) { const i = this.idx(pid); return this.seats[i]?.pool || []; }

  stateFor(pid) {
    const i = this.idx(pid);
    const seat = this.seats[i];
    const dl = this.deadlines[i];
    return {
      currentPack: seat?.hand || [],
      pool: seat?.pool || [],
      pickNumber: this.pickNumber,
      waiting: !seat?.hand,
      timeLeft: dl ? Math.max(0, Math.ceil((dl - Date.now()) / 1000)) : null,
    };
  }
}

// ============================================================
//  Moteur Blind Draft (pool commun, pick à tour de rôle, tags-indices)
// ============================================================
const BLIND_DIFF = {
  facile:  { tMin: 6, tMax: 9, kDist: [[1, .05], [2, .35], [3, .60]] },
  normal:  { tMin: 4, tMax: 7, kDist: [[1, .20], [2, .50], [3, .30]] },
  extreme: { tMin: 2, tMax: 4, kDist: [[1, .55], [2, .35], [3, .10]] },
};
const SIG_PAIRS = [
  ["Négateur", "Piège-Contre"], ["Négateur", "Coût en LP"],
  ["Hand Trap", "Agit depuis la main"], ["Floodgate", "Restriction adverse"],
  ["Removal", "Destruction"], ["Boss", "Colosse"],
];
function weightedChoice(pairs) {
  const tot = pairs.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * tot;
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
  return pairs[pairs.length - 1][0];
}
function pickWeighted(arr, wfn) {
  const tot = arr.reduce((s, x) => s + wfn(x), 0);
  let r = Math.random() * tot;
  for (const x of arr) if ((r -= wfn(x)) <= 0) return x;
  return arr[arr.length - 1];
}

// Choisit les tags VISIBLES d'une carte (cf. BLIND-DRAFT-DESIGN.md §5).
// Les tags `force` (Type/Attribut mentionné dans l'effet) sont TOUJOURS affichés
// — sinon Type/Attribut apparaissent aléatoirement comme les autres indices.
function selectVisibleTags(cands, freq, cfg) {
  if (!cands.length) return [{ tag: "Carte mystère", cat: "A" }];
  const forced = cands.filter((c) => c.force);
  const rest = cands.filter((c) => !c.force);

  const chosen = [...forced];
  const cats = new Set(forced.map((c) => c.cat));
  const invFreq = (x) => 1 / (freq.get(x.tag) || 1);
  const sig = (cand) => chosen.some((c) => SIG_PAIRS.some(([a, b]) => (a === cand.tag && b === c.tag) || (b === cand.tag && a === c.tag)));
  const free = (c) => !chosen.includes(c) && !cats.has(c.cat) && !sig(c) && !(c.r === 5 && chosen.some((x) => x.r === 5));
  const push = (c) => { chosen.push(c); cats.add(c.cat); };

  // nombre total de tags visé (les forcés comptent dedans)
  let target = forced.length + weightedChoice(cfg.kDist);
  target = Math.max(target, forced.length ? forced.length + 1 : 2);
  target = Math.min(target, cands.length);

  // ancre d'identité (A–E) si rien n'est déjà imposé
  if (!chosen.some((c) => "ABCDE".includes(c.cat))) {
    const a = rest.filter((c) => "ABCDE".includes(c.cat) && free(c));
    if (a.length) push(pickWeighted(a, invFreq));
  }
  // un indice fonctionnel (mécanique/rôle/emplacement/coût)
  if (chosen.length < target) {
    const funcs = rest.filter((c) => "FGHI".includes(c.cat) && free(c));
    if (funcs.length) push(pickWeighted(funcs, invFreq));
  }
  // remplissage
  while (chosen.length < target) {
    const pool = rest.filter(free);
    if (!pool.length) break;
    push(pickWeighted(pool, invFreq));
  }
  shuffle(chosen);
  return chosen.map((c) => ({ tag: c.tag, cat: c.cat, force: !!c.force }));
}

// Catégorie de carte (pour le remplacement du vol par la Baguette).
function cardKind(frameType) {
  const f = (frameType || "").toLowerCase();
  if (f === "spell") return "spell";
  if (f === "trap") return "trap";
  return "monster";
}

// ── Mode Boons (rogue-lite) : 1 offre de 3 « boons » à la fin de chaque booster.
// Choisir une offre donne DIRECTEMENT une carte aléatoire correspondante.
// Les offres « au choix » (param type/attr) demandent une valeur puis tirent au sort.
const _hasTag = (c, t) => !!(c.candidates && c.candidates.some((x) => x.tag === t));
const _anyTag = (c, ...ts) => ts.some((t) => _hasTag(c, t));
const BOON_CATALOG = [
  // Monstres
  { key: "boss", emoji: "🐲", label: "Gros monstre", match: (c) => _anyTag(c, "Boss", "Colosse") },
  { key: "beater", emoji: "⚔️", label: "Beater agressif", match: (c) => _anyTag(c, "Beater / Aggro", "Gros bras") },
  { key: "wall", emoji: "🧱", label: "Mur défensif", match: (c) => _hasTag(c, "Mur") },
  { key: "type", emoji: "🎯", label: "Monstre du Type de ton choix", param: "type", match: (c) => !!BLIND_META.get(c.id)?.race },
  { key: "attr", emoji: "🌫️", label: "Monstre de l'Attribut de ton choix", param: "attr", match: (c) => !!BLIND_META.get(c.id)?.attr },
  { key: "handtrap", emoji: "✋", label: "Hand Trap", match: (c) => _hasTag(c, "Hand Trap") },
  { key: "tuner", emoji: "🔧", label: "Tuner (moteur Synchro)", match: (c) => _hasTag(c, "Tuner") },
  { key: "synchro", emoji: "🌀", label: "Monstre Synchro (Extra)", match: (c) => _hasTag(c, "Synchro") },
  { key: "xyz", emoji: "✴️", label: "Monstre Xyz (Extra)", match: (c) => _hasTag(c, "Xyz") },
  { key: "ritual", emoji: "🔮", label: "Monstre Rituel", match: (c) => _hasTag(c, "Rituel") },
  { key: "fusion", emoji: "🔗", label: "Monstre Fusion (Extra)", match: (c) => _hasTag(c, "Fusion") },
  { key: "extender", emoji: "🔄", label: "Extender / Combo", match: (c) => _hasTag(c, "Extender / Combo") },
  { key: "flip", emoji: "🙈", label: "Monstre à effet Flip", match: (c) => _anyTag(c, "Effet Flip", "Flip") },
  { key: "gy", emoji: "💀", label: "Effet au Cimetière", match: (c) => _hasTag(c, "Effet au Cimetière") },
  { key: "recruit", emoji: "🐣", label: "Invocation Spéciale (extender)", match: (c) => _hasTag(c, "Monstre") && _hasTag(c, "Invocation Spéciale") },
  { key: "vanilla", emoji: "🃏", label: "Monstre Normal (vanilla)", match: (c) => _hasTag(c, "Vanilla") },
  // Magies
  { key: "advantage", emoji: "📜", label: "Magie de pioche / recherche", match: (c) => _hasTag(c, "Magie") && _anyTag(c, "Pioche", "Recherche", "Moteur d'avantage") },
  { key: "smremoval", emoji: "🗡️", label: "Magie de destruction", match: (c) => _hasTag(c, "Magie") && _anyTag(c, "Removal", "Destruction") },
  { key: "field", emoji: "🌍", label: "Terrain", match: (c) => _hasTag(c, "Magie de Terrain") },
  { key: "equip", emoji: "⚙️", label: "Magie d'Équipement", match: (c) => _hasTag(c, "Magie d'Équipement") },
  { key: "quick", emoji: "⚡", label: "Magie Jeu-Rapide", match: (c) => _hasTag(c, "Magie Jeu-Rapide") },
  { key: "revive", emoji: "♻️", label: "Réanimation", match: (c) => _hasTag(c, "Magie") && _hasTag(c, "Invocation Spéciale") },
  // Pièges
  { key: "negator", emoji: "🚫", label: "Négateur (piège)", match: (c) => _hasTag(c, "Piège") && _anyTag(c, "Négateur", "Négation") },
  { key: "trap", emoji: "🪤", label: "Piège défensif", match: (c) => _hasTag(c, "Piège") && _anyTag(c, "Protection", "Removal", "Destruction") },
  { key: "floodgate", emoji: "🌊", label: "Floodgate", match: (c) => _hasTag(c, "Floodgate") },
  // Effets transverses
  { key: "burn", emoji: "💥", label: "Inflige des dégâts (burn)", match: (c) => _hasTag(c, "Inflige des dégâts") },
  { key: "bounce", emoji: "🔙", label: "Renvoi en main (bounce)", match: (c) => _hasTag(c, "Renvoi en main") },
  { key: "banish", emoji: "🕳️", label: "Bannissement", match: (c) => _hasTag(c, "Bannissement") },
  { key: "control", emoji: "🎭", label: "Vol de contrôle", match: (c) => _hasTag(c, "Vol de contrôle") },
];

// Vrai draft tournant (« wheel ») : on prend 1 carte, le reste du booster passe
// au voisin, on reçoit le sien, etc. Certaines cartes portent un bonus Millénium :
//   - eye (Œil)     : révèle la moitié du booster courant (persistant pour soi)
//   - rod (Baguette): vole 1 carte parmi les 5 derniers choix d'un adversaire
//   - puzzle        : bloque 1 carte pour le prochain tour du voisin
//   - neck (Collier): révèle TOUTES les cartes d'un genre (monstre/magie/piège) du
//                     booster courant, mais TEMPORAIREMENT (caché quand le booster revient)
class BlindDraft {
  constructor(config, playerIds) {
    if (!BLIND_POOL.length) throw new Error("Pool Blind Draft vide (data/blind-pool.json manquant).");
    this.config = config;
    const n = playerIds.length;
    const cfg = BLIND_DIFF[config.difficulty] || BLIND_DIFF.normal;
    const pEye = Math.max(0, (config.milPct ?? 12) / 100);
    const pRod = Math.max(0, (config.rodPct ?? 8) / 100);
    const pPuz = Math.max(0, (config.puzzlePct ?? 8) / 100);
    const pNeck = Math.max(0, (config.neckPct ?? 8) / 100);
    const rollBonus = () => {
      const r = Math.random();
      if (r < pEye) return "eye";
      if (r < pEye + pRod) return "rod";
      if (r < pEye + pRod + pPuz) return "puzzle";
      if (r < pEye + pRod + pPuz + pNeck) return "neck";
      return null;
    };
    this.packsN = Math.max(1, Math.min(config.packs || 5, 30));
    this.packSize = Math.max(2, Math.min(config.packSize || 9, 15));
    // base : pool générique (défaut) OU un cube importé (config.cube)
    let base = BLIND_POOL;
    if (config.cube) {
      const inCube = BLIND_CUBE_POOL.filter((c) => (c.cubes || []).includes(config.cube));
      if (inCube.length) base = inCube;
    }
    // sous-ensemble choisi via l'éditeur (config.pool = liste d'ids), sinon toute la base
    const allow = Array.isArray(config.pool) && config.pool.length ? new Set(config.pool) : null;
    this.cardPool = allow ? base.filter((c) => allow.has(c.id)) : base;
    if (this.cardPool.length < this.packSize) throw new Error("Pool trop petit pour la taille de booster.");
    let slotId = 0;
    const makePack = () =>
      shuffle([...this.cardPool]).slice(0, this.packSize).map((c) => ({
        slot: slotId++, id: c.id, name: c.name, img: c.img, imgBig: c.imgBig, frameType: c.frameType,
        tags: selectVisibleTags(c.candidates, BLIND_FREQ, cfg),
        bonus: rollBonus(),
      }));
    this.packsBySeat = Array.from({ length: n }, () => Array.from({ length: this.packsN }, makePack));
    this.totalRounds = this.packsN;
    this.round = 0;
    this.pickNumber = 1;
    this.consistency = !!config.consistency; // bonus « N du même Type/Attribut »
    this.conThreshold = Math.max(2, Math.min(config.consThreshold || 3, 12)); // N (défaut 3)
    this.boons = !!config.boons;             // mode rogue-lite : 1 boon / booster
    this.rwId = 0;
    this.boonId = 0;
    this.boonRound = -1; // dernier round pour lequel les boons ont été distribués
    this.seats = playerIds.map((id, i) => ({
      id, pool: [], hand: this.packsBySeat[i][0],
      charges: { eye: 0, rod: 0, puzzle: 0, neck: 0 },
      revealed: new Set(), tempReveal: new Set(), // tempReveal = Collier (transitoire)
      rewards: [], conTiers: { race: {}, attr: {} }, // paliers de consistance déjà récompensés
      boonOffers: [], // file d'offres de boons à réclamer
    }));
    this.pending = playerIds.map(() => null);
    this.blocked = new Map(); // slot -> pid qui ne peut pas la prendre à son prochain tour
  }
  // Bonus de consistance : à chaque multiple de 3 monstres d'un même Type (ou
  // Attribut) dans sa réserve, le joueur reçoit un choix entre 3 monstres de ce
  // même Type/Attribut. Récompense unique par palier franchi.
  grantConsistency(i) {
    if (!this.consistency) return;
    const seat = this.seats[i];
    const counts = { race: {}, attr: {} };
    for (const c of seat.pool) {
      const m = BLIND_META.get(c.id);
      if (!m || !m.race) continue; // monstres uniquement
      counts.race[m.race] = (counts.race[m.race] || 0) + 1;
      if (m.attr) counts.attr[m.attr] = (counts.attr[m.attr] || 0) + 1;
    }
    const T = this.conThreshold;
    for (const kind of ["race", "attr"]) {
      for (const [key, n] of Object.entries(counts[kind])) {
        const tiers = Math.floor(n / T);
        const got = seat.conTiers[kind][key] || 0;
        for (let tier = got + 1; tier <= tiers; tier++) this.makeReward(i, kind, key);
        seat.conTiers[kind][key] = Math.max(got, tiers);
      }
    }
  }
  makeReward(i, kind, key) {
    const isOwn = (c) => {
      const m = BLIND_META.get(c.id);
      return m && (kind === "race" ? m.race === key : m.attr === key);
    };
    // support = carte (souvent Magie/Piège) qui MENTIONNE ce Type/Attribut (tag forcé)
    const isSupport = (c) => !isOwn(c) && (c.candidates || []).some((t) => t.tag === key && t.force);
    const monsters = this.cardPool.filter(isOwn);
    const supports = this.cardPool.filter(isSupport);
    // « de temps en temps » : une carte de SUPPORT du Type/Attribut plutôt que des monstres.
    // Fallback croisé : si l'un est vide, on prend l'autre → jamais 0 option quand des cartes existent.
    const wantSupport = supports.length > 0 && monsters.length > 0 && Math.random() < 0.4;
    const useSupport = wantSupport || (monsters.length === 0 && supports.length > 0);
    const src = useSupport ? supports : monsters;
    if (!src.length) return;
    const options = shuffle([...src]).slice(0, 3).map((c) => ({
      id: c.id, name: c.name, img: c.img, imgBig: c.imgBig, frameType: c.frameType,
    }));
    this.seats[i].rewards.push({ id: "rw" + this.rwId++, kind, key, mode: useSupport ? "support" : "monster", options });
  }
  claimReward(pid, rewardId, cardId) {
    const i = this.idx(pid);
    const seat = this.seats[i];
    if (!seat) return false;
    const ri = seat.rewards.findIndex((r) => r.id === rewardId);
    if (ri < 0) return false;
    const opt = seat.rewards[ri].options.find((o) => o.id === cardId);
    if (!opt) return false;
    seat.pool.push({ id: opt.id, name: opt.name, img: opt.img, imgBig: opt.imgBig, frameType: opt.frameType });
    seat.rewards.splice(ri, 1);
    this.grantConsistency(i); // la carte gagnée peut compléter un autre palier
    return true;
  }
  // Mode Boons : distribue 1 offre de 3 boons applicables au siège i.
  makeBoon(i) {
    if (!this.boons) return;
    const applicable = BOON_CATALOG.filter((b) => this.cardPool.some((c) => b.match(c)));
    if (!applicable.length) return;
    const offers = shuffle([...applicable]).slice(0, 3).map((b) => {
      const o = { key: b.key, emoji: b.emoji, label: b.label, param: b.param || null };
      if (b.param === "type") o.params = [...new Set(this.cardPool.map((c) => BLIND_META.get(c.id)?.race).filter(Boolean))].sort();
      if (b.param === "attr") o.params = [...new Set(this.cardPool.map((c) => BLIND_META.get(c.id)?.attr).filter(Boolean))].sort();
      return o;
    });
    this.seats[i].boonOffers.push({ id: "bn" + this.boonId++, offers });
  }
  claimBoon(pid, boonId, offerKey, param) {
    const i = this.idx(pid);
    const seat = this.seats[i];
    if (!seat) return false;
    const bi = seat.boonOffers.findIndex((b) => b.id === boonId);
    if (bi < 0) return false;
    const offer = seat.boonOffers[bi].offers.find((o) => o.key === offerKey);
    const def = BOON_CATALOG.find((b) => b.key === offerKey);
    if (!offer || !def) return false;
    let pool = this.cardPool.filter((c) => def.match(c));
    if (offer.param === "type") { if (!param) return false; pool = pool.filter((c) => BLIND_META.get(c.id)?.race === param); }
    if (offer.param === "attr") { if (!param) return false; pool = pool.filter((c) => BLIND_META.get(c.id)?.attr === param); }
    if (!pool.length) return false;
    const card = rnd(pool);
    seat.pool.push({ id: card.id, name: card.name, img: card.img, imgBig: card.imgBig, frameType: card.frameType });
    seat.boonOffers.splice(bi, 1);
    this.grantConsistency(i); // un boon peut aussi compléter un palier de consistance
    return true;
  }
  idx(pid) { return this.seats.findIndex((s) => s.id === pid); }
  neighbor(i) { const n = this.seats.length; return this.round % 2 === 0 ? (i + 1) % n : (i - 1 + n) % n; }
  pick(pid, slot) {
    const i = this.idx(pid);
    if (i < 0 || !this.seats[i].hand) return false;
    if (this.blocked.get(slot) === pid) return false; // carte bloquée pour ce joueur ce tour
    const hand = this.seats[i].hand;
    const ci = hand.findIndex((s) => s.slot === slot);
    if (ci < 0) return false;
    const handSlots = hand.map((s) => s.slot); // avant retrait
    const [s] = hand.splice(ci, 1);
    this.seats[i].pool.push({ id: s.id, name: s.name, img: s.img, imgBig: s.imgBig, frameType: s.frameType });
    if (s.bonus) this.seats[i].charges[s.bonus]++;
    this.blocked.delete(slot);
    const rest = hand;
    this.seats[i].hand = null;
    this.seats[i].tempReveal.clear(); // Collier : révélation transitoire, effacée à la fin du tour
    this.pending[this.neighbor(i)] = rest.length ? rest : null;
    // un blocage visant ce joueur n'expire que s'il a vraiment eu la carte bloquée
    // en main ce tour-ci (il l'a « esquivée ») — sinon il attend l'arrivée du booster.
    for (const [sl, p] of [...this.blocked]) if (p === pid && handSlots.includes(sl)) this.blocked.delete(sl);
    this.grantConsistency(i);
    this.advance();
    return true;
  }
  advance() {
    let moved = true;
    while (moved) {
      moved = false;
      for (let s = 0; s < this.seats.length; s++) {
        if (this.seats[s].hand === null && this.pending[s] !== null) {
          this.seats[s].hand = this.pending[s];
          this.pending[s] = null;
          this.seats[s].tempReveal.clear(); // le Collier ne persiste pas quand un booster arrive
          moved = true;
        }
      }
    }
    const handsEmpty = this.seats.every((s) => !s.hand || !s.hand.length);
    const pendingEmpty = this.pending.every((p) => p === null);
    if (handsEmpty && pendingEmpty) {
      // fin d'un booster → 1 boon par siège (une seule fois par round)
      if (this.boons && this.boonRound < this.round) {
        this.boonRound = this.round;
        for (let s = 0; s < this.seats.length; s++) this.makeBoon(s);
      }
      if (this.round + 1 < this.totalRounds) {
        this.round++;
        for (let s = 0; s < this.seats.length; s++) this.seats[s].hand = this.packsBySeat[s][this.round];
        this.pickNumber = 1;
      }
    } else if (this.seats.every((s) => s.hand !== null)) {
      this.pickNumber++;
    }
  }
  // Œil : révèle jusqu'à la moitié du booster courant (révélations conservées).
  useEye(pid, slots) {
    const seat = this.seats[this.idx(pid)];
    if (!seat || !seat.hand || seat.charges.eye <= 0) return false;
    const already = seat.hand.filter((s) => seat.revealed.has(s.slot)).length;
    const max = Math.max(0, Math.floor(seat.hand.length / 2) - already);
    let n = 0;
    for (const sl of slots || []) {
      if (n >= max) break;
      if (seat.hand.some((s) => s.slot === sl) && !seat.revealed.has(sl)) { seat.revealed.add(sl); n++; }
    }
    if (n > 0) seat.charges.eye--;
    return true;
  }
  // Collier : révèle TOUTES les cartes d'un genre (monster/spell/trap) du booster
  // courant, mais de façon TEMPORAIRE (effacé dès que le booster tourne).
  useNecklace(pid, kind) {
    const seat = this.seats[this.idx(pid)];
    if (!seat || !seat.hand || seat.charges.neck <= 0) return false;
    if (!["monster", "spell", "trap"].includes(kind)) return false;
    let n = 0;
    for (const s of seat.hand) {
      if (cardKind(s.frameType) === kind && !seat.revealed.has(s.slot) && !seat.tempReveal.has(s.slot)) {
        seat.tempReveal.add(s.slot); n++;
      }
    }
    if (n > 0) seat.charges.neck--;
    return true;
  }
  // Baguette : vole 1 des 5 dernières cartes d'un adversaire ; il reçoit une carte
  // aléatoire du même type (monstre/magie/piège).
  useRod(pid, targetPid, poolIndex) {
    const seat = this.seats[this.idx(pid)];
    const target = this.seats[this.idx(targetPid)];
    if (!seat || !target || seat.charges.rod <= 0 || targetPid === pid) return false;
    const start = Math.max(0, target.pool.length - 5);
    if (poolIndex < start || poolIndex >= target.pool.length) return false;
    const [stolen] = target.pool.splice(poolIndex, 1);
    seat.pool.push(stolen);
    // compensation : carte aléatoire du MÊME frameType exact (Xyz→Xyz, Synchro→
    // Synchro, Effet→Effet…) ; repli sur le même grand type si aucune dispo.
    const pool = this.cardPool;
    const exact = pool.filter((c) => c.frameType === stolen.frameType);
    const kind = cardKind(stolen.frameType);
    const same = pool.filter((c) => cardKind(c.frameType) === kind);
    const rep = rnd(exact.length ? exact : (same.length ? same : pool));
    target.pool.push({ id: rep.id, name: rep.name, img: rep.img, imgBig: rep.imgBig, frameType: rep.frameType });
    seat.charges.rod--;
    this.grantConsistency(this.idx(pid)); // la carte volée peut compléter un palier
    return true;
  }
  // Puzzle : bloque 1 carte du booster courant pour le prochain tour du voisin
  // (interdit s'il reste 2 cartes ou moins).
  usePuzzle(pid, slot) {
    const i = this.idx(pid);
    const seat = this.seats[i];
    if (!seat || !seat.hand || seat.charges.puzzle <= 0) return false;
    if (seat.hand.length <= 2) return false;
    if (!seat.hand.some((s) => s.slot === slot)) return false;
    const targetPid = this.seats[this.neighbor(i)].id;
    if (targetPid === pid) return false; // pas d'adversaire (solo)
    this.blocked.set(slot, targetPid);
    seat.charges.puzzle--;
    return true;
  }
  isComplete() {
    const drafted = this.seats.every((s) => !s.hand || !s.hand.length) &&
      this.pending.every((p) => p === null) && this.round + 1 >= this.totalRounds;
    if (!drafted) return false;
    // ne pas terminer tant qu'il reste des choix à faire (bonus consistance / boons)
    const choicesLeft = this.seats.some((s) => (s.rewards && s.rewards.length) || (s.boonOffers && s.boonOffers.length));
    return !choicesLeft;
  }
  poolFor(pid) { return this.seats[this.idx(pid)]?.pool || []; }
  stateFor(pid) {
    const i = this.idx(pid);
    const seat = this.seats[i];
    const hand = seat?.hand;
    const alreadyRevealed = hand ? hand.filter((s) => seat.revealed.has(s.slot)).length : 0;
    const out = {
      mode: "blind",
      name: this.config.name || "",
      round: this.round + 1,
      totalRounds: this.totalRounds,
      pickNumber: this.pickNumber,
      waiting: !hand,
      charges: seat ? { ...seat.charges } : { eye: 0, rod: 0, puzzle: 0, neck: 0 },
      maxReveal: hand ? Math.max(0, Math.floor(hand.length / 2) - alreadyRevealed) : 0,
      pack: (hand || []).map((s) => ({
        slot: s.slot, tags: s.tags, bonus: s.bonus,
        blocked: this.blocked.get(s.slot) === pid,
        // révélé par l'Œil (persistant) OU le Collier (transitoire)
        revealed: seat && (seat.revealed.has(s.slot) || seat.tempReveal.has(s.slot))
          ? { name: s.name, img: s.img, imgBig: s.imgBig } : null,
      })),
      myPool: seat?.pool || [],
      consistency: this.consistency,
      consThreshold: this.conThreshold,
      rewards: seat?.rewards || [],
      boons: this.boons,
      boonOffers: seat?.boonOffers || [],
    };
    // Progression vers les bonus de consistance (compte des Types/Attributs).
    if (this.consistency && seat) {
      const counts = { race: {}, attr: {} };
      for (const c of seat.pool) {
        const m = BLIND_META.get(c.id);
        if (!m || !m.race) continue;
        counts.race[m.race] = (counts.race[m.race] || 0) + 1;
        if (m.attr) counts.attr[m.attr] = (counts.attr[m.attr] || 0) + 1;
      }
      out.progress = counts;
    }
    // Pour la Baguette : les 5 derniers choix des adversaires (révélés pour viser).
    if (seat && seat.charges.rod > 0 && this.seats.length > 1) {
      out.opponents = this.seats.filter((s) => s.id !== pid).map((s) => ({
        id: s.id,
        picks: s.pool.slice(-5).map((c, k) => ({
          index: Math.max(0, s.pool.length - 5) + k,
          name: c.name, img: c.img, imgBig: c.imgBig, frameType: c.frameType,
        })),
      }));
    }
    return out;
  }
}

// ============================================================
//  Pioche à l'aveugle — plateau partagé (solo ou en ligne, au tour par tour)
//  Identités cachées côté serveur (anti-triche) : seuls les TAGS sont envoyés ;
//  l'identité n'est révélée qu'à la pioche, ou par le pouvoir Vision (coûteux).
//  Pouvoirs soumis à conditions : coûtent de l'énergie, gagnée en piochant,
//  et utilisables uniquement à son tour.
// ============================================================
const GRAB_COST = { scanFocus: 1, probe: 2, wind: 2, xray: 3 };
const GRAB_MAXENERGY = 10;
class GrabBoard {
  constructor(config, playerIds) {
    this.config = config;
    const cfg = BLIND_DIFF[config.difficulty] || BLIND_DIFF.normal;
    const base = config.cube ? BLIND_CUBE_POOL.filter((c) => (c.cubes || []).includes(config.cube)) : BLIND_POOL;
    const n = Math.max(12, Math.min(config.boardSize || 48, 90));
    this.cards = shuffle([...base]).slice(0, n).map((c, i) => ({
      slot: i, id: c.id, name: c.name, img: c.img, imgBig: c.imgBig, frameType: c.frameType,
      tags: selectVisibleTags(c.candidates, BLIND_FREQ, cfg),
    }));
    this.taken = new Map();   // slot -> pid
    this.flipped = new Map(); // slot -> pid (retournée par le Coup de vent)
    this.seats = playerIds.map((id) => ({ id, pool: [], energy: 2 }));
    this.turn = 0;
    this.target = Math.max(1, Math.min(config.target || 15, 60));
  }
  idx(pid) { return this.seats.findIndex((s) => s.id === pid); }
  curPid() { return this.seats[this.turn % this.seats.length]?.id; }
  grab(pid, slot) {
    if (this.curPid() !== pid) return null;           // chacun son tour
    if (this.taken.has(slot)) return null;
    const card = this.cards.find((c) => c.slot === slot);
    if (!card) return null;
    this.taken.set(slot, pid);
    const seat = this.seats[this.idx(pid)];
    const taken = { id: card.id, name: card.name, img: card.img, imgBig: card.imgBig, frameType: card.frameType };
    seat.pool.push(taken);
    seat.energy = Math.min(GRAB_MAXENERGY, seat.energy + 1); // +1 énergie par pioche
    this.turn = (this.turn + 1) % this.seats.length;
    return taken;
  }
  // scanFocus : effet visuel (tags) côté client → ne dépense que l'énergie.
  // wind : RETOURNE des cartes (slots envoyés par le client) → recto révélé au
  //   lanceur, et marquées « retournées » (noircies) pour les autres.
  // xray : révèle temporairement les identités des cartes restantes (spot mobile).
  power(pid, kind, slots) {
    if (this.curPid() !== pid) return null;           // seulement à son tour
    const seat = this.seats[this.idx(pid)];
    const cost = GRAB_COST[kind];
    if (!seat || cost == null || seat.energy < cost) return null;
    seat.energy -= cost;
    if (kind === "xray") {
      return { ok: true, reveal: this.cards.filter((c) => !this.taken.has(c.slot))
        .map((c) => ({ slot: c.slot, name: c.name, img: c.img, imgBig: c.imgBig })) };
    }
    if (kind === "wind") {
      const reveal = [];
      for (const slot of Array.isArray(slots) ? slots : []) {
        if (this.taken.has(slot)) continue;
        const card = this.cards.find((c) => c.slot === slot);
        if (!card) continue;
        this.flipped.set(slot, pid);
        reveal.push({ slot, name: card.name, img: card.img, imgBig: card.imgBig });
      }
      return { ok: true, reveal };
    }
    if (kind === "probe") { // tags de 5 cartes au hasard (tirage serveur)
      const avail = this.cards.filter((c) => !this.taken.has(c.slot));
      return { ok: true, slots: shuffle([...avail]).slice(0, 5).map((c) => c.slot) };
    }
    return { ok: true };
  }
  isComplete() {
    if (this.taken.size >= this.cards.length) return true;
    return this.seats.every((s) => s.pool.length >= this.target);
  }
  poolFor(pid) { return this.seats[this.idx(pid)]?.pool || []; }
  stateFor(pid) {
    const seat = this.seats[this.idx(pid)];
    return {
      mode: "grab",
      name: this.config?.name || "",
      board: this.cards.filter((c) => !this.taken.has(c.slot)).map((c) => {
        const by = this.flipped.get(c.slot);
        const e = { slot: c.slot, tags: c.tags };
        if (by != null) { e.flipped = true; if (by === pid) e.face = { name: c.name, img: c.img, imgBig: c.imgBig }; }
        return e;
      }),
      myPool: seat?.pool || [],
      energy: seat?.energy || 0, maxEnergy: GRAB_MAXENERGY, cost: GRAB_COST,
      target: this.target,
      turn: this.curPid(), yourTurn: this.curPid() === pid,
      players: this.seats.map((s) => ({ id: s.id, taken: s.pool.length })),
      remaining: this.cards.length - this.taken.size,
    };
  }
}

// ============================================================
//  Lobbies en mémoire
// ============================================================
const lobbies = new Map();
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode() {
  let c = "";
  for (let i = 0; i < 6; i++) c += rnd(CODE_ALPHABET.split(""));
  return lobbies.has(c) ? makeCode() : c;
}
function newId() { return Math.random().toString(36).slice(2, 10); }

function publicLobby(l) {
  return {
    code: l.code,
    phase: l.phase,
    config: l.config,
    players: l.players.map((p) => ({ id: p.id, name: p.name, isHost: p.isHost, ready: p.ready })),
  };
}

// fait tourner les timers d'auto-pick toutes les secondes
setInterval(() => {
  for (const l of lobbies.values()) {
    if (l.phase === "drafting" && l.draft) {
      if (l.draft.tick) l.draft.tick(); // le Blind Draft n'a pas de timer
      if (l.draft.isComplete()) l.phase = "deckbuilding";
    }
  }
}, 1000);

// ============================================================
//  Routage HTTP
// ============================================================
function send(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      try { resolve(JSON.parse(b || "{}")); } catch { resolve({}); }
    });
  });
}

const MIME = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

async function serveStatic(req, res) {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") p = "/index.html";
  const full = normalize(join(ROOT, p));
  if (!full.startsWith(ROOT)) return send(res, 403, { error: "forbidden" });
  try {
    const data = await readFile(full);
    res.writeHead(200, {
      "Content-Type": MIME[extname(full)] || "application/octet-stream",
      // no-cache : le navigateur doit revalider à chaque fois → il reprend
      // toujours la dernière version après un déploiement (fini le vieux cache).
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch {
    send(res, 404, { error: "not found" });
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const path = url.pathname;

  // --- API ---
  if (path.startsWith("/api/")) {
    try {
      if (path === "/api/sets" && req.method === "GET") {
        const r = await fetch(`${API}/cardsets.php`);
        return send(res, 200, await r.json());
      }

      // Résolution de cartes par passcodes (mode Cascade : pioche d'un cube)
      if (path === "/api/cards" && req.method === "GET") {
        const ids = (url.searchParams.get("ids") || "").split(",").map(Number).filter(Boolean);
        return send(res, 200, await fetchCardsByIds(ids));
      }

      // Cubes disponibles comme base du Blind Draft (pour le sélecteur).
      if (path === "/api/blind/cubes" && req.method === "GET") {
        return send(res, 200, CUBE_INDEX);
      }

      // Plateau de la « Pioche à l'aveugle » : N cartes au hasard, face cachée.
      // Tags visibles selon la difficulté ; l'identité (name/img) est fournie mais
      // le client la garde cachée jusqu'à la pioche (mode solo).
      if (path === "/api/blind/board" && req.method === "GET") {
        const n = Math.max(6, Math.min(+url.searchParams.get("n") || 48, 90));
        const cubeId = url.searchParams.get("cube");
        const cfg = BLIND_DIFF[url.searchParams.get("difficulty")] || BLIND_DIFF.normal;
        const base = cubeId ? BLIND_CUBE_POOL.filter((c) => (c.cubes || []).includes(cubeId)) : BLIND_POOL;
        if (!base.length) return send(res, 200, []);
        const board = shuffle([...base]).slice(0, n).map((c, i) => ({
          slot: i, id: c.id, name: c.name, img: c.img, imgBig: c.imgBig, frameType: c.frameType,
          tags: selectVisibleTags(c.candidates, BLIND_FREQ, cfg),
        }));
        return send(res, 200, board);
      }

      // Liste du pool Blind Draft (pour visualiser/limiter/filtrer avant lancement)
      // cats = nature + sous-type (Monstre/Magie/Piège, Synchro, Xyz, Piège Continu…)
      // ?cube=<id> → liste les cartes de ce cube au lieu du pool générique.
      if (path === "/api/blind/pool" && req.method === "GET") {
        const cubeId = url.searchParams.get("cube");
        const source = cubeId ? BLIND_CUBE_POOL.filter((c) => (c.cubes || []).includes(cubeId)) : BLIND_POOL;
        return send(res, 200, source.map((c) => ({
          id: c.id, name: c.name, img: c.img, imgBig: c.imgBig, src: c.src || [],
          cats: (c.candidates || []).filter((t) => t.cat === "A" || t.cat === "B").map((t) => t.tag),
          // tags fonctionnels (mécanique/rôle/contrainte) pour filtrer/retirer facilement
          roles: (c.candidates || []).filter((t) => ["G", "H", "I"].includes(t.cat)).map((t) => t.tag),
          type: c.race || null, attr: c.attr || null,
          // Types/Attributs LIÉS (propre au monstre + mentionnés dans l'effet des
          // magies/pièges) → filtrer par « Zombie » montre aussi les cartes support.
          linkTypes: [...new Set((c.candidates || []).filter((t) => t.cat === "D").map((t) => t.tag))],
          linkAttrs: [...new Set((c.candidates || []).filter((t) => t.cat === "C").map((t) => t.tag))],
        })));
      }

      // Contenu d'un set (pour l'explorateur de boosters)
      if (path === "/api/setcards" && req.method === "GET") {
        const name = url.searchParams.get("name") || "";
        try {
          const raw = await fetchSetCards(name);
          return send(res, 200, raw.map(toCard));
        } catch (e) {
          return send(res, 404, { error: String(e.message || e) });
        }
      }

      const body = req.method === "POST" ? await readBody(req) : Object.fromEntries(url.searchParams);

      if (path === "/api/lobby/create") {
        const code = makeCode();
        const pid = newId();
        const l = {
          code, phase: "lobby", config: body.config,
          players: [{ id: pid, name: body.name, isHost: true, ready: false }],
          draft: null,
        };
        lobbies.set(code, l);
        return send(res, 200, { code, playerId: pid });
      }

      const l = lobbies.get((body.code || "").toUpperCase());
      if (!l) return send(res, 404, { error: "Lobby introuvable" });

      if (path === "/api/lobby/join") {
        if (l.phase !== "lobby") return send(res, 400, { error: "Partie déjà lancée" });
        if (l.players.length >= l.config.maxPlayers) return send(res, 400, { error: "Lobby complet" });
        const pid = newId();
        l.players.push({ id: pid, name: body.name, isHost: false, ready: false });
        return send(res, 200, { playerId: pid });
      }

      const me = l.players.find((p) => p.id === body.playerId);
      if (!me) return send(res, 403, { error: "Joueur inconnu" });

      if (path === "/api/lobby/config") {
        if (me.isHost && l.phase === "lobby") l.config = body.config;
        return send(res, 200, { ok: true });
      }
      if (path === "/api/lobby/ready") {
        me.ready = !!body.ready;
        return send(res, 200, { ok: true });
      }
      if (path === "/api/lobby/start") {
        if (!me.isHost) return send(res, 403, { error: "Seul l'hôte peut lancer" });
        if (l.players.length < 1) return send(res, 400, { error: "Aucun joueur" });
        // Idempotent : ne PAS recréer un draft déjà lancé (un 2e clic / poll ne doit
        // pas réinitialiser packs, pool, récompenses et progression en cours).
        if (l.draft && l.phase !== "lobby") return send(res, 200, { ok: true, already: true });
        l.draft = l.config.mode === "blind"
          ? new BlindDraft(l.config, l.players.map((p) => p.id))
          : l.config.mode === "grab"
          ? new GrabBoard(l.config, l.players.map((p) => p.id))
          : await Draft.create(l.config, l.players.map((p) => p.id));
        l.phase = "drafting";
        return send(res, 200, { ok: true });
      }
      // --- Pioche à l'aveugle ---
      if (path === "/api/grab/pick") {
        if (l.draft && l.config.mode === "grab") {
          const card = l.draft.grab(body.playerId, body.slot);
          if (l.draft.isComplete()) l.phase = "deckbuilding";
          return send(res, 200, card ? { ok: true, card } : { ok: false });
        }
        return send(res, 200, { ok: false });
      }
      if (path === "/api/grab/power") {
        if (l.draft && l.config.mode === "grab") {
          const r = l.draft.power(body.playerId, body.kind, body.slots);
          return send(res, 200, r || { ok: false });
        }
        return send(res, 200, { ok: false });
      }
      if (path === "/api/draft/pick") {
        if (l.draft) {
          l.draft.pick(body.playerId, body.cardId);
          if (l.draft.isComplete()) l.phase = "deckbuilding";
        }
        return send(res, 200, { ok: true });
      }
      // --- Blind Draft ---
      if (path === "/api/blind/pick") {
        if (l.draft && l.config.mode === "blind") {
          l.draft.pick(body.playerId, body.slot);
          if (l.draft.isComplete()) l.phase = "deckbuilding";
        }
        return send(res, 200, { ok: true });
      }
      if (path === "/api/blind/millenium") { // Œil : révélation
        if (l.draft && l.config.mode === "blind") l.draft.useEye(body.playerId, body.slots);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/blind/rod") { // Baguette : vol
        if (l.draft && l.config.mode === "blind") l.draft.useRod(body.playerId, body.targetPid, body.index);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/blind/puzzle") { // Puzzle : blocage
        if (l.draft && l.config.mode === "blind") l.draft.usePuzzle(body.playerId, body.slot);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/blind/necklace") { // Collier : révèle un genre (temporaire)
        if (l.draft && l.config.mode === "blind") l.draft.useNecklace(body.playerId, body.kind);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/blind/reward") { // Bonus consistance : choix d'un monstre
        if (l.draft && l.config.mode === "blind") {
          l.draft.claimReward(body.playerId, body.rewardId, body.cardId);
          if (l.draft.isComplete()) l.phase = "deckbuilding";
        }
        return send(res, 200, { ok: true });
      }
      if (path === "/api/blind/boon") { // Mode Boons : choix d'une offre
        if (l.draft && l.config.mode === "blind") {
          l.draft.claimBoon(body.playerId, body.boonId, body.key, body.param);
          if (l.draft.isComplete()) l.phase = "deckbuilding";
        }
        return send(res, 200, { ok: true });
      }
      if (path === "/api/state") {
        const out = { lobby: publicLobby(l) };
        if (l.phase === "drafting" && l.draft) out.draft = l.draft.stateFor(body.playerId);
        if (l.phase === "deckbuilding" && l.draft) out.pool = l.draft.poolFor(body.playerId);
        return send(res, 200, out);
      }
      return send(res, 404, { error: "route inconnue" });
    } catch (e) {
      return send(res, 500, { error: String(e.message || e) });
    }
  }

  // --- statique ---
  return serveStatic(req, res);
});

server.listen(PORT, () => console.log(`🃏 YGO Draft sur http://localhost:${PORT}`));
