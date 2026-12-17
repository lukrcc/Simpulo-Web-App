// Suggested Houses (CLAUDE.md "Suggested Houses"): 125 proposals without people (a static file – Explore pages through it in batches, lib/data/explorePage.ts) – a starting point for real Houses, visible in Test and in
// Launch (Dev menu "Daten"). Never a real, bookable House: no host, no crew, no join – "Start this House" or "Find my people for this".
// ~72 in the focus cities (Bangkok, Chiang Mai, Bali: Canggu, Ubud), ~53 spread (Lisbon, Medellín, Mexico City, Da Nang, Koh Phangan,
// Tbilisi, Cape Town); February to July 2027, several months per city; Chiang Mai not February–April (burning season). 1–3 months, crews of
// 4–6, the vibes Calm · Focus · Social · Active mixed; about a dozen with a theme as a pure vibe (no paid offer). No two with the same city,
// month and vibe. Images only from the pool's city, nature or general living-space moods – no people, nothing that looks like one bookable
// place (the pool's "table" photos show people and are left out). Interested starts at 0.
import type { Lifestyle } from "@/config/house-model";
import type { Stay, Vibe } from "@/lib/mock";
import { generateSuggestions, SUGGESTIONS_TARGET } from "@/lib/data/generate";
import { stays } from "@/lib/mock";

type Mood = Extract<Lifestyle, "calm" | "focus" | "social" | "active">;
const MOODS: readonly Mood[] = ["calm", "focus", "social", "active"];
/** The theme a plain mood counts under (Explore's categories). */
const THEME_OF_MOOD: Record<Mood, Vibe> = { calm: "wellness", focus: "remote-work", social: "social", active: "fitness" };
const MOOD_WORD: Record<Mood, string> = { calm: "Slow", focus: "Focus", social: "Social", active: "Active" };
const MOOD_LINE: Record<Mood, string> = {
  calm: "A quiet month with a few good people – slow mornings, early nights.",
  focus: "Deep work by day, dinners together at night.",
  social: "Shared dinners, weekend trips and people who like company.",
  active: "Training, moving and exploring together – every day outside.",
};

type City = { key: string; city: string; area?: string; country: string; region: string; lat: number; lng: number; count: number; months: readonly string[]; budget: [number, number]; image?: string };

const ALL_MONTHS = ["2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07"] as const;
const CITIES: readonly City[] = [
  { key: "bangkok", city: "Bangkok", country: "Thailand", region: "Bangkok, Thailand", lat: 13.7563, lng: 100.5018, count: 20, months: ALL_MONTHS, budget: [550, 750] },
  // Chiang Mai: not February–April (burning season).
  { key: "chiangmai", city: "Chiang Mai", country: "Thailand", region: "Chiang Mai, Thailand", lat: 18.7883, lng: 98.9853, count: 12, months: ["2027-05", "2027-06", "2027-07"], budget: [400, 600], image: "/destinations/chiang-mai.jpg" },
  { key: "canggu", city: "Canggu", country: "Indonesia", region: "Bali, Indonesia", lat: -8.6478, lng: 115.1385, count: 22, months: ALL_MONTHS, budget: [650, 900], image: "/destinations/canggu.jpg" },
  { key: "ubud", city: "Ubud", country: "Indonesia", region: "Bali, Indonesia", lat: -8.5069, lng: 115.2625, count: 18, months: ALL_MONTHS, budget: [550, 800] },
  { key: "lisbon", city: "Lisbon", country: "Portugal", region: "Lisbon, Portugal", lat: 38.7223, lng: -9.1393, count: 10, months: ["2027-03", "2027-04", "2027-05", "2027-06", "2027-07"], budget: [900, 1200], image: "/destinations/lisbon.jpg" },
  { key: "medellin", city: "Medellín", country: "Colombia", region: "Medellín, Colombia", lat: 6.2442, lng: -75.5812, count: 8, months: ["2027-02", "2027-03", "2027-05", "2027-06"], budget: [500, 700] },
  { key: "cdmx", city: "Mexico City", country: "Mexico", region: "Mexico City, Mexico", lat: 19.4326, lng: -99.1332, count: 8, months: ["2027-02", "2027-03", "2027-04", "2027-06"], budget: [650, 900] },
  { key: "danang", city: "Da Nang", country: "Vietnam", region: "Da Nang, Vietnam", lat: 16.0544, lng: 108.2022, count: 8, months: ["2027-03", "2027-04", "2027-05", "2027-06"], budget: [400, 600] },
  { key: "kpg", city: "Koh Phangan", country: "Thailand", region: "Koh Phangan, Thailand", lat: 9.7319, lng: 100.0136, count: 7, months: ["2027-02", "2027-03", "2027-04", "2027-07"], budget: [450, 700] },
  { key: "tbilisi", city: "Tbilisi", country: "Georgia", region: "Tbilisi, Georgia", lat: 41.7151, lng: 44.8271, count: 6, months: ["2027-04", "2027-05", "2027-06", "2027-07"], budget: [400, 600], image: "/destinations/tbilisi.jpg" },
  { key: "capetown", city: "Cape Town", country: "South Africa", region: "Cape Town, South Africa", lat: -33.9249, lng: 18.4241, count: 6, months: ["2027-02", "2027-03", "2027-04", "2027-05"], budget: [600, 850] },
];

/** A theme as a pure vibe (no paid offer): the title, its line and the category – by city and the nth proposal there. */
const THEMED: Record<string, { title: string; line: string; vibe: Vibe; filming?: "stream" | "some" }> = {
  // Explore's shelves (CLAUDE.md "Explore als thematische Reihen"): ideas the Creator and Founder rows pin.
  "bangkok-5": { title: "IRL House Bangkok", line: "Stream the city together – a set-up corner, late-night food runs.", vibe: "creator", filming: "stream" },
  "chiangmai-1": { title: "Focus Month Chiang Mai", line: "Deep work in the mornings, mountain air in the evenings.", vibe: "founder" },
  "lisbon-3": { title: "Creator Studio Lisbon", line: "Shoot, edit, post – golden-hour light on the terraces.", vibe: "creator", filming: "some" },
  "canggu-11": { title: "Founder Focus Canggu", line: "Ship by day, surf at sunset, demo night on Fridays.", vibe: "founder" },
  "canggu-0": { title: "Surf month in Canggu", line: "Dawn patrol together, then work from the villa.", vibe: "surf-water" },
  "canggu-7": { title: "Creator house in Canggu", line: "Film, edit, post – and give each other honest feedback.", vibe: "creator" },
  "ubud-1": { title: "Writing retreat in Ubud", line: "Quiet mornings to write, rice-field walks in the afternoon.", vibe: "creator" },
  "ubud-4": { title: "Yoga month in Ubud", line: "Practice in the morning, the rest of the day is yours.", vibe: "wellness" },
  "lisbon-0": { title: "Founder house in Lisbon", line: "Build your thing next to people building theirs.", vibe: "founder" },
  "chiangmai-3": { title: "Muay Thai month in Chiang Mai", line: "Two sessions a day at a local gym, recovery together.", vibe: "fitness" },
  "bangkok-2": { title: "Muay Thai month in Bangkok", line: "Train hard, eat well, explore the city on rest days.", vibe: "fitness" },
  "bangkok-9": { title: "Founder house in Bangkok", line: "Shipping by day, street food by night.", vibe: "founder" },
  "danang-1": { title: "Surf & work in Da Nang", line: "Morning waves at My Khe, focused afternoons.", vibe: "surf-water" },
  "cdmx-2": { title: "Creator month in Mexico City", line: "Shoot the city, share a studio corner, review each other's work.", vibe: "creator" },
  "kpg-0": { title: "Yoga & slow month on Koh Phangan", line: "Practice, swim, read – no rush.", vibe: "wellness" },
  "capetown-1": { title: "Surf month in Cape Town", line: "Muizenberg mornings, mountain hikes on the weekend.", vibe: "surf-water" },
  "tbilisi-2": { title: "Writing month in Tbilisi", line: "Old-town cafés, long dinners, chapters finished.", vibe: "culture" },
};

/** General living-space moods from the pool (desk, kitchen, rooftop – no people) for cities without a city photo. */
const MOOD_IMAGES = ["/mock/homes/rooftop-1.webp", "/mock/homes/desk-2.webp", "/mock/homes/kitchen-1.webp", "/mock/homes/rooftop-6.webp", "/mock/homes/desk-4.webp", "/mock/homes/kitchen-5.webp", "/mock/homes/rooftop-7.webp", "/mock/homes/desk-8.webp"];

const DURATIONS = [1, 2, 1, 3, 1, 2] as const;
const CREWS = [4, 5, 6, 5, 4, 6] as const;
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** "city-n" → the idea's id (the shelves pin ideas by it). */
const KEY_IDS: Record<string, string> = {};

function build(): Stay[] {
  const out: Stay[] = [];
  let n = 0;
  for (const c of CITIES) {
    for (let i = 0; i < c.count; i++) {
      // Unique city × month × vibe: the nth goes through the months first, then the next mood.
      const month = c.months[i % c.months.length];
      const mood = MOODS[Math.floor(i / c.months.length) % MOODS.length];
      const themed = THEMED[`${c.key}-${i}`];
      const months = DURATIONS[n % DURATIONS.length];
      const start = `${month}-01`;
      const id = `sg-${String(n + 1).padStart(3, "0")}`;
      const title = themed?.title ?? `${MOOD_WORD[mood]} month in ${c.city}`;
      const image = c.image && i % 2 === 0 ? c.image : MOOD_IMAGES[n % MOOD_IMAGES.length];
      out.push({
        id,
        kind: "suggested",
        // Suggested Houses use the example House's whole handling (no faces, no urgency, never in Manage, Messages or People).
        isExample: true,
        interested: 0,
        // Mock: some ideas already have people in (deterministic) – the first one Lukas + three, so "who hosts?" shows under Needs you.
        interestedIds: n === 0 ? ["u1", "u3", "u4", "u5"] : n % 3 === 0 ? Array.from({ length: n % 5 }, (_, k) => `u${6 + ((n + k * 7) % 24)}`) : [],
        slug: `suggested-${id.slice(3)}-${c.key}-${month}`,
        title,
        // Its own pseudo host: unique, so "one per host" (the Spotlight) never folds the proposals – there's no such user.
        hostId: `suggested:${id}`,
        vibe: themed?.vibe ?? THEME_OF_MOOD[mood],
        lifestyle: mood,
        tags: [],
        language: "en",
        city: c.city,
        region: c.region,
        location: { city: c.city, country: c.country, ...(c.area && { area: c.area }) },
        lat: c.lat,
        lng: c.lng,
        mapPreviewUrl: "",
        startDate: start,
        endDate: addDays(start, months * 30),
        spotsTotal: CREWS[n % CREWS.length],
        spotsFilled: 0,
        budgetPerPerson: { min: c.budget[0], max: c.budget[1] },
        currency: "EUR",
        accommodationStatus: "open",
        description: themed?.line ?? MOOD_LINE[mood],
        whyText: "",
        dayText: "",
        lookingForText: "",
        houseRules: [],
        interests: [],
        status: "published",
        acceptingRequests: true,
        featured: false,
        photos: [image],
        hostNote: themed?.line ?? MOOD_LINE[mood],
        ...(themed?.filming && { filming: themed.filming }),
      } as unknown as Stay);
      KEY_IDS[`${c.key}-${i}`] = id;
      n++;
    }
  }
  return out;
}

/** The hand-written ideas first, then the generated ones up to SUGGESTIONS_TARGET (lib/data/generate.ts – deterministic, no title twice). */
export const SUGGESTED_HOUSES: readonly Stay[] = (() => {
  // No title twice – against the real Houses and each other: a repeat names its month ("Slow month in Bangkok" → "Slow May in Bangkok"), and
  // if that is taken too, gets a number.
  const taken = new Set(stays.filter((s) => !s.isExample).map((s) => s.title.toLowerCase()));
  const own = build().map((h) => {
    let title = h.title;
    if (taken.has(title.toLowerCase())) {
      const month = new Date(`${h.startDate}T00:00:00Z`).toLocaleString("en", { month: "long", timeZone: "UTC" });
      title = / month /i.test(title) ? title.replace(/ month /i, ` ${month} `) : `${title} · ${month}`;
      for (let n = 2; taken.has(title.toLowerCase()); n++) title = `${title.replace(/ [IVX]+$/, "")} ${["II", "III", "IV", "V", "VI", "VII", "VIII"][n - 2] ?? n}`;
    }
    taken.add(title.toLowerCase());
    return title === h.title ? h : { ...h, title };
  });
  const extra = generateSuggestions(Math.max(0, SUGGESTIONS_TARGET - own.length), own.length + 1, taken);
  return [...own, ...extra];
})();

/** Is this a Suggested House (CLAUDE.md "Suggested Houses")? The old example Houses count as suggested too. */
export const isSuggested = (stay: Pick<Stay, "kind" | "isExample">) => stay.kind === "suggested" || Boolean(stay.isExample);

/** The id of the nth idea in a city ("bangkok-5" → "sg-…") – Explore's shelves pin ideas by it (lib/data/exploreShelves.ts). */
export const suggestedIdOf = (key: string): string | undefined => KEY_IDS[key];

/**
 * Switching an idea (prepared for Admin › Explore, CLAUDE.md "Ideen: Reihenfolge, active, pinned"): pure – a new list, the one idea changed.
 * TODO(backend): the switch is saved (Firestore `suggestions/{id}`: active, pinned), the store reads it over the dataset.
 */
export function setIdeaActive<T extends Pick<Stay, "id" | "active">>(ideas: readonly T[], id: string, active: boolean): T[] {
  return ideas.map((s) => (s.id === id ? { ...s, active } : s));
}
export function setIdeaPinned<T extends Pick<Stay, "id" | "pinned">>(ideas: readonly T[], id: string, pinned: boolean): T[] {
  return ideas.map((s) => (s.id === id ? { ...s, pinned } : s));
}
