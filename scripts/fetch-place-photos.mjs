// Mock photos for the Simpulo Places (CLAUDE.md "Places für Nutzer"), fetched once, locally:
//   node scripts/fetch-place-photos.mjs [--force]
// Per place five landscape photos in this order: 01 outside · 02 living room · 03 bedroom · 04 a corner to work · 05 garden / pool / terrace,
// saved as public/mock/places/<placeId>/01.jpg … 05.jpg (at most 1600 px wide, JPG 80 %), plus public/mock/places/CREDITS.md.
// Source: Pexels (PEXELS_API_KEY) – while that key isn't set, Pixabay (PIXABAY_API_KEY). Keys are read from the environment or .env.local
// only, never printed, never written anywhere. No photo is used twice across all places; photos whose description names people are skipped.
// Existing files stay unless --force.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public/mock/places");
const FORCE = process.argv.includes("--force");
// --only pl-kpg/05,pl-cdmx/01 – fetch just these again (a poor match), everything else stays.
const ONLY = new Set((process.argv.find((a) => a.startsWith("--only="))?.slice(7) ?? "").split(",").filter(Boolean));

function readKey(name) {
  if (process.env[name]?.trim()) return process.env[name].trim();
  try {
    for (const line of fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split("\n")) {
      const m = line.trim().match(new RegExp(`^${name}\\s*=\\s*(.*)$`));
      if (m) return m[1].trim().replace(/^["']|["']$/g, "");
    }
  } catch {}
  return "";
}

const PEXELS = readKey("PEXELS_API_KEY");
const PIXABAY = PEXELS ? "" : readKey("PIXABAY_API_KEY");
if (!PEXELS && !PIXABAY) throw new Error("PEXELS_API_KEY is missing (set it in .env.local)");
const SOURCE = PEXELS ? "Pexels" : "Pixabay";

/** The places (ids as in src/lib/mock-places.ts FOR_USERS) and their five searches, in the order of the files. */
const TROPICAL = { living: "tropical living room", bedroom: "minimal bedroom wood", work: "home office plants", outside: "tropical garden pool" };
const PLACES = {
  "pl-u1-canggu": ["bali villa pool exterior", TROPICAL.living, TROPICAL.bedroom, TROPICAL.work, "villa swimming pool palm"],
  "pl-bali-canggu": ["modern villa bali", "open living room villa", "white bedroom villa", "desk window plants", "infinity pool villa"],
  "pl-bali-ubud": ["jungle house wood", "bamboo interior living", "bedroom canopy bed", "wooden desk nature", "jungle garden terrace"],
  "pl-bkk-ari": ["townhouse plants facade", "cozy living room plants", "bedroom plants minimal", "home office desk plants", "rooftop terrace city"],
  "pl-bkk-thonglor": ["modern apartment bangkok", "modern apartment living room", "modern apartment bedroom", "apartment desk city view", "rooftop pool city"],
  "pl-chiangmai": ["mountain house thailand", "teak living room", "rustic bedroom wood", "wooden desk window", "garden mountains view"],
  "pl-u3-ericeira": ["portuguese house white", "beach house living room", "white bedroom coastal", "desk sea view", "garden patio white house"],
  "pl-kpg": ["tropical bungalow sea view", "tropical living room open", "bungalow bedroom", "laptop terrace sea view", "yoga deck tropical"],
  "pl-lisbon": ["lisbon building facade", "high ceiling apartment living room", "apartment bedroom parquet", "apartment desk balcony", "balcony lisbon view"],
  "pl-tenerife": ["white house canary islands", "mediterranean living room", "white bedroom mediterranean", "desk white room", "garden cactus patio"],
  "pl-cdmx": ["industrial loft building", "industrial loft living room", "loft bedroom brick", "loft workspace long table", "rooftop terrace plants"],
  "pl-medellin": ["colonial house colombia", "living room plants latin", "bedroom warm minimal", "home office plants window", "terrace hammock plants"],
};
const NAMES = ["01", "02", "03", "04", "05"];
/** Not a home: stock photos that come up for these searches but don't belong on a place's page. */
const OFF = /\b(ai[- ]generated|christmas|gift|dog|school|class|classroom|conference|palace|snorkel|flippers|office building|sink|vanity|tower|maldives|bogota|monument|skyline)\b/i;
const PEOPLE = /\b(person|people|man|men|woman|women|girl|boy|child|children|kid|couple|family|lady|guy|model|portrait|selfie|crowd)\b/i;

// The place ids must still be the ones the mock data has.
const mock = fs.readFileSync(path.join(ROOT, "src/lib/mock-places.ts"), "utf8");
for (const id of Object.keys(PLACES)) if (!mock.includes(`"${id}": {`)) throw new Error(`Place ${id} is not in src/lib/mock-places.ts`);

const used = new Set();
// Earlier runs' photos stay reserved (no photo twice) and keep their credit lines.
const earlier = new Map();
try {
  for (const line of fs.readFileSync(path.join(OUT, "CREDITS.md"), "utf8").split("\n")) {
    const m = line.match(/^\| (pl-[^ ]+\.jpg) \| (.+?) \| (https?:\/\/\S+) \|$/);
    if (!m) continue;
    earlier.set(m[1], line);
    const id = m[3].match(/-(\d+)\/?$/)?.[1];
    if (id) used.add(`${m[3].includes("pexels") ? "pexels" : "pixabay"}-${id}`);
  }
} catch {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(query) {
  if (PEXELS) {
    const params = new URLSearchParams({ query, orientation: "landscape", per_page: "40" });
    const res = await fetch(`https://api.pexels.com/v1/search?${params}`, { headers: { Authorization: PEXELS } });
    if (!res.ok) throw new Error(`Pexels ${res.status} for "${query}"`);
    const data = await res.json();
    return data.photos.map((p) => ({ id: `pexels-${p.id}`, url: p.src.original + "?auto=compress&w=1600", text: p.alt ?? "", by: p.photographer, page: p.url, wide: p.width > p.height }));
  }
  const params = new URLSearchParams({ key: PIXABAY, q: query, image_type: "photo", orientation: "horizontal", safesearch: "true", min_width: "1200", per_page: "40" });
  const res = await fetch(`https://pixabay.com/api/?${params}`);
  if (!res.ok) throw new Error(`Pixabay ${res.status} for "${query}"`);
  const data = await res.json();
  return data.hits.map((h) => ({ id: `pixabay-${h.id}`, url: h.largeImageURL, text: h.tags ?? "", by: h.user, page: h.pageURL, wide: h.imageWidth > h.imageHeight }));
}

async function save(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  const input = Buffer.from(await res.arrayBuffer());
  await sharp(input).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(file);
}

const credits = [];
let loaded = 0;
let kept = 0;
const missing = [];
for (const [placeId, queries] of Object.entries(PLACES)) {
  const dir = path.join(OUT, placeId);
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < queries.length; i++) {
    const file = path.join(dir, `${NAMES[i]}.jpg`);
    const rel = `${placeId}/${NAMES[i]}.jpg`;
    const again = ONLY.has(rel.replace(/\.jpg$/, ""));
    if (!FORCE && !again && fs.existsSync(file)) {
      kept++;
      credits.push(earlier.get(rel) ?? `| ${rel} | (kept from before) | – |`);
      continue;
    }
    let pick = null;
    try {
      const hits = await search(queries[i]);
      pick = hits.find((h) => h.wide && !used.has(h.id) && !PEOPLE.test(h.text) && !OFF.test(h.text)) ?? null;
    } catch (error) {
      console.warn(`  ${rel}: ${error.message}`);
    }
    if (!pick) {
      missing.push(rel);
      continue;
    }
    try {
      await save(pick.url, file);
      used.add(pick.id);
      loaded++;
      credits.push(`| ${rel} | ${pick.by} | ${pick.page} |`);
      console.log(`  ${rel} ← ${pick.page}`);
    } catch (error) {
      missing.push(rel);
      console.warn(`  ${rel}: ${error.message}`);
    }
    await sleep(250);
  }
}

fs.writeFileSync(
  path.join(OUT, "CREDITS.md"),
  `# Place photos – credits\n\nMock photos for the Simpulo Places, fetched with scripts/fetch-place-photos.mjs from ${SOURCE} (free to use under the ${SOURCE} license; attribution kept here).\n\n| File | Photographer | Source |\n|---|---|---|\n${credits.join("\n")}\n`,
);
console.log(`\n${SOURCE}: ${loaded} loaded, ${kept} kept, ${missing.length} missing${missing.length ? ` (${missing.join(", ")})` : ""}.`);
