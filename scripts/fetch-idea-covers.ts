// Suggests one picture per curated idea (CLAUDE.md "Kuratierte Ideas mit festem Bild + adaptives Explore") from the Pexels API and writes
// src/lib/data/ideaCovers.json. Run by hand:  npx tsx scripts/fetch-idea-covers.ts  [--only=sg-001,sg-002]
// The key comes only from PEXELS_API_KEY in .env.local (never committed). Licence and credit rules: see scripts/fetch-cover-candidates.ts
// (photographer + Pexels linked; hotlink the src URLs). Search: the idea's stored query (title + category); landscape-ish scenes – hits whose
// alt text points at a portrait or a close-up face are skipped. No picture twice. A picture swapped in Admin › Explore stays untouched there.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "src/lib/data/ideaCovers.json");

function envKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  const file = join(ROOT, ".env.local");
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8").split("\n").find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") || undefined;
}

const ONLY = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1]?.split(",");
/** Added to every search so close-up portraits stay out (CLAUDE.md "Karten: ein großes Foto"): scenes, interiors, people from behind. */
const NO_FACES = "interior landscape no people";

const PORTRAIT = /\b(portrait|selfie|close-up|headshot|face|smiling (woman|man))\b/i;

type Cover = { src: string; focal?: { x: number; y: number }; photographer?: string; source?: string; sourceUrl?: string; license?: string; query?: string };
type Photo = { id: number; url: string; photographer: string; alt: string; src: { portrait: string } };

async function main() {
  const key = envKey("PEXELS_API_KEY");
  if (!key) {
    console.error("PEXELS_API_KEY is missing – add it to .env.local (https://www.pexels.com/api/) and run again.");
    process.exit(1);
  }
  const covers = JSON.parse(readFileSync(OUT, "utf8")) as Record<string, Cover>;
  const used = new Set(Object.values(covers).map((c) => c.src));
  for (const [id, cover] of Object.entries(covers)) {
    if (ONLY && !ONLY.includes(id)) continue;
    const query = cover.query ?? id;
    const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(`${query} ${NO_FACES}`)}&orientation=portrait&per_page=30`, { headers: { Authorization: key } });
    if (!res.ok) throw new Error(`Pexels ${res.status} for "${query}"`);
    const { photos } = (await res.json()) as { photos: Photo[] };
    const hit = photos.find((p) => !PORTRAIT.test(p.alt) && !used.has(p.src.portrait));
    if (!hit) {
      console.log(`${id}: no new picture for "${query}" – kept`);
      continue;
    }
    used.delete(cover.src);
    used.add(hit.src.portrait);
    covers[id] = { src: hit.src.portrait, focal: cover.focal ?? { x: 50, y: 45 }, photographer: hit.photographer, source: "pexels", sourceUrl: hit.url, license: "https://www.pexels.com/license/", query };
    console.log(`${id}: ${hit.url}`);
  }
  writeFileSync(OUT, `${JSON.stringify(covers, null, 1)}\n`);
}

void main();
