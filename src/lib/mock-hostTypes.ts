// Mock for Admin › Analyse › Hosts (CLAUDE.md "Analyse › Hosts"): which Houses are Crew or Hosted, who their hosts are, how they filled.
// About one House in six is Hosted, run by 12 Hosted hosts – 9 of them came back for a second House within six months (75 %), 3 opened one
// and went their own way. Plausible values for the rest (first request, host link vs. Explore, guests who became hosts, the pools, the host
// links' visitors). Deterministic; only dev and demo (through mock-analysis.ts).
import { POOLS, type HostKind, type HostPool } from "@/config/admin/hostTypes";
import type { HouseOutcome } from "./data/adapter";
import { PLATFORM_COMMISSION_RATE } from "./fees";

const DAY = 86_400_000;
const HOSTED_TARGET = 150;
const LOYAL = 9;
const LEFT = 3;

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
const hash = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** How often each pool brings a host of each kind (weights). */
const POOL_WEIGHTS: Record<HostKind, Partial<Record<HostPool, number>>> = {
  crew: { guestsBecomeHosts: 30, social: 20, onSite: 15, alreadySearching: 12, localsWithHouse: 10, tellMe: 8, providers: 3, communityOwners: 2 },
  hosted: { providers: 35, communityOwners: 25, social: 20, onSite: 10, guestsBecomeHosts: 5, localsWithHouse: 5 },
};
function poolOf(hostId: string, kind: HostKind): HostPool {
  const weights = POOL_WEIGHTS[kind];
  const total = POOLS.reduce((n, p) => n + (weights[p] ?? 0), 0);
  let r = (hash(`pool-${hostId}`) % 1000) / 1000 * total;
  for (const p of POOLS) {
    r -= weights[p] ?? 0;
    if (r < 0) return p;
  }
  return "social";
}

export function withHostTypes(out: HouseOutcome[], today: number): HouseOutcome[] {
  const rand = seeded(8086);
  const sorted = out.toSorted((a, b) => a.startDate.localeCompare(b.startDate));
  // The Hosted Houses: evenly from the Houses with a host fee, about HOSTED_TARGET of them.
  const fee = sorted.filter((o) => o.hostFeeShare > 0);
  const step = Math.max(1, fee.length / HOSTED_TARGET);
  const hosted = new Set<string>();
  for (let i = 0; i < fee.length && hosted.size < HOSTED_TARGET; i += step) hosted.add(fee[Math.floor(i)].id);
  // Their hosts: three left after one House (an old one each), the rest of the Houses round-robin to nine loyal hosts.
  const hostOf = new Map<string, string>();
  const oldEnough = (o: HouseOutcome) => Date.parse(`${o.startDate}T00:00:00Z`) <= today - 200 * DAY;
  const hostedList = sorted.filter((o) => hosted.has(o.id));
  const singles = hostedList.filter(oldEnough).slice(LOYAL, LOYAL + LEFT);
  singles.forEach((o, i) => hostOf.set(o.id, `hh-${LOYAL + i + 1}`));
  let k = 0;
  for (const o of hostedList) if (!hostOf.has(o.id)) hostOf.set(o.id, `hh-${(k++ % LOYAL) + 1}`);
  // Crew hosts who were guests first (about one in six).
  return out.map((o) => {
    const isHosted = hosted.has(o.id);
    const guests = o.guestIds.length;
    const hostId = isHosted ? hostOf.get(o.id)! : o.hostId;
    const viaExplore = isHosted ? Math.round(guests * (0.25 + rand() * 0.2)) : (o.viaExplore ?? 0);
    const viaHostLink = Math.max(0, guests - viaExplore);
    const fillsSlow = o.fillRate < 0.7;
    const visitors = Math.round(viaHostLink * (isHosted ? 30 + rand() * 30 : 8 + rand() * 10));
    const strangerRequests = Math.round(viaExplore * (1.4 + rand() * 0.6));
    return {
      ...o,
      hostId,
      houseType: isHosted ? ("hosted" as const) : ("crew" as const),
      ...(isHosted && { hostFeePerPerson: Math.round(o.hostFeeShare / Math.max(1, guests) / PLATFORM_COMMISSION_RATE) }),
      viaExplore,
      viaHostLink,
      daysToFirstRequest: isHosted ? Math.round((0.5 + rand() * 2) * 10) / 10 : fillsSlow && rand() < 0.15 ? null : Math.round((1 + rand() * 4.5) * 10) / 10,
      abandoned: !isHosted && rand() < (fillsSlow ? 0.35 : 0.07),
      hostWasGuest: !isHosted && hash(`guest-${o.hostId}`) % 100 < 20,
      hostPool: poolOf(hostId, isHosted ? "hosted" : "crew"),
      hostLinkVisitors: visitors,
      hostLinkRequests: Math.round(viaHostLink * (1.3 + rand() * 0.5)),
      hostLinkBrowsed: Math.round(visitors * (0.18 + rand() * 0.12)),
      strangerSources: {
        explore: Math.round(strangerRequests * 0.55),
        search: Math.round(strangerRequests * 0.25),
        notify: Math.round(strangerRequests * 0.12),
        seo: Math.round(strangerRequests * 0.08),
      },
    };
  });
}
