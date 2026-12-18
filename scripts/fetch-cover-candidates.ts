// Fetches cover candidates for every pool (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools") from the Pexels API and writes them to
// src/lib/data/coverCandidates.json. Run by hand:  npx tsx scripts/fetch-cover-candidates.ts  [--per=60] [--only=surf,yoga]
// The key comes only from PEXELS_API_KEY in .env.local (never committed).
//
// Pexels licence (https://www.pexels.com/license/ and https://www.pexels.com/api/documentation/#guidelines):
//  - free to use, also commercially; no permission needed; modifying is allowed
//  - not allowed: selling unaltered copies, implying endorsement by people or brands shown, showing identifiable people in a bad light
//  - API guidelines: show a prominent link to Pexels and credit the photographer when possible ("Photo by X on Pexels"), link back to the
//    photo page. We keep photographer, photographer URL and the photo page with every candidate; the House page shows
//    "Photo: <photographer> / Pexels" with the links. Hotlink the src URLs Pexels returns; don't re-host as a stock service.
//  - rate limit 200 requests/hour, 20,000/month: one request per pool page of 80 – this script makes ~1 request per pool.
// Curating happens in Admin › System › Bilder (approve ✓ / reject ✗, focal point). New candidates start unapproved; the mock list marks the
// first `target` per pool as approved.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { COVER_POOLS, type CoverCandidate, type CoverPoolId } from "../src/lib/data/coverPools";

const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "src/lib/data/coverCandidates.json");

function envKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  const file = join(ROOT, ".env.local");
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8").split("\n").find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") || undefined;
}

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const PER_POOL = Number(arg("per") ?? 60);
const ONLY = arg("only")?.split(",");

interface PexelsPhoto {
  id: number;
  url: string;
  photographer: string;
  photographer_url: string;
  alt: string;
  width: number;
  height: number;
  src: { portrait: string; large: string; large2x: string };
}

async function search(key: string, query: string, perPage: number): Promise<PexelsPhoto[]> {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(`${query} ${NO_FACES}`)}&orientation=portrait&per_page=${perPage}`;
  const res = await fetch(url, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`Pexels ${res.status} for "${query}"`);
  const body = (await res.json()) as { photos: PexelsPhoto[] };
  return body.photos;
}

// Words in Pexels' alt text that point at a portrait – those are skipped (no faces in close-up).
/** Added to every search so close-up portraits stay out (CLAUDE.md "Karten: ein großes Foto"): scenes, interiors, people from behind. */
const NO_FACES = "interior landscape no people";

const PORTRAIT = /\b(portrait|selfie|close-up|headshot|face|smiling (woman|man))\b/i;

async function main() {
  const key = envKey("PEXELS_API_KEY");
  if (!key) {
    console.error("PEXELS_API_KEY is missing – add it to .env.local (https://www.pexels.com/api/) and run again.");
    process.exit(1);
  }
  const existing: CoverCandidate[] = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
  const byId = new Map(existing.map((c) => [c.id, c]));
  for (const pool of COVER_POOLS) {
    if (ONLY && !ONLY.includes(pool.id)) continue;
    const perQuery = Math.max(5, Math.ceil(PER_POOL / pool.queries.length));
    let added = 0;
    for (const query of pool.queries) {
      const photos = await search(key, query, Math.min(80, perQuery));
      for (const p of photos) {
        if (PORTRAIT.test(p.alt)) continue;
        const id = `pexels-${p.id}`;
        const known = byId.get(id);
        if (known) {
          if (!known.pools.includes(pool.id)) known.pools.push(pool.id as CoverPoolId);
          continue;
        }
        byId.set(id, {
          id,
          url: p.src.portrait,
          photographer: p.photographer,
          source: "pexels",
          sourceUrl: p.url,
          license: "https://www.pexels.com/license/",
          query,
          pools: [pool.id],
          preApproved: [],
        });
        added += 1;
      }
    }
    console.log(`${pool.id}: +${added}`);
  }
  writeFileSync(OUT, `${JSON.stringify([...byId.values()], null, 1)}\n`);
  console.log(`Wrote ${byId.size} candidates to ${OUT}. Approve them in Admin › System › Bilder.`);
}

void main();
