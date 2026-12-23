// Explore filters: OR within one filter, AND across filters – Lisbon AND Feb 2027 AND English AND (Fitness OR Surf). The whole state
// lives in the URL (?place=lisbon&month=2027-02&lang=en&vibe=fitness,surf&budget=200-900&sort=newest), so a filtered Explore can be
// shared and survives a reload.
import { CREW_MIXES, crewMixOf, type CrewMix } from "@/lib/crewMix";
import { SUB_THEMES } from "@/config/themes";
import { FILMING, type Filming } from "@/lib/creator";
import { isActivity, isPeople, taxaOf, type HouseVibeKey, type TaxonKey } from "@/lib/data/taxonomy";
import { subThemeOf } from "@/lib/themes";
import { stayMonths, withGuestFee } from "@/lib/fees";
import { DEFAULT_DEPTH, DEPTHS, type Depth } from "@/config/depth";
import { placeById, placeByName } from "./data/places";
import { runsIn, stayInPlace } from "./savedSearches";
import { convertApprox } from "./rates";
import type { Stay, Vibe } from "./types";
import { openSpots } from "./utils";
import { LIFESTYLES, type Lifestyle } from "@/config/house-model";
import { houseTypeOf, lifestyleOf } from "./houseModel";

/** soonest: start date · price: lowest per person first (≈ EUR; no price yet: last) · newest: just opened */
// "For you" first and the default (lib/ranking.ts rankForYou – never Simpulo's fee or revenue).
export type SortKey = "forYou" | "soonest" | "price" | "newest";
export const SORT_KEYS: readonly SortKey[] = ["forYou", "soonest", "price", "newest"];

/** A House's length: weekend ≤ 5 nights · weeks 6–17 nights ("1–2 weeks") · long 18+ nights ("3+ weeks"). */
export type LengthKey = "weekend" | "weeks" | "long" | "week" | "month";
export const LENGTH_KEYS: readonly LengthKey[] = ["weekend", "weeks", "long"];
/** The search's "When" (CLAUDE.md "Explore – Houses | Places"): Short trip ≤ 1 week (7 nights) · 1 month (21–45 nights). */
export const SEARCH_LENGTH_KEYS: readonly LengthKey[] = ["week", "month"];
const ALL_LENGTH_KEYS: readonly LengthKey[] = [...LENGTH_KEYS, ...SEARCH_LENGTH_KEYS];
/** Crew House (the host earns nothing) or Hosted House (the host offers something) – lib/houseModel.ts houseTypeOf. */
export type HouseTypeKey = "crew" | "hosted";
export const HOUSE_TYPE_KEYS: readonly HouseTypeKey[] = ["crew", "hosted"];
/** The ⚙ panel's "Stay" (CLAUDE.md "Filter Houses"): 1 month (21–45 nights) · 2–3 months (46–100) · 3+ months (over 100). */
export type DurationKey = "1m" | "2-3m" | "3m+";
export const DURATION_KEYS: readonly DurationKey[] = ["1m", "2-3m", "3m+"];
/** "Work setup", read from the House's own line (Stay.workSetup): fast Wi-Fi · a desk in the room · coworking nearby. */
export type WorkKey = "wifi" | "desk" | "cowork";
export const WORK_KEYS: readonly WorkKey[] = ["wifi", "desk", "cowork"];
/** "Crew": at least 1 / 3 free spots · just opened (only the host inside, as the cards' label). */
export type FreeKey = "1" | "3" | "new";
export const FREE_KEYS: readonly FreeKey[] = ["1", "3", "new"];
/** Open spots at least this many. */
export type SpotsMin = 1 | 2 | 3;
/** 2: "With a friend" in the search panel (CLAUDE.md "Search-Panel und Filter-Pop-up"). */
export const SPOTS_MINS: readonly SpotsMin[] = [1, 2, 3];

/** The crew's size (spotsTotal, the host included): up to 4 · 5–6 · 7–10 · 10 and more. */
export type CrewSizeKey = "3-4" | "5-6" | "7-10" | "10+";
export const CREW_SIZE_KEYS: readonly CrewSizeKey[] = ["3-4", "5-6", "7-10", "10+"];
export type WhoKey = "mixed" | "women";
export const WHO_KEYS: readonly WhoKey[] = ["mixed", "women"];
export type AgeKey = "18-25" | "25-35" | "35+";
export const AGE_KEYS: readonly AgeKey[] = ["18-25", "25-35", "35+"];
/** booked: the place is locked · together: still decided with the crew */
export type AccommodationKey = "booked" | "together";
export const ACCOMMODATION_KEYS: readonly AccommodationKey[] = ["booked", "together"];

/** included: a host experience comes with it · none: the stay alone */
export type HostExperienceKey = "included" | "none";
export const HOST_EXPERIENCE_KEYS: readonly HostExperienceKey[] = ["included", "none"];

/** The social depth (config/depth.ts) – a filter only while the depth choice is on (useExploreFilters drops it otherwise). */
export const DEPTH_KEYS: readonly Depth[] = DEPTHS;

export interface ExploreFilters {
  /** The three layers (CLAUDE.md "Themes in drei Ebenen"): people + activities (?t=, OR) and the House vibe (?hv=) */
  taxa: TaxonKey[];
  houseVibe: HouseVibeKey | null;
  /** Filming in the House (?film=, OR): none · some · stream (CLAUDE.md "Creator-Unterschritte"); a House without an answer counts as none */
  filming: Filming[];
  vibes: Vibe[];
  /** Where? A place's id (data/places): Houses within 50km of a city, inside a region or country */
  place: string | null;
  /** When? One month, YYYY-MM: Houses that run in it */
  month: string | null;
  /** When? Several months, YYYY-MM (?months=, the search panel's month grid): Houses that run in any of them */
  months: string[];
  /** ISO 639-1 ("en") */
  languages: string[];
  /** Per person in EUR (≈ for Houses priced in other currencies) */
  budget: { min: number; max: number } | null;
  /** How long the House runs – one or more ([] = any length) */
  lengths: LengthKey[];
  /** At least this many open spots (null: any) */
  spots: SpotsMin | null;
  /** One or more ([] = any size) */
  crewSizes: CrewSizeKey[];
  who: WhoKey | null;
  age: AgeKey | null;
  accommodation: AccommodationKey | null;
  hostExperience: HostExperienceKey | null;
  /** Only Houses whose host is verified */
  verifiedOnly: boolean;
  /** The House model's lifestyles – one or more ([] = any) */
  lifestyles: Lifestyle[];
  /** Only Hosted Houses: the host offers something */
  hostOffers: boolean;
  /** Easy · Balanced · Deep (a House without one is Balanced) */
  depth: Depth | null;
  /** A sub theme (config/themes.ts SUB_THEMES id) – the header's Themes menu; Houses sorted under it by lib/themes.ts subThemeOf */
  sub: string | null;
  /** The search field's free text (?q=) – title, place, theme, host, month; a typed place name becomes `place` instead */
  text: string | null;
  /** One host's Houses (?host=, a user id) – picked from the search's suggestions */
  host: string | null;
  /** Crew House or Hosted House (?type=) – one or both */
  houseTypes: HouseTypeKey[];
  /** Where – the region (the House's city: Bali, Chiang Mai …), one or more (?region=) */
  regions: string[];
  /** When – a range of months YYYY-MM (?when=2027-01_2027-03): Houses whose dates overlap it */
  when: { from: string; to: string } | null;
  /** Stay – how long (?dur=) */
  durations: DurationKey[];
  /** Work setup (?work=) */
  work: WorkKey[];
  /** Starting soon (?soon=YYYY-MM-DD_YYYY-MM-DD) – the search panel's "Starting soon": Houses that start in these days (CLAUDE.md "Such-Panel") */
  soon: { from: string; to: string } | null;
  /** Crew – free spots or just opened (?free=) */
  free: FreeKey[];
  /** Only Houses with someone from Your people inside (?friends=1) – who's inside comes from the caller (matchesFilters' `friendHouses`) */
  friendsInside: boolean;
  /** Only Content houses – Houses that film or stream (?content=1, CLAUDE.md "Content house") */
  contentOnly: boolean;
  /** Crew mix (CLAUDE.md "Crew-Mix als Host-Einstellung", ?mix=women,men,balanced): OR within */
  mixes: CrewMix[];
  /** Only the Houses you saved (?saved=1, the ♡ beside the header's search) – which ones comes from the caller (matchesFilters' `savedHouses`) */
  savedOnly: boolean;
  /** A row's "See all" (?shelf=, CLAUDE.md "Explore nur aus Reihen"): the results page under the row's name – "all" every House and idea,
   *  "ideas" the ideas only; the row's own filter comes as the usual parameters beside it. */
  shelf: string | null;
  sort: SortKey;
}

export const EMPTY_FILTERS: ExploreFilters = { taxa: [], houseVibe: null, filming: [], vibes: [], place: null, month: null, months: [], languages: [], budget: null, lengths: [], spots: null, crewSizes: [], who: null, age: null, accommodation: null, hostExperience: null, verifiedOnly: false, lifestyles: [], hostOffers: false, depth: null, sub: null, text: null, host: null, houseTypes: [], regions: [], when: null, durations: [], work: [], soon: null, free: [], friendsInside: false, contentOnly: false, mixes: [], savedOnly: false, shelf: null, sort: "forYou" };

/** "Bali, Indonesia" → "Indonesia" */
/** A House's country: its location's country (the region's last part only as a fallback – "Bali" alone named an island, not a country:
 *  one place counted as "2 countries"). */
export const countryOf = (stay: Pick<Stay, "region"> & { location?: Pick<Stay["location"], "country"> }) => stay.location?.country || (stay.region.split(",").at(-1)?.trim() ?? stay.region);

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const list = (value: string | null) => (value ? value.split(",").map((v) => v.trim()).filter(Boolean) : []);

export function parseFilters(params: URLSearchParams, knownVibes: readonly string[]): ExploreFilters {
  const [min, max] = (params.get("budget") ?? "").split("-").map(Number);
  const hv = params.get("hv");
  return {
    taxa: list(params.get("t")).filter((k): k is TaxonKey => isPeople(k) || isActivity(k)),
    houseVibe: hv === "own" || hv === "balanced" || hv === "together" ? hv : null,
    filming: list(params.get("film")).filter((f): f is Filming => (FILMING as readonly string[]).includes(f)),
    vibes: list(params.get("vibe") ?? params.get("category")).filter((v): v is Vibe => knownVibes.includes(v)),
    // ?q= – a place typed somewhere else (the WebSite SearchAction of Google and AI search): its place.
    place: placeById(params.get("place"))?.id ?? placeByName(params.get("q"))?.id ?? null,
    // An older link can hold several: the first counts.
    month: list(params.get("month")).find((m) => MONTH.test(m)) ?? null,
    months: list(params.get("months")).filter((m) => MONTH.test(m)),
    languages: list(params.get("lang")).map((l) => l.toLowerCase()),
    budget: Number.isFinite(min) && Number.isFinite(max) && max >= min && max > 0 ? { min, max } : null,
    lengths: ALL_LENGTH_KEYS.filter((key) => list(params.get("len")).includes(key)),
    spots: SPOTS_MINS.find((n) => String(n) === params.get("spots")) ?? null,
    crewSizes: CREW_SIZE_KEYS.filter((key) => list(params.get("crew")).includes(key)),
    who: WHO_KEYS.find((key) => key === params.get("who")) ?? null,
    age: AGE_KEYS.find((key) => key === params.get("age")) ?? null,
    accommodation: ACCOMMODATION_KEYS.find((key) => key === params.get("stay")) ?? null,
    hostExperience: HOST_EXPERIENCE_KEYS.find((key) => key === params.get("xp")) ?? null,
    verifiedOnly: params.get("verified") === "1",
    lifestyles: LIFESTYLES.filter((key) => list(params.get("life")).includes(key)),
    hostOffers: params.get("offers") === "1",
    depth: DEPTH_KEYS.find((key) => key === params.get("depth")) ?? null,
    sub: SUB_THEMES.find((x) => x.id === params.get("sub") && x.status === "active")?.id ?? null,
    // ?q= is a place when it names one (above), else the search's free text.
    text: !placeByName(params.get("q")) && params.get("q")?.trim() ? params.get("q")!.trim().slice(0, 80) : null,
    host: params.get("host")?.trim() || null,
    houseTypes: HOUSE_TYPE_KEYS.filter((key) => list(params.get("type")).includes(key)),
    regions: list(params.get("region")).slice(0, 12),
    when: (() => {
      const [from, to] = (params.get("when") ?? "").split("_");
      return from && MONTH.test(from) && (!to || MONTH.test(to)) ? { from, to: to && to >= from ? to : from } : null;
    })(),
    durations: DURATION_KEYS.filter((key) => list(params.get("dur")).includes(key)),
    work: WORK_KEYS.filter((key) => list(params.get("work")).includes(key)),
    free: FREE_KEYS.filter((key) => list(params.get("free")).includes(key)),
    soon: (() => {
      const [from, to] = (params.get("soon") ?? "").split("_");
      return from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && to >= from ? { from, to } : null;
    })(),
    friendsInside: params.get("friends") === "1",
    contentOnly: params.get("content") === "1",
    mixes: (params.get("mix") ?? "").split(",").filter((m): m is CrewMix => (CREW_MIXES as readonly string[]).includes(m) && m !== "open"),
    savedOnly: params.get("saved") === "1",
    shelf: params.get("shelf") || null,
    sort: SORT_KEYS.find((key) => key === params.get("sort")) ?? "forYou",
  };
}

/** The filters as a query string – on top of the URL's other parameters, which stay as they are. */
export function withFilters(params: URLSearchParams, filters: ExploreFilters): string {
  const next = new URLSearchParams(params);
  const set = (key: string, values: readonly string[]) => (values.length > 0 ? next.set(key, values.join(",")) : next.delete(key));
  set("place", filters.place ? [filters.place] : []);
  set("month", filters.month ? [filters.month] : []);
  set("months", filters.months);
  set("lang", filters.languages);
  set("vibe", filters.vibes);
  set("t", filters.taxa);
  set("hv", filters.houseVibe ? [filters.houseVibe] : []);
  set("film", filters.filming);
  set("budget", filters.budget ? [`${filters.budget.min}-${filters.budget.max}`] : []);
  set("len", filters.lengths);
  set("spots", filters.spots ? [String(filters.spots)] : []);
  set("crew", filters.crewSizes);
  set("who", filters.who ? [filters.who] : []);
  set("age", filters.age ? [filters.age] : []);
  set("stay", filters.accommodation ? [filters.accommodation] : []);
  set("xp", filters.hostExperience ? [filters.hostExperience] : []);
  set("verified", filters.verifiedOnly ? ["1"] : []);
  set("life", filters.lifestyles);
  set("offers", filters.hostOffers ? ["1"] : []);
  set("soon", filters.soon ? [`${filters.soon.from}_${filters.soon.to}`] : []);
  set("depth", filters.depth ? [filters.depth] : []);
  // A sub theme only beside its own top theme (another theme picked elsewhere drops it).
  const subParent = SUB_THEMES.find((x) => x.id === filters.sub)?.parent;
  set("sub", filters.sub && subParent && filters.vibes.includes(subParent) ? [filters.sub] : []);
  set("q", filters.text ? [filters.text] : []);
  set("host", filters.host ? [filters.host] : []);
  set("type", filters.houseTypes);
  set("region", filters.regions);
  set("when", filters.when ? [filters.when.from === filters.when.to ? filters.when.from : `${filters.when.from}_${filters.when.to}`] : []);
  set("dur", filters.durations);
  set("work", filters.work);
  set("free", filters.free);
  set("friends", filters.friendsInside ? ["1"] : []);
  set("content", filters.contentOnly ? ["1"] : []);
  set("mix", filters.mixes);
  set("saved", filters.savedOnly ? ["1"] : []);
  set("shelf", filters.shelf ? [filters.shelf] : []);
  set("sort", filters.sort === "forYou" ? [] : [filters.sort]);
  const query = next.toString();
  return query ? `?${query.replace(/%2C/g, ",")}` : "";
}

/** Selected values across all filters (sort isn't a filter). */
export function activeCount(filters: ExploreFilters): number {
  return (
    filters.vibes.length +
    filters.taxa.length +
    (filters.houseVibe ? 1 : 0) +
    filters.filming.length +
    (filters.place ? 1 : 0) +
    (filters.month ? 1 : 0) +
    (filters.months.length > 0 ? 1 : 0) +
    filters.languages.length +
    (filters.budget ? 1 : 0) +
    filters.lengths.length +
    (filters.spots ? 1 : 0) +
    filters.crewSizes.length +
    (filters.who ? 1 : 0) +
    (filters.age ? 1 : 0) +
    (filters.accommodation ? 1 : 0) +
    (filters.hostExperience ? 1 : 0) +
    (filters.verifiedOnly ? 1 : 0) +
    filters.lifestyles.length +
    (filters.hostOffers ? 1 : 0) +
    (filters.soon ? 1 : 0) +
    (filters.depth ? 1 : 0) +
    (filters.sub ? 1 : 0) +
    (filters.text ? 1 : 0) +
    (filters.host ? 1 : 0) +
    filters.houseTypes.length +
    filters.regions.length +
    (filters.when ? 1 : 0) +
    filters.durations.length +
    filters.work.length +
    filters.free.length +
    (filters.friendsInside ? 1 : 0) +
    (filters.contentOnly ? 1 : 0) +
    (filters.mixes.length > 0 ? 1 : 0) +
    (filters.savedOnly ? 1 : 0) +
    (filters.shelf ? 1 : 0)
  );
}

/** The filter panel's filters that are on – one each, however many values (not the category chips, not sort). */
export function panelFilterCount(filters: ExploreFilters): number {
  return [filters.place !== null, filters.month !== null, filters.months.length > 0, filters.lengths.length > 0, filters.budget !== null, filters.spots !== null, filters.languages.length > 0, filters.crewSizes.length > 0, filters.who !== null, filters.age !== null, filters.accommodation !== null, filters.hostExperience !== null, filters.verifiedOnly, filters.lifestyles.length > 0, filters.hostOffers, filters.soon !== null, filters.depth !== null, filters.houseTypes.length > 0, filters.regions.length > 0, filters.when !== null, filters.durations.length > 0, filters.work.length > 0, filters.free.length > 0].filter(Boolean).length;
}

const DAY_MS = 86_400_000;
/** Nights between a House's dates (null without both). */
export function nightsOf(stay: Pick<Stay, "startDate" | "endDate">): number | null {
  if (!stay.startDate || !stay.endDate) return null;
  return Math.round((Date.parse(stay.endDate) - Date.parse(stay.startDate)) / DAY_MS);
}

export function hasLength(stay: Pick<Stay, "startDate" | "endDate">, length: LengthKey): boolean {
  const nights = nightsOf(stay);
  if (nights === null) return false;
  if (length === "weekend") return nights <= 5;
  if (length === "weeks") return nights >= 6 && nights <= 17;
  if (length === "week") return nights <= 7;
  if (length === "month") return nights >= 21 && nights <= 45;
  return nights >= 18;
}

export { runsIn };

/** A House's price per person in EUR as a range (a fixed price is a range of one); null without a price. */
export function eurRange(stay: Pick<Stay, "pricePerPerson" | "budgetPerPerson" | "currency"> & Partial<Pick<Stay, "startDate" | "endDate">>): { min: number; max: number } | null {
  const toEur = (amount: number) => Math.round(convertApprox(amount, stay.currency, "EUR"));
  // Including the service fee – the same number the cards show (lib/fees.ts withGuestFee).
  const all = (n: number) => toEur(withGuestFee(n, stay.currency, stayMonths(stay)));
  if (stay.pricePerPerson) return { min: all(stay.pricePerPerson), max: all(stay.pricePerPerson) };
  if (stay.budgetPerPerson) return { min: all(stay.budgetPerPerson.min), max: all(stay.budgetPerPerson.max) };
  return null;
}

/** The region a House belongs to – its city ("Bali", "Chiang Mai"), the Where of the ⚙ panel. */
export const regionOfStay = (stay: Pick<Stay, "location" | "city">) => stay.location?.city ?? stay.city;

function hasDuration(stay: Pick<Stay, "startDate" | "endDate">, key: DurationKey): boolean {
  const nights = nightsOf(stay);
  if (nights === null) return false;
  if (key === "1m") return nights >= 21 && nights <= 45;
  if (key === "2-3m") return nights >= 46 && nights <= 100;
  return nights > 100;
}

function hasWork(stay: Pick<Stay, "workSetup">, key: WorkKey): boolean {
  const line = (stay.workSetup ?? "").toLowerCase();
  if (key === "wifi") return /(fast|fibre|fiber) wi-fi|wi-fi \d/.test(line);
  if (key === "desk") return line.includes("desk") && (line.includes("every room") || line.includes("in the room"));
  return line.includes("cowork");
}

function hasFree(stay: Stay, key: FreeKey): boolean {
  if (key === "new") return stay.spotsFilled === 1;
  return openSpots(stay) >= Number(key);
}

function hasCrewSize(stay: Pick<Stay, "spotsTotal">, size: CrewSizeKey): boolean {
  if (size === "3-4") return stay.spotsTotal <= 4;
  if (size === "5-6") return stay.spotsTotal === 5 || stay.spotsTotal === 6;
  if (size === "7-10") return stay.spotsTotal >= 7 && stay.spotsTotal <= 10;
  return stay.spotsTotal >= 10;
}

/** A House that names no ages is open to all of them. */
function hasAge(stay: Pick<Stay, "ageRange">, age: AgeKey): boolean {
  if (!stay.ageRange) return true;
  const { min, max } = stay.ageRange;
  if (age === "18-25") return min <= 25 && max >= 18;
  if (age === "25-35") return min <= 35 && max >= 25;
  return max >= 35;
}

type FilterKey = Exclude<keyof ExploreFilters, "sort">;

/** OR within a filter, AND across them. `except` leaves one filter out – for the counts next to its own options. `verifiedHosts`: who's verified, from the people. */
/** `friendHouses`: the Houses with someone from Your people inside (for "Friends inside"). */
export function matchesFilters(stay: Stay, filters: ExploreFilters, except?: FilterKey, verifiedHosts?: ReadonlySet<string>, friendHouses?: ReadonlySet<string>, savedHouses?: ReadonlySet<string>): boolean {
  // The layers (CLAUDE.md "Themes in drei Ebenen"): any picked person or activity (OR), the House vibe exact.
  if (except !== "taxa" && filters.taxa.length > 0 && !taxaOf(stay).some((k) => filters.taxa.includes(k))) return false;
  if (except !== "filming" && filters.filming.length > 0 && !filters.filming.includes(stay.filming ?? "none")) return false;
  if (except !== "houseVibe" && filters.houseVibe && (stay.houseVibe ?? "balanced") !== filters.houseVibe) return false;
  // Theme (CLAUDE.md "Filter Houses"): themes and lifestyles are one section – OR across both.
  const themed = filters.vibes.length > 0 || filters.lifestyles.length > 0;
  if (except !== "vibes" && except !== "lifestyles" && themed && !filters.vibes.includes(stay.vibe) && !filters.lifestyles.includes(lifestyleOf(stay))) return false;
  if (except === "lifestyles" && filters.vibes.length > 0 && !filters.vibes.includes(stay.vibe)) return false;
  if (except === "vibes" && filters.lifestyles.length > 0 && !filters.lifestyles.includes(lifestyleOf(stay))) return false;
  if (except !== "place" && filters.place) {
    const place = placeById(filters.place);
    if (place && !stayInPlace(stay, place)) return false;
  }
  // An idea for "any month" (CLAUDE.md "Suggestions sichtbar machen") fits every month.
  const anyMonth = Boolean(stay.isExample && stay.datesOpen);
  if (except !== "month" && filters.month && !anyMonth && !runsIn(stay, filters.month)) return false;
  if (except !== "month" && filters.months.length > 0 && !anyMonth && !filters.months.some((m) => runsIn(stay, m))) return false;
  if (except !== "languages" && filters.languages.length > 0 && ![stay.language, ...(stay.languages ?? [])].some((code) => filters.languages.includes(code))) return false;
  if (except !== "budget" && filters.budget) {
    const range = eurRange(stay);
    if (!range || range.max < filters.budget.min || range.min > filters.budget.max) return false;
  }
  if (except !== "lengths" && filters.lengths.length > 0 && !filters.lengths.some((length) => hasLength(stay, length))) return false;
  if (except !== "spots" && filters.spots && openSpots(stay) < filters.spots) return false;
  if (except !== "crewSizes" && filters.crewSizes.length > 0 && !filters.crewSizes.some((size) => hasCrewSize(stay, size))) return false;
  // A House that doesn't say otherwise is mixed.
  if (except !== "who" && filters.who && (stay.who ?? "mixed") !== filters.who) return false;
  if (except !== "age" && filters.age && !hasAge(stay, filters.age)) return false;
  if (except !== "accommodation" && filters.accommodation && (stay.accommodationStatus === "locked") !== (filters.accommodation === "booked")) return false;
  if (except !== "hostExperience" && filters.hostExperience && Boolean(stay.hostFeePerPerson) !== (filters.hostExperience === "included")) return false;
  if (except !== "verifiedOnly" && filters.verifiedOnly && verifiedHosts && !verifiedHosts.has(stay.hostId)) return false;
  if (except !== "hostOffers" && filters.hostOffers && houseTypeOf(stay) !== "hosted") return false;
  if (except !== "soon" && filters.soon && !(stay.startDate && stay.startDate >= filters.soon.from && stay.startDate <= filters.soon.to)) return false;
  if (except !== "depth" && filters.depth && (stay.depth ?? DEFAULT_DEPTH) !== filters.depth) return false;
  if (except !== "host" && filters.host && stay.hostId !== filters.host) return false;
  if (except !== "friendsInside" && filters.friendsInside && friendHouses && !friendHouses.has(stay.id)) return false;
  if (filters.contentOnly && !stay.contentHouse) return false;
  if (filters.mixes.length > 0 && !filters.mixes.includes(crewMixOf(stay))) return false;
  if (except !== "savedOnly" && filters.savedOnly && !savedHouses?.has(stay.id)) return false;
  if (except !== "houseTypes" && filters.houseTypes.length > 0 && !filters.houseTypes.includes(houseTypeOf(stay))) return false;
  if (except !== "regions" && filters.regions.length > 0 && !filters.regions.includes(regionOfStay(stay))) return false;
  // When: the House's dates overlap the months (first day of `from` … last day of `to`).
  if (except !== "when" && filters.when && !anyMonth && !(stay.startDate && stay.endDate && stay.startDate <= `${filters.when.to}-31` && stay.endDate >= `${filters.when.from}-01`)) return false;
  if (except !== "durations" && filters.durations.length > 0 && !filters.durations.some((d) => hasDuration(stay, d))) return false;
  if (except !== "work" && filters.work.length > 0 && !filters.work.some((w) => hasWork(stay, w))) return false;
  if (except !== "free" && filters.free.length > 0 && !filters.free.some((f) => hasFree(stay, f))) return false;
  if (except !== "sub" && filters.sub && filters.vibes.includes(SUB_THEMES.find((x) => x.id === filters.sub)?.parent as never) && subThemeOf(stay)?.id !== filters.sub) return false;
  return true;
}
