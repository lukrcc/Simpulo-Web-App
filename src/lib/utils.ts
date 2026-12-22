import { guestFee, stayMonths, withGuestFee } from "./fees";
import { CURRENCY_CODES } from "./currency";
import { VIBES } from "./catalog";
import { getHouseCover } from "./covers/getHouseCover";
import type { Currency, Stay, TypicalDayStop, User } from "./types";

const DAY_MS = 86_400_000;

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

function toUtc(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function nightsBetween(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 0;
  return Math.max(0, Math.round((toUtc(endDate) - toUtc(startDate)) / DAY_MS));
}

/** "Bali, Indonesia" → "Bali"; "Portugal" → "Portugal". */
export function regionShort(stay: Pick<Stay, "region">): string {
  return stay.region.split(",")[0]?.trim() || stay.region;
}

/** Hosts may leave the city open ("we'll decide together") – then only the region is known. */
export function isCityOpen(stay: Pick<Stay, "city">): boolean {
  return !stay.city.trim();
}

/** Map target: exact coordinates when known, else a text search – the whole region while the city is open. */
export function mapQuery(stay: Pick<Stay, "lat" | "lng" | "city" | "region">): { query: string; zoom: number } {
  if (isCityOpen(stay)) return { query: encodeURIComponent(stay.region), zoom: 6 };
  if (stay.lat || stay.lng) return { query: `${stay.lat},${stay.lng}`, zoom: 13 };
  return { query: encodeURIComponent(`${stay.city}, ${stay.region}`), zoom: 12 };
}

export function stayNights(stay: Pick<Stay, "startDate" | "endDate">): number {
  return nightsBetween(stay.startDate, stay.endDate);
}

/** Spots anyone can still request: not taken, and not held by an invite that's waiting for an answer. */
export function openSpots(stay: Pick<Stay, "spotsTotal" | "spotsFilled" | "spotsInvited" | "spotsReserved" | "spotsOffered">): number {
  return Math.max(0, stay.spotsTotal - stay.spotsFilled - (stay.spotsInvited ?? 0) - (stay.spotsReserved ?? 0) - (stay.spotsOffered ?? 0));
}

export function googleMapsUrl(stay: Pick<Stay, "lat" | "lng" | "city" | "region">): string {
  // Stays created in the app have no coordinates yet (0,0) – mapQuery falls back to a text search.
  return `https://www.google.com/maps/search/?api=1&query=${mapQuery(stay).query}`;
}

const URL_PATTERN = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g;

/** All http(s) links in a text, in order. */
export function findUrls(text: string): string[] {
  return text.match(URL_PATTERN) ?? [];
}

/** Splits a text into plain parts and links, for rendering links inline. */
export function splitLinks(text: string): Array<{ text: string; url?: string }> {
  const parts: Array<{ text: string; url?: string }> = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: match[0], url: match[0] });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** First sentence of a text, e.g. a one-line hook from a longer paragraph. */
export function firstSentence(text: string): string {
  const match = text.trim().match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0] : text.trim();
}

/** "with Mara" – the host's first name. */
export function firstName(user: Pick<User, "name">): string {
  return user.name.split(" ")[0];
}

type PricedStay = Pick<Stay, "accommodationStatus" | "pricePerPerson" | "budgetPerPerson" | "currency"> & Partial<Pick<Stay, "startDate" | "endDate">>;

export type StayPrice =
  /** amount: the total per person including the service fee; share: the rent share alone; fee: the service fee */
  | { kind: "price"; amount: number; share: number; fee: number }
  | { kind: "budget"; min: number; max: number }
  | { kind: "tbd" };

/**
 * A fixed price only exists once the place is locked; before that there's at most a rough budget. Always what a guest pays per person
 * including the service fee (lib/fees.ts withGuestFee) – the host fee is shown apart.
 */
export function stayPrice(stay: PricedStay): StayPrice {
  if (stay.accommodationStatus === "locked" && stay.pricePerPerson) {
    const fee = guestFee(stay.pricePerPerson, stay.currency, stayMonths(stay));
    return { kind: "price", amount: stay.pricePerPerson + fee, share: stay.pricePerPerson, fee };
  }
  if (stay.budgetPerPerson) return { kind: "budget", min: withGuestFee(stay.budgetPerPerson.min, stay.currency, stayMonths(stay)), max: withGuestFee(stay.budgetPerPerson.max, stay.currency, stayMonths(stay)) };
  return { kind: "tbd" };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export { VIBES };

/**
 * A House's photos, cover first (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): the cover comes from getHouseCover – the host's own
 * upload, else the curated pool of its interest / category / "together" – then its other photos. A listing link's preview image is never
 * shown. Without an id (a draft preview) the House's own photos as before; the host's photos only as the last resort.
 */
export function housePhotos(stay: Pick<Stay, "photos" | "coverImageOverride"> & Partial<Stay>, host?: Pick<User, "photos">): string[] {
  // Never a profile photo (CLAUDE.md "Karten: ein großes Foto"): no host portraits as a House's pictures.
  void host;
  const themes = (stay.photos ?? []).filter((p) => stay.photoInfo?.[p]?.source !== "listing_preview" && !p.includes("/mock/users/"));
  const own = stay.coverImageOverride ? [stay.coverImageOverride, ...themes.slice(1).filter((p) => p !== stay.coverImageOverride)] : themes;
  const cover = stay.id ? getHouseCover(stay as Stay)?.src : undefined;
  const list = cover ? [cover, ...own.filter((p) => p !== cover)] : own;
  return list;
}

/** Every common currency (src/lib/currency.ts), for the pickers. */
export const CURRENCIES: readonly Currency[] = CURRENCY_CODES;
export { currencyForCountry, currencyForLocale } from "./currency";

/**
 * The languages to pick from (profiles and Houses), most common first. Profiles store the English name ("German"),
 * Houses the ISO 639-1 code ("de").
 */
export const LANGUAGES: ReadonlyArray<{ code: string; name: string }> = [
  ["en", "English"], ["es", "Spanish"], ["pt", "Portuguese"], ["fr", "French"], ["de", "German"], ["it", "Italian"],
  ["nl", "Dutch"], ["ru", "Russian"], ["uk", "Ukrainian"], ["pl", "Polish"], ["tr", "Turkish"], ["ar", "Arabic"],
  ["he", "Hebrew"], ["hi", "Hindi"], ["ta", "Tamil"], ["bn", "Bengali"], ["ur", "Urdu"], ["zh", "Chinese"],
  ["ja", "Japanese"], ["ko", "Korean"], ["th", "Thai"], ["vi", "Vietnamese"], ["id", "Indonesian"], ["ms", "Malay"],
  ["tl", "Filipino"], ["sv", "Swedish"], ["no", "Norwegian"], ["da", "Danish"], ["fi", "Finnish"], ["is", "Icelandic"],
  ["cs", "Czech"], ["sk", "Slovak"], ["hu", "Hungarian"], ["ro", "Romanian"], ["bg", "Bulgarian"], ["hr", "Croatian"],
  ["sr", "Serbian"], ["el", "Greek"], ["ka", "Georgian"], ["ca", "Catalan"], ["sw", "Swahili"], ["af", "Afrikaans"],
  ["zu", "Zulu"], ["ga", "Irish"],
].map(([code, name]) => ({ code, name }));

/** "German" → "de" (also "Mandarin" → "zh"); unknown names → undefined (they can't be a House language). */
export function languageCode(name: string): string | undefined {
  const key = name.trim().toLowerCase();
  if (key === "mandarin") return "zh";
  if (key === "tagalog") return "tl";
  return LANGUAGES.find((l) => l.name.toLowerCase() === key)?.code;
}

/** A language's flag for the profile card ("German" → 🇩🇪): the country most tied to it; unknown → 🗣. A hint, not a nationality. */
const LANGUAGE_COUNTRY: Record<string, string> = {
  en: "GB", es: "ES", pt: "PT", fr: "FR", de: "DE", it: "IT", nl: "NL", ru: "RU", uk: "UA", pl: "PL", tr: "TR", ar: "SA", he: "IL",
  hi: "IN", ta: "LK", bn: "BD", ur: "PK", zh: "CN", ja: "JP", ko: "KR", th: "TH", vi: "VN", id: "ID", ms: "MY", tl: "PH", sv: "SE",
  no: "NO", da: "DK", fi: "FI", is: "IS", cs: "CZ", sk: "SK", hu: "HU", ro: "RO", bg: "BG", hr: "HR", sr: "RS", el: "GR", ka: "GE",
  ca: "AD", sw: "KE", af: "ZA", zu: "ZA", ga: "IE",
};
export function languageFlag(name: string): string {
  const country = LANGUAGE_COUNTRY[languageCode(name) ?? ""];
  return country ? String.fromCodePoint(...[...country].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : "🗣";
}

/** ISO 3166-1 alpha-2 codes of all countries; names come from Intl in the UI language. */
const COUNTRY_CODES =
  "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");

/** A country's flag emoji from its English name as stored ("Portugal" → 🇵🇹); a white flag when the name isn't known. */
export function countryFlag(name: string): string {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const code = COUNTRY_CODES.find((c) => names.of(c) === name);
  if (!code || code.length !== 2) return "🏳️";
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

/** Country names (as stored on profiles: plain text, no flags), sorted. */
export function countryNames(locale: string): string[] {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return COUNTRY_CODES.map((code) => names.of(code) ?? code).sort((a, b) => a.localeCompare(b, locale));
}

/** YYYY-MM-DD plus n days (calendar arithmetic in UTC, so no DST surprises). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** YYYY-MM-DD plus n months, clamped to the month's last day (Jan 31 + 1 → Feb 28). */
export function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

/** Splits comma- or newline-separated input into trimmed, non-empty, unique entries. */
export function splitList(input: string, separator: RegExp = /[,\n]/): string[] {
  return Array.from(
    new Set(
      input
        .split(separator)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

const DAY_PARTS = ["Morning", "Midday", "Afternoon", "Evening", "Night"];
const CLOCK = /^(\d{1,2}:\d{2}(?:[–-]\d{1,2}:\d{2})?)\s+(.+)$/;
const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A House's typical day as stations: its own, or read from dayText. "07:00 gym · market breakfast · free day": a clock time at
 * the start stays the station's time, the others get a part of the day by their place in the line. Text without that
 * separator is one station per sentence.
 */
export function typicalDayOf(stay: Pick<Stay, "typicalDay" | "dayText">): TypicalDayStop[] {
  if (stay.typicalDay) return stay.typicalDay;
  const text = stay.dayText.trim().replace(/\.$/, "");
  if (!text) return [];
  const parts = text.split(/\s+·\s+/);
  if (parts.length === 1) return text.split(/\.\s+/).map((label) => ({ time: "Day to day", label: capitalised(label) }));
  return parts.map((part, i) => {
    const clock = part.match(CLOCK);
    if (clock) return { time: clock[1], label: capitalised(clock[2]) };
    return { time: DAY_PARTS[Math.round((i / (parts.length - 1)) * (DAY_PARTS.length - 1))], label: capitalised(part) };
  });
}
