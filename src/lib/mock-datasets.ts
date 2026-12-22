// The mock data per platform phase (Dev menu "Phase", config/platform.ts): deterministic sets, so every stage of the app can be seen with
// the same Houses every time. Lives in the data layer: a real backend simply returns what exists, and the UI reacts to the
// counts, never to the state's name. Theme shelves: lower their thresholds in src/config/explore.ts to see them.
import { withMockListing } from "./mock-listings";
import { mockKindOf } from "./mock-foundation";
import type { AppData } from "./data/adapter";
import type { PlatformPhase } from "./types";
import { joinRequests, stays as mockStays, threads, users as mockUsers, type Currency, type JoinRequest, type Stay, type StayExtra } from "./mock";
import { convert } from "./currency";
import { mockAccommodationType } from "./mock-accommodation";
import { mockDepth } from "./mock-depth";
import { mockUserAudience } from "./mock-audiences";
import { MOCK_FOUNDING_HOST_IDS, mockAudienceSize, mockRunsAsPro } from "./mock-admin";
import type { Lifestyle } from "@/config/house-model";
import { MOCK_IMAGE_LIBRARY } from "./mock-imageLibrary";

/** The founding hosts the admin said "Yes" to (mock-admin.ts) – in every phase, like their accounts. */
const users = mockUsers.map((u) => ({
  ...u,
  ...(MOCK_FOUNDING_HOST_IDS.includes(u.id) ? { foundingHost: true, foundingHostNo: MOCK_FOUNDING_HOST_IDS.indexOf(u.id) + 1 } : {}),
  // Followers only for people with social links (admin › Hosts).
  ...(u.socials?.length ? { audienceSize: mockAudienceSize(u.id) } : {}),
  // Admin › Analyse › Zielgruppen: a target group per account (mock-audiences.ts) – hosts among the host groups.
  audience: u.audience ?? mockUserAudience(u.id, mockStays.some((s) => s.hostId === u.id)),
  // No link twice (the same handle on two platforms reads as a duplicate), at most three per person.
  ...(u.socials ? { socials: u.socials.filter((link, i, all) => all.findIndex((other) => other.value.replace(/^@/, "").toLowerCase() === link.value.replace(/^@/, "").toLowerCase()) === i).slice(0, 3) } : {}),
}));

/** What a host with a host fee offers, by theme (mock text, English – it is the host's own words). */
const OFFER_OF_VIBE: Partial<Record<Stay["vibe"], string>> = {
  fitness: "daily training sessions",
  "surf-water": "daily surf lessons",
  wellness: "morning yoga and breathwork",
  founder: "weekly founder coaching",
  creator: "filming days with the creator",
  "remote-work": "focus sprints and accountability",
  adventure: "guided trips on weekends",
  culture: "local tours and cooking classes",
};
/**
 * Two fixed examples (CLAUDE.md "I offer something – Alltag und Wahl"): everyday offers next to the programmes – Coaching included for
 * everyone in Fitness House Canggu, "Cooking & groceries for the crew" as an optional extra in Creator House Uluwatu.
 */
/**
 * Optional extras next to the included coaching (CLAUDE.md "Move-in-Konfigurator") – Fitness House Canggu shows the whole configurator:
 * rooms by tier, two extras to add, "Included: Coaching". Prices per person in EUR, turned into the House's currency.
 */
const EXTRAS_OF_ID: Record<string, StayExtra[]> = {
  s1: [
    { id: "laundry", text: "Laundry", emoji: "🧺", details: "Washed and folded twice a week, split at cost", price: 40 },
    { id: "scooters", text: "Scooters", emoji: "🛵", details: "A scooter for the month, split at cost", price: 120 },
  ],
  // Shared costs only (CLAUDE.md "House-Detailseite neu"): groceries split by everyone who eats along – never a paid service.
  s2: [{ id: "groceries", text: "Groceries for shared dinners", emoji: "🍳", details: "Bought together, split at cost", price: 90 }],
};
/** EUR into the House's currency, rounded to two significant digits. */
function localPrice(eur: number, currency: string): number {
  const v = convert(eur, "EUR", currency as Currency);
  const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / step) * step;
}

const OFFER_OF_ID: Record<string, NonNullable<Stay["offer"]>> = {
  // Courses and coaching are never sold through Simpulo – only the host's own link, without a price (CLAUDE.md "House-Detailseite neu").
  s1: { text: "Strength coaching", included: true, emoji: "💪", details: "Three mornings a week – booked with the coach directly", link: "https://example.org/strength-coaching" },
  s2: { text: "Filming days", included: true, emoji: "🎥", details: "Two filming days a week – arranged with the creator directly", link: "https://example.org/filming-days" },
};

/** The offer's emoji and one line "What's included" (CLAUDE.md "Move-in-Blatt"), from its words – mock text, the host's own words. */
function offerExtras(text: string): { emoji: string; details: string; link: string } {
  return { ...offerLook(text), link: `https://example.org/${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` };
}
function offerLook(text: string): { emoji: string; details: string } {
  const t = text.toLowerCase();
  if (t.includes("surf")) return { emoji: "🏄", details: "2 hours every morning, boards and wetsuits included" };
  if (t.includes("yoga") || t.includes("breath") || t.includes("meditation")) return { emoji: "🧘", details: "Every morning at 7, mats and teas provided" };
  if (t.includes("muay")) return { emoji: "🥊", details: "Two sessions a day at a local camp, gloves included" };
  if (t.includes("creator") || t.includes("filming")) return { emoji: "🎥", details: "Two filming days a week, gear to borrow" };
  if (t.includes("founder")) return { emoji: "🚀", details: "One 1:1 a week and a Friday demo night" };
  if (t.includes("gym") || t.includes("training") || t.includes("strength")) return { emoji: "💪", details: "Coached sessions 5 days a week, gym pass included" };
  if (t.includes("focus") || t.includes("sprint")) return { emoji: "💻", details: "Daily focus blocks and a weekly check-in" };
  if (t.includes("tour") || t.includes("cooking")) return { emoji: "🍳", details: "Two tours and one cooking class a week" };
  if (t.includes("trip")) return { emoji: "🥾", details: "A guided trip every weekend, transport included" };
  return { emoji: "✨", details: "Planned together with the crew" };
}

/** Realistic free tags by theme. */
const TAGS_OF_VIBE: Partial<Record<Stay["vibe"], string[]>> = {
  fitness: ["Fitness", "Running"],
  "surf-water": ["Surf", "Diving"],
  "remote-work": ["Remote team", "Coding"],
  founder: ["Startup", "Crypto"],
  creator: ["Creator", "Vlogging"],
  wellness: ["Yoga", "Meditation"],
  adventure: ["Hiking", "Diving"],
  culture: ["Writing", "Food"],
  party: ["Nightlife", "Music"],
  social: ["Dinners", "Board games"],
  holiday: ["Beach", "Travel"],
  students: ["Study", "Languages"],
};

/** Every mock House with its kind of place (mock-accommodation.ts); founding copies keep their base House's. */
const stays: Stay[] = mockStays
  .map((s) => ({
    ...s,
    accommodationType: s.accommodationType ?? mockAccommodationType(s.id),
    // A few more pro hosts: a host fee of about 15 % of the share (admin's host mix; mock-admin.ts mockRunsAsPro).
    // Only the special tenth is hosted (CLAUDE.md "Mock-Houses am Fundament"): the foundation and light themes stay Crew Houses.
    ...(!s.hostFeePerPerson && mockRunsAsPro(s.hostId) && mockKindOf(s.id) === "hosted" ? { hostFeePerPerson: Math.max(10, Math.round(((s.pricePerPerson ?? s.budgetPerPerson?.min ?? 400) * 0.15) / 10) * 10) } : {}),
  }))
  // The social depth (mock-depth.ts) – after the host fees, which lean Deep.
  .map((s) => ({ ...s, depth: s.depth ?? mockDepth(s) }))
  // The House model (CLAUDE.md "House-Modell für Nutzer"): a House with a host fee says what its host offers; tags from its theme.
  .map((s) => ({
    ...s,
    ...(EXTRAS_OF_ID[s.id] && !s.extras ? { extras: EXTRAS_OF_ID[s.id].map((x) => ({ ...x, price: localPrice(x.price, s.currency) })) } : {}),
    ...(s.hostFeePerPerson && !s.offer ? { offer: OFFER_OF_ID[s.id] ?? { text: OFFER_OF_VIBE[s.vibe] ?? "a daily programme", included: true, ...offerExtras(OFFER_OF_VIBE[s.vibe] ?? "a daily programme") } } : {}),
    tags: s.tags ?? TAGS_OF_VIBE[s.vibe]?.slice(0, 1),
  }));

const published = stays.filter((s) => s.status === "published");

/**
 * The launch mix (CLAUDE.md "House-Modell für Nutzer", Admin › Launch › Launch-Ziel): 60 Houses moving in over three months (March–May
 * 2027) – by place Canggu 30 · Ubud/Uluwatu 15 · Bangkok/Chiang Mai 10 · others 5; ~50 Crew Houses and 10 Hosted Houses (surf lessons in
 * Uluwatu, yoga in Ubud, Muay Thai in Bangkok, a creator with their community …); lifestyles Focus 15 · Active 12 · Social 12 · Build 12 ·
 * Calm 9; mostly one month (some three weeks, two short trips as examples only), crews of 4–6 with an own room, 1–5 in. Photos and hosts
 * borrowed from the live Houses of the same theme. The same every time.
 */
const LAUNCH_COUNT = 60;
type LaunchCity = { city: string; region: string; country: string; area?: string; lat: number; lng: number; price: [number, number] };
const BALI = (area: string, lat: number, lng: number, price: [number, number]): LaunchCity => ({ city: area, region: "Bali, Indonesia", country: "Indonesia", area, lat, lng, price });
const LAUNCH_CITIES: readonly (readonly [LaunchCity, number])[] = [
  [BALI("Canggu", -8.65, 115.14, [600, 800]), 30],
  [BALI("Ubud", -8.51, 115.26, [550, 720]), 8],
  [BALI("Uluwatu", -8.83, 115.09, [580, 760]), 7],
  [{ city: "Bangkok", region: "Thailand", country: "Thailand", lat: 13.75, lng: 100.5, price: [450, 650] }, 6],
  [{ city: "Chiang Mai", region: "Thailand", country: "Thailand", lat: 18.79, lng: 98.98, price: [420, 560] }, 4],
  [{ city: "Lisbon", region: "Portugal", country: "Portugal", lat: 38.72, lng: -9.14, price: [700, 900] }, 2],
  [{ city: "Nha Trang", region: "Vietnam", country: "Vietnam", lat: 12.24, lng: 109.2, price: [450, 600] }, 1],
  [{ city: "Koh Phangan", region: "Thailand", country: "Thailand", lat: 9.73, lng: 100.0, price: [500, 650] }, 1],
  [{ city: "Mexico City", region: "Mexico", country: "Mexico", lat: 19.43, lng: -99.13, price: [600, 800] }, 1],
];
/** The Hosted Houses: where (an index into the city list's order), lifestyle, what's offered, in the price or extra. */
const LAUNCH_HOSTED: readonly { city: string; lifestyle: Lifestyle; offer: string; included: boolean; tags: string[] }[] = [
  { city: "Uluwatu", lifestyle: "active", offer: "daily surf lessons", included: true, tags: ["Surf"] },
  { city: "Uluwatu", lifestyle: "active", offer: "surf coaching with video review", included: false, tags: ["Surf", "Vlogging"] },
  { city: "Ubud", lifestyle: "calm", offer: "morning yoga every day", included: true, tags: ["Yoga"] },
  { city: "Ubud", lifestyle: "calm", offer: "breathwork and coaching", included: false, tags: ["Yoga", "Meditation"] },
  { city: "Bangkok", lifestyle: "active", offer: "Muay Thai training twice a day", included: true, tags: ["Muay Thai", "Fitness"] },
  { city: "Canggu", lifestyle: "build", offer: "time with the creator and filming days", included: false, tags: ["Creator", "Vlogging"] },
  { city: "Canggu", lifestyle: "build", offer: "weekly founder coaching", included: false, tags: ["Startup"] },
  { city: "Canggu", lifestyle: "active", offer: "gym and strength coaching", included: true, tags: ["Fitness"] },
  { city: "Canggu", lifestyle: "focus", offer: "focus sprints with a coach", included: true, tags: ["Remote team"] },
  { city: "Chiang Mai", lifestyle: "calm", offer: "meditation retreat days", included: true, tags: ["Meditation"] },
];
const LIFESTYLE_COUNTS: Readonly<Record<Lifestyle, number>> = { focus: 15, active: 12, social: 12, build: 12, calm: 9 };
const VIBE_OF_LIFESTYLE: Readonly<Record<Lifestyle, readonly Stay["vibe"][]>> = { focus: ["remote-work"], active: ["surf-water", "fitness"], social: ["social"], build: ["founder", "creator"], calm: ["wellness"] };
const TAGS_OF_LIFESTYLE: Readonly<Record<Lifestyle, readonly string[][]>> = {
  focus: [["Remote team"], ["Coding"], ["Writing"], ["Remote team", "Coding"], []],
  active: [["Surf"], ["Fitness"], ["Surf", "Fitness"], ["Diving"]],
  social: [["Dinners"], [], ["Nightlife"], ["Board games"]],
  build: [["Startup"], ["Crypto"], ["Creator", "Vlogging"], ["Startup", "Crypto"], ["Vlogging"]],
  calm: [["Yoga"], ["Meditation"], []],
};
const TITLES: Readonly<Record<Lifestyle, readonly string[]>> = {
  focus: ["Deep Work Villa", "Remote Team House", "Quiet Focus House", "Writers' Villa", "Code & Coffee House"],
  active: ["Surf & Gym House", "Active Villa", "Morning Surf House", "Trail & Train House"],
  social: ["Sunset Crew House", "Dinner Club Villa", "Social Villa", "Long Table House"],
  build: ["Builders House", "Creator Villa", "Startup House", "Crypto Builders Villa", "Content House"],
  calm: ["Slow Living House", "Garden Villa", "Wellbeing House"],
};
/** The host's short line on the card, by lifestyle (mock, English). */
const NOTES: Readonly<Record<Lifestyle, readonly string[]>> = {
  focus: ["Quiet mornings, shared dinners", "Fast wifi, a desk in every room", "Deep work till four, then the beach"],
  active: ["Surf at sunrise, gym after", "Training every morning, rest days together", "Out by seven, back for dinner"],
  social: ["Big table, long dinners", "Sunsets together, weekends out", "Friends first, plans later"],
  build: ["Ship something this month", "Film by day, edit by night", "Builders, not talkers"],
  calm: ["Slow mornings, early nights", "Garden, yoga, no rush", "A quiet house for a reset"],
};

/** Crew stands in turn: (people in besides the host, size of the crew incl. the host). */
const LAUNCH_CREWS: readonly (readonly [inBesidesHost: number, total: number])[] = [
  [0, 4], [2, 5], [1, 4], [3, 6], [1, 5], [4, 5], [2, 4], [0, 6], [3, 5], [1, 6], [2, 6], [3, 4],
];

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const FIRST_START = Date.UTC(2027, 2, 2);
const LAST_START = Date.UTC(2027, 4, 24);
const DAY_MS = 86_400_000;
const pick = <T,>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];

function betaData(): AppData {
  const people = users.filter((u) => u.photos.length > 0);
  const requests: JoinRequest[] = [];
  // The places in order (Canggu first), then the lifestyles spread evenly over them; the Hosted Houses take their places first.
  const places = LAUNCH_CITIES.flatMap(([c, n]) => Array.from({ length: n }, () => c));
  const hostedAt = new Map<number, (typeof LAUNCH_HOSTED)[number]>();
  for (const h of LAUNCH_HOSTED) {
    const at = places.findIndex((c, i) => c.city === h.city && !hostedAt.has(i) && i % 3 === hostedAt.size % 3);
    hostedAt.set(at >= 0 ? at : places.findIndex((c, i) => c.city === h.city && !hostedAt.has(i)), h);
  }
  const left = { ...LIFESTYLE_COUNTS };
  for (const h of hostedAt.values()) left[h.lifestyle] -= 1;
  const crewOrder = (Object.keys(left) as Lifestyle[]).flatMap((l) => Array.from({ length: left[l] }, (_, k) => ({ l, k })));
  // Interleave: every lifestyle spread across the cities, not in blocks.
  crewOrder.sort((a, b) => a.k / LIFESTYLE_COUNTS[a.l] - b.k / LIFESTYLE_COUNTS[b.l]);
  let next = 0;
  const houses = places.slice(0, LAUNCH_COUNT).map((place, i): Stay => {
    const hosted = hostedAt.get(i);
    const lifestyle: Lifestyle = hosted?.lifestyle ?? crewOrder[next++].l;
    const vibe = pick(VIBE_OF_LIFESTYLE[lifestyle], i);
    // Photos from a House of the same country and theme, else the same country, else the same theme – so the place looks like itself.
    const withPhotos = published.filter((s) => (s.photos?.length ?? 0) > 0);
    const sameCountry = withPhotos.filter((s) => s.region.includes(place.country) || s.location?.country === place.country);
    const bases = [sameCountry.filter((s) => s.vibe === vibe), sameCountry, withPhotos.filter((s) => s.vibe === vibe)].find((list) => list.length > 0) ?? withPhotos;
    const base = pick(bases, i * 7);
    const host = pick(people, i * 5 + 3);
    const [guests, total] = pick(LAUNCH_CREWS, i);
    const start = FIRST_START + Math.round(((LAST_START - FIRST_START) * i) / (LAUNCH_COUNT - 1) / DAY_MS) * DAY_MS;
    // Mostly a month; every sixth three weeks; two short trips as examples (not up front).
    const short = i === 41 || i === 53;
    const nights = short ? 3 : i % 6 === 5 ? 21 : 30;
    const [lo, hi] = place.price;
    const basePrice = Math.round((lo + ((hi - lo) * ((i * 37) % 100)) / 100) / 10) * 10;
    const price = short ? Math.round((basePrice / 30) * nights * 1.4 / 10) * 10 : nights === 21 ? Math.round((basePrice * 0.75) / 10) * 10 : basePrice;
    const id = `f-l${String(i + 1).padStart(2, "0")}`;
    const title = `${hosted ? hostedTitle(hosted) : pick(TITLES[lifestyle], i)} ${place.city}`;
    const crew = people.filter((u) => u.id !== host.id);
    for (let g = 0; g < guests; g++) requests.push({ id: `beta-${id}-${g}`, stayId: id, userId: crew[(i * 7 + g * 3) % crew.length].id, message: "", status: "accepted", createdAt: "2026-10-20T12:00:00Z" });
    const photos = base.photos ?? [];
    const ownPhotos = i % 2 ? [...photos.slice(1), ...photos.slice(0, 1)] : photos;
    const libraryHere = MOCK_IMAGE_LIBRARY.filter((img) => img.place === place.city);
    const area = i % 3 === 1 && libraryHere.length ? pick(libraryHere, i) : null;
    return {
      ...base,
      id,
      slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${id}`,
      hostId: host.id,
      isFounding: true,
      isExample: undefined,
      title,
      shortName: undefined,
      vibe,
      customVibe: undefined,
      hostNote: pick(NOTES[lifestyle], i),
      city: place.city,
      region: place.region,
      location: { city: place.area ? "Bali" : place.city, country: place.country, ...(place.area && { area: place.area }) },
      lat: place.lat,
      lng: place.lng,
      startDate: isoDay(start),
      endDate: isoDay(start + nights * DAY_MS),
      datesOpen: false,
      spotsFilled: guests + 1,
      spotsTotal: total,
      spotsInvited: undefined,
      spotsReserved: undefined,
      paymentDueAt: undefined,
      allPaidAt: undefined,
      acceptingRequests: true,
      accommodationStatus: "locked",
      currency: "EUR",
      pricePerPerson: price,
      budgetPerPerson: undefined,
      totalPrice: price * total,
      hostFeePerPerson: hosted && !hosted.included ? 150 + ((i * 11) % 4) * 50 : undefined,
      houseType: hosted ? "hosted" : "crew",
      offer: hosted ? { text: hosted.offer, included: true, ...offerExtras(hosted.offer) } : undefined,
      lifestyle,
      tags: hosted?.tags ?? pick(TAGS_OF_LIFESTYLE[lifestyle], i),
      livingForm: { duration: short ? "short" : nights === 21 ? "threeWeeks" : "month", room: "own" },
      rooms: undefined,
      placeId: undefined,
      // Bildquellen (CLAUDE.md "Bildquellen für Houses"): every third House in a library place has no photos of its own yet – an area photo
      // from the library is its cover, labelled "Area photo"; the others show their own photos.
      ...(area
        ? { photos: [area.src, ...ownPhotos.slice(1)], photoInfo: { [area.src]: { source: "area_library" as const, libraryId: area.id, license: area.license, credit: area.photographer } } }
        : { photos: ownPhotos }),
    };
  });
  return { stays: houses.map(withMockListing), users, joinRequests: requests, threads: [] };
}

function hostedTitle(h: (typeof LAUNCH_HOSTED)[number]): string {
  return h.offer.includes("surf") ? "Surf House" : h.offer.includes("yoga") ? "Yoga House" : h.offer.includes("Muay") ? "Muay Thai House" : h.offer.includes("creator") ? "Creator House" : h.offer.includes("founder") ? "Founder House" : h.offer.includes("gym") ? "Strength House" : h.offer.includes("focus") ? "Focus Sprint House" : h.offer.includes("meditation") ? "Meditation House" : "Breathwork House";
}

/**
 * The live data as example Houses (pre-launch and beta): every House marked `isExample`, without crews, chats or requests – the sample shows
 * the place, never people. Hosts stay in the data (the cards and the House page hide them).
 */
function exampleData(): AppData {
  const ids = new Set(stays.map((s) => s.id));
  return {
    users,
    stays: stays.map((s) => ({ ...s, isExample: true, kind: "suggested" as const, spotsFilled: 1, spotsInvited: undefined, spotsReserved: undefined, spotsOffered: undefined, paymentDueAt: undefined, allPaidAt: undefined })),
    joinRequests: joinRequests.filter((r) => !ids.has(r.stayId)),
    threads: threads.filter((t) => !t.houseId || !ids.has(t.houseId)),
  };
}

/**
 * The mock data for a phase. Live: the full data (~100 Houses). Pre-launch: the same Houses, all as examples. Beta: the examples and the 60
 * launch Houses (the launch mix – Canggu, Ubud, Uluwatu, Bangkok, Chiang Mai …, real hosts and crews, `isFounding`). What of it shows: getVisibleHouses (lib/data).
 */
export function getMockDataset(phase: PlatformPhase): AppData {
  if (phase === "live") return { stays, users, joinRequests, threads };
  const examples = exampleData();
  if (phase === "prelaunch") return examples;
  const beta = betaData();
  return { users, stays: [...examples.stays, ...beta.stays], joinRequests: [...examples.joinRequests, ...beta.joinRequests], threads: examples.threads };
}
