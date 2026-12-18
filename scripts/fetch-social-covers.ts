// Fetches the social cover candidates (CLAUDE.md "Explore-Karten = soziales Titelbild") – people doing something together, groups, candid,
// from behind or at a middle distance – per category and climate from the Pexels API and writes src/lib/data/socialCoverCandidates.json.
// Run by hand only:  npx tsx scripts/fetch-social-covers.ts  [--per=12]
// The key comes only from PEXELS_API_KEY in .env.local (never committed). Searches never name a place – only the climate
// (lib/data/regions.ts); tropical hits with snow/winter/ski are dropped, portraits and single people skipped by their alt text.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLIMATE_WORDS, SOCIAL_QUERIES, type SocialCandidate } from "../src/lib/data/socialCovers";
import { fitsClimate, type ClimateRegion } from "../src/lib/data/regions";
import type { PeopleKey } from "../src/lib/data/taxonomy";

const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "src/lib/data/socialCoverCandidates.json");
const PER = Number(process.argv.find((a) => a.startsWith("--per="))?.split("=")[1] ?? 12);

function envKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  const file = join(ROOT, ".env.local");
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8").split("\n").find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") || undefined;
}

const PORTRAIT = /\b(portrait|selfie|close-up|headshot|face|smiling (woman|man)|a (woman|man|girl|boy) )\b/i;
const PEOPLE = /\b(people|friends|group|together|team|crowd|class|students|couple|colleagues)\b/i;

interface PexelsPhoto { id: number; url: string; photographer: string; alt: string; src: { landscape: string; large: string } }

async function main() {
  const key = envKey("PEXELS_API_KEY");
  if (!key) {
    console.error("PEXELS_API_KEY is missing – add it to .env.local and run again.");
    process.exit(1);
  }
  const existing: SocialCandidate[] = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
  const byId = new Map(existing.map((c) => [c.id, c]));
  for (const [category, queries] of Object.entries(SOCIAL_QUERIES) as [PeopleKey, readonly string[]][]) {
    for (const climate of Object.keys(CLIMATE_WORDS) as ClimateRegion[]) {
      for (const base of queries) {
        const query = `${base} ${CLIMATE_WORDS[climate]}`;
        const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${PER}`, { headers: { Authorization: key } });
        if (!res.ok) throw new Error(`Pexels ${res.status} for "${query}"`);
        const { photos } = (await res.json()) as { photos: PexelsPhoto[] };
        for (const p of photos) {
          if (PORTRAIT.test(p.alt) || !PEOPLE.test(p.alt) || !fitsClimate(climate, `${p.alt} ${p.url}`)) continue;
          const id = `pexels-${p.id}`;
          const known = byId.get(id);
          if (known) {
            if (!known.categories.includes(category)) known.categories.push(category);
            if (!known.climates.includes(climate)) known.climates.push(climate);
            continue;
          }
          byId.set(id, { id, url: p.src.large, photographer: p.photographer, source: "pexels", sourceUrl: p.url, license: "https://www.pexels.com/license/", query, categories: [category], climates: [climate] });
        }
      }
    }
    console.log(`${category}: ${[...byId.values()].filter((c) => c.categories.includes(category)).length}`);
  }
  writeFileSync(OUT, `${JSON.stringify([...byId.values()], null, 1)}\n`);
  console.log(`Wrote ${byId.size} social candidates to ${OUT}.`);
}

void main();
