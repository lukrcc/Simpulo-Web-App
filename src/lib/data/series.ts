// Houses as series (CLAUDE.md "Houses als Serien"): a host runs the same House again – a series holds its title, host, theme, rules and kind of
// place, and its seasons (Houses with `seriesId` + `seasonNumber`). The seasons are read from the stays (one source); MOCK_SERIES only seeds
// the mock. Later Firestore `series/{id}`.
import type { Stay } from "@/lib/types";

export interface Series {
  id: string;
  title: string;
  hostId: string;
  /** The theme (Stay.vibe) */
  theme: string;
  rules: string[];
  accommodationType?: string;
  /** Season House ids, oldest first */
  seasonIds: string[];
}

/** Mock: Lukas runs his fitness House again – Training Week Barcelona (Season 1) → Fitness House Canggu (Season 2); Tom's Surf House Ericeira (Sept → spring). */
export const MOCK_SERIES: readonly { id: string; title: string; seasons: readonly string[] }[] = [
  { id: "sr-fitness-lukas", title: "Fitness House", seasons: ["s54", "s1"] },
  { id: "sr-surf-ericeira", title: "Surf House Ericeira", seasons: ["s24", "s55"] },
];

/** Mock (CLAUDE.md "Community-Formate"): Houses whose host lets others run the format – Lukas' Fitness House, Tom's Surf House Ericeira. */
export const MOCK_SHARED_FORMATS: readonly string[] = ["s54", "s1", "s24", "s55"];

/** The mock pass: each listed House gets its series and season (and its shared format). */
export function withSeries(stay: Stay): Stay {
  const shared = MOCK_SHARED_FORMATS.includes(stay.id) ? { formatShared: true } : {};
  for (const s of MOCK_SERIES) {
    const i = s.seasons.indexOf(stay.id);
    if (i >= 0) return { ...stay, ...shared, seriesId: s.id, seasonNumber: i + 1 };
  }
  return { ...stay, ...shared };
}

/** A series' stored title (mock list), else the first season's title without " · Season N". */
function titleOf(id: string, seasons: readonly Stay[]): string {
  return MOCK_SERIES.find((s) => s.id === id)?.title ?? seasonBaseTitle(seasons[0]?.title ?? "");
}

/** "Fitness House · Season 2" → "Fitness House". */
export function seasonBaseTitle(title: string): string {
  return title.replace(/\s*·\s*Season\s+\d+$/i, "").trim();
}

/** One series built from the stays (seasons oldest first). */
export function seriesOf(stays: readonly Stay[], id: string | undefined): Series | null {
  if (!id) return null;
  const seasons = stays.filter((s) => s.seriesId === id).toSorted((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0) || a.startDate.localeCompare(b.startDate));
  if (seasons.length === 0) return null;
  const first = seasons[0];
  return { id, title: titleOf(id, seasons), hostId: first.hostId, theme: first.vibe, rules: first.houseRules, accommodationType: first.accommodationType, seasonIds: seasons.map((s) => s.id) };
}

/** Every series a host runs, newest season first. */
export function seriesForHost(stays: readonly Stay[], hostId: string): Series[] {
  const ids = [...new Set(stays.filter((s) => s.hostId === hostId && s.seriesId).map((s) => s.seriesId!))];
  return ids.flatMap((id) => seriesOf(stays, id) ?? []);
}

/** The next season's number. */
export function nextSeasonNumber(stays: readonly Stay[], seriesId: string | undefined): number {
  if (!seriesId) return 2;
  return Math.max(0, ...stays.filter((s) => s.seriesId === seriesId).map((s) => s.seasonNumber ?? 0)) + 1;
}

/** "Run it again": a fresh series id for a House that has none yet. */
export function newSeriesId(stay: Stay): string {
  return `sr-${stay.id}`;
}
