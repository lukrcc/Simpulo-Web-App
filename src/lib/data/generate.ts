// The mock's card generator (CLAUDE.md "Mock auf ~250 Karten"): deterministic (a fixed seed, never a new roll on load) – building blocks
// (places with their price range and months, people incl. the creator formats, activities, the House vibe, the kind of crew, filming, length)
// and title templates per combination. It fills the Suggested Houses up to SUGGESTIONS_TARGET; the hand-written ones stay first, no title
// twice (case-insensitive, against the hand-written suggestions and the real Houses' titles it is given). Real Houses: the hand-written live
// data already has ~107 with hosts, crews, chats and payments – REAL_TARGET is met, the generator adds none (a generated House without its
// people, chats and money would break the mock's links).
import type { CreatorFormat, CreatorSize, Filming } from "@/lib/creator";
import type { CrewMix } from "@/lib/crewProfile";
import type { ActivityKey, HouseVibeKey, PeopleKey } from "@/lib/data/taxonomy";
import type { Stay, Vibe } from "@/lib/mock";

/** About this many cards on Explore: ~100 real Houses + ~150 suggestions. */
export const REAL_TARGET = 100;
export const SUGGESTIONS_TARGET = 150;
const SEED = 20_270_301;

/** A small deterministic generator (mulberry32) – the same sequence on every load. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Place = { key: string; city: string; area?: string; country: string; region: string; lat: number; lng: number; months: readonly string[]; budget: [number, number]; image?: string };

const ALL = ["2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09"] as const;
export const GEN_PLACES: readonly Place[] = [
  { key: "canggu", city: "Canggu", country: "Indonesia", region: "Bali, Indonesia", lat: -8.6478, lng: 115.1385, months: ALL, budget: [650, 900], image: "/destinations/canggu.jpg" },
  { key: "ubud", city: "Ubud", country: "Indonesia", region: "Bali, Indonesia", lat: -8.5069, lng: 115.2625, months: ALL, budget: [550, 800] },
  { key: "uluwatu", city: "Uluwatu", country: "Indonesia", region: "Bali, Indonesia", lat: -8.8291, lng: 115.0849, months: ALL, budget: [650, 950] },
  { key: "bangkok", city: "Bangkok", country: "Thailand", region: "Bangkok, Thailand", lat: 13.7563, lng: 100.5018, months: ALL, budget: [550, 750] },
  { key: "chiangmai", city: "Chiang Mai", country: "Thailand", region: "Chiang Mai, Thailand", lat: 18.7883, lng: 98.9853, months: ["2027-05", "2027-06", "2027-07", "2027-08", "2027-09"], budget: [400, 600], image: "/destinations/chiang-mai.jpg" },
  { key: "kpg", city: "Koh Phangan", country: "Thailand", region: "Koh Phangan, Thailand", lat: 9.7319, lng: 100.0136, months: ALL, budget: [450, 700] },
  { key: "phuket", city: "Phuket", country: "Thailand", region: "Phuket, Thailand", lat: 7.8804, lng: 98.3923, months: ALL, budget: [550, 800], image: "/destinations/krabi.jpg" },
  { key: "danang", city: "Da Nang", country: "Vietnam", region: "Da Nang, Vietnam", lat: 16.0544, lng: 108.2022, months: ALL, budget: [400, 600] },
  { key: "lisbon", city: "Lisbon", country: "Portugal", region: "Lisbon, Portugal", lat: 38.7223, lng: -9.1393, months: ALL, budget: [900, 1200], image: "/destinations/lisbon.jpg" },
  { key: "ericeira", city: "Ericeira", country: "Portugal", region: "Lisbon, Portugal", lat: 38.9631, lng: -9.4154, months: ALL, budget: [750, 1000], image: "/destinations/ericeira.jpg" },
  { key: "madeira", city: "Funchal", area: "Madeira", country: "Portugal", region: "Madeira, Portugal", lat: 32.6669, lng: -16.9241, months: ALL, budget: [700, 950], image: "/destinations/funchal-madeira.jpg" },
  { key: "cdmx", city: "Mexico City", country: "Mexico", region: "Mexico City, Mexico", lat: 19.4326, lng: -99.1332, months: ALL, budget: [650, 900] },
  { key: "medellin", city: "Medellín", country: "Colombia", region: "Medellín, Colombia", lat: 6.2442, lng: -75.5812, months: ALL, budget: [500, 700] },
  { key: "berlin", city: "Berlin", country: "Germany", region: "Berlin, Germany", lat: 52.52, lng: 13.405, months: ["2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09"], budget: [900, 1250] },
  { key: "barcelona", city: "Barcelona", country: "Spain", region: "Barcelona, Spain", lat: 41.3874, lng: 2.1686, months: ALL, budget: [950, 1300] },
  { key: "tenerife", city: "Tenerife", country: "Spain", region: "Canary Islands, Spain", lat: 28.2916, lng: -16.6291, months: ALL, budget: [700, 950] },
  { key: "tbilisi", city: "Tbilisi", country: "Georgia", region: "Tbilisi, Georgia", lat: 41.7151, lng: 44.8271, months: ["2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09"], budget: [400, 600], image: "/destinations/tbilisi.jpg" },
];

/** A combination and its title template ({place} = the city). */
type Combo = { title: string; line: string; vibe: Vibe; people: PeopleKey[]; activities: ActivityKey[]; houseVibe: HouseVibeKey; crewMix?: CrewMix; filming?: Filming; formats?: CreatorFormat[] };
const COMBOS: readonly Combo[] = [
  { title: "Focus Month {place}", line: "Deep work by day, dinners together at night.", vibe: "remote-work", people: ["remote"], activities: [], houseVibe: "balanced", crewMix: "focus" },
  { title: "IRL Stream House {place}", line: "A set-up corner, late-night food runs, streams from the street.", vibe: "creator", people: ["creators"], activities: ["nightlife"], houseVibe: "together", crewMix: "focus", filming: "stream", formats: ["irl", "short"] },
  { title: "Surf & Work {place}", line: "Morning waves, focused afternoons, sunsets on the beach.", vibe: "surf-water", people: ["remote"], activities: ["surf"], houseVibe: "balanced", crewMix: "mix" },
  { title: "Founder Sprint {place}", line: "Ship by day, demo night on Fridays.", vibe: "founder", people: ["founders"], activities: [], houseVibe: "together", crewMix: "focus" },
  { title: "Slow Weeks in {place}", line: "Slow mornings, early nights, a few good people.", vibe: "wellness", people: ["adventurers"], activities: ["wellness"], houseVibe: "own", crewMix: "mix" },
  { title: "Video Creator House {place}", line: "Shoot, edit, post – and honest feedback over dinner.", vibe: "creator", people: ["creators"], activities: ["culture"], houseVibe: "balanced", crewMix: "focus", filming: "some", formats: ["video", "photo"] },
  { title: "Podcast Month {place}", line: "Record together, a quiet room for the mic.", vibe: "creator", people: ["creators"], activities: [], houseVibe: "balanced", crewMix: "mix", filming: "some", formats: ["podcast"] },
  { title: "Study Abroad House {place}", line: "Classes, cheap food and a city to explore together.", vibe: "social", people: ["students"], activities: ["culture", "nightlife"], houseVibe: "together", crewMix: "mix" },
  { title: "Train Together {place}", line: "Two sessions a day, recovery and good food.", vibe: "fitness", people: ["adventurers", "remote"], activities: ["fitness"], houseVibe: "together", crewMix: "focus" },
  { title: "Food & Friends {place}", line: "Markets in the morning, a long table at night.", vibe: "social", people: ["adventurers"], activities: ["food"], houseVibe: "together", crewMix: "mix" },
  { title: "Adventure Base {place}", line: "Hikes, trips and a home to come back to.", vibe: "adventure", people: ["adventurers"], activities: ["adventure"], houseVibe: "balanced", crewMix: "mix" },
  { title: "Builders & Creators {place}", line: "Founders and creators under one roof – learn from each other.", vibe: "founder", people: ["founders", "creators"], activities: [], houseVibe: "balanced", crewMix: "mix", formats: ["short"] },
];

const SIZES: readonly CreatorSize[] = ["<1k", "1-10k", "10-100k", "100k+"];
const CREWS = [4, 5, 6, 5, 4, 6, 3, 8] as const;
const NIGHTS = [21, 30, 30, 45, 60, 30, 14, 90] as const;
const MOODS = ["/mock/homes/rooftop-1.webp", "/mock/homes/desk-2.webp", "/mock/homes/kitchen-2.webp", "/mock/homes/villa-2.webp", "/mock/homes/desk-3.webp", "/mock/homes/kitchen-7.webp", "/mock/homes/rooftop-8.webp", "/mock/homes/villa-4.webp", "/mock/homes/desk-5.webp", "/mock/homes/villa-5.webp"];
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * The generated suggestions: `count` of them after the hand-written ones (their ids from `firstNo`), titles never in `taken` (lower case).
 * Each: a place, a combination, a month (about one in six "any month"), a length, a crew, the place's price range – and a mock interest
 * (`interested`, shown only with SHOW_MOCK_INTEREST).
 */
export function generateSuggestions(count: number, firstNo: number, taken: ReadonlySet<string>): Stay[] {
  const rand = rng(SEED);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const used = new Set(taken);
  const out: Stay[] = [];
  for (let n = 0, guard = 0; out.length < count && guard < count * 40; guard++) {
    const place = pick(GEN_PLACES);
    const combo = pick(COMBOS);
    const title = combo.title.replace("{place}", place.area ?? place.city);
    if (used.has(title.toLowerCase())) continue;
    used.add(title.toLowerCase());
    const no = firstNo + n++;
    const id = `sg-${String(no).padStart(3, "0")}`;
    const month = pick(place.months);
    const anyMonth = rand() < 0.17;
    const nights = pick(NIGHTS);
    const start = `${month}-01`;
    const image = place.image && rand() < 0.5 ? place.image : pick(MOODS);
    const creator = combo.formats ? { formats: combo.formats, size: pick(SIZES) } : undefined;
    out.push({
      id,
      kind: "suggested",
      isExample: true,
      // Mock only (SHOW_MOCK_INTEREST): about half have a few interested.
      interested: rand() < 0.5 ? 1 + Math.floor(rand() * 7) : 0,
      interestedIds: [],
      slug: `suggested-${id.slice(3)}-${place.key}-${month}`,
      title,
      hostId: `suggested:${id}`,
      vibe: combo.vibe,
      people: combo.people,
      activities: combo.activities,
      houseVibe: combo.houseVibe,
      ...(combo.crewMix && { crewMix: combo.crewMix }),
      ...(combo.filming && { filming: combo.filming }),
      ...(creator && { creator }),
      tags: [],
      language: "en",
      city: place.city,
      region: place.region,
      location: { city: place.city, country: place.country, area: place.area ?? place.city },
      lat: place.lat,
      lng: place.lng,
      mapPreviewUrl: "",
      startDate: start,
      endDate: addDays(start, nights),
      ...(anyMonth && { datesOpen: true }),
      spotsTotal: pick(CREWS),
      spotsFilled: 0,
      budgetPerPerson: { min: place.budget[0], max: place.budget[1] },
      currency: "EUR",
      accommodationStatus: "open",
      description: combo.line,
      whyText: "",
      dayText: "",
      lookingForText: "",
      houseRules: [],
      interests: [],
      status: "published",
      acceptingRequests: true,
      featured: false,
      photos: [image],
      hostNote: combo.line,
    } as unknown as Stay);
  }
  return out;
}
