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
function selectVisibleTags(cands, freq, cfg) {
  if (!cands.length) return [{ tag: "Carte mystère", cat: "A" }];
  let k = Math.min(weightedChoice(cfg.kDist), cands.length);
  const chosen = [], cats = new Set();
  const sumR = () => chosen.reduce((s, x) => s + x.r, 0);
  const invFreq = (x) => 1 / (freq.get(x.tag) || 1);
  const sig = (cand) => chosen.some((c) => SIG_PAIRS.some(([a, b]) => (a === cand.tag && b === c.tag) || (b === cand.tag && a === c.tag)));
  const free = (c) => !chosen.includes(c) && !cats.has(c.cat) && !sig(c) && !(c.r === 5 && chosen.some((x) => x.r === 5));

  const anchors = cands.filter((c) => "ABCDE".includes(c.cat));
  if (anchors.length) { const a = pickWeighted(anchors, invFreq); chosen.push(a); cats.add(a.cat); }
  if (k >= 2) {
    const funcs = cands.filter((c) => "FGHI".includes(c.cat) && free(c));
    if (funcs.length) { const f = pickWeighted(funcs, invFreq); chosen.push(f); cats.add(f.cat); }
  }
  while (chosen.length < k) {
    const pool = cands.filter((c) => free(c) && sumR() + c.r <= cfg.tMax + 1);
    if (!pool.length) break;
    const c = pickWeighted(pool, invFreq); chosen.push(c); cats.add(c.cat);
  }
  let g = 0;
  while (sumR() < cfg.tMin && g++ < 10) {
    const vag = chosen.reduce((a, b) => (a.r <= b.r ? a : b));
    const repl = cands.filter((c) => !chosen.includes(c) && c.r > vag.r && !cats.has(c.cat) && !sig(c));
    if (!repl.length) break;
    const c = repl[Math.floor(Math.random() * repl.length)];
    cats.delete(vag.cat); chosen.splice(chosen.indexOf(vag), 1); chosen.push(c); cats.add(c.cat);
  }
  g = 0;
  while (sumR() > cfg.tMax && chosen.length > 1 && g++ < 10) {
    const strong = chosen.reduce((a, b) => (a.r >= b.r ? a : b));
    cats.delete(strong.cat); chosen.splice(chosen.indexOf(strong), 1);
  }
  if (chosen.length === 1 && chosen[0].r < 3) {
    const info = cands.filter((c) => c.r >= 3);
    if (info.length) chosen[0] = info[Math.floor(Math.random() * info.length)];
  }
  shuffle(chosen);
  return chosen.map((c) => ({ tag: c.tag, cat: c.cat }));
}

class BlindDraft {
  constructor(config, playerIds) {
    this.config = config;
    this.order = [...playerIds];
    this.turnIdx = 0;
    const cfg = BLIND_DIFF[config.difficulty] || BLIND_DIFF.normal;
    const pmil = Math.max(0, Math.min(1, (config.milPct ?? 12) / 100));
    const size = Math.max(playerIds.length, Math.min(config.poolSize || 45, BLIND_POOL.length));
    if (!BLIND_POOL.length) throw new Error("Pool Blind Draft vide (data/blind-pool.json manquant).");
    const picked = shuffle([...BLIND_POOL]).slice(0, size);
    const freq = new Map();
    for (const c of picked) for (const t of c.candidates) freq.set(t.tag, (freq.get(t.tag) || 0) + 1);
    this.pool = picked.map((c) => ({
      id: c.id, name: c.name, img: c.img, imgBig: c.imgBig, frameType: c.frameType,
      tags: selectVisibleTags(c.candidates, freq, cfg),
      mil: Math.random() < pmil,
    }));
    shuffle(this.pool);
    this.pool.forEach((s, i) => (s.slot = i));
    this.seats = playerIds.map((id) => ({ id, pool: [], mil: 0, revealed: new Set() }));
  }
  seat(pid) { return this.seats.find((s) => s.id === pid); }
  currentPid() { return this.order[this.turnIdx]; }
  pick(pid, slot) {
    if (pid !== this.currentPid()) return false;
    const i = this.pool.findIndex((s) => s.slot === slot);
    if (i < 0) return false;
    const [s] = this.pool.splice(i, 1);
    const seat = this.seat(pid);
    seat.pool.push({ id: s.id, name: s.name, img: s.img, imgBig: s.imgBig, frameType: s.frameType });
    if (s.mil) seat.mil++;
    this.turnIdx = (this.turnIdx + 1) % this.order.length;
    return true;
  }
  useMillenium(pid, slots) {
    if (pid !== this.currentPid()) return false;
    const seat = this.seat(pid);
    if (!seat || seat.mil <= 0) return false;
    const max = Math.floor(this.pool.length / 2);
    let n = 0;
    for (const sl of slots || []) {
      if (n >= max) break;
      if (this.pool.some((s) => s.slot === sl)) { seat.revealed.add(sl); n++; }
    }
    if (n > 0) seat.mil--;
    return true;
  }
  isComplete() { return this.pool.length === 0; }
  poolFor(pid) { return this.seat(pid)?.pool || []; }
  stateFor(pid) {
    const seat = this.seat(pid);
    return {
      mode: "blind",
      yourTurn: this.currentPid() === pid,
      currentPlayer: this.currentPid(),
      poolLeft: this.pool.length,
      milCharges: seat?.mil || 0,
      maxReveal: Math.floor(this.pool.length / 2),
      pool: this.pool.map((s) => ({
        slot: s.slot, tags: s.tags, mil: s.mil,
        revealed: seat?.revealed.has(s.slot) ? { name: s.name, img: s.img, imgBig: s.imgBig } : null,
      })),
      myPool: seat?.pool || [],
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
    res.writeHead(200, { "Content-Type": MIME[extname(full)] || "application/octet-stream" });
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
        l.draft = l.config.mode === "blind"
          ? new BlindDraft(l.config, l.players.map((p) => p.id))
          : await Draft.create(l.config, l.players.map((p) => p.id));
        l.phase = "drafting";
        return send(res, 200, { ok: true });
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
      if (path === "/api/blind/millenium") {
        if (l.draft && l.config.mode === "blind") l.draft.useMillenium(body.playerId, body.slots);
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
