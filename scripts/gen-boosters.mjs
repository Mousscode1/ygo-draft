// Génère public/boosters.json : catalogue des boosters disponibles
// (code, nom exact, image, nb de cartes). Lance : node scripts/gen-boosters.mjs
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(fileURLToPath(new URL("..", import.meta.url)), "public", "boosters.json");

const CODES = [
  "LOB","MRD","SRL","PSV","LON","LOD","PGD","MFC","DCR","IOC","AST","SOD",
  "RDS","FET","TLM","CRV","EEN","SOI","EOJ","POTD","CDIP","STON","FOTB",
  "TAEV","GLAS","PTDN","LODT","TDGS","CSOC","CRMS","RGBT","ANPR","SOVR",
  "ABPF","TSHD",
];

const res = await fetch("https://db.ygoprodeck.com/api/v7/cardsets.php");
const all = await res.json();
const byCode = new Map(all.map((s) => [s.set_code, s]));

const catalog = [];
const missing = [];
for (const code of CODES) {
  const s = byCode.get(code);
  if (!s) { missing.push(code); continue; }
  catalog.push({
    code,
    name: s.set_name,
    image: s.set_image || `https://images.ygoprodeck.com/images/sets/${code}.jpg`,
    num: s.num_of_cards || 0,
    date: s.tcg_date || "",
  });
}

await writeFile(OUT, JSON.stringify(catalog, null, 2));
console.log(`✅ ${catalog.length} boosters écrits dans boosters.json`);
if (missing.length) console.log("⚠️ codes introuvables :", missing.join(", "));
