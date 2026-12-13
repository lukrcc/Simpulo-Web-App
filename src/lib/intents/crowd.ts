// The live counter of /go and the search capsule (CLAUDE.md "Such-Kapsel als Einstieg"): how many people want what you're answering. Mock:
// the saved intents (lib/intents/store) plus ~200 anonymous people (MOCK_CROWD, deterministic, only for counting – never shown as people).
// Each answer narrows: the count never grows while you answer. Pure – later a counter from the backend.
import { useDevSetting } from "@/lib/devSettings";
import { useHydrated } from "@/lib/useHydrated";
import { USES_MOCK_DATA } from "@/lib/appMode";
import type { Vibe } from "@/lib/mock";
import type { Intent, IntentWhere } from "./types";

/** What's been answered so far – null = not asked yet (counts everyone). `months: []` = flexible. */
export interface GoAnswers {
  where: IntentWhere | null;
  months: string[] | null;
  weeks: { min: number; max: number } | null;
  vibes: Vibe[] | null;
}

const PLACES: IntentWhere[] = [
  { type: "region", label: "Bali" },
  { type: "city", label: "Lisbon" },
  { type: "city", label: "Bangkok" },
  { type: "city", label: "Chiang Mai" },
  { type: "city", label: "Ericeira" },
  { type: "region", label: "Madeira" },
  { type: "city", label: "Mexico City" },
  { type: "open", label: "Anywhere" },
];
/** Bali and Lisbon the most wanted, open to anywhere a few. */
const WEIGHTS = [5, 4, 3, 2, 2, 1, 1, 1];
const VIBES: Vibe[] = ["remote-work", "surf-water", "fitness", "wellness", "founder", "creator", "social", "adventure", "culture"];
const LENGTHS = [{ min: 0, max: 1 }, { min: 1, max: 2 }, { min: 3, max: 6 }, { min: 3, max: 6 }, { min: 8, max: 13 }];

function buildCrowd(): Intent[] {
  const pool = PLACES.flatMap((p, i) => Array.from({ length: WEIGHTS[i] }, () => p));
  return Array.from({ length: 200 }, (_, n): Intent => {
    const where = pool[(n * 7) % pool.length];
    const m = 1 + ((n * 5) % 8); // Jan–Aug 2027
    const months = [`2027-${String(m).padStart(2, "0")}`, ...(n % 4 === 0 ? [`2027-${String(Math.min(12, m + 1)).padStart(2, "0")}`] : [])];
    return {
      id: `crowd-${n}`,
      userId: `crowd-${n}`,
      where,
      months,
      durationWeeks: LENGTHS[(n * 3) % LENGTHS.length],
      vibes: [VIBES[n % VIBES.length], ...(n % 3 === 0 ? [VIBES[(n + 4) % VIBES.length]] : [])],
      budget: { min: 400, max: 1000, currency: "EUR" },
      visible: false,
      createdAt: "2026-11-01T10:00:00Z",
      status: "active",
    };
  });
}

export const MOCK_CROWD: readonly Intent[] = USES_MOCK_DATA ? buildCrowd() : [];

const norm = (s: string) => s.trim().toLowerCase();

/** Does an intent fit the answers so far? Every answer only narrows. */
export function fitsAnswers(i: Intent, a: GoAnswers): boolean {
  if (i.status !== "active") return false;
  if (a.where && a.where.type !== "open" && i.where.type !== "open" && norm(i.where.label) !== norm(a.where.label)) return false;
  if (a.months && a.months.length > 0 && !i.months.some((m) => a.months!.includes(m))) return false;
  if (a.weeks && (i.durationWeeks.max < a.weeks.min || i.durationWeeks.min > a.weeks.max)) return false;
  if (a.vibes && a.vibes.length > 0 && i.vibes.length > 0 && !i.vibes.some((v) => a.vibes!.includes(v))) return false;
  return true;
}

/** How many people (one each) fit – the saved intents and the crowd (`launch`: none – CLAUDE.md "Daten: Test / Launch", only real plans
 *  count); `except` (oneself) left out. Pure: the caller says whether it's Launch – in a component use `useMatching`. */
export function countMatching(a: GoAnswers, intents: readonly Intent[], except?: string | null, launch = false): { count: number; userIds: string[] } {
  const users = new Set<string>();
  const crowd = launch ? [] : MOCK_CROWD;
  for (const i of [...intents, ...crowd]) {
    const who = i.userId || i.id;
    if (except && who === except) continue;
    if (fitsAnswers(i, a)) users.add(who);
  }
  return { count: users.size, userIds: [...users] };
}

/**
 * countMatching for a component (CLAUDE.md "Browser-only-Werte"): null in the first render – on the server and while hydrating; the Dev menu's
 * "Data" lives in this browser only, the server always counted Test (a hydration error: "239 people" vs "39 people") – then the count.
 * Callers render a calm placeholder of the same height while it's null.
 */
export function useMatching(a: GoAnswers, intents: readonly Intent[], except?: string | null): { count: number; userIds: string[] } | null {
  const hydrated = useHydrated();
  const mode = useDevSetting("dataMode");
  const launch = USES_MOCK_DATA && mode === "launch";
  return hydrated ? countMatching(a, intents, except, launch) : null;
}
