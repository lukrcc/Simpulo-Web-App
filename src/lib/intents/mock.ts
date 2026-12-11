// Mock intents and groups forming (CLAUDE.md "Intent als Datenmodell") – ~40 intents over 6 destinations, 4 groups forming. Deterministic
// (no clock, no random): the same data on the server and in the browser. Only in dev/demo (USES_MOCK_DATA, lib/intents/store.ts).
import type { CurrencyCode } from "@/lib/currency";
import type { Vibe } from "@/lib/mock";
import { GROUP_FORMING } from "./match";
import type { GroupForming, Intent, IntentWhere } from "./types";

type Dest = { where: IntentWhere; months: string[][]; vibes: Vibe[][]; budget: [number, number]; currency: CurrencyCode };

/** Six destinations, each with a few month runs and vibe sets the intents rotate through. */
const DESTS: Dest[] = [
  { where: { type: "region", label: "Bali" }, months: [["2027-03"], ["2027-03", "2027-04"], ["2027-04"]], vibes: [["surf-water", "remote-work"], ["wellness"], ["creator", "social"]], budget: [500, 900], currency: "EUR" },
  { where: { type: "city", label: "Lisbon" }, months: [["2027-04"], ["2027-04", "2027-05"], ["2027-05"]], vibes: [["founder", "remote-work"], ["culture"], ["surf-water"]], budget: [700, 1100], currency: "EUR" },
  { where: { type: "city", label: "Bangkok" }, months: [["2027-02"], ["2027-02", "2027-03"], ["2027-03"]], vibes: [["fitness"], ["founder"], ["party", "social"]], budget: [450, 750], currency: "EUR" },
  { where: { type: "city", label: "Chiang Mai" }, months: [["2027-01"], ["2027-01", "2027-02"], ["2027-02"]], vibes: [["remote-work"], ["wellness", "remote-work"], ["adventure"]], budget: [350, 650], currency: "EUR" },
  { where: { type: "city", label: "Mexico City" }, months: [["2027-03"], ["2027-04"]], vibes: [["creator"], ["culture", "social"]], budget: [600, 1000], currency: "USD" },
  { where: { type: "open", label: "Anywhere" }, months: [["2027-03"], ["2027-04", "2027-05"]], vibes: [["remote-work"], []], budget: [500, 1000], currency: "EUR" },
];

/** How many intents per destination (sums to 40). */
const COUNT = [12, 8, 7, 5, 4, 4];

function buildIntents(): Intent[] {
  const list: Intent[] = [];
  let user = 2; // u2…u41 – the mock users; u1 (the dev login) has none
  DESTS.forEach((d, di) => {
    for (let i = 0; i < COUNT[di]; i++) {
      const months = d.months[i % d.months.length];
      const short = i % 3 === 0;
      list.push({
        id: `int-${di}-${i}`,
        userId: `u${user}`,
        where: d.where,
        months,
        durationWeeks: short ? { min: 2, max: 3 } : months.length > 1 ? { min: 4, max: 8 } : { min: 3, max: 5 },
        vibes: d.vibes[i % d.vibes.length],
        budget: { min: d.budget[0] + (i % 3) * 50, max: d.budget[1] + (i % 2) * 100, currency: d.currency },
        // About one in five hides from others ("Show me to others" off).
        visible: i % 5 !== 4,
        createdAt: `2026-${String(10 + (i % 2)).padStart(2, "0")}-${String(1 + ((i * 3) % 27)).padStart(2, "0")}T10:00:00Z`,
        status: i % 9 === 8 ? "matched" : "active",
      });
      user = user >= 41 ? 2 : user + 1;
    }
  });
  return list;
}

const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString();

function buildGroups(): GroupForming[] {
  const g = (id: string, criteria: GroupForming["criteria"], memberIds: string[], createdAt: string, createdBy: GroupForming["createdBy"], targetSize = 5): GroupForming => ({
    id,
    criteria,
    memberIds,
    targetSize,
    createdAt,
    expiresAt: addDays(createdAt, GROUP_FORMING.expiresDays),
    status: memberIds.length >= GROUP_FORMING.minYes ? "crew" : "forming",
    createdBy,
  });
  return [
    g("grp-bali-march", { where: { type: "region", label: "Bali" }, months: ["2027-03"], durationWeeks: { min: 3, max: 5 }, vibes: ["surf-water", "remote-work"], budget: { min: 500, max: 900, currency: "EUR" } }, ["u2", "u8"], "2026-12-08T09:00:00Z", "admin"),
    g("grp-lisbon-april", { where: { type: "city", label: "Lisbon" }, months: ["2027-04"], durationWeeks: { min: 4, max: 6 }, vibes: ["founder"], budget: { min: 700, max: 1100, currency: "EUR" } }, ["u14", "u20", "u26"], "2026-12-05T09:00:00Z", "admin", 6),
    g("grp-bangkok-feb", { where: { type: "city", label: "Bangkok" }, months: ["2027-02"], durationWeeks: { min: 2, max: 4 }, vibes: ["fitness"], budget: { min: 450, max: 750, currency: "EUR" } }, ["u22"], "2026-12-10T09:00:00Z", "user", 4),
    g("grp-chiangmai-jan", { where: { type: "city", label: "Chiang Mai" }, months: ["2027-01"], durationWeeks: { min: 3, max: 5 }, vibes: ["remote-work"], budget: { min: 350, max: 650, currency: "EUR" } }, ["u29", "u34"], "2026-11-20T09:00:00Z", "admin", 4),
  ];
}

export const MOCK_INTENTS: readonly Intent[] = buildIntents();
export const MOCK_GROUPS_FORMING: readonly GroupForming[] = buildGroups();
