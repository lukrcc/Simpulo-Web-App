// Mock (dev, demo): the live Houses fitted to the foundation (CLAUDE.md "Mock-Houses am Fundament", Vision › Fundament). About 70 % foundation
// Houses – a month together in a villa, a house or a large flat, an own room, a crew of 4–6, mostly in Southeast Asia (Canggu, Ubud, Uluwatu,
// Chiang Mai, Bangkok, Koh Phangan, Da Nang) plus Lisbon, Mexico City and Medellín; titled by place and feeling, the lifestyle as the main
// capsule, at most one quiet theme tag, €500–1,000 per person a month, a work setup. About 20 % light themes (surf, yoga, founders, creator),
// also mostly a month. About 10 % special: Hosted Houses with an offer and short trips. Only the content changes – ids, hosts, crews, chats
// and money keep their links. Mock data (places, words in titles) – content, not interface.
import type { Lifestyle } from "@/config/house-model";
import type { Stay } from "./mock";
import { GOOD_HOME_PHOTOS, homePhotoPath, type HomePhotoKind } from "./mock-images";

export type MockKind = "foundation" | "light" | "hosted" | "short";

/** Hosted Houses with an offer and short trips – the special tenth. s1 stays Lukas' hosted House (his earnings), s49 the overlapping ski weekend. */
const HOSTED = new Set(["s1", "s2", "s4", "x38", "x39"]);
const SHORT = new Set(["s9", "s49", "x17"]);
/** Light themes: surf · yoga · founders · creator. */
const LIGHT: Record<string, "surf" | "yoga" | "founders" | "creator"> = {
  s24: "surf", s31: "surf", s55: "surf", x28: "surf", s47: "surf",
  s30: "yoga", s11: "yoga", s43: "yoga",
  s3: "founders", s42: "founders", x11: "founders", s16: "founders", s27: "founders",
  s20: "creator", s21: "creator", s23: "creator", s36: "creator", s37: "creator", x41: "creator", s22: "creator",
};
/** Houses whose dates carry a story elsewhere in the mock (rounds and rooms, an overlap, a pick-one pair) – their dates stay. */
const KEEP_DATES = new Set(["s5", "s5a", "s5b", "s49", "s29", "s22", "s2", "s32", "s39", "s45"]);

/** The Chiang Mai rounds share one place – and their name. */
const KEEP_TITLE = new Set(["s5", "s5a", "s5b"]);
/**
 * Titles in turn per hub – a hub's titles go round before one repeats; short stays skip "Month" titles. The count is per pass (reset with
 * the pass's first House, index 0): a module-wide counter kept counting when only mock.ts was evaluated again (dev reloads, the server's
 * second bundle) – the same House got another title on the server than in the browser (a hydration error in SpotlightHero).
 */
const titleCount = new Map<string, number>();
function titleFor(hubKey: string, nights: number): string {
  const all = HUBS[hubKey].titles;
  const pool = nights < 21 ? all.filter((t) => !/month/i.test(t)) : all;
  const n = titleCount.get(hubKey) ?? 0;
  titleCount.set(hubKey, n + 1);
  return pool[n % pool.length];
}

export const mockKindOf = (id: string): MockKind => (HOSTED.has(id) ? "hosted" : SHORT.has(id) ? "short" : LIGHT[id] ? "light" : "foundation");

interface Hub {
  city: string;
  region: string;
  country: string;
  area: string;
  locationCity: string;
  lat: number;
  lng: number;
  /** € per person and month */
  month: number;
  titles: string[];
}
const HUBS: Record<string, Hub> = {
  canggu: { city: "Canggu", region: "Bali, Indonesia", country: "Indonesia", area: "Canggu", locationCity: "Bali", lat: -8.65, lng: 115.14, month: 720, titles: ["Slow Month in Canggu", "Rice Field Villa Canggu", "Garden Villa Canggu", "Pool House Canggu", "Sunset Villa Berawa", "Quiet Corner Pererenan", "Open-Air House Canggu", "Long Table Villa Canggu", "Frangipani House Canggu", "Bamboo Villa Echo Beach", "Breezy Month in Canggu", "Palm Courtyard Canggu"] },
  ubud: { city: "Ubud", region: "Bali, Indonesia", country: "Indonesia", area: "Ubud", locationCity: "Bali", lat: -8.51, lng: 115.26, month: 640, titles: ["Quiet Villa Ubud", "Jungle House Ubud", "Slow Month in Ubud", "Valley View Ubud", "Courtyard House Ubud", "River House Ubud", "Green Month in Ubud", "Stone Villa Penestanan", "Hillside Villa Ubud"] },
  uluwatu: { city: "Uluwatu", region: "Bali, Indonesia", country: "Indonesia", area: "Uluwatu", locationCity: "Bali", lat: -8.83, lng: 115.09, month: 780, titles: ["Cliff Villa Uluwatu", "Ocean House Uluwatu", "Slow Month in Uluwatu", "Limestone Villa Bingin", "Sea Breeze Villa Uluwatu"] },
  chiangmai: { city: "Chiang Mai", region: "Northern Thailand", country: "Thailand", area: "Nimman", locationCity: "Chiang Mai", lat: 18.79, lng: 98.97, month: 540, titles: ["Old Town House Chiang Mai", "Mountain View House Chiang Mai", "Teak House Chiang Mai", "Quiet Month in Chiang Mai", "Garden House Nimman", "Lanna House Chiang Mai", "Slow Month in Chiang Mai", "Temple View Flat Chiang Mai", "Cool Season House Chiang Mai", "Mango Tree House Chiang Mai"] },
  bangkok: { city: "Bangkok", region: "Central Thailand", country: "Thailand", area: "Ari", locationCity: "Bangkok", lat: 13.78, lng: 100.54, month: 620, titles: ["Rooftop Flat Bangkok", "Garden House Ari", "Canal House Bangkok", "High-Rise Month in Bangkok", "Shophouse Ari", "Skyline Flat Bangkok", "Riverside House Bangkok", "Quiet Soi House Bangkok"] },
  kohphangan: { city: "Koh Phangan", region: "Surat Thani, Thailand", country: "Thailand", area: "Srithanu", locationCity: "Koh Phangan", lat: 9.75, lng: 99.97, month: 600, titles: ["Sunset Villa Koh Phangan", "Jungle Bungalows Srithanu", "Slow Month on Koh Phangan", "Hilltop Villa Koh Phangan", "Palm Villa Srithanu"] },
  danang: { city: "Da Nang", region: "Central Vietnam", country: "Vietnam", area: "An Thuong", locationCity: "Da Nang", lat: 16.05, lng: 108.24, month: 520, titles: ["Beach House Da Nang", "Sea Breeze Flat Da Nang", "Quiet Month in Da Nang", "My Khe Villa Da Nang", "River Flat Da Nang", "Slow Month in Da Nang"] },
  lisbon: { city: "Lisbon", region: "Lisbon, Portugal", country: "Portugal", area: "Graça", locationCity: "Lisbon", lat: 38.72, lng: -9.13, month: 940, titles: ["Tiled House Lisbon", "Hilltop Flat Graça", "Slow Month in Lisbon", "Balcony House Lisbon", "Old Town Flat Alfama", "Sunny House Lisbon", "Courtyard Flat Lisbon"] },
  mexicocity: { city: "Mexico City", region: "CDMX, Mexico", country: "Mexico", area: "Roma Norte", locationCity: "Mexico City", lat: 19.42, lng: -99.16, month: 780, titles: ["Courtyard House Roma Norte", "Garden Flat Condesa", "Slow Month in Mexico City", "Jacaranda House Roma", "Rooftop Flat Condesa", "Colonial House Coyoacán"] },
  medellin: { city: "Medellín", region: "Antioquia, Colombia", country: "Colombia", area: "Laureles", locationCity: "Medellín", lat: 6.24, lng: -75.59, month: 660, titles: ["Hillside House Medellín", "Balcony Flat Laureles", "Slow Month in Medellín", "Green House El Poblado"] },
};
/** A foundation House that isn't in a hub moves to one – in this order, Southeast Asia most (Canggu twice). */
const ROTATION = ["canggu", "ubud", "chiangmai", "canggu", "bangkok", "uluwatu", "kohphangan", "danang", "lisbon", "mexicocity", "medellin", "canggu", "ubud", "chiangmai"];
const hubOfCity = (city: string): string | undefined =>
  Object.entries(HUBS).find(([, h]) => [h.city, h.area, "Berawa", "Pererenan", "Srithanu", "Ari", "Thonglor", "Ekkamai", "Roma Norte", "Alfama", "Príncipe Real", "Bingin"].includes(city) && (h.city === city || h.area === city || (city === "Berawa" || city === "Pererenan" ? h.city === "Canggu" : city === "Srithanu" ? h.city === "Koh Phangan" : city === "Thonglor" || city === "Ekkamai" || city === "Ari" ? h.city === "Bangkok" : city === "Alfama" || city === "Príncipe Real" ? h.city === "Lisbon" : city === "Roma Norte" ? h.city === "Mexico City" : false)))?.[0];

const LIFESTYLE_ROTATION: Lifestyle[] = ["focus", "social", "active", "build", "calm", "focus", "social", "build", "active", "calm", "focus", "social", "active", "build"];
// The theme never repeats the lifestyle word (no "Social" + "Social" chips on the House page): social lives get Culture.
const VIBE_OF: Record<Lifestyle, Stay["vibe"]> = { focus: "remote-work", active: "adventure", social: "culture", build: "remote-work", calm: "holiday" };
const TAG_OF: Record<Lifestyle, string> = { focus: "Deep work", active: "Outdoors", social: "Dinners", build: "Projects", calm: "Slow mornings" };
const WORK: Record<Lifestyle, string[]> = {
  focus: ["Fast Wi-Fi · desk in every room", "Fibre Wi-Fi · quiet hours till noon", "Desk with a view in every room"],
  active: ["Fast Wi-Fi · coworking 5 min away", "Wi-Fi 200 Mbit · desk on the terrace"],
  social: ["Fast Wi-Fi · big shared table", "Coworking 5 min away"],
  build: ["Fibre Wi-Fi · desk in every room", "Coworking 5 min away · whiteboard wall"],
  calm: ["Good Wi-Fi · desk on the terrace", "Fast Wi-Fi · a quiet room to work in"],
};
const TEXT: Record<Lifestyle, { description: string; why: string; day: string; looking: string; note: string; rules: string[] }> = {
  focus: {
    description: "A month in one house with people who get real work done – quiet mornings, a desk in every room, long dinners when the laptops close.",
    why: "I work best when the people around me work too. A month is long enough to settle in and short enough to stay curious.",
    day: "08:00 coffee on the terrace · 09:00–13:00 deep work · 13:00 lunch together · 15:00 a walk or a swim · 19:30 dinner at home",
    looking: "Remote workers who like quiet mornings and good conversations at night. Your own room, a shared kitchen.",
    note: "Mornings are quiet, evenings are ours",
    rules: ["Quiet hours until 13:00", "Shared dinners twice a week", "Clean up the same day"],
  },
  active: {
    description: "A month of moving: a run or a swim before work, weekends outside, a house that comes back hungry together.",
    why: "I want a routine that sticks – and that's easier with a crew that gets up early too.",
    day: "07:00 run or swim · 09:00–15:00 work · 16:00 out together · 19:30 cook at home",
    looking: "Early risers who like to move and don't need a party every night.",
    note: "Early mornings, outside afternoons",
    rules: ["Gear stays outside", "Quiet after 22:30", "Cook once a week"],
  },
  social: {
    description: "One big table, a crew of strangers that turns into friends: dinners at home, a trip on the weekend, your own room to come back to.",
    why: "Moving somewhere new is better when you have people from day one. I want a house where dinner is the best part of the day.",
    day: "09:00 work wherever you like · 13:00 lunch out · 18:00 back home · 20:00 long dinners, games on Thursdays",
    looking: "Open people who like company and cooking – introverts welcome, the table is big.",
    note: "Long dinners, own room, no pressure",
    rules: ["Shared dinners on Sundays", "Friends over: ask first", "Quiet after 23:00"],
  },
  build: {
    description: "A house for people building something – a product, a channel, a book. Desks by day, ideas over dinner.",
    why: "Building alone is slow. A month with other builders gives you feedback, focus and people who get it.",
    day: "09:00 standup over coffee · 10:00–17:00 build · 18:00 demo or walk · 20:00 dinner",
    looking: "Founders, makers and freelancers with a project they care about.",
    note: "Show what you built on Fridays",
    rules: ["Friday demos", "Quiet desks until 17:00", "Clean up the same day"],
  },
  calm: {
    description: "A slow month: sleep in, read in the garden, cook together, no plan you have to keep.",
    why: "I want a month that slows me down – with people who like that too.",
    day: "09:00 slow breakfast · 10:00 work or read · 15:00 swim or walk · 19:00 cook together",
    looking: "Calm people who like quiet days and an early night.",
    note: "Slow mornings, early nights",
    rules: ["Quiet after 22:00", "Shoes off inside", "Leave the kitchen as you found it"],
  },
};
/** The home photos in turn villa · table · desk · kitchen · rooftop, so neighbours differ. */
const KIND_ORDER: HomePhotoKind[] = ["villa", "table", "desk", "kitchen", "rooftop"];
const HOME_PHOTOS: string[] = Array.from({ length: 6 }, (_, round) => KIND_ORDER.flatMap((kind) => (GOOD_HOME_PHOTOS[kind][round] ? [homePhotoPath(kind, GOOD_HOME_PHOTOS[kind][round])] : []))).flat();

const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const nightsOf = (s: Pick<Stay, "startDate" | "endDate">) => Math.round((Date.parse(s.endDate) - Date.parse(s.startDate)) / 86_400_000);
const FOUNDATION_NIGHTS = [30, 28, 30, 35, 30, 21, 30, 42];
const roundTo10 = (n: number) => Math.round(n / 10) * 10;

/** A per-person price for the House's nights from € a month (a month ≈ 30 nights). */
function priced(stay: Stay, month: number, wobble: number): Partial<Stay> {
  const perPerson = roundTo10(((month + wobble) * nightsOf(stay)) / 30);
  if (stay.accommodationStatus === "locked") return { pricePerPerson: perPerson, ...(stay.totalPrice ? { totalPrice: perPerson * stay.spotsTotal } : {}), budgetPerPerson: undefined, priceCap: undefined, currency: "EUR" };
  return { budgetPerPerson: { min: roundTo10(perPerson * 0.88), max: roundTo10(perPerson * 1.12) }, pricePerPerson: undefined, priceCap: undefined, totalPrice: undefined, currency: "EUR" };
}

/** Before the price pass (withPriceCap, inLocalCurrency in mock.ts): the House fitted to its kind. Prices come out in € – converted after. */
export function withFoundation(stay: Stay, index: number): Stay {
  // A new pass over the Houses starts the title turns afresh – the same data on the server and in the browser, however often it runs.
  if (index === 0) titleCount.clear();
  const kind = mockKindOf(stay.id);
  const keepDates = KEEP_DATES.has(stay.id) || stay.status === "completed" || stay.status === "booked" || Boolean(stay.rooms?.length);
  const wobble = ((index * 37) % 9) * 20 - 80;
  if (kind === "hosted") return stay;
  if (kind === "short") return { ...stay, hostFeePerPerson: undefined, offer: undefined };
  if (kind === "light") {
    const nights = [30, 28, 30, 35][index % 4];
    const dated = keepDates ? stay : { ...stay, endDate: addDays(stay.startDate, nights) };
    const hub = hubOfCity(dated.city) ?? hubOfCity(dated.location.area ?? "");
    const theme = LIGHT[stay.id];
    const lifestyle: Lifestyle = theme === "yoga" ? "calm" : theme === "surf" ? "active" : "build";
    return {
      ...dated,
      ...priced(dated, hub ? HUBS[hub].month : 800, wobble),
      hostFeePerPerson: undefined,
      offer: undefined,
      lifestyle,
      spotsTotal: Math.min(6, Math.max(4, dated.spotsTotal, dated.spotsFilled)),
      workSetup: WORK[lifestyle][index % WORK[lifestyle].length],
      // The Krypto House: a builders' House now.
      ...(stay.id === "s27" ? { title: "Builders House Lisbon", interests: ["building", "startups", "lisbon"] } : {}),
    };
  }
  // Foundation.
  const own = hubOfCity(stay.city) ?? hubOfCity(stay.location.area ?? "");
  const hubKey = own ?? ROTATION[index % ROTATION.length];
  const hub = HUBS[hubKey];
  const lifestyle = LIFESTYLE_ROTATION[index % LIFESTYLE_ROTATION.length];
  const text = TEXT[lifestyle];
  const nights = FOUNDATION_NIGHTS[index % FOUNDATION_NIGHTS.length];
  const dated = keepDates ? stay : { ...stay, endDate: addDays(stay.startDate, nights) };
  const moved: Partial<Stay> = own
    ? {}
    : { city: hub.city, region: hub.region, location: { city: hub.locationCity, country: hub.country, area: hub.area }, lat: hub.lat, lng: hub.lng, mapPreviewUrl: `https://picsum.photos/seed/map-${hubKey}/800/500?grayscale` };
  const photo = HOME_PHOTOS[index % HOME_PHOTOS.length];
  return {
    ...dated,
    ...moved,
    ...priced(dated, hub.month, wobble),
    title: KEEP_TITLE.has(stay.id) ? stay.title : titleFor(hubKey, nightsOf(dated)),
    shortName: undefined,
    vibe: VIBE_OF[lifestyle],
    customVibe: undefined,
    lifestyle,
    tags: index % 3 === 0 ? [] : [TAG_OF[lifestyle]],
    accommodationType: ["villa", "house", "large-apartment"][index % 3],
    spotsTotal: Math.min(6, Math.max(4, dated.spotsTotal, dated.spotsFilled)),
    hostFeePerPerson: undefined,
    offer: undefined,
    description: text.description,
    whyText: text.why,
    dayText: text.day,
    lookingForText: text.looking,
    hostNote: text.note,
    houseRules: text.rules,
    interests: [lifestyle, hub.city.toLowerCase(), "own room"],
    workSetup: WORK[lifestyle][index % WORK[lifestyle].length],
    homePhoto: photo,
  };
}
