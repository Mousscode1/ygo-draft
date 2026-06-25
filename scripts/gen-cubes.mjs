// Génère des cubes préfaits en agrégeant les passcodes de sets officiels.
// Lance : node scripts/gen-cubes.mjs
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const API = "https://db.ygoprodeck.com/api/v7";
const OUT = join(fileURLToPath(new URL("..", import.meta.url)), "public", "cubes");

// Définition des cubes : combinaisons de sets (noms exacts YGOPRODeck).
const CUBES = [
  {
    id: "classic-2002",
    name: "Classic 2002 (LOB + MRD + SRL)",
    desc: "Première ère : Legend of Blue Eyes, Metal Raiders, Spell Ruler.",
    sets: ["Legend of Blue Eyes White Dragon", "Metal Raiders", "Spell Ruler"],
  },
  {
    id: "pharaoh-era",
    name: "Ère du Pharaon (PGD + LON + LOD)",
    desc: "Pharaonic Guardian, Labyrinth of Nightmare, Legacy of Darkness.",
    sets: ["Pharaonic Guardian", "Labyrinth of Nightmare", "Legacy of Darkness"],
  },
  {
    id: "chaos-era",
    name: "Ère du Chaos (IOC + AST + SOD)",
    desc: "Invasion of Chaos, Ancient Sanctuary, Soul of the Duelist.",
    sets: ["Invasion of Chaos", "Ancient Sanctuary", "Soul of the Duelist"],
  },
];

async function setIds(setName) {
  const res = await fetch(`${API}/cardinfo.php?cardset=${encodeURIComponent(setName)}`);
  if (!res.ok) throw new Error(`Set introuvable: ${setName} (${res.status})`);
  const json = await res.json();
  return (json.data || []).map((c) => c.id);
}

await mkdir(OUT, { recursive: true });
const index = [];

for (const cube of CUBES) {
  const ids = new Set();
  for (const s of cube.sets) {
    const arr = await setIds(s);
    arr.forEach((id) => ids.add(id));
    console.log(`  ${s}: ${arr.length} cartes`);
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
