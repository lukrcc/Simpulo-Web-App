// Marketing machine (CLAUDE.md "Marketing-Maschine"): post drafts generated from the data – pure, no clock (now comes in), no storage. Three
// kinds: (a) a new House → one post (graphic + text), (b) weekly "Open this week in <place>" → a carousel of 4–6 open Houses, (c) a House
// that ended with approved House Memories → "House Story ready". Only the status and an edited text are stored (AdminData.postDrafts);
// everything else is derived each time. The captions are English (they go out publicly), the graphics in lib/postGraphics.ts.
import type { HouseMemory, Stay } from "@/lib/types";
import { housePhotos, openSpots } from "@/lib/utils";

export type PostDraftKind = "newHouse" | "weekly" | "story";
export type PostDraftStatus = "draft" | "approved" | "scheduled" | "posted";
export const POST_DRAFT_STATUSES: readonly PostDraftStatus[] = ["draft", "approved", "scheduled", "posted"];

/** A new House counts as new for this many days; the weekly carousel needs at least 4 open Houses in one place, shows at most 6. */
export const POST_DRAFT_RULES = { newHouseDays: 14, carouselMin: 4, carouselMax: 6, storyMinApproved: 3, storyRecentDays: 60 } as const;

/** One slide of a draft's graphic: photo, title, a line under it. */
export interface PostSlide {
  photo?: string;
  title: string;
  line: string;
}

export interface PostDraft {
  /** Stable key: "house:<id>", "week:<monday>:<place>", "story:<id>" */
  key: string;
  kind: PostDraftKind;
  title: string;
  /** The generated caption (an edited one is stored and wins) */
  caption: string;
  slides: PostSlide[];
  /** When it became a draft (sorting, newest first) */
  at: string;
  houseIds: string[];
}

const DAY = 86_400_000;
const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" });
const shortDates = (s: Stay) => {
  const f = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${f(s.startDate)} – ${f(s.endDate)}`;
};
const place = (s: Stay) => s.city || s.region || "";
const isReal = (s: Stay) => !s.isExample && s.status !== "draft" && s.status !== "draft_unclaimed";
const isOpen = (s: Stay, today: string) => isReal(s) && s.status === "published" && s.acceptingRequests && s.startDate >= today && openSpots(s) > 0;
const tags = (s: Stay) => `#simpulo #coliving #${place(s).toLowerCase().replace(/[^a-z]/g, "")}`;
const mondayOf = (today: string) => {
  const d = new Date(`${today}T00:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
};

export function postDraftsOf(stays: readonly Stay[], approvedMemories: readonly HouseMemory[], now: number): PostDraft[] {
  const today = new Date(now).toISOString().slice(0, 10);
  const out: PostDraft[] = [];

  // (a) A new House: one post.
  for (const s of stays) {
    if (!isOpen(s, today) || now - Date.parse(s.createdAt) > POST_DRAFT_RULES.newHouseDays * DAY) continue;
    const spots = openSpots(s);
    out.push({
      key: `house:${s.id}`,
      kind: "newHouse",
      title: s.title,
      caption: `New House in ${place(s)}: ${s.title}.\n${shortDates(s)} · ${spots} ${spots === 1 ? "spot" : "spots"} left.\nFind your people – link in bio.\n\n${tags(s)}`,
      slides: [{ photo: housePhotos(s)[0], title: s.title, line: `${place(s)} · ${month(s.startDate)} · ${spots} of ${s.spotsTotal} spots left` }],
      at: s.createdAt,
      houseIds: [s.id],
    });
  }

  // (b) Weekly: "Open this week in <place>" – the places with enough open Houses, soonest first.
  const monday = mondayOf(today);
  const byPlace = new Map<string, Stay[]>();
  for (const s of stays) if (isOpen(s, today) && place(s)) byPlace.set(place(s), [...(byPlace.get(place(s)) ?? []), s]);
  for (const [name, list] of byPlace) {
    if (list.length < POST_DRAFT_RULES.carouselMin) continue;
    const picked = list.toSorted((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, POST_DRAFT_RULES.carouselMax);
    out.push({
      key: `week:${monday}:${name}`,
      kind: "weekly",
      title: `Open this week in ${name}`,
      caption: `Open this week in ${name} – ${picked.length} Houses looking for their crew.\n${picked.map((s) => `• ${s.title} · ${shortDates(s)}`).join("\n")}\n\nLink in bio.\n#simpulo #coliving #${name.toLowerCase().replace(/[^a-z]/g, "")}`,
      slides: [{ title: `Open this week in ${name}`, line: `${picked.length} Houses · swipe →`, photo: housePhotos(picked[0])[0] }, ...picked.map((s) => ({ photo: housePhotos(s)[0], title: s.title, line: `${shortDates(s)} · ${openSpots(s)} of ${s.spotsTotal} spots left` }))],
      at: `${monday}T08:00:00Z`,
      houseIds: picked.map((s) => s.id),
    });
  }

  // (c) A House that ended with approved House Memories: "House Story ready".
  const byHouse = new Map<string, HouseMemory[]>();
  for (const m of approvedMemories) byHouse.set(m.houseId, [...(byHouse.get(m.houseId) ?? []), m]);
  for (const s of stays) {
    const mem = byHouse.get(s.id) ?? [];
    if (!isReal(s) || s.endDate >= today || now - Date.parse(`${s.endDate}T00:00:00Z`) > POST_DRAFT_RULES.storyRecentDays * DAY || mem.length < POST_DRAFT_RULES.storyMinApproved) continue;
    out.push({
      key: `story:${s.id}`,
      kind: "story",
      title: `House Story ready: ${s.title}`,
      caption: `${s.title} – ${month(s.startDate)} in ${place(s)}. Strangers on day one, a crew by the end.\nOpen the next one – link in bio.\n\n${tags(s)}`,
      slides: mem.slice(0, 6).map((m, i) => ({ photo: m.src, title: i === 0 ? s.title : "", line: i === 0 ? `${place(s)} · ${month(s.startDate)}` : "" })),
      at: `${s.endDate}T18:00:00Z`,
      houseIds: [s.id],
    });
  }
  return out.toSorted((a, b) => b.at.localeCompare(a.at));
}
