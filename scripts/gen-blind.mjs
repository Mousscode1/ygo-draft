// Génère data/blind-pool.json : le pool SECRET du mode Blind Draft.
// Pour chaque carte : id, name, img, imgBig, frameType + `candidates` (tous les
// tags applicables avec catégorie et score de révélation r). Le choix des tags
// VISIBLES et l'attribution [Millenium] se font côté serveur au lancement d'une
// partie (pour respecter les réglages du créateur : difficulté, % Millénium).
//
// ⚠️ Ce fichier n'est PAS dans public/ : le client ne doit jamais voir les
// réponses (id/nom/image) tant qu'une carte n'est pas draftée.
//
// Lance : node scripts/gen-blind.mjs   (voir aussi `npm run gen`)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CUBES = join(ROOT, "public", "cubes");
const OUT_DIR = join(ROOT, "data");
const API = "https://db.ygoprodeck.com/api/v7";

// Maps FR partagées (pour Type/Attribut « en clair », utilisés par les bonus de
// consistance côté serveur — indépendants des tags aléatoires).
const ATTR_FR_MAP = { light: "LUMIÈRE", dark: "TÉNÈBRES", water: "EAU", fire: "FEU", earth: "TERRE", wind: "VENT", divine: "DIVIN" };
const RACE_FR_MAP = {
  "beast-warrior": "Bête-Guerrier", "winged beast": "Bête-Ailée", "sea serpent": "Serpent-de-Mer",
  dragon: "Dragon", spellcaster: "Magicien", warrior: "Guerrier", machine: "Machine", fiend: "Démon",
  zombie: "Zombie", beast: "Bête", aqua: "Aqua", fish: "Poisson", reptile: "Reptile", insect: "Insecte",
  plant: "Plante", rock: "Roche", thunder: "Tonnerre", pyro: "Pyro", fairy: "Elfe", dinosaur: "Dinosaure",
  psychic: "Psychique", wyrm: "Wyrm", cyberse: "Cyberse", illusion: "Illusion",
};

// Sources du pool Blind Draft : Battle Packs + staples (Monstres/Magies/Pièges)
// + Extra Deck générique + Terrains génériques + Monstres Normaux génériques.
const SOURCE_CUBES = [
  "battle-pack-1", "battle-pack-2", "battle-pack-3",
  "staples-monsters", "staples-spells", "staples-traps",
  "generic-extra", "generic-fields", "generic-normals", "classics-nobp", "type-attr-support",
];
// Libellés courts pour le filtre par source dans l'éditeur de pool.
const SOURCE_LABEL = {
  "battle-pack-1": "Battle Pack 1", "battle-pack-2": "Battle Pack 2", "battle-pack-3": "Battle Pack 3",
  "staples-monsters": "Staples Monstres", "staples-spells": "Staples Magies", "staples-traps": "Staples Pièges",
  "generic-extra": "Extra générique", "generic-fields": "Terrains", "generic-normals": "Normaux",
  "classics-nobp": "Classiques hors BP", "type-attr-support": "Support Type/Attribut",
};

async function cubeIds(id) {
  try {
    const j = JSON.parse(await readFile(join(CUBES, `${id}.json`), "utf8"));
    return j.ids || [];
  } catch { console.log(`  ⚠️ cube introuvable: ${id} (lance d'abord gen-cubes)`); return []; }
}

async function fetchCards(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const res = await fetch(`${API}/cardinfo.php?id=${chunk.join(",")}`);
    if (res.ok) { const j = await res.json(); out.push(...(j.data || [])); }
  }
  return out;
}

// ── Calcul des tags candidats (cf. BLIND-DRAFT-DESIGN.md) ──
function computeTags(c) {
  const t = [];
  const add = (tag, cat, r, force = false) => t.push(force ? { tag, cat, r, force: true } : { tag, cat, r });
  const type = c.type || "";
  const frame = (c.frameType || "").toLowerCase();
  const race = c.race || "";
  const desc = (c.desc || "").toLowerCase();
  const has = (...ks) => ks.some((k) => desc.includes(k));
  const isMonster = !/Spell|Trap/.test(type);
  const isSpell = type === "Spell Card";
  const isTrap = type === "Trap Card";
  const atk = c.atk, def = c.def;

  // Types/attributs MENTIONNÉS dans l'effet → tags forcés (même sur un piège/magie
  // qui parle de « Zombie »). Le type/attribut PROPRE d'un monstre reste, lui,
  // aléatoire s'il n'est pas mentionné.
  const ATTR_FR = { light: "LUMIÈRE", dark: "TÉNÈBRES", water: "EAU", fire: "FEU", earth: "TERRE", wind: "VENT", divine: "DIVIN" };
  // ordre : composés d'abord (pour ne pas que "beast" masque "beast-warrior")
  const RACE_FR = {
    "beast-warrior": "Bête-Guerrier", "winged beast": "Bête-Ailée", "sea serpent": "Serpent-de-Mer",
    dragon: "Dragon", spellcaster: "Magicien", warrior: "Guerrier", machine: "Machine", fiend: "Démon",
    zombie: "Zombie", beast: "Bête", aqua: "Aqua", fish: "Poisson", reptile: "Reptile", insect: "Insecte",
    plant: "Plante", rock: "Roche", thunder: "Tonnerre", pyro: "Pyro", fairy: "Elfe", dinosaur: "Dinosaure",
    psychic: "Psychique", wyrm: "Wyrm", cyberse: "Cyberse", illusion: "Illusion",
  };
  // Les monstres Normaux n'ont pas d'effet (juste du texte d'ambiance) → on ne
  // scanne leur texte ni pour les types ni pour les attributs.
  const hasEffect = !(isMonster && frame === "normal");
  const mentionedRaces = [];
  const mentionedAttrs = [];
  if (hasEffect) {
    let scan = " " + desc + " ";
    for (const key of Object.keys(RACE_FR)) {
      const pat = key.replace(/[\s-]+/g, "[ -]");
      if (new RegExp("\\b" + pat + "\\b", "i").test(scan)) {
        mentionedRaces.push(RACE_FR[key]);
        scan = scan.replace(new RegExp(pat, "gi"), " "); // évite les sous-correspondances
      }
    }
    for (const [en, fr] of Object.entries(ATTR_FR)) {
      if (new RegExp("\\b" + en + "\\b[ -]?(monster|attribute)", "i").test(desc)) mentionedAttrs.push(fr);
    }
  }

  // A. Nature
  if (isMonster) add("Monstre", "A", 1);
  if (isSpell) add("Magie", "A", 1);
  if (isTrap) add("Piège", "A", 1);

  // B. Sous-type
  if (isSpell) {
    const m = { Normal: "Magie Normale", Continuous: "Magie Continue", Equip: "Magie d'Équipement",
      Field: "Magie de Terrain", "Quick-Play": "Magie Jeu-Rapide", Ritual: "Magie Rituelle" };
    if (m[race]) add(m[race], "B", 2);
  }
  if (isTrap) {
    if (race === "Counter") add("Piège-Contre", "B", 3);
    else if (race === "Continuous") add("Piège Continu", "B", 2);
    else add("Piège Normal", "B", 2);
  }
  if (isMonster) {
    // Types spéciaux : toujours affichés (une Synchro/Xyz draftée à l'aveugle est
    // souvent injouable → on le précise, force = true).
    if (frame === "normal") add("Vanilla", "B", 2);
    if (frame === "ritual") add("Rituel", "B", 3, true);
    if (frame === "fusion") add("Fusion", "B", 3, true);
    if (frame === "synchro") add("Synchro", "B", 3, true);
    if (frame === "xyz") add("Xyz", "B", 3, true);
    if (frame === "link") add("Link", "B", 3, true);
    if (frame.includes("pendulum")) add("Pendule", "B", 3, true);
    if (/Tuner/.test(type)) add("Tuner", "B", 3, true);
    if (/Flip/.test(type)) add("Flip", "B", 3);
    if (/Spirit/.test(type)) add("Spirit", "B", 3);
    if (/Union/.test(type)) add("Union", "B", 3);
    if (/Gemini/.test(type)) add("Gemini", "B", 3);
    if (/Toon/.test(type)) add("Toon", "B", 3);
  }

  // B bis. SUPPORT Extra Deck / Rituel : toute carte (magie/piège/monstre) qui
  // MENTIONNE Fusion/Synchro/Xyz/Rituel dans son effet reçoit le tag correspondant
  // (forcé) → les filtres « Fusion/Synchro/Xyz/Rituel » regroupent tout le support.
  if (hasEffect) {
    if (/\bfusion\b/i.test(desc)) add("Fusion", "B", 3, true);
    if (/\bsynchro\b/i.test(desc)) add("Synchro", "B", 3, true);
    if (/\bxyz\b/i.test(desc)) add("Xyz", "B", 3, true);
    if (/\britual\b/i.test(desc)) add("Rituel", "B", 3, true);
  }

  // C. Attribut — propre au monstre (aléatoire) + tout attribut mentionné (forcé)
  if (isMonster && c.attribute && ATTR_FR[c.attribute.toLowerCase()]) add(ATTR_FR[c.attribute.toLowerCase()], "C", 2);
  for (const fr of mentionedAttrs) add(fr, "C", 2, true);

  // D. Type/Race — propre au monstre (aléatoire) + tout type mentionné (forcé)
  if (isMonster && race && RACE_FR[race.toLowerCase()]) {
    const rare = ["wyrm", "cyberse", "psychic", "illusion", "sea serpent"];
    add(RACE_FR[race.toLowerCase()], "D", rare.includes(race.toLowerCase()) ? 3 : 2);
  }
  for (const fr of mentionedRaces) add(fr, "D", 2, true);

  // E. Stats
  const mainDeckMon = isMonster && !["fusion", "synchro", "xyz", "link"].includes(frame);
  if (mainDeckMon && c.level) {
    const lvl = +c.level;
    if (lvl <= 2) add("Bas Niveau", "E", 2);
    else if (lvl <= 4) add("Niveau moyen", "E", 2);
    else if (lvl <= 6) add("Haut Niveau", "E", 2);
    else add("Boss", "E", 3);
  }
  if (isMonster && atk != null) {
    if (atk === 0) add("Sans attaque", "E", 3);
    else if (atk < 1000) add("Frêle", "E", 2);
    else if (atk < 1900) add("ATK modérée", "E", 2);
    else if (atk < 2500) add("Gros bras", "E", 3);
    else add("Colosse", "E", 3);
  }
  if (isMonster && def != null) {
    if (def === 0) add("Sans défense", "E", 2);
    else if (def >= 2000) add("Mur", "E", 2);
  }
  if (isMonster && atk != null && def != null && atk === def && atk > 0) add("Stats équilibrées", "E", 2);

  // F. Emplacement / déclencheur d'effet
  if (has("from your hand", "in your hand")) add("Agit depuis la main", "F", 3);
  if (has("in the gy", "from the gy", "in the graveyard", "from the graveyard")) add("Effet au Cimetière", "F", 3);
  if (has("is sent to the gy", "sent from the field to the gy", "is sent to the graveyard")) add("Effet quand envoyé au Cimetière", "F", 3);
  if (has("is summoned", "is normal summoned", "is special summoned")) add("Effet à l'invocation", "F", 3);
  if (has("is destroyed")) add("Effet quand détruit", "F", 3);
  if (desc.includes("flip:")) add("Effet Flip", "F", 4);
  if (has("quick effect") || race === "Quick-Play" || race === "Counter") add("Effet rapide", "F", 3);
  if (has("declares an attack", "attacks", "battle")) add("Effet au combat", "F", 3);

  // G. Mécanique
  if (has("destroy")) add("Destruction", "G", 3);
  if (has("negate")) add("Négation", "G", 4);
  if (has("banish")) add("Bannissement", "G", 3);
  if (has("return", "to the hand")) add("Renvoi en main", "G", 3);
  if (has("take control", "gain control")) add("Vol de contrôle", "G", 4);
  if (has("draw")) add("Pioche", "G", 3);
  if (has("from your deck to your hand", "add 1", "add a card")) add("Recherche", "G", 4);
  if (has("special summon")) add("Invocation Spéciale", "G", 3);
  if (has("tribute")) add("Sacrifice", "G", 3);
  if (has("inflict") && has("damage")) add("Inflige des dégâts", "G", 3);
  if (has("gain") && has("lp", "life points")) add("Gain de Points de Vie", "G", 3);
  if (has("send") && has("from your deck to the gy", "from the deck to the graveyard")) add("Envoie du Deck au Cimetière", "G", 3);
  if (has("cannot be destroyed", "unaffected", "cannot be targeted")) add("Protection", "G", 4);
  if (has("target")) add("Ciblage", "G", 2);
  if (has("your opponent cannot", "neither player can", "cannot special summon")) add("Restriction adverse", "G", 4);

  // H. Rôle stratégique (dérivé)
  const set = new Set(t.map((x) => x.tag));
  const hasT = (x) => set.has(x);
  if (hasT("Destruction") || hasT("Bannissement") || hasT("Renvoi en main")) add("Removal", "H", 4);
  if (hasT("Négation")) add("Négateur", "H", 5);
  if (hasT("Pioche") || hasT("Recherche")) add("Moteur d'avantage", "H", 4);
  if (hasT("Invocation Spéciale")) add("Extender / Combo", "H", 4);
  if (hasT("Agit depuis la main") && hasT("Effet rapide")) add("Hand Trap", "H", 5);
  if (hasT("Restriction adverse") && race === "Continuous") add("Floodgate", "H", 5);
  if (isMonster && atk >= 1900 && frame === "normal") add("Beater / Aggro", "H", 3);

  // I. Coût / Contrainte
  if (has("pay") && has("lp", "life points", "half your")) add("Coût en LP", "I", 3);
  if (has("discard")) add("Coût de défausse", "I", 3);
  if (has("tribute")) add("Coût de Tribut", "I", 3);
  if (has("destroy this card", "during the end phase")) add("Auto-destruction", "I", 3);
  if (has("once per turn")) add("Une fois par tour", "I", 2);
  if (has("cannot special summon except", "you cannot")) add("Restriction d'invocation", "I", 3);
  if (has("only if you control", "while you control")) add("Condition de terrain", "I", 3);

  // dédoublonnage (garder r max par tag, conserver le flag force)
  const byTag = new Map();
  for (const x of t) {
    const e = byTag.get(x.tag);
    if (!e || x.r > e.r) byTag.set(x.tag, { ...x, force: x.force || e?.force });
    else if (x.force && !e.force) e.force = true;
  }
  return [...byTag.values()].map((x) => (x.force ? x : { tag: x.tag, cat: x.cat, r: x.r }));
}

// ── Assemblage (avec provenance : id → libellés de sources) ──
const srcMap = new Map();
for (const id of SOURCE_CUBES) {
  for (const cardId of await cubeIds(id)) {
    if (!srcMap.has(cardId)) srcMap.set(cardId, []);
    const label = SOURCE_LABEL[id] || id;
    if (!srcMap.get(cardId).includes(label)) srcMap.get(cardId).push(label);
  }
}
const ids = [...srcMap.keys()];
console.log(`Pool source : ${ids.length} cartes uniques (${SOURCE_CUBES.join(", ")})`);

// Fabrique une entrée de pool taggée à partir d'une carte de l'API.
function toPoolCard(c, extra) {
  const isMon = !/Spell|Trap/.test(c.type || "");
  const race = isMon && c.race ? RACE_FR_MAP[c.race.toLowerCase()] || null : null;
  const attr = isMon && c.attribute ? ATTR_FR_MAP[c.attribute.toLowerCase()] || null : null;
  return {
    id: c.id,
    name: c.name,
    img: c.card_images?.[0]?.image_url_small || c.card_images?.[0]?.image_url,
    imgBig: c.card_images?.[0]?.image_url,
    frameType: c.frameType,
    ...(race ? { race } : {}),
    ...(attr ? { attr } : {}),
    ...extra,
    candidates: computeTags(c),
  };
}

const cards = await fetchCards(ids);
const pool = cards.map((c) => toPoolCard(c, { src: srcMap.get(c.id) || [] }));

await mkdir(OUT_DIR, { recursive: true });
await writeFile(join(OUT_DIR, "blind-pool.json"), JSON.stringify(pool));
const avg = (pool.reduce((a, c) => a + c.candidates.length, 0) / pool.length).toFixed(1);
console.log(`✅ data/blind-pool.json → ${pool.length} cartes (moy. ${avg} tags candidats/carte)`);

// ── Pool des CUBES importés (utilisable comme base du Blind Draft) ──
// Chaque carte porte `cubes: [ids]` (à quels cubes elle appartient).
const CUBE_IDS = ["cube-classic", "cube-middleschool", "cube-synchro", "cube-highpower", "cube-edison"];
const cubeMap = new Map(); // cardId -> [cubeId]
for (const cid of CUBE_IDS) {
  for (const cardId of await cubeIds(cid)) {
    if (!cubeMap.has(cardId)) cubeMap.set(cardId, []);
    if (!cubeMap.get(cardId).includes(cid)) cubeMap.get(cardId).push(cid);
  }
}
const cubeCardIds = [...cubeMap.keys()];
const cubeCards = await fetchCards(cubeCardIds);
const cubePool = cubeCards.map((c) => toPoolCard(c, { cubes: cubeMap.get(c.id) || [] }));
await writeFile(join(OUT_DIR, "blind-cube-pool.json"), JSON.stringify(cubePool));
console.log(`✅ data/blind-cube-pool.json → ${cubePool.length} cartes (${CUBE_IDS.length} cubes)`);
