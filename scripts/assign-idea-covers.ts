// Gives every idea a cover by the social rule (CLAUDE.md "Explore-Karten = soziales Titelbild"): people doing something, alone or in a
// group (about half groups), fitting the idea's category and its place's climate – never the place's name in the search – and never one
// picture twice among the ideas. Picks from src/lib/data/socialCoverCandidates.json (no API call) and rewrites src/lib/data/ideaCovers.json.
// Deterministic; run by hand:  npx tsx scripts/assign-idea-covers.ts
// When the social candidates run out, an idea keeps its earlier picture (if no other idea has it) – the script prints how many.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { IDEAS, IDEA_COVERS } from "../src/lib/data/ideas";
import poolJson from "../src/lib/data/coverCandidates.json";
import { climateOf, fitsClimate } from "../src/lib/data/regions";
import { SOCIAL_CANDIDATES, socialQueryOf } from "../src/lib/data/socialCovers";
import type { PeopleKey } from "../src/lib/data/taxonomy";

const OUT = join(__dirname, "..", "src/lib/data/ideaCovers.json");
const used = new Set<string>();
const out: Record<string, unknown> = {};
let groups = 0;
let social = 0;
let kept = 0;
IDEAS.forEach((idea, i) => {
  const category = ((idea.people?.[0] ?? "open") as PeopleKey);
  const climate = climateOf(idea);
  const fits = (c: (typeof SOCIAL_CANDIDATES)[number]) => !used.has(c.url) && (c.climates.length === 0 || c.climates.includes(climate)) && fitsClimate(climate, `${c.query} ${c.sourceUrl}`);
  const wantGroup = groups * 2 < social + 1;
  const pool = SOCIAL_CANDIDATES.filter((c) => fits(c) && c.categories.includes(category));
  const any = SOCIAL_CANDIDATES.filter(fits);
  const pick = pool.find((c) => Boolean(c.group) === wantGroup) ?? pool[0] ?? any.find((c) => c.categories.includes("open")) ?? any[0];
  const query = socialQueryOf(category, climate, i);
  if (pick) {
    used.add(pick.url);
    social += 1;
    if (pick.group) groups += 1;
    out[idea.id] = { src: pick.url, focal: { x: 50, y: 45 }, photographer: pick.photographer, source: pick.source, sourceUrl: pick.sourceUrl, license: pick.license, query };
    return;
  }
  // Out of social pictures: its earlier picture if free, else an unused pool picture fitting the climate (people first).
  const old = IDEA_COVERS[idea.id];
  kept += 1;
  if (!used.has(old.src) && fitsClimate(climate, `${old.query} ${old.sourceUrl}`)) {
    used.add(old.src);
    out[idea.id] = { ...old, query };
    return;
  }
  const people = /(people|friends|group|crowd|class|woman|man|girl|surf|yoga|run|hik|climb)/i;
  const fallback = (poolJson as { url: string; photographer: string; source: string; sourceUrl: string; license: string; query: string }[])
    .filter((c) => !used.has(c.url) && !c.url.includes("/mock/users/") && fitsClimate(climate, `${c.query} ${c.sourceUrl}`))
    .sort((a, b) => Number(people.test(b.sourceUrl)) - Number(people.test(a.sourceUrl)));
  const c = fallback[0];
  if (!c) {
    out[idea.id] = { ...old, query };
    return;
  }
  used.add(c.url);
  out[idea.id] = { src: c.url, focal: { x: 50, y: 45 }, photographer: c.photographer, source: c.source, sourceUrl: c.sourceUrl, license: c.license, query };
});
writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`ideas: ${IDEAS.length} · social ${social} (groups ${groups}) · kept earlier picture ${kept}`);
