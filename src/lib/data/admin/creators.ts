// Admin › Marketing › Creators (CLAUDE.md "Marketing › Creators"): one record per person, several platforms possible. Only public facts – the
// channels' handles (links are built from them), never private contact details. Pure: no clock, no store. Firestore later `creators/{id}`
// (admins only). The mock: 20 made-up creators over the platforms and sizes – only dev/demo (lib/admin/creatorsStore.ts).
import { CREATOR_FORMATS, CREATOR_SIZES, type CreatorFormat, type CreatorSize } from "@/lib/creator";
import type { Stay } from "@/lib/types";

export const CREATOR_PLATFORMS = ["kick", "twitch", "youtube", "instagram", "tiktok"] as const;
export type CreatorPlatform = (typeof CREATOR_PLATFORMS)[number];

export const CREATOR_STATUSES = ["found", "contacted", "interested", "inHouse", "declined"] as const;
export type CreatorStatus = (typeof CREATOR_STATUSES)[number];
/** The pipeline's columns (declined stands beside them, not in the run). */
export const PIPELINE_COLUMNS = ["found", "contacted", "interested", "inHouse"] as const satisfies readonly CreatorStatus[];

export { CREATOR_FORMATS, CREATOR_SIZES };
export type { CreatorFormat, CreatorSize };

export interface CreatorTrip {
  place: string;
  /** "YYYY-MM" */
  month: string;
}

export interface Creator {
  id: string;
  name: string;
  handles: Partial<Record<CreatorPlatform, string>>;
  sizeTier: CreatorSize;
  formats: CreatorFormat[];
  basedIn?: string;
  plannedTrips?: CreatorTrip[];
  status: CreatorStatus;
  houseId?: string;
  notes?: string;
  /** The ?src= of their links (Wachstum counts it) */
  src: string;
}

/** A channel's public page from its handle. */
export function channelUrl(platform: CreatorPlatform, handle: string): string {
  const h = handle.replace(/^@/, "");
  switch (platform) {
    case "kick":
      return `https://kick.com/${h}`;
    case "twitch":
      return `https://www.twitch.tv/${h}`;
    case "youtube":
      return `https://www.youtube.com/@${h}`;
    case "instagram":
      return `https://www.instagram.com/${h}`;
    case "tiktok":
      return `https://www.tiktok.com/@${h}`;
  }
}

export const onPlatform = (c: Creator, p: CreatorPlatform) => Boolean(c.handles[p]);

/** The format brief per platform – the defaults (German, admin only; editable in the view, stored with the creators' mock state). */
export const DEFAULT_BRIEFS: Record<CreatorPlatform, string> = {
  kick: "Live & IRL. Upload-Speed zählt (stabil ≥ 20 Mbit/s hoch). Filming im House erlaubt – am besten ein Stream House.",
  twitch: "Live & IRL. Upload-Speed zählt (stabil ≥ 20 Mbit/s hoch). Filming im House erlaubt – am besten ein Stream House.",
  youtube: "Video & Vlog. Ein ruhiger Raum zum Schneiden und Sprechen, gutes Licht, Tage mit Geschichte.",
  instagram: "Short-form & Foto. Fotogene Orte, Licht zur goldenen Stunde, Momente mit der Crew.",
  tiktok: "Short-form & Foto. Fotogene Orte, schnelle Formate, Momente mit der Crew.",
};

/** The House a planned trip fits: same place (city, region or the House's short place) and the month inside the House's dates. */
export function tripFits(trip: CreatorTrip, stay: Stay): boolean {
  const place = trip.place.toLowerCase();
  const names = [stay.location.city, stay.location.area, stay.city].filter(Boolean).map((n) => String(n).toLowerCase());
  if (!names.some((n) => n.includes(place) || place.includes(n))) return false;
  const from = stay.startDate.slice(0, 7);
  const to = stay.endDate.slice(0, 7);
  return trip.month >= from && trip.month <= to;
}

/** Every House or idea a creator's planned trips fit (open ones, not over). */
export function fitsFor(c: Creator, stays: readonly Stay[], today: string): { trip: CreatorTrip; stay: Stay }[] {
  const out: { trip: CreatorTrip; stay: Stay }[] = [];
  for (const trip of c.plannedTrips ?? []) {
    const stay = stays.find((s) => s.endDate >= today && tripFits(trip, s));
    if (stay) out.push({ trip, stay });
  }
  return out;
}

/** A small stable hash (the mock's visits). */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}
const SIZE_WEIGHT: Record<CreatorSize, number> = { "<1k": 0.6, "1-10k": 2, "10-100k": 6, "100k+": 14 };
const STATUS_WEIGHT: Record<CreatorStatus, number> = { found: 0, contacted: 0.2, interested: 1, inHouse: 2.2, declined: 0.1 };

/** ⚠ MOCK: visits over ?src={creator.src} on one day ("YYYY-MM-DD") – deterministic, by size and status. Later the growth events. */
export function mockVisits(c: Creator, dayIso: string): number {
  const base = SIZE_WEIGHT[c.sizeTier] * STATUS_WEIGHT[c.status];
  if (base === 0) return 0;
  return Math.round(base * (0.4 + hash(`${c.id}:${dayIso}`) * 1.2));
}

// ⚠ MOCK – made-up people and handles (no real accounts).
export const MOCK_CREATORS: readonly Creator[] = [
  { id: "cr1", name: "Mika Torres", handles: { kick: "mikairl", tiktok: "mikairl" }, sizeTier: "10-100k", formats: ["irl", "short"], basedIn: "Bangkok", plannedTrips: [{ place: "Bangkok", month: "2027-01" }], status: "interested", src: "cr-mika" },
  { id: "cr2", name: "Jonas Brandt", handles: { twitch: "jonasoutside", youtube: "jonasoutside" }, sizeTier: "1-10k", formats: ["irl", "video"], basedIn: "Berlin", plannedTrips: [{ place: "Lisbon", month: "2027-03" }], status: "contacted", src: "cr-jonas" },
  { id: "cr3", name: "Ana Ribeiro", handles: { instagram: "ana.moves", tiktok: "anamoves" }, sizeTier: "10-100k", formats: ["short", "photo"], basedIn: "Lisbon", plannedTrips: [{ place: "Canggu", month: "2027-02" }], status: "inHouse", houseId: "s2", src: "cr-ana" },
  { id: "cr4", name: "Leo Park", handles: { youtube: "leoparkvlogs" }, sizeTier: "100k+", formats: ["video"], basedIn: "Seoul", plannedTrips: [{ place: "Chiang Mai", month: "2027-05" }], status: "found", src: "cr-leo" },
  { id: "cr5", name: "Sasha Novak", handles: { kick: "sashalive" }, sizeTier: "1-10k", formats: ["irl"], basedIn: "Prague", status: "found", src: "cr-sasha" },
  { id: "cr6", name: "Priya Rao", handles: { instagram: "priya.slowtravel" }, sizeTier: "1-10k", formats: ["photo", "short"], basedIn: "Ubud", plannedTrips: [{ place: "Ubud", month: "2027-02" }], status: "interested", src: "cr-priya" },
  { id: "cr7", name: "Tom Hale", handles: { twitch: "tomhale", kick: "tomhale" }, sizeTier: "10-100k", formats: ["irl"], basedIn: "London", plannedTrips: [{ place: "Bangkok", month: "2026-12" }], status: "inHouse", houseId: "s22", src: "cr-tomh" },
  { id: "cr8", name: "Nora Lind", handles: { youtube: "noralind", instagram: "noralind" }, sizeTier: "10-100k", formats: ["video", "photo"], basedIn: "Stockholm", plannedTrips: [{ place: "Lisbon", month: "2027-04" }], status: "contacted", src: "cr-nora" },
  { id: "cr9", name: "Kai Moreno", handles: { tiktok: "kaimoreno" }, sizeTier: "100k+", formats: ["short"], basedIn: "Mexico City", status: "declined", notes: "Gerade kein Reisefenster – im Frühling noch einmal fragen.", src: "cr-kai" },
  { id: "cr10", name: "Elif Yilmaz", handles: { instagram: "elif.eats", tiktok: "elifeats" }, sizeTier: "1-10k", formats: ["short", "photo"], basedIn: "Istanbul", plannedTrips: [{ place: "Canggu", month: "2027-03" }], status: "found", src: "cr-elif" },
  { id: "cr11", name: "Ben Carter", handles: { youtube: "benbuilds" }, sizeTier: "1-10k", formats: ["video", "podcast"], basedIn: "Austin", status: "contacted", src: "cr-ben" },
  { id: "cr12", name: "Yuki Sato", handles: { twitch: "yukigoesout" }, sizeTier: "<1k", formats: ["irl"], basedIn: "Osaka", plannedTrips: [{ place: "Bangkok", month: "2027-02" }], status: "found", src: "cr-yuki" },
  { id: "cr13", name: "Marta Ruiz", handles: { instagram: "marta.surfs" }, sizeTier: "10-100k", formats: ["photo", "short"], basedIn: "Ericeira", plannedTrips: [{ place: "Uluwatu", month: "2027-04" }], status: "interested", src: "cr-marta" },
  { id: "cr14", name: "Dev Patel", handles: { youtube: "devnomad", tiktok: "devnomad" }, sizeTier: "10-100k", formats: ["video", "short"], basedIn: "Dubai", status: "found", src: "cr-dev" },
  { id: "cr15", name: "Lena Vogt", handles: { kick: "lenavogt" }, sizeTier: "<1k", formats: ["irl", "podcast"], basedIn: "Vienna", plannedTrips: [{ place: "Lisbon", month: "2027-03" }], status: "contacted", src: "cr-lena" },
  { id: "cr16", name: "Rafa Costa", handles: { tiktok: "rafacosta" }, sizeTier: "1-10k", formats: ["short"], basedIn: "São Paulo", plannedTrips: [{ place: "Medellín", month: "2027-05" }], status: "found", src: "cr-rafa" },
  { id: "cr17", name: "Ines Moreau", handles: { youtube: "inesmoreau", instagram: "inesmoreau" }, sizeTier: "100k+", formats: ["video", "photo"], basedIn: "Paris", status: "contacted", src: "cr-ines" },
  { id: "cr18", name: "Omar Haddad", handles: { twitch: "omarirl", tiktok: "omarirl" }, sizeTier: "1-10k", formats: ["irl", "short"], basedIn: "Amman", plannedTrips: [{ place: "Chiang Mai", month: "2027-01" }], status: "interested", src: "cr-omar" },
  { id: "cr19", name: "Zoe Clarke", handles: { instagram: "zoe.wfh" }, sizeTier: "<1k", formats: ["photo"], basedIn: "Bristol", status: "found", src: "cr-zoe" },
  { id: "cr20", name: "Hugo Laurent", handles: { kick: "hugolive", youtube: "hugolive" }, sizeTier: "100k+", formats: ["irl", "video"], basedIn: "Lyon", plannedTrips: [{ place: "Lisbon", month: "2027-02" }], status: "declined", src: "cr-hugo" },
];
