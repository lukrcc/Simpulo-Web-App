// ⚠ MOCK: two years of House outcomes for Admin › Analyse – fixed (seeded), so the numbers are the same every time. Realistic, with visible
// differences: founder, creator and fitness Houses earn more per person; long stays hit the service-fee cap (max €50) but bring the most
// per stay; short trips bring people back more often; pro and anchor hosts add a host fee and fill faster. About 60 % share, 35 % pro and
// 5 % anchor hosts. The real source derives the same records from its Houses (lib/admin/metrics.ts outcomesFromRecords).
import type { Depth } from "@/config/depth";
import { GUEST_FEE_RATE, PLATFORM_COMMISSION_RATE, SERVICE_FEE_LIMITS } from "@/lib/fees";
import type { HouseOutcome } from "./data/adapter";
import { stays as mockStays, users as mockUsers } from "./mock";
import { mockAudienceSize, mockRunsAsPro } from "./mock-admin";
import { withMockAudiences } from "./mock-audiences";
import { withHostTypes } from "./mock-hostTypes";
import { withListingPool } from "./mock-listingPool";
import type { HostTier, Vibe } from "./types";

const TODAY = Date.UTC(2026, 10, 12);
const DAY = 86_400_000;
const HOUSES = 900;

/** mulberry32 – a small seeded random */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, weighted: readonly (readonly [T, number])[]): T {
  const total = weighted.reduce((n, [, w]) => n + w, 0);
  let r = rand() * total;
  for (const [value, w] of weighted) {
    r -= w;
    if (r <= 0) return value;
  }
  return weighted[weighted.length - 1][0];
}

const TOPICS: readonly (readonly [Vibe, number])[] = [
  ["fitness", 18],
  ["remote-work", 14],
  ["founder", 12],
  ["surf-water", 12],
  ["creator", 10],
  ["wellness", 10],
  ["social", 8],
  ["party", 6],
  ["culture", 4],
  ["adventure", 4],
  ["students", 2],
];
/** Per-night share per person (EUR) by kind of place, and a topic's price level */
const NIGHTLY: Record<string, number> = { classic: 55, liveWork: 38, program: 62, nature: 48, buyout: 30, regional: 50, water: 90, special: 85 };
const TOPIC_PRICE: Partial<Record<Vibe, number>> = { founder: 1.2, creator: 1.15, fitness: 1.05, wellness: 1.1, party: 0.9, "remote-work": 0.95, students: 0.6 };
/** How likely a guest of this topic is someone who came before */
const TOPIC_RETURN: Partial<Record<Vibe, number>> = { fitness: 0.1, social: 0.08, "surf-water": 0.05, founder: 0.04 };
const LENGTH_BY_TOPIC: Partial<Record<Vibe, readonly (readonly [string, number])[]>> = {
  fitness: [["short", 20], ["mid", 65], ["long", 15]],
  founder: [["short", 10], ["mid", 60], ["long", 30]],
  party: [["short", 75], ["mid", 25], ["long", 0]],
  "surf-water": [["short", 45], ["mid", 45], ["long", 10]],
  "remote-work": [["short", 10], ["mid", 35], ["long", 55]],
  students: [["short", 10], ["mid", 30], ["long", 60]],
};
const CATEGORIES: readonly (readonly [string, number])[] = [
  ["classic", 55],
  ["liveWork", 15],
  ["program", 15],
  ["nature", 8],
  ["buyout", 5],
  ["water", 1],
  ["special", 1],
];
/**
 * Where (CLAUDE.md "Analyse › Orte"): Canggu many and cheap, Ubud, Bangkok, Chiang Mai, Lisbon, Barcelona, Mexico City, and Tokyo and New
 * York few and expensive – weight, price factor, a nudge to the fill rate and the share of guests who found it on Explore.
 */
const HUBS: readonly (readonly [string, number])[] = [
  ["Canggu", 26],
  ["Lisbon", 14],
  ["Bangkok", 12],
  ["Ubud", 9],
  ["Barcelona", 9],
  ["Chiang Mai", 8],
  ["Mexico City", 7],
  ["Tokyo", 3],
  ["New York", 2],
];
const HUB_PRICE: Record<string, number> = { Canggu: 0.7, Ubud: 0.75, Bangkok: 0.8, "Chiang Mai": 0.65, Lisbon: 1.6, Barcelona: 1.2, "Mexico City": 0.9, Tokyo: 1.7, "New York": 2.1 };
const HUB_FILL: Record<string, number> = { Canggu: 0.05, Ubud: 0, Bangkok: 0.02, "Chiang Mai": -0.05, Lisbon: 0.03, Barcelona: -0.03, "Mexico City": -0.06, Tokyo: 0.06, "New York": 0.04 };
const HUB_EXPLORE: Record<string, number> = { Canggu: 0.72, Ubud: 0.6, Bangkok: 0.66, "Chiang Mai": 0.55, Lisbon: 0.58, Barcelona: 0.52, "Mexico City": 0.48, Tokyo: 0.4, "New York": 0.35 };

/** Example "Mit dir wieder" per House: the answered pairs and those who both said "again". */
function againOf(people: number, depth: Depth, rand: () => number): { againPairs: number; againMutual: number } {
  const pairs = Math.round(((people * (people - 1)) / 2) * (0.5 + rand() * 0.2));
  const base = depth === "deep" ? 0.45 : depth === "easy" ? 0.22 : 0.32;
  return { againPairs: pairs, againMutual: Math.round(pairs * Math.min(1, Math.max(0, base + (rand() - 0.5) * 0.12))) };
}

/**
 * Ort-Herkunft ("Host from your place"), from its own sequence so the rest stays as it was: about a third of the hosts have a place of their
 * own (one each, in the hub of their first window there), and about half of their Houses with up to 6 people are windows of it – so a place
 * has 1 to many windows over two years. Those fill a little faster (the place is set, the host is there) and keep a little less per person
 * (rent instead of a holiday price).
 */
function withPlaceOrigin(out: HouseOutcome[]): HouseOutcome[] {
  const rand = seeded(1312);
  const homeHub = new Map<string, string>();
  const hasHome = (hostId: string) => [...hostId].reduce((n, c) => n + c.charCodeAt(0), 0) % 3 === 0;
  return out.map((o) => {
    if (!hasHome(o.hostId) || o.crewSize > 6 || rand() >= 0.5) return o;
    const hub = homeHub.get(o.hostId) ?? o.hub;
    homeHub.set(o.hostId, hub);
    return {
      ...o,
      hub,
      placeId: `pl-${o.hostId}`,
      daysToFull: o.daysToFull === null ? null : Math.max(2, Math.round(o.daysToFull * 0.8)),
      serviceFee: Math.round(o.serviceFee * 0.9),
    };
  });
}

let cache: HouseOutcome[] | null = null;

/**
 * ⚠ MOCK: a demo guest's country – fixed per guest id (a hash, its own sequence, so the rest of the mock stays as it was), weighted towards
 * where Simpulo's guests come from in the demo: German-speaking countries, the Netherlands, the UK, then the rest of Europe, the US, Australia.
 */
const GUEST_COUNTRIES: readonly (readonly [string, number])[] = [
  ["Germany", 24], ["Netherlands", 11], ["United Kingdom", 10], ["Austria", 7], ["Switzerland", 7], ["France", 7], ["Spain", 6], ["United States", 6], ["Australia", 5], ["Italy", 5], ["Sweden", 4], ["Canada", 4], ["Denmark", 4],
];
function mockGuestCountry(id: string): string {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const total = GUEST_COUNTRIES.reduce((n, [, w]) => n + w, 0);
  let r = (h >>> 0) % total;
  for (const [country, w] of GUEST_COUNTRIES) {
    if (r < w) return country;
    r -= w;
  }
  return GUEST_COUNTRIES[0][0];
}

export function mockHouseOutcomes(): HouseOutcome[] {
  if (cache) return cache;
  const rand = seeded(2026);
  // The social depth and "Mit dir wieder" from their own sequence, so the rest of the mock stays as it was.
  const rand2 = seeded(4711);
  // The place (hub) and who came through Explore: their own sequence too (CLAUDE.md "Analyse › Orte").
  const rand3 = seeded(5150);
  // The app's own mock hosts (Admin › Hosts shows the same people), busiest first; their tier by the same rule as the app – 100k+ followers
  // anchor, a host fee pro (mock-admin.ts mockRunsAsPro), else share.
  const houses = new Map<string, number>();
  for (const s of mockStays) if (!s.isExample) houses.set(s.hostId, (houses.get(s.hostId) ?? 0) + 1);
  const hosts = [...houses.entries()]
    .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => {
      const user = mockUsers.find((u) => u.id === id);
      const followers = user?.socials?.length ? mockAudienceSize(id) : 0;
      const fee = mockStays.some((s) => s.hostId === id && s.hostFeePerPerson) || mockRunsAsPro(id);
      return { id, tier: (followers >= 100_000 ? "anchor" : fee ? "pro" : "share") as HostTier };
    });
  const past: { id: string; topic: Vibe }[] = [];
  let nextGuest = 1;
  const out: HouseOutcome[] = [];

  for (let n = 0; n < HOUSES; n++) {
    const daysAgo = Math.floor(730 * Math.pow(rand(), 1.6));
    const start = new Date(TODAY - daysAgo * DAY).toISOString().slice(0, 10);
    const host = hosts[Math.floor(Math.pow(rand(), 1.3) * hosts.length)];
    const topic = pick(rand, TOPICS);
    // Topics have their typical length: fitness and founder mostly one to three weeks, party and surf short, remote work long.
    const length = pick(rand, (LENGTH_BY_TOPIC[topic] ?? [["short", 30], ["mid", 45], ["long", 25]]) as readonly (readonly ["short" | "mid" | "long", number])[]);
    const nights = length === "short" ? 2 + Math.floor(rand() * 4) : length === "mid" ? 6 + Math.floor(rand() * 16) : 28 + Math.floor(rand() * 33);
    const crewBand = pick(rand, [["small", 30], ["mid", 58], ["big", 12]] as const);
    const crewSize = crewBand === "small" ? 2 + Math.floor(rand() * 3) : crewBand === "mid" ? 5 + Math.floor(rand() * 4) : 9 + Math.floor(rand() * 6);
    const category = pick(rand, CATEGORIES);
    const hub = pick(rand3, HUBS);

    // The social depth (config/depth.ts): party and short trips lean Easy, founder and pro/anchor hosts Deep (as in the app's mock).
    const d = rand2();
    const depth: Depth =
      topic === "party" || length === "short" ? (d < 0.65 ? "easy" : d < 0.92 ? "balanced" : "deep") : topic === "founder" || host.tier !== "share" ? (d < 0.55 ? "deep" : d < 0.9 ? "balanced" : "easy") : d < 0.15 ? "easy" : d < 0.85 ? "balanced" : "deep";

    // How full: pro and anchor hosts fill better, long stays and students less; Deep a little less and slower, Easy a little more and faster.
    let fill = 0.8 + (rand() - 0.5) * 0.3;
    fill += depth === "easy" ? 0.02 : depth === "deep" ? -0.03 : 0;
    fill += host.tier === "anchor" ? 0.14 : host.tier === "pro" ? 0.06 : 0;
    fill += topic === "fitness" || topic === "founder" ? 0.05 : topic === "students" ? -0.06 : 0;
    fill += length === "long" ? -0.08 : length === "short" ? 0.03 : 0;
    fill += HUB_FILL[hub] ?? 0;
    const capacity = crewSize - 1;
    const guestCount = Math.max(1, Math.min(capacity, Math.round(capacity * Math.min(1, fill))));
    const full = guestCount >= capacity;
    const daysToFull = full ? Math.max(3, Math.round((10 + rand() * 18) * (host.tier === "anchor" ? 0.5 : host.tier === "pro" ? 0.8 : 1) * (length === "short" ? 0.75 : length === "long" ? 1.3 : 1) * (depth === "deep" ? 1.15 : depth === "easy" ? 0.9 : 1))) : null;

    // Who came: some came before (more often for short trips, fitness, social; anchors bring their people back).
    const returning = 0.16 + (TOPIC_RETURN[topic] ?? 0) + (length === "short" ? 0.08 : length === "long" ? -0.08 : 0) + (host.tier === "anchor" ? 0.1 : 0) + (depth === "deep" ? 0.06 : depth === "easy" ? -0.03 : 0);
    const guestIds: string[] = [];
    for (let g = 0; g < guestCount; g++) {
      const sameTopic = past.filter((p) => p.topic === topic);
      const pool = sameTopic.length > 5 && rand() < 0.6 ? sameTopic : past;
      const id = pool.length > 20 && rand() < returning ? pool[Math.floor(rand() * pool.length)].id : `g-${nextGuest++}`;
      if (!guestIds.includes(id)) guestIds.push(id);
    }
    for (const id of guestIds) past.push({ id, topic });

    // What Simpulo kept: 10 % service fee per guest (min €5, no cap – config/policies.ts FEE_MODEL), and 10 % of the host fee (pro 18 %, anchor 25 % of the share).
    const share = (NIGHTLY[category] ?? 50) * nights * (TOPIC_PRICE[topic] ?? 1) * (HUB_PRICE[hub] ?? 1) * (0.85 + rand() * 0.3);
    const fee = Math.max(SERVICE_FEE_LIMITS.minEur, share * GUEST_FEE_RATE);
    const hostFee = host.tier === "anchor" ? share * 0.25 : host.tier === "pro" ? share * 0.18 : 0;
    out.push({
      id: `o-${n + 1}`,
      hostId: host.id,
      topic,
      nights,
      crewSize,
      category,
      hub,
      pricePerPerson: Math.round(share + hostFee),
      viaExplore: guestIds.filter(() => rand3() < (HUB_EXPLORE[hub] ?? 0.55)).length,
      tier: host.tier,
      startDate: start,
      guestIds,
      guestCountries: guestIds.map(mockGuestCountry),
      serviceFee: Math.round(fee * guestIds.length),
      hostFeeShare: Math.round(hostFee * PLATFORM_COMMISSION_RATE * guestIds.length),
      daysToFull,
      fillRate: (guestIds.length + 1) / crewSize,
      depth,
      // "Mit dir wieder" (example values – the rating isn't built): about 60 % of the crew's pairs answer; mutual "again" Easy ~22 %,
      // Balanced ~32 %, Deep ~45 %.
      ...againOf(guestIds.length + 1, depth, rand2),
    });
  }
  cache = withListingPool(withHostTypes(withMockAudiences(withPlaceOrigin(out)), TODAY)).toSorted((a, b) => a.startDate.localeCompare(b.startDate));
  return cache;
}
