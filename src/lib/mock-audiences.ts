// ⚠ MOCK: who belongs to which target group (config/audiences.ts) – for Admin › Analyse › Zielgruppen until the real capture comes. Fixed
// (seeded), plausible: the people who came most often lean to the groups we assume use Simpulo most, with some noise, so the real numbers
// differ from the assumptions in places. Sizes (how many people per group) are assumptions too: Remote / Workation is the biggest guest group.
import { AUDIENCES, assumedUsage } from "@/config/audiences";
import type { HouseOutcome } from "./data/adapter";

/** How many people of each group (relative), guests and hosts. */
const GUEST_SIZE: Record<string, number> = { fullTimeNomads: 5, expats: 9, creators: 4, eventTravellers: 7, partTimeNomads: 11, sabbatical: 6, workation: 22, silverNomads: 5, learners: 8 };
const HOST_SIZE: Record<string, number> = { locals: 6, fullTimeNomads: 3, proHosts: 4, creators: 3, eventTravellers: 2, founders: 5, sportGroups: 4, friendGroups: 7 };

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Groups by assumed usage, most first, each with its share of the people. */
function ladder(sizes: Record<string, number>) {
  const groups = AUDIENCES.filter((a) => sizes[a.id]).toSorted((a, b) => assumedUsage(b) - assumedUsage(a));
  const total = groups.reduce((n, a) => n + sizes[a.id], 0);
  return groups.map((a) => ({ id: a.id, share: sizes[a.id] / total }));
}

/** Ranks the ids by how often they came (with noise) and fills the groups down the ladder by their shares. */
function assign(counts: Map<string, number>, sizes: Record<string, number>): Map<string, string> {
  const ids = [...counts.keys()].toSorted((a, b) => counts.get(b)! + hash(`n${b}`) * 2.2 - (counts.get(a)! + hash(`n${a}`) * 2.2));
  const steps = ladder(sizes);
  const out = new Map<string, string>();
  let i = 0;
  let edge = 0;
  for (const step of steps) {
    edge += step.share * ids.length;
    for (; i < Math.round(edge); i++) out.set(ids[i], step.id);
  }
  for (; i < ids.length; i++) out.set(ids[i], steps.at(-1)!.id);
  return out;
}

/** Every outcome with its guests' and host's target groups. */
export function withMockAudiences(outcomes: HouseOutcome[]): HouseOutcome[] {
  const guestCounts = new Map<string, number>();
  const hostCounts = new Map<string, number>();
  for (const o of outcomes) {
    hostCounts.set(o.hostId, (hostCounts.get(o.hostId) ?? 0) + 1);
    for (const g of o.guestIds) guestCounts.set(g, (guestCounts.get(g) ?? 0) + 1);
  }
  const guests = assign(guestCounts, GUEST_SIZE);
  const hosts = assign(hostCounts, HOST_SIZE);
  return outcomes.map((o) => ({ ...o, hostAudience: hosts.get(o.hostId) ?? null, guestAudiences: o.guestIds.map((g) => guests.get(g) ?? null) }));
}

/** A mock account's group: hosts among the host groups, everyone else among the guest groups – by its id, weighted by the sizes. */
export function mockUserAudience(id: string, hosts: boolean): string {
  const sizes = hosts ? HOST_SIZE : GUEST_SIZE;
  const total = Object.values(sizes).reduce((n, w) => n + w, 0);
  let r = hash(`u${id}`) * total;
  for (const [group, w] of Object.entries(sizes)) {
    r -= w;
    if (r <= 0) return group;
  }
  return Object.keys(sizes)[0];
}
