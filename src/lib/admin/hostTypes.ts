// Admin › Analyse › Hosts (CLAUDE.md "Analyse › Hosts"): Crew-House-Host against Hosted-House-Host – the profiles and assumptions (config
// with the admin's edits), the real numbers from the Houses' outcomes in the twelve months up to the end of the admin's period, the thesis
// "Hosted hosts stay", the pools, the two motors. Pure.
import {
  HOST_METRICS,
  HOST_METRIC_TOLERANCE,
  POOLS,
  POOL_RANKS,
  PROFILES,
  WEBSITE_THESIS,
  type HostKind,
  type HostMetricDef,
  type HostPool,
  type ProfileRow,
} from "@/config/admin/hostTypes";
import type { AdminData, HouseOutcome } from "@/lib/data";

const DAY = 86_400_000;
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export type MetricStatus = "assumption" | "confirmed" | "refuted";

export interface HostMetric extends HostMetricDef {
  real: number | null;
  status: MetricStatus;
  /** A second line under the value ("45 % Explore") */
  note?: string;
}

/** Bestätigt within ±20 % of the assumption, else widerlegt; without a real value still an assumption. */
export function statusOf(assumed: number, real: number | null): MetricStatus {
  if (real === null) return "assumption";
  if (assumed === 0) return real === 0 ? "confirmed" : "refuted";
  return Math.abs(real - assumed) / Math.abs(assumed) <= HOST_METRIC_TOLERANCE ? "confirmed" : "refuted";
}

/** The profile texts, the admin's edits over the start values. */
export function profilesOf(data?: Pick<AdminData, "hostTypes">): Record<HostKind, Record<ProfileRow, string>> {
  const edits = data?.hostTypes?.profiles;
  return { crew: { ...PROFILES.crew, ...edits?.crew }, hosted: { ...PROFILES.hosted, ...edits?.hosted } };
}

export const assumedOf = (def: HostMetricDef, data?: Pick<AdminData, "hostTypes">) => data?.hostTypes?.assumptions?.[def.key] ?? def.assumed;
export const rankOf = (pool: HostPool, kind: HostKind, data?: Pick<AdminData, "hostTypes">) => data?.hostTypes?.ranks?.[pool]?.[kind] ?? POOL_RANKS[pool][kind];

const kindOf = (o: HouseOutcome): HostKind => o.houseType ?? (o.hostFeeShare > 0 ? "hosted" : "crew");
const avg = (list: readonly number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : null);

export interface Thesis {
  /** Hosted hosts whose first House is at least six months old */
  n: number;
  /** …of them with a second House at Simpulo within six months */
  stayed: number;
  share: number | null;
  enough: boolean;
}

export interface HostTypeStats {
  metrics: HostMetric[];
  thesis: Thesis;
  /** Hosts per pool with a House in the twelve months, by kind */
  pools: { pool: HostPool; crew: number; hosted: number; rank: Record<HostKind, number> }[];
  poolsTracked: boolean;
  motors: {
    visitors: number;
    requests: number;
    browsed: number;
    strangers: { explore: number; search: number; notify: number; seo: number };
    tracked: boolean;
  };
  houses: Record<HostKind, number>;
}

/** Everything for the view and the card – `to`: the end of the admin's period (the twelve months up to it count). */
export function hostTypeStats(all: readonly HouseOutcome[], to: string, data?: Pick<AdminData, "hostTypes">): HostTypeStats {
  const end = dayMs(to);
  const from = new Date(end - 364 * DAY).toISOString().slice(0, 10);
  const year = all.filter((o) => o.startDate >= from && o.startDate <= to);
  const crew = year.filter((o) => kindOf(o) === "crew");
  const hosted = year.filter((o) => kindOf(o) === "hosted");
  const guests = (list: readonly HouseOutcome[]) => list.reduce((n, o) => n + o.guestIds.length, 0);

  // The hosts with a House in the year (each once, by their first House then): Gast → Host among the crew hosts, the pools for all.
  const firstInYear = new Map<string, HouseOutcome>();
  for (const o of year.toSorted((a, b) => a.startDate.localeCompare(b.startDate))) if (!firstInYear.has(o.hostId)) firstInYear.set(o.hostId, o);
  const activeHosts = [...firstInYear.values()];
  const guestToHostKnown = activeHosts.filter((o) => kindOf(o) === "crew" && o.hostWasGuest !== undefined);

  // The thesis: Hosted hosts with their first House ≥ 6 months before the end – a second at Simpulo within six months of it.
  const byHost = new Map<string, string[]>();
  for (const o of all) if (kindOf(o) === "hosted" && o.startDate <= to) byHost.set(o.hostId, [...(byHost.get(o.hostId) ?? []), o.startDate]);
  let n = 0;
  let stayed = 0;
  for (const dates of byHost.values()) {
    const sorted = dates.toSorted();
    const first = dayMs(sorted[0]);
    if (first > end - WEBSITE_THESIS.windowDays * DAY) continue;
    n++;
    if (sorted.slice(1).some((d) => dayMs(d) - first <= WEBSITE_THESIS.windowDays * DAY)) stayed++;
  }
  const thesis: Thesis = { n, stayed, share: ratio(stayed, n), enough: n >= WEBSITE_THESIS.minHosts };

  const firstRequests = crew.flatMap((o) => (typeof o.daysToFirstRequest === "number" ? [o.daysToFirstRequest] : []));
  const hostLinkGuests = hosted.reduce((n, o) => n + (o.viaHostLink ?? 0), 0);
  const hostedGuests = guests(hosted);
  const hostedHosts = new Set(hosted.map((o) => o.hostId)).size;
  const reals: Record<string, { real: number | null; note?: string }> = {
    crewShare: { real: ratio(crew.length, year.length) },
    firstRequest: { real: avg(firstRequests) },
    crewFill: { real: avg(crew.map((o) => Math.min(1, o.fillRate))) },
    strangers: { real: ratio(crew.reduce((n, o) => n + (o.viaExplore ?? 0), 0), guests(crew)) },
    guestToHost: { real: guestToHostKnown.length ? ratio(guestToHostKnown.filter((o) => o.hostWasGuest).length, guestToHostKnown.length) : null },
    abandoned: { real: crew.some((o) => o.abandoned !== undefined) ? ratio(crew.filter((o) => o.abandoned).length, crew.length) : null },
    hostedShare: { real: ratio(hosted.length, year.length) },
    hostFee: { real: avg(hosted.flatMap((o) => (o.hostFeePerPerson ? [o.hostFeePerPerson] : []))) },
    hostedFill: { real: avg(hosted.map((o) => Math.min(1, o.fillRate))) },
    hostLink: { real: ratio(hostLinkGuests, hostedGuests), note: hostedGuests ? `${Math.round((hosted.reduce((n, o) => n + (o.viaExplore ?? 0), 0) / hostedGuests) * 100)} % Explore` : undefined },
    secondHouse: { real: thesis.share },
    housesPerYear: { real: hostedHosts ? hosted.length / hostedHosts : null },
  };
  const metrics = HOST_METRICS.map((def) => {
    const assumed = assumedOf(def, data);
    const { real, note } = reals[def.key] ?? { real: null };
    return { ...def, assumed, real, note, status: statusOf(assumed, real) };
  });

  const pools = POOLS.map((pool) => ({
    pool,
    crew: activeHosts.filter((o) => o.hostPool === pool && kindOf(o) === "crew").length,
    hosted: activeHosts.filter((o) => o.hostPool === pool && kindOf(o) === "hosted").length,
    rank: { crew: rankOf(pool, "crew", data), hosted: rankOf(pool, "hosted", data) },
  }));

  const linked = year.filter((o) => o.hostLinkVisitors !== undefined);
  const motors = {
    visitors: linked.reduce((n, o) => n + (o.hostLinkVisitors ?? 0), 0),
    requests: linked.reduce((n, o) => n + (o.hostLinkRequests ?? 0), 0),
    browsed: linked.reduce((n, o) => n + (o.hostLinkBrowsed ?? 0), 0),
    strangers: year.reduce(
      (acc, o) => ({ explore: acc.explore + (o.strangerSources?.explore ?? 0), search: acc.search + (o.strangerSources?.search ?? 0), notify: acc.notify + (o.strangerSources?.notify ?? 0), seo: acc.seo + (o.strangerSources?.seo ?? 0) }),
      { explore: 0, search: 0, notify: 0, seo: 0 },
    ),
    tracked: linked.length > 0,
  };

  return { metrics, thesis, pools, poolsTracked: activeHosts.some((o) => o.hostPool), motors, houses: { crew: crew.length, hosted: hosted.length } };
}
