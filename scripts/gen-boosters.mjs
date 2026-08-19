// Génère public/boosters.json : catalogue des boosters disponibles avec
// métadonnées (code, nom exact EN, nom FR, ère, note de draft, image, nb, date).
// Lance : node scripts/gen-boosters.mjs
//
// ⚠️ On matche par NOM EXACT (set_name) et non par set_code : de nombreux sets
// partagent le même code (rééditions « Special Edition », « 25th Anniversary »,
// « Sneak Peek »…) et renverraient un set minuscule/incorrect.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(fileURLToPath(new URL("..", import.meta.url)), "public", "boosters.json");

// era : DM = Duel Monsters, GX, 5D = 5D's, ZX = Zexal
// rating : bien / moyen / nul (aptitude au draft)
const BOOSTERS = [
  // ── Ère Duel Monsters (2002 – 2004) ──
  { code: "LOB",  name: "Legend of Blue Eyes White Dragon", fr: "La Légende du Dragon Blanc aux Yeux Bleus", era: "DM", rating: "bien" },
  { code: "MRD",  name: "Metal Raiders",              fr: "Métal Raider",                era: "DM", rating: "bien" },
  { code: "SRL",  name: "Spell Ruler",                fr: "Maître des Magies",           era: "DM", rating: "bien" },
  { code: "PSV",  name: "Pharaoh's Servant",          fr: "Serviteur du Pharaon",        era: "DM", rating: "bien" },
  { code: "LON",  name: "Labyrinth of Nightmare",     fr: "Labyrinthe des Cauchemars",   era: "DM", rating: "bien" },
  { code: "LOD",  name: "Legacy of Darkness",         fr: "La Force d'Héritage",         era: "DM", rating: "bien" },
  { code: "PGD",  name: "Pharaonic Guardian",         fr: "Gardien Pharaonique",         era: "DM", rating: "moyen" },
  { code: "MFC",  name: "Magician's Force",           fr: "Force du Magicien",           era: "DM", rating: "moyen" },
  { code: "DCR",  name: "Dark Crisis",                fr: "La Crise des Ténèbres",       era: "DM", rating: "moyen" },
  { code: "IOC",  name: "Invasion of Chaos",          fr: "L'Invasion des Ténèbres",     era: "DM", rating: "moyen" },
  { code: "AST",  name: "Ancient Sanctuary",          fr: "Sanctuaire Ancestral",        era: "DM", rating: "nul" },

  // ── Ère GX (2004 – 2008) ──
  { code: "SOD",  name: "Soul of the Duelist",        fr: "L'Âme du Duelliste",          era: "GX", rating: "nul" },
  { code: "RDS",  name: "Rise of Destiny",            fr: "Avènement du Destin",         era: "GX", rating: "nul" },
  { code: "FET",  name: "Flaming Eternity",           fr: "Éternité Brûlante",           era: "GX", rating: "moyen" },
  { code: "TLM",  name: "The Lost Millennium",        fr: "Le Millénaire Perdu",         era: "GX", rating: "nul" },
  { code: "CRV",  name: "Cybernetic Revolution",      fr: "Révolution Cybernétique",     era: "GX", rating: "moyen" },
  { code: "EEN",  name: "Elemental Energy",           fr: "Énergie Élémentaire",         era: "GX", rating: "nul" },
  { code: "SOI",  name: "Shadow of Infinity",         fr: "L'Ombre de l'Infini",         era: "GX", rating: "nul" },
  { code: "EOJ",  name: "Enemy of Justice",           fr: "Ennemi du Bien",              era: "GX", rating: "nul" },
  { code: "POTD", name: "Power of the Duelist",       fr: "Puissance du Duelliste",      era: "GX", rating: "nul" },
  { code: "CDIP", name: "Cyberdark Impact",           fr: "Impact des Cyberténèbres",    era: "GX", rating: "nul" },
  { code: "STON", name: "Strike of Neos",             fr: "L'Attaque de Néos",           era: "GX", rating: "nul" },
  { code: "FOTB", name: "Force of the Breaker",       fr: "Force du Destructeur",        era: "GX", rating: "nul" },
  { code: "TAEV", name: "Tactical Evolution",         fr: "Évolution Tactique",          era: "GX", rating: "moyen" },
  { code: "GLAS", name: "Gladiator's Assault",        fr: "Assaut du Gladiateur",        era: "GX", rating: "nul" },
  { code: "PTDN", name: "Phantom Darkness",           fr: "Ténèbres Fantômes",           era: "GX", rating: "moyen" },
  { code: "LODT", name: "Light of Destruction",       fr: "Lumière de la Destruction",   era: "GX", rating: "moyen" },

  // ── Ère 5D's (2008 – 2011) ──
  { code: "TDGS", name: "The Duelist Genesis",        fr: "Génèse du Duelliste",         era: "5D", rating: "bien" },
  { code: "CSOC", name: "Crossroads of Chaos",        fr: "La Croisée du Chaos",         era: "5D", rating: "moyen" },
  { code: "CRMS", name: "Crimson Crisis",             fr: "La Crise Écarlate",           era: "5D", rating: "moyen" },
  { code: "RGBT", name: "Raging Battle",              fr: "La Rage des Guerriers",       era: "5D", rating: "nul" },
  { code: "ANPR", name: "Ancient Prophecy",           fr: "Ancienne Prophétie",          era: "5D", rating: "moyen" },
  { code: "SOVR", name: "Stardust Overdrive",         fr: "Pouvoir de la Poussière d'Étoile", era: "5D", rating: "nul" },
  { code: "ABPF", name: "Absolute Powerforce",        fr: "Puissance Absolue",           era: "5D", rating: "moyen" },
  { code: "TSHD", name: "The Shining Darkness",        fr: "Les Ténèbres Scintillantes",  era: "5D", rating: "nul" },
  { code: "DREV", name: "Duelist Revolution",         fr: "Révolution des Duellistes",   era: "5D", rating: "bien" },
  { code: "STBL", name: "Starstrike Blast",           fr: "Explosion des Étoiles",       era: "5D", rating: "nul" },
  { code: "STOR", name: "Storm of Ragnarok",          fr: "La Tempête de Ragnarök",      era: "5D", rating: "nul" },
  { code: "EXVC", name: "Extreme Victory",            fr: "Victoire Absolue",            era: "5D", rating: "moyen" },

  // ── Ère Zexal (2011 – 2014) ──
  { code: "GENF", name: "Generation Force",           fr: "Génération Force",            era: "ZX", rating: "bien" },
  { code: "PHSW", name: "Photon Shockwave",           fr: "Onde de Choc Photon",         era: "ZX", rating: "moyen" },
  { code: "ORCS", name: "Order of Chaos",             fr: "Ordre du Chaos",              era: "ZX", rating: "bien" },
  { code: "GAOV", name: "Galactic Overlord",          fr: "Seigneur Galactique",         era: "ZX", rating: "moyen" },
  { code: "REDU", name: "Return of the Duelist",      fr: "Le Retour du Duelliste",      era: "ZX", rating: "bien" },
  { code: "ABYR", name: "Abyss Rising",               fr: "L'Abomination des Abysses",   era: "ZX", rating: "moyen" },
  { code: "CBLZ", name: "Cosmo Blazer",               fr: "Le Fléau du Cosmos",          era: "ZX", rating: "moyen" },
  { code: "LTGY", name: "Lord of the Tachyon Galaxy", fr: "Le Seigneur de la Galaxie Tachyon", era: "ZX", rating: "bien" },
  { code: "JOTL", name: "Judgment of the Light",      fr: "Le Jugement de la Lumière",   era: "ZX", rating: "bien" },
  { code: "SHSP", name: "Shadow Specters",            fr: "Spectres de l'Ombre",         era: "ZX", rating: "nul" },
  { code: "LVAL", name: "Legacy of the Valiant",      fr: "L'Héritage du Valiant",       era: "ZX", rating: "nul" },
  { code: "PRIO", name: "Primal Origin",              fr: "Origine Primordiale",         era: "ZX", rating: "bien" },

  // ── Battle Packs (produits Konami conçus pour le draft/sealed) ──
  { code: "BP01", name: "Battle Pack: Epic Dawn",             fr: "Battle Pack : L'Aube Épique",      era: "BP", rating: "bien" },
  { code: "BP02", name: "Battle Pack 2: War of the Giants",   fr: "Battle Pack 2 : La Guerre des Géants", era: "BP", rating: "bien" },
  { code: "BP03", name: "Battle Pack 3: Monster League",      fr: "Battle Pack 3 : Ligue des Monstres", era: "BP", rating: "bien" },
];

const res = await fetch("https://db.ygoprodeck.com/api/v7/cardsets.php");
const all = await res.json();
// Premier set rencontré pour chaque nom exact (le set « principal »).
const byName = new Map();
for (const s of all) if (!byName.has(s.set_name)) byName.set(s.set_name, s);

const catalog = [];
const missing = [];
for (const b of BOOSTERS) {
  const s = byName.get(b.name);
  if (!s) { missing.push(`${b.code} (${b.name})`); continue; }
  catalog.push({
    code: b.code,
    name: s.set_name,
    fr: b.fr,
    era: b.era,
    rating: b.rating,
    image: s.set_image || `https://images.ygoprodeck.com/images/sets/${b.code}.jpg`,
    num: s.num_of_cards || 0,
    date: s.tcg_date || "",
  });
}

await writeFile(OUT, JSON.stringify(catalog, null, 2));
console.log(`✅ ${catalog.length} boosters écrits dans boosters.json`);
if (missing.length) console.log("⚠️ noms introuvables :", missing.join(", "));
