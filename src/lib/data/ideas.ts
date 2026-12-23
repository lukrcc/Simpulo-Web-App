// The curated ideas (CLAUDE.md "Kuratierte Ideas mit festem Bild + adaptives Explore", "Explore – Reihen nach Themen"): today 100 (room for ~150–200) Suggested Houses – balanced over the eight
// categories (12–13 each) and the main places (16) – each with a title, place, category, start month, length, a price estimate (the place's
// budget per person) and its OWN cover picture (`coverImage`: picture, focal point, source – lib/data/ideaCovers.json; Admin › Explore swaps
// it per idea). The generator (lib/data/generate.ts) stays in the code but no longer feeds Explore.
// A table, not prose: [id, category, place, title, line, old vibe, lifestyle, activity, start month, months, crew size].
import type { Lifestyle } from "@/config/house-model";
import coversJson from "@/lib/data/ideaCovers.json";
import type { ActivityKey, PeopleKey } from "@/lib/data/taxonomy";
import type { Stay, Vibe } from "@/lib/mock";

/** An idea's own cover (CLAUDE.md "Kuratierte Ideas"): the picture, its focal point (percent) and where it comes from. */
export interface IdeaCover {
  src: string;
  focal?: { x: number; y: number };
  photographer?: string;
  /** "pixabay" · "pexels" · "upload" … */
  source?: string;
  sourceUrl?: string;
  license?: string;
  /** The search it was suggested with (title + category) – the fetch script re-asks with it */
  query?: string;
}

/** The suggested pictures, one per idea, never one twice – from the image API's candidates (photographer + source kept). */
export const IDEA_COVERS = coversJson as Record<string, IdeaCover>;

type Place = { city: string; area?: string; country: string; region: string; lat: number; lng: number; budget: [number, number] };
const PLACES: Record<string, Place> = {
  canggu: { city: "Canggu", country: "Indonesia", region: "Bali, Indonesia", lat: -8.6478, lng: 115.1385, budget: [650, 900] },
  ubud: { city: "Ubud", country: "Indonesia", region: "Bali, Indonesia", lat: -8.5069, lng: 115.2625, budget: [550, 800] },
  uluwatu: { city: "Uluwatu", country: "Indonesia", region: "Bali, Indonesia", lat: -8.8291, lng: 115.0849, budget: [650, 950] },
  bangkok: { city: "Bangkok", country: "Thailand", region: "Bangkok, Thailand", lat: 13.7563, lng: 100.5018, budget: [550, 750] },
  chiangmai: { city: "Chiang Mai", country: "Thailand", region: "Chiang Mai, Thailand", lat: 18.7883, lng: 98.9853, budget: [400, 600] },
  kpg: { city: "Koh Phangan", country: "Thailand", region: "Koh Phangan, Thailand", lat: 9.7319, lng: 100.0136, budget: [450, 700] },
  danang: { city: "Da Nang", country: "Vietnam", region: "Da Nang, Vietnam", lat: 16.0544, lng: 108.2022, budget: [400, 600] },
  lisbon: { city: "Lisbon", country: "Portugal", region: "Lisbon, Portugal", lat: 38.7223, lng: -9.1393, budget: [900, 1200] },
  ericeira: { city: "Ericeira", country: "Portugal", region: "Lisbon, Portugal", lat: 38.9631, lng: -9.4154, budget: [750, 1000] },
  madeira: { city: "Funchal", area: "Madeira", country: "Portugal", region: "Madeira, Portugal", lat: 32.6669, lng: -16.9241, budget: [700, 950] },
  cdmx: { city: "Mexico City", country: "Mexico", region: "Mexico City, Mexico", lat: 19.4326, lng: -99.1332, budget: [650, 900] },
  medellin: { city: "Medellín", country: "Colombia", region: "Medellín, Colombia", lat: 6.2442, lng: -75.5812, budget: [500, 700] },
  barcelona: { city: "Barcelona", country: "Spain", region: "Barcelona, Spain", lat: 41.3874, lng: 2.1686, budget: [950, 1300] },
  tenerife: { city: "Tenerife", country: "Spain", region: "Canary Islands, Spain", lat: 28.2916, lng: -16.6291, budget: [700, 950] },
  tbilisi: { city: "Tbilisi", country: "Georgia", region: "Tbilisi, Georgia", lat: 41.7151, lng: 44.8271, budget: [400, 600] },
  berlin: { city: "Berlin", country: "Germany", region: "Berlin, Germany", lat: 52.52, lng: 13.405, budget: [900, 1250] },
};

type Row = [id: string, category: PeopleKey, place: keyof typeof PLACES, title: string, line: string, vibe: Vibe, lifestyle: Lifestyle, activity: ActivityKey | "hiking" | "diving" | "cooking" | null, month: string, months: number, crew: number];
const ROWS: readonly Row[] = [
  ["sg-001", "remote", "canggu", "Focus month in Canggu", "Deep work by day, sunsets and dinners together at night.", "remote-work", "focus", null, "2027-02", 1, 4],
  ["sg-002", "creators", "bangkok", "IRL stream house Bangkok", "Stream the city together – a set-up corner, late-night food runs.", "creator", "build", "nightlife", "2027-03", 1, 5],
  ["sg-003", "founders", "canggu", "Founder sprint Canggu", "Ship by day, surf at sunset, demo night on Fridays.", "founder", "build", null, "2027-04", 2, 6],
  ["sg-004", "students", "lisbon", "Semester break in Lisbon", "Study a little, explore a lot, together.", "students", "social", null, "2027-05", 1, 5],
  ["sg-005", "wellness", "ubud", "Yoga month in Ubud", "Practice in the morning, the rest of the day is yours.", "wellness", "calm", "wellness", "2027-06", 3, 4],
  ["sg-006", "active", "canggu", "Surf month in Canggu", "Dawn patrol together, then work from the villa.", "fitness", "active", "surf", "2027-07", 1, 6],
  ["sg-007", "adventurers", "kpg", "Island hopping from Koh Phangan", "A base on the island, boats to the next one.", "adventure", "active", null, "2027-08", 2, 5],
  ["sg-008", "open", "lisbon", "Good company in Lisbon", "Long dinners, rooftops, a crew to explore the city with.", "culture", "social", "food", "2027-09", 1, 4],
  ["sg-009", "remote", "chiangmai", "Deep-work month in Chiang Mai", "Quiet mornings, mountain air, one shared goal: ship.", "remote-work", "focus", null, "2027-06", 1, 5],
  ["sg-010", "creators", "lisbon", "Creator studio Lisbon", "Shoot, edit, post – golden-hour light on the terraces.", "creator", "build", null, "2027-03", 1, 6],
  ["sg-011", "founders", "lisbon", "Founder house in Lisbon", "Build your thing next to people building theirs.", "founder", "build", null, "2027-04", 2, 5],
  ["sg-012", "students", "barcelona", "Study month in Barcelona", "Library mornings, beach afternoons.", "students", "social", null, "2027-05", 1, 4],
  ["sg-013", "wellness", "kpg", "Slow month on Koh Phangan", "Practice, swim, read – no rush.", "wellness", "calm", null, "2027-06", 3, 6],
  ["sg-014", "active", "bangkok", "Muay Thai month in Bangkok", "Train hard, eat well, explore the city on rest days.", "fitness", "active", "fitness", "2027-07", 1, 5],
  ["sg-015", "adventurers", "tenerife", "Volcano weeks in Tenerife", "Teide at sunrise, black beaches after.", "adventure", "active", "hiking", "2027-08", 2, 4],
  ["sg-016", "open", "bangkok", "Dinner club Bangkok", "A different night market every night.", "culture", "social", "food", "2027-09", 1, 5],
  ["sg-017", "remote", "lisbon", "Remote month in Lisbon", "Work from the terrace, trams and pastéis after hours.", "remote-work", "focus", null, "2027-02", 1, 6],
  ["sg-018", "creators", "canggu", "Video creator house Canggu", "Film, edit, post – and honest feedback over dinner.", "creator", "build", null, "2027-03", 1, 5],
  ["sg-019", "founders", "bangkok", "Builders month in Bangkok", "Shipping by day, street food by night.", "founder", "build", null, "2027-04", 2, 4],
  ["sg-020", "students", "cdmx", "Language month in Mexico City", "Spanish classes by day, practice at dinner.", "students", "social", "culture", "2027-05", 1, 6],
  ["sg-021", "wellness", "uluwatu", "Breathwork weeks in Uluwatu", "Breath in the morning, ocean in the evening.", "wellness", "calm", null, "2027-06", 3, 5],
  ["sg-022", "active", "ericeira", "Surf & work Ericeira", "Europe's surf reserve, a desk for the afternoons.", "fitness", "active", "surf", "2027-07", 1, 4],
  ["sg-023", "adventurers", "tbilisi", "Mountains of Georgia", "Weekday base in Tbilisi, weekends in the Caucasus.", "adventure", "active", "hiking", "2027-08", 2, 5],
  ["sg-024", "open", "canggu", "Social month in Canggu", "Shared dinners, weekend trips and people who like company.", "holiday", "social", null, "2027-09", 1, 6],
  ["sg-025", "remote", "madeira", "Slow-work weeks in Madeira", "Ocean views from the desk, levada walks at the weekend.", "remote-work", "focus", "hiking", "2027-02", 1, 5],
  ["sg-026", "creators", "cdmx", "Photo walks in Mexico City", "Shoot the city every day, review each other's work at night.", "creator", "build", "culture", "2027-03", 1, 4],
  ["sg-027", "founders", "chiangmai", "Ship-it weeks in Chiang Mai", "One launch each, a crew that keeps you honest.", "founder", "build", null, "2027-06", 2, 6],
  ["sg-028", "students", "chiangmai", "Thesis month in Chiang Mai", "Write the thesis, don't write it alone.", "students", "social", null, "2027-05", 1, 5],
  ["sg-029", "wellness", "madeira", "Retreat month in Madeira", "Long walks, early nights, nothing to prove.", "wellness", "calm", "hiking", "2027-06", 3, 4],
  ["sg-030", "active", "chiangmai", "Training month in Chiang Mai", "Two sessions a day at a local gym, recovery together.", "fitness", "active", "fitness", "2027-07", 1, 5],
  ["sg-031", "adventurers", "ubud", "Jungle & waterfalls Ubud", "A new waterfall every weekend.", "adventure", "active", null, "2027-08", 2, 6],
  ["sg-032", "open", "barcelona", "Easy summer in Barcelona", "Beaches, terraces and nowhere to rush.", "holiday", "social", null, "2027-09", 1, 5],
  ["sg-033", "remote", "danang", "Nomad base in Da Nang", "Fast Wi-Fi, a beach five minutes away, a crew to keep you on track.", "remote-work", "focus", null, "2027-02", 1, 4],
  ["sg-034", "creators", "barcelona", "Podcast month in Barcelona", "A quiet room for recording, a crew of guests at the table.", "creator", "build", null, "2027-03", 1, 6],
  ["sg-035", "founders", "barcelona", "Founder focus Barcelona", "Deep work, pitch practice, paella on Sundays.", "founder", "build", null, "2027-04", 2, 5],
  ["sg-036", "students", "berlin", "Exchange crew Berlin", "A semester abroad starts better with a crew.", "students", "social", null, "2027-05", 1, 4],
  ["sg-037", "wellness", "tenerife", "Slow weeks in Tenerife", "Sun, sea, a calm house.", "wellness", "calm", null, "2027-06", 3, 5],
  ["sg-038", "active", "tenerife", "Climbing weeks in Tenerife", "Volcanic rock, sunny crags, a strong crew.", "fitness", "active", null, "2027-07", 1, 6],
  ["sg-039", "adventurers", "madeira", "Levada month in Madeira", "Trails along the water channels, a new valley each week.", "adventure", "active", "hiking", "2027-08", 2, 5],
  ["sg-040", "open", "cdmx", "Good people in Mexico City", "A big table, a big city, good company.", "holiday", "social", null, "2027-09", 1, 4],
  ["sg-041", "remote", "tbilisi", "Focus weeks in Tbilisi", "Café mornings, long dinners, chapters finished.", "remote-work", "focus", null, "2027-02", 1, 6],
  ["sg-042", "creators", "medellin", "Creator weeks in Medellín", "Collabs, rooftops and a city that loves a camera.", "creator", "build", null, "2027-03", 1, 5],
  ["sg-043", "founders", "berlin", "Startup month in Berlin", "Meetups, demo days and late-night whiteboards.", "founder", "build", null, "2027-04", 2, 4],
  ["sg-044", "students", "medellin", "Spanish immersion Medellín", "Classes, salsa and a house that only speaks Spanish.", "students", "social", "culture", "2027-05", 1, 5],
  ["sg-045", "wellness", "chiangmai", "Mindful month in Chiang Mai", "Temples, meditation, mountain air.", "wellness", "calm", null, "2027-06", 3, 6],
  ["sg-046", "active", "uluwatu", "Surf crew Uluwatu", "Reef breaks every morning, stretching every evening.", "fitness", "active", "surf", "2027-07", 1, 5],
  ["sg-047", "adventurers", "lisbon", "Road trip base Lisbon", "Explore the coast and come home to a crew.", "adventure", "active", null, "2027-08", 2, 4],
  ["sg-048", "open", "medellin", "Social weeks in Medellín", "Salsa nights, rooftop sunsets.", "party", "social", "nightlife", "2027-09", 1, 6],
  ["sg-049", "remote", "medellin", "Remote month in Medellín", "Eternal spring outside, standing desks inside.", "remote-work", "focus", null, "2027-02", 1, 5],
  ["sg-050", "creators", "kpg", "Shorts house Koh Phangan", "Short videos, long beaches, one idea a day.", "creator", "build", null, "2027-03", 1, 4],
  ["sg-051", "founders", "danang", "Indie hackers in Da Nang", "Small products, big focus, beach breaks.", "founder", "build", null, "2027-04", 2, 5],
  ["sg-052", "students", "ericeira", "Study & surf Ericeira", "Lectures online, waves in between.", "students", "social", "surf", "2027-05", 1, 6],
  ["sg-053", "wellness", "ericeira", "Sauna & sea in Ericeira", "Cold water, warm sauna, slow evenings.", "wellness", "calm", null, "2027-06", 3, 5],
  ["sg-054", "active", "barcelona", "Run club month in Barcelona", "Beach runs at sunrise, tapas at night.", "fitness", "active", "fitness", "2027-07", 1, 4],
  ["sg-055", "adventurers", "medellin", "Andes base Medellín", "Coffee farms, mountain towns and paragliding.", "adventure", "active", null, "2027-08", 2, 6],
  ["sg-056", "open", "tbilisi", "Long tables in Tbilisi", "Supra dinners and new friends.", "culture", "social", "food", "2027-09", 1, 5],
  ["sg-057", "remote", "tenerife", "Work & sun in Tenerife", "Laptops till four, then the sea.", "remote-work", "focus", null, "2027-02", 1, 4],
  ["sg-058", "creators", "ubud", "Writing retreat in Ubud", "Quiet mornings to write, rice-field walks in the afternoon.", "creator", "build", null, "2027-03", 1, 5],
  ["sg-059", "founders", "ubud", "Founder retreat Ubud", "Step back, think big, come home with a plan.", "founder", "build", null, "2027-04", 2, 6],
  ["sg-060", "students", "tbilisi", "Summer school Tbilisi", "Courses, mountains and supra dinners.", "students", "social", null, "2027-05", 1, 5],
  ["sg-061", "wellness", "canggu", "Wellness month in Canggu", "Juice bars, yoga shalas and sunsets.", "wellness", "calm", null, "2027-06", 3, 4],
  ["sg-062", "active", "kpg", "Muay Thai on Koh Phangan", "Island camp, two trainings a day.", "fitness", "active", "fitness", "2027-07", 1, 6],
  ["sg-063", "adventurers", "chiangmai", "Northern loops from Chiang Mai", "Motorbike trips through the hills, back home for dinner.", "adventure", "active", null, "2027-08", 2, 5],
  ["sg-064", "open", "kpg", "Social month on Koh Phangan", "Beach days, sunset sessions, a house full of people.", "party", "social", "nightlife", "2027-09", 1, 4],
  ["sg-065", "remote", "bangkok", "Laptop month in Bangkok", "Coworking by day, street food by night.", "remote-work", "focus", "food", "2027-02", 1, 5],
  ["sg-066", "creators", "tbilisi", "Film & edit month in Tbilisi", "Old town by day, the edit suite by night.", "creator", "build", null, "2027-03", 1, 6],
  ["sg-067", "founders", "ericeira", "Build & surf Ericeira", "Morning waves, afternoon sprints.", "founder", "build", "surf", "2027-04", 2, 5],
  ["sg-068", "students", "bangkok", "Gap month in Bangkok", "Your first big city in Asia, with people your age.", "students", "social", null, "2027-05", 1, 4],
  ["sg-069", "wellness", "tbilisi", "Slow summer in Tbilisi", "Sulphur baths, wine and long walks.", "wellness", "calm", null, "2027-06", 3, 6],
  ["sg-070", "active", "madeira", "Hike & train Madeira", "Peaks, levadas and an outdoor gym.", "fitness", "active", "hiking", "2027-07", 1, 5],
  ["sg-071", "adventurers", "danang", "Hai Van Pass month in Da Nang", "Pass rides, caves and lantern towns.", "adventure", "active", null, "2027-08", 2, 4],
  ["sg-072", "open", "berlin", "Weekend crew Berlin", "Galleries, lakes and long weekends together.", "holiday", "social", null, "2027-09", 1, 5],
  ["sg-073", "remote", "cdmx", "Focus month in Mexico City", "Roma Norte cafés, deep work, tacos together.", "remote-work", "focus", null, "2027-02", 1, 6],
  ["sg-074", "creators", "uluwatu", "Creator house Uluwatu", "Cliffs, surf shots and a shared editing table.", "creator", "build", "surf", "2027-03", 1, 5],
  ["sg-075", "founders", "cdmx", "Founder month in Mexico City", "A city full of builders – and good coffee.", "founder", "build", null, "2027-04", 2, 4],
  ["sg-076", "students", "madeira", "Exam prep Madeira", "Quiet days to study, the ocean to clear your head.", "students", "social", null, "2027-05", 1, 6],
  ["sg-077", "wellness", "danang", "Reset month in Da Nang", "Beach mornings, healthy food, early nights.", "wellness", "calm", null, "2027-06", 3, 5],
  ["sg-078", "active", "danang", "Surf month in Da Nang", "Morning waves at My Khe, focused afternoons.", "fitness", "active", "surf", "2027-07", 1, 4],
  ["sg-079", "adventurers", "cdmx", "Day trips from Mexico City", "Pyramids, volcanoes, hot springs – every weekend.", "adventure", "active", null, "2027-08", 2, 5],
  ["sg-080", "open", "uluwatu", "Sunsets in Uluwatu", "Cliff bars, warungs and good company.", "holiday", "social", null, "2027-09", 1, 6],
  ["sg-081", "remote", "ubud", "Remote weeks in Ubud", "Rice fields outside the window, focus inside.", "remote-work", "focus", null, "2027-02", 1, 5],
  ["sg-082", "creators", "madeira", "Photo month in Madeira", "Clouds below the peaks, a new shot every morning.", "creator", "build", "hiking", "2027-03", 1, 4],
  ["sg-083", "founders", "tbilisi", "Bootstrappers in Tbilisi", "Low costs, high focus, honest feedback.", "founder", "build", null, "2027-04", 2, 6],
  ["sg-084", "students", "canggu", "Study break Canggu", "Learn online, surf offline.", "students", "social", null, "2027-05", 1, 5],
  ["sg-085", "wellness", "ubud", "Meditation weeks in Ubud", "Silence in the morning, good company after.", "wellness", "calm", null, "2027-06", 3, 4],
  ["sg-086", "active", "medellin", "Gym crew Medellín", "Train together, eat together, repeat.", "fitness", "active", "fitness", "2027-07", 1, 5],
  ["sg-087", "adventurers", "uluwatu", "Coast & caves Uluwatu", "Hidden beaches, cliff walks, sea caves.", "adventure", "active", null, "2027-08", 2, 6],
  ["sg-088", "open", "chiangmai", "Food & friends Chiang Mai", "Cook together, eat together, explore together.", "holiday", "social", "cooking", "2027-09", 1, 5],
  ["sg-089", "remote", "ericeira", "Quiet work month in Ericeira", "Calm days on the coast, a desk with a sea view.", "remote-work", "focus", null, "2027-02", 1, 4],
  ["sg-090", "creators", "berlin", "YouTube house Berlin", "Studios, scenes and a crew that films together.", "creator", "build", null, "2027-03", 1, 6],
  ["sg-091", "founders", "medellin", "Founder weeks in Medellín", "Build in the morning, meet the scene at night.", "founder", "build", null, "2027-04", 2, 5],
  ["sg-092", "students", "danang", "Thai & Viet food month Da Nang", "Learn to cook, study between meals.", "students", "social", "food", "2027-05", 1, 4],
  ["sg-093", "wellness", "lisbon", "Slow living in Lisbon", "Markets, miradouros and nowhere to be.", "wellness", "calm", null, "2027-06", 3, 5],
  ["sg-094", "active", "cdmx", "Cycling month in Mexico City", "Sunday rides on Reforma, weekday training.", "fitness", "active", null, "2027-07", 1, 6],
  ["sg-095", "adventurers", "barcelona", "Pyrenees base Barcelona", "City in the week, mountains at the weekend.", "adventure", "active", "hiking", "2027-08", 2, 5],
  ["sg-096", "open", "danang", "Social month in Da Nang", "Beach, banh mi and a crew to share it with.", "holiday", "social", null, "2027-09", 1, 4],
  ["sg-097", "remote", "barcelona", "Remote summer in Barcelona", "Morning focus, afternoon beach, late dinners.", "remote-work", "focus", null, "2027-02", 1, 6],
  ["sg-098", "active", "lisbon", "Calisthenics month in Lisbon", "Park workouts, hills and a crew to push you.", "fitness", "active", "fitness", "2027-03", 1, 5],
  ["sg-099", "adventurers", "kpg", "Diving weeks on Koh Phangan", "Open water by day, stories at night.", "adventure", "active", "diving", "2027-04", 2, 4],
  ["sg-100", "open", "madeira", "Open house in Madeira", "Anyone welcome – good people, good views.", "holiday", "social", null, "2027-05", 1, 5],
];

const ACTIVITY_KEYS = new Set<string>(["surf", "fitness", "wellness", "adventure", "culture", "nightlife", "food"]);
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** The 100 ideas as Suggested Houses (the example House's handling: no faces, no urgency, never in Manage, Messages or People). */
export const IDEAS: readonly Stay[] = ROWS.map(([id, category, placeKey, title, line, vibe, lifestyle, activity, month, months, crew], n) => {
  const p = PLACES[placeKey];
  const start = `${month}-01`;
  const cover = IDEA_COVERS[id];
  return {
    id,
    kind: "suggested",
    isExample: true,
    interested: 0,
    // Mock: some ideas already have people interested (deterministic) – the first Lukas + three, so "who hosts?" shows under Needs you.
    interestedIds: n === 0 ? ["u1", "u3", "u4", "u5"] : n % 3 === 0 ? Array.from({ length: n % 5 }, (_, k) => `u${6 + ((n + k * 7) % 24)}`) : [],
    slug: `suggested-${id.slice(3)}-${placeKey}-${month}`,
    title,
    // Its own pseudo host: unique, so "one per host" (the Spotlight) never folds the ideas – there's no such user.
    hostId: `suggested:${id}`,
    vibe,
    people: [category],
    activities: activity && ACTIVITY_KEYS.has(activity) ? [activity as ActivityKey] : [],
    lifestyle,
    tags: [],
    language: "en",
    city: p.city,
    region: p.region,
    location: { city: p.city, country: p.country, ...(p.area && { area: p.area }) },
    lat: p.lat,
    lng: p.lng,
    mapPreviewUrl: "",
    startDate: start,
    endDate: addDays(start, months * 30),
    spotsTotal: crew,
    spotsFilled: 0,
    budgetPerPerson: { min: p.budget[0], max: p.budget[1] },
    currency: "EUR",
    accommodationStatus: "open",
    description: line,
    whyText: "",
    dayText: "",
    lookingForText: "",
    houseRules: [],
    interests: [],
    status: "published",
    acceptingRequests: true,
    featured: false,
    photos: cover ? [cover.src] : [],
    coverImage: cover,
    hostNote: line,
    ...(id === "sg-002" && { filming: "stream" as const }),
    ...(id === "sg-010" && { filming: "some" as const }),
  } as unknown as Stay;
});

/** Ideas the shelves pin, by their old keys ("bangkok-5" …). */
export const IDEA_KEYS: Record<string, string> = { "bangkok-5": "sg-002", "lisbon-3": "sg-010", "chiangmai-1": "sg-009", "canggu-11": "sg-003" };

/**
 * The ideas as plain entries (CLAUDE.md "Explore – Reihen nach Themen"): prepared for ~150–200 – a new idea is one line in ROWS (above) and,
 * once its picture is there, one entry in ideaCovers.json whose `src` lies under public/ideas/ (local, own or licensed). Until then the idea
 * shows a placeholder (a borrowed mock photo or none) and is `imagePending` – Admin › Explore-Kuration lists them ("Ideas ohne Bild").
 */
export interface IdeaEntry {
  id: string;
  /** The category (the eight people keys, "active" included) */
  category: PeopleKey;
  title: string;
  /** The place's key and its city */
  place: string;
  city: string;
  /** Start month YYYY-MM */
  month: string;
  /** Length in months */
  duration: number;
  /** Price estimate per person a month (the place's budget, EUR) */
  priceEstimate: { min: number; max: number };
  /** The picture's local path (under public/ideas/ once final) */
  image: string | null;
  imageSource: string | null;
  photographer: string | null;
  /** True while the picture is a placeholder (not under /ideas/) */
  imagePending: boolean;
}

/** Where final idea pictures live (public/ideas/<id>.jpg). */
export const IDEA_IMAGE_DIR = "/ideas/";

export const IDEA_ENTRIES: readonly IdeaEntry[] = ROWS.map(([id, category, placeKey, title, , , , , month, months]) => {
  const cover = IDEA_COVERS[id];
  const image = cover?.src ?? null;
  return {
    id,
    category,
    title,
    place: placeKey,
    city: PLACES[placeKey].city,
    month,
    duration: months,
    priceEstimate: { min: PLACES[placeKey].budget[0], max: PLACES[placeKey].budget[1] },
    image,
    imageSource: cover?.source ?? null,
    photographer: cover?.photographer ?? null,
    imagePending: !image || !image.startsWith(IDEA_IMAGE_DIR),
  };
});

/** The ideas whose picture is still a placeholder (Admin › Explore-Kuration › Ideas ohne Bild). */
export const pendingIdeaImages = () => IDEA_ENTRIES.filter((e) => e.imagePending);
