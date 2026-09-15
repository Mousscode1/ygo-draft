// Génère des cubes préfaits (public/cubes/*.json + index.json).
// Deux sources possibles par cube :
//   - sets: [...]      → agrège tous les passcodes de sets officiels (par nom exact)
//   - cardNames: [...] → résout une liste de cartes précises (staples) en passcodes
// Lance : node scripts/gen-cubes.mjs
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { STAPLE_MONSTERS, STAPLE_SPELLS, STAPLE_TRAPS, EXTRA_GENERIC, GENERIC_FIELDS, GENERIC_NORMALS, CLASSIC_EXTRAS, TYPE_ATTR_SUPPORT } from "./staples.mjs";

const API = "https://db.ygoprodeck.com/api/v7";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "public", "cubes");
const CUBE_LISTS = join(ROOT, "data", "cube-lists");

// Extrait les noms de cartes d'un CSV de cube (format id,"nom",type,… répété).
// Seuls les champs entre guillemets sont des noms → on les récupère tous.
async function csvNames(files) {
  const set = new Set();
  for (const f of files) {
    let txt = "";
    try { txt = await readFile(join(CUBE_LISTS, f), "utf8"); }
    catch { console.log(`  ⚠️ CSV introuvable: ${f}`); continue; }
    const re = /"((?:[^"]|"")*)"/g;
    let m;
    while ((m = re.exec(txt))) set.add(m[1].replace(/""/g, '"'));
  }
  return [...set];
}

const CUBES = [
  // ── Cubes d'ères (sets officiels) ──
  { id: "classic-2002", name: "Classic 2002 (LOB + MRD + SRL)",
    desc: "Première ère : Legend of Blue Eyes, Metal Raiders, Spell Ruler.",
    sets: ["Legend of Blue Eyes White Dragon", "Metal Raiders", "Spell Ruler"] },
  { id: "pharaoh-era", name: "Ère du Pharaon (PGD + LON + LOD)",
    desc: "Pharaonic Guardian, Labyrinth of Nightmare, Legacy of Darkness.",
    sets: ["Pharaonic Guardian", "Labyrinth of Nightmare", "Legacy of Darkness"] },
  { id: "chaos-era", name: "Ère du Chaos (IOC + AST + SOD)",
    desc: "Invasion of Chaos, Ancient Sanctuary, Soul of the Duelist.",
    sets: ["Invasion of Chaos", "Ancient Sanctuary", "Soul of the Duelist"] },
  { id: "gx-era", name: "Ère GX (TLM + CRV + EEN)",
    desc: "The Lost Millennium, Cybernetic Revolution, Elemental Energy.",
    sets: ["The Lost Millennium", "Cybernetic Revolution", "Elemental Energy"] },
  { id: "synchro-era", name: "Ère Synchro / 5D's (TDGS + CSOC + CRMS)",
    desc: "The Duelist Genesis, Crossroads of Chaos, Crimson Crisis.",
    sets: ["The Duelist Genesis", "Crossroads of Chaos", "Crimson Crisis"] },
  { id: "xyz-era", name: "Ère Xyz / Zexal (GENF + PHSW + ORCS)",
    desc: "Generation Force, Photon Shockwave, Order of Chaos.",
    sets: ["Generation Force", "Photon Shockwave", "Order of Chaos"] },

  // ── Battle Packs (produits Konami conçus pour le draft) ──
  { id: "battle-pack-1", name: "Battle Pack: Epic Dawn (BP01)",
    desc: "Set officiel Konami pensé pour le draft/sealed.",
    sets: ["Battle Pack: Epic Dawn"] },
  { id: "battle-pack-2", name: "Battle Pack 2: War of the Giants (BP02)",
    desc: "Set officiel Konami pensé pour le draft/sealed.",
    sets: ["Battle Pack 2: War of the Giants"] },
  { id: "battle-pack-3", name: "Battle Pack 3: Monster League (BP03)",
    desc: "Set officiel Konami pensé pour le draft/sealed.",
    sets: ["Battle Pack 3: Monster League"] },
  { id: "battle-packs-all", name: "Battle Packs (BP01 + BP02 + BP03)",
    desc: "Les trois Battle Packs réunis — le cube de draft officiel ultime.",
    sets: ["Battle Pack: Epic Dawn", "Battle Pack 2: War of the Giants", "Battle Pack 3: Monster League"] },

  // ── Boosters staples personnalisés (cartes génériques) ──
  { id: "staples-monsters", name: "Staples — Monstres",
    desc: "Monstres génériques : hand traps, recruteurs, beaters, monarques, tuners.",
    cardNames: STAPLE_MONSTERS },
  { id: "staples-spells", name: "Staples — Magies",
    desc: "Magies génériques : pioche, removal, réanimation, équipements, floodgates.",
    cardNames: STAPLE_SPELLS },
  { id: "staples-traps", name: "Staples — Pièges",
    desc: "Pièges génériques : battle traps, negations, floodgates, Trap Holes.",
    cardNames: STAPLE_TRAPS },
  { id: "generic-extra", name: "Extra Deck générique (Synchro/Xyz)",
    desc: "Synchros & Xyz jouables avec du matériel générique (sans archétype).",
    cardNames: EXTRA_GENERIC },
  { id: "generic-fields", name: "Terrains génériques",
    desc: "Magies de Terrain par attribut et effets de terrain universels.",
    cardNames: GENERIC_FIELDS },
  { id: "generic-normals", name: "Monstres Normaux génériques",
    desc: "Vanillas beaters et matériel de sacrifice, tous attributs/types.",
    cardNames: GENERIC_NORMALS },
  { id: "classics-nobp", name: "Classiques hors Battle Pack (DM/GX/5D's)",
    desc: "Cartes emblématiques génériques des ères DM/GX/5D's absentes des Battle Packs.",
    cardNames: CLASSIC_EXTRAS },
  { id: "type-attr-support", name: "Support Types & Attributs",
    desc: "Cartes liées à un Type ou un Attribut : recherche, boost, floodgate, payoff.",
    cardNames: TYPE_ATTR_SUPPORT },

  // ── Cubes de draft importés (listes CSV) ──
  { id: "cube-classic", name: "Cube Classique (YGO)",
    desc: "Cube de draft généraliste, toutes ères.",
    csv: ["yugioh-cube.csv"] },
  { id: "cube-middleschool", name: "Middle School",
    desc: "Format Middle School (cartes anciennes, sans Extra Deck moderne).",
    csv: ["middleschool.csv"] },
  { id: "cube-synchro", name: "Synchro (Main + Extra)",
    desc: "Cube Synchro : deck principal + Extra Deck Synchro/Xyz.",
    csv: ["synchro.csv", "synchro_xyz.csv"] },
  { id: "cube-highpower", name: "High Power",
    desc: "Cube haute puissance (staples compétitifs, boss modernes).",
    csv: ["highpower.csv"] },
  { id: "cube-edison", name: "Edison Format",
    desc: "Cube au format Edison (méta de mars 2010).",
    csv: ["edison.csv"] },
];

async function setIds(setName) {
  const res = await fetch(`${API}/cardinfo.php?cardset=${encodeURIComponent(setName)}`);
  if (!res.ok) throw new Error(`Set introuvable: ${setName} (${res.status})`);
  const json = await res.json();
  return (json.data || []).map((c) => c.id);
}

// Base complète (pour la résolution des staples par nom), chargée à la demande.
let nameToId = null;
async function loadNameMap() {
  if (nameToId) return nameToId;
  const res = await fetch(`${API}/cardinfo.php`);
  const all = (await res.json()).data || [];
  nameToId = new Map(all.map((c) => [c.name, c.id]));
  return nameToId;
}

await mkdir(OUT, { recursive: true });
const index = [];

for (const cube of CUBES) {
  const ids = new Set();
  if (cube.sets) {
    for (const s of cube.sets) {
      const arr = await setIds(s);
      arr.forEach((id) => ids.add(id));
      console.log(`  ${s}: ${arr.length} cartes`);
    }
  } else if (cube.cardNames || cube.csv) {
    const map = await loadNameMap();
    const names = cube.csv ? await csvNames(cube.csv) : cube.cardNames;
    const miss = [];
    for (const n of names) {
      const id = map.get(n);
      if (id) ids.add(id); else miss.push(n);
    }
    if (miss.length) console.log(`  ⚠️ ${cube.id} : ${miss.length} introuvables (${miss.slice(0, 8).join(" | ")}${miss.length > 8 ? " …" : ""})`);
  }
  const list = [...ids];
  await writeFile(
    join(OUT, `${cube.id}.json`),
    JSON.stringify({ id: cube.id, name: cube.name, desc: cube.desc, ids: list })
  );
  index.push({ id: cube.id, name: cube.name, desc: cube.desc, count: list.length });
  console.log(`✅ ${cube.name} → ${list.length} cartes uniques`);
}

await writeFile(join(OUT, "index.json"), JSON.stringify(index, null, 2));
console.log(`\nIndex écrit (${index.length} cubes).`);
