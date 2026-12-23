// ⚠ MOCK: "Host from your place" – the places a few hosts live in and saved, each with the Houses already opened in it as windows
// (Stay.placeId). Lukas (u1): his apartment in Barceloneta (one past window – "Open again") and the villa in Canggu (one coming window);
// u3: the house in Ericeira (two past windows and a coming one). Example Houses belong to nobody and are never linked.
import type { Place, PlaceCrewFacts, PlaceListing, PlaceRequest, Stay } from "./types";
import type { Thread } from "./mock";
import { placeFromListing } from "./ownPlaces";
import { RATES_PER_EUR, type CurrencyCode } from "./currency";

const SAVED_AT = "2026-05-02T10:00:00.000Z";

const MOCK_PLACES: readonly (Place & { windows: readonly string[]; /** A place over rounds with changing hosts (CLAUDE.md "Ort → Runde"): its windows link whoever hosts them */ rounds?: true })[] = [
  {
    id: "pl-u1-barceloneta",
    ownerId: "u1",
    name: "Apartment in Barceloneta",
    accommodationType: "large-apartment",
    photos: ["/mock/houses/s34/3.webp", "/mock/houses/s34/1.webp", "/mock/houses/s34/2.webp"],
    rooms: 5,
    freeSpots: 4,
    rules: ["Quiet after 23:00 – the neighbours are lovely", "Shoes off inside"],
    address: { city: "Barceloneta", region: "Barcelona, Spain", street: "Carrer de la Sal 12" },
    rentFrom: "2026-01-01",
    rentTo: "2027-12-31",
    monthlyRent: 2400,
    currency: "EUR",
    allowedToHost: true,
    createdAt: SAVED_AT,
    // Owner view (CLAUDE.md "Besitzer-Ansicht"): listed, waiting for the team's review.
    listing: { type: "apartment", location: { city: "Barcelona", area: "Barceloneta", country: "Spain" }, roomKinds: ["private", "private", "private", "private", "shared"], beds: 6, workspace: { wifiMbps: 300, desks: 3 }, extras: ["Balcony", "Beach 3 min"], minStayWeeks: 3, availability: [{ from: "2027-03-01", to: "2027-07-31" }], price: { mode: "month", amount: 2400 }, ownerHosts: false, status: "in_review", licenseConfirmed: true },
    windows: ["s54"],
  },
  {
    id: "pl-u1-canggu",
    ownerId: "u1",
    name: "Villa in Canggu",
    accommodationType: "villa",
    photos: ["/mock/houses/s1/3.webp", "/mock/houses/s1/1.webp", "/mock/houses/s1/2.webp"],
    rooms: 5,
    freeSpots: 4,
    rules: ["Gym before breakfast is optional, the smoothie isn't", "No outdoor shoes by the pool"],
    address: { city: "Canggu", region: "Bali, Indonesia" },
    rentFrom: "2026-11-01",
    rentTo: "2027-06-30",
    monthlyRent: 45_000_000,
    currency: "IDR",
    allowedToHost: true,
    createdAt: "2026-09-14T08:30:00.000Z",
    // Owner view: live – crews ask for it (MOCK_PLACE_REQUESTS); Lukas lives there, so it becomes a Hosted House.
    listing: { type: "villa", location: { city: "Canggu", area: "Pererenan", country: "Indonesia" }, roomKinds: ["private", "private", "private", "private", "private"], beds: 5, workspace: { wifiMbps: 250, desks: 5 }, extras: ["Pool", "Home gym"], minStayWeeks: 3, availability: [{ from: "2027-01-01", to: "2027-02-28" }, { from: "2027-04-01", to: "2027-06-30" }], price: { mode: "month", amount: 45_000_000 }, ownerHosts: true, status: "live", licenseConfirmed: true },
    windows: ["s1"],
  },
  {
    id: "pl-u3-ericeira",
    ownerId: "u3",
    name: "House in Ericeira",
    accommodationType: "house",
    photos: ["/mock/houses/s24/1.webp", "/mock/houses/s24/2.webp", "/mock/houses/s24/3.webp"],
    rooms: 4,
    freeSpots: 3,
    rules: ["Boards dry outside", "Last one up locks the door"],
    address: { city: "Ericeira", region: "Portugal" },
    rentFrom: "2026-06-01",
    rentTo: "2027-09-30",
    monthlyRent: 1900,
    currency: "EUR",
    allowedToHost: true,
    createdAt: "2026-06-03T09:00:00.000Z",
    windows: ["s24", "s9", "s55"],
  },
  {
    // Place → Round: three rounds, two hosts – u9 hosted two, then passed the keys to u5.
    id: "pl-chiangmai",
    ownerId: "u9",
    name: "Mountain house in Chiang Mai",
    accommodationType: "house",
    photos: ["/mock/houses/s5/1.webp", "/mock/houses/s5/2.webp", "/mock/houses/s5/3.webp"],
    rooms: 6,
    freeSpots: 5,
    rules: ["Headphones in shared spaces", "Guests only with a heads-up"],
    address: { city: "Chiang Mai", region: "Thailand" },
    rentFrom: "2026-07-01",
    rentTo: "2027-06-30",
    monthlyRent: 2100,
    currency: "EUR",
    allowedToHost: true,
    createdAt: "2026-06-01T07:00:00.000Z",
    windows: ["s5a", "s5b", "s5"],
    rounds: true,
  },
];

/** ⚠ MOCK (CLAUDE.md "Simpulo Places"): six live listed places – Bangkok 3, Bali 3 – by owners among the extra hosts; photos from the home
 *  photo pool (public/mock/homes), five each. Booked only as a House, never alone. */
const HOME = (names: string[]) => names.map((n) => `/mock/homes/${n}.webp`);
const LISTED: readonly { id: string; ownerId: string; name: string; accommodationType: string; photos: string[]; currency: Place["currency"]; listing: PlaceListing }[] = [
  { id: "pl-bkk-ari", ownerId: "p1", name: "Ari townhouse with roof terrace", accommodationType: "house", photos: HOME(["rooftop-1", "table-1", "kitchen-1", "desk-1", "villa-1"]), currency: "THB",
    listing: { type: "house", location: { city: "Bangkok", area: "Ari", country: "Thailand" }, roomKinds: ["private", "private", "private", "private"], beds: 4, workspace: { wifiMbps: 500, desks: 4 }, extras: ["Roof terrace", "Washing machine"], minStayWeeks: 4, availability: [{ from: "2027-01-01", to: "2027-06-30" }], price: { mode: "month", amount: 160_000 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-bkk-thonglor", ownerId: "p2", name: "Thonglor apartment, 4 bedrooms", accommodationType: "large-apartment", photos: HOME(["desk-2", "kitchen-2", "table-2", "rooftop-2", "villa-2"]), currency: "THB",
    listing: { type: "apartment", location: { city: "Bangkok", area: "Thonglor", country: "Thailand" }, roomKinds: ["private", "private", "private", "private"], beds: 4, workspace: { wifiMbps: 300, desks: 3 }, extras: ["Pool", "Gym"], minStayWeeks: 2, availability: [{ from: "2026-12-01", to: "2026-12-31" }, { from: "2027-02-01", to: "2027-04-30" }, { from: "2027-07-01", to: "2027-09-30" }], price: { mode: "room", amount: 28_000 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-bkk-sathorn", ownerId: "p3", name: "Sathorn coliving floor", accommodationType: "coliving", photos: HOME(["table-3", "desk-3", "kitchen-4", "rooftop-6", "villa-4"]), currency: "THB",
    listing: { type: "coliving", location: { city: "Bangkok", area: "Sathorn", country: "Thailand" }, roomKinds: ["private", "private", "private", "private", "private", "private"], beds: 6, workspace: { wifiMbps: 1000, desks: 8 }, extras: ["Coworking", "Cleaning weekly"], minStayWeeks: 2, availability: [{ from: "2027-01-15", to: "2027-12-31" }], price: { mode: "room", amount: 24_000 }, ownerHosts: true, status: "in_review", licenseConfirmed: true } },
  { id: "pl-bali-canggu", ownerId: "p4", name: "Berawa villa with pool", accommodationType: "villa", photos: HOME(["villa-5", "kitchen-5", "table-6", "desk-4", "rooftop-7"]), currency: "IDR",
    listing: { type: "villa", location: { city: "Canggu", area: "Berawa", country: "Indonesia" }, roomKinds: ["private", "private", "private", "private", "private"], beds: 5, workspace: { wifiMbps: 200, desks: 5 }, extras: ["Pool", "Scooters", "Cleaning twice a week"], minStayWeeks: 4, availability: [{ from: "2027-03-01", to: "2027-08-31" }], price: { mode: "month", amount: 75_000_000 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-bali-ubud", ownerId: "p5", name: "Ubud jungle house", accommodationType: "house", photos: HOME(["villa-8", "table-7", "kitchen-7", "desk-5", "rooftop-8"]), currency: "IDR",
    listing: { type: "house", location: { city: "Ubud", area: "Penestanan", country: "Indonesia" }, roomKinds: ["private", "private", "private", "shared"], beds: 5, workspace: { wifiMbps: 100, desks: 3 }, extras: ["Yoga deck", "Garden"], minStayWeeks: 3, availability: [{ from: "2027-02-01", to: "2027-05-31" }], price: { mode: "month", amount: 48_000_000 }, ownerHosts: true, status: "live", licenseConfirmed: true } },
  { id: "pl-bali-uluwatu", ownerId: "p6", name: "Uluwatu cliff villa", accommodationType: "villa", photos: HOME(["villa-1", "rooftop-1", "desk-8", "kitchen-1", "table-1"]), currency: "IDR",
    listing: { type: "villa", location: { city: "Uluwatu", area: "Bingin", country: "Indonesia" }, roomKinds: ["private", "private", "private", "private"], beds: 4, workspace: { wifiMbps: 150, desks: 4 }, extras: ["Pool", "Surfboard rack"], minStayWeeks: 2, availability: [{ from: "2027-04-01", to: "2027-10-31" }], price: { mode: "room", amount: 14_000_000 }, ownerHosts: false, status: "paused", licenseConfirmed: true } },
  // Places for users (CLAUDE.md "Places für Nutzer"): five more across the hubs – Koh Phangan, Lisbon, Tenerife, Mexico City, Medellín.
  { id: "pl-kpg", ownerId: "p7", name: "Srithanu house above the bay", accommodationType: "house", photos: [...HOME(["villa-2", "table-2"]), "/mock/houses/s30/1.webp", ...HOME(["kitchen-2", "desk-2"])], currency: "THB",
    listing: { type: "house", location: { city: "Koh Phangan", area: "Srithanu", country: "Thailand" }, roomKinds: ["private", "private", "private", "private", "private"], beds: 5, workspace: { wifiMbps: 120, desks: 4 }, extras: ["Sea view", "Yoga deck"], minStayWeeks: 3, availability: [{ from: "2027-01-01", to: "2027-08-31" }], price: { mode: "room", amount: 0 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-lisbon", ownerId: "p9", name: "Príncipe Real flat, 5 bedrooms", accommodationType: "large-apartment", photos: [...HOME(["table-3", "desk-3"]), "/mock/houses/s27/1.webp", ...HOME(["kitchen-4", "rooftop-2"])], currency: "EUR",
    listing: { type: "apartment", location: { city: "Lisbon", area: "Príncipe Real", country: "Portugal" }, roomKinds: ["private", "private", "private", "private", "private"], beds: 5, workspace: { wifiMbps: 500, desks: 5 }, extras: ["Balcony", "Tram 2 min"], minStayWeeks: 4, availability: [{ from: "2027-02-01", to: "2027-09-30" }], price: { mode: "room", amount: 0 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-tenerife", ownerId: "p10", name: "El Médano house with garden", accommodationType: "house", photos: [...HOME(["villa-4", "rooftop-6"]), "/mock/houses/s36/1.webp", ...HOME(["table-6", "desk-4"])], currency: "EUR",
    listing: { type: "house", location: { city: "Tenerife", area: "El Médano", country: "Spain" }, roomKinds: ["private", "private", "private", "private", "private"], beds: 5, workspace: { wifiMbps: 300, desks: 4 }, extras: ["Garden", "Kite spot 5 min"], minStayWeeks: 3, availability: [{ from: "2027-01-01", to: "2027-12-31" }], price: { mode: "room", amount: 0 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-cdmx", ownerId: "p11", name: "Roma Norte loft", accommodationType: "large-apartment", photos: [...HOME(["desk-5", "kitchen-5"]), "/mock/houses/s40/1.webp", ...HOME(["rooftop-7", "table-7"])], currency: "MXN",
    listing: { type: "loft", location: { city: "Mexico City", area: "Roma Norte", country: "Mexico" }, roomKinds: ["private", "private", "private", "private"], beds: 4, workspace: { wifiMbps: 400, desks: 6 }, extras: ["Rooftop", "Coworking table"], minStayWeeks: 4, availability: [{ from: "2027-03-01", to: "2027-10-31" }], price: { mode: "room", amount: 0 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
  { id: "pl-medellin", ownerId: "p12", name: "Laureles house with terrace", accommodationType: "house", photos: [...HOME(["villa-8", "table-1"]), "/mock/houses/s44/1.webp", ...HOME(["kitchen-7", "desk-8"])], currency: "COP",
    listing: { type: "house", location: { city: "Medellín", area: "Laureles", country: "Colombia" }, roomKinds: ["private", "private", "private", "private", "private"], beds: 5, workspace: { wifiMbps: 300, desks: 5 }, extras: ["Terrace", "Washing machine"], minStayWeeks: 4, availability: [{ from: "2027-02-01", to: "2027-11-30" }], price: { mode: "room", amount: 0 }, ownerHosts: false, status: "live", licenseConfirmed: true } },
];

/**
 * ⚠ MOCK (CLAUDE.md "Places für Nutzer"): what users see of the twelve live places – the type, the region, one line, Curated, outdoor space
 * and the rooms one by one (prices in EUR, kept in the place's own currency: Asia ~350–650 €, Europe and Latin America ~600–1,100 €). Two
 * places that were Host-from-your-place only (Ericeira, Chiang Mai) are listed now too – with their Houses as "Houses here".
 */
type RoomSeed = readonly [name: string, sizeM2: number, ensuite: boolean, eur: number];
const FOR_USERS: Record<string, { type: PlaceListing["type"]; region: string; text: string; curated: boolean; outdoor: boolean; rooms: readonly RoomSeed[]; /** A business provider's name – else a private owner */ business?: string }> = {
  "pl-u1-canggu": { type: "house", region: "Bali", text: "A quiet villa off the rice fields – a pool, a home gym and a long table for five.", curated: true, outdoor: true,
    rooms: [["Garden room", 18, true, 560], ["Pool room", 16, true, 520], ["Corner room", 14, false, 450], ["Loft room", 15, false, 470], ["Small room", 11, false, 420]] },
  "pl-bali-canggu": { business: "PT Berawa Living", type: "house", region: "Bali", text: "A modern villa five minutes from Berawa beach, with a pool and fast Wi-Fi in every room.", curated: true, outdoor: true,
    rooms: [["Master suite", 24, true, 650], ["Pool room", 18, true, 560], ["Garden room", 16, true, 520], ["Studio room", 14, false, 470], ["Small room", 11, false, 450]] },
  "pl-bali-ubud": { type: "house", region: "Bali", text: "A wooden house in the jungle above Penestanan – mornings on the yoga deck, evenings in the garden.", curated: false, outdoor: true,
    rooms: [["Jungle room", 17, true, 480], ["Deck room", 15, false, 420], ["Garden room", 14, false, 390], ["Small room", 11, false, 350]] },
  "pl-bkk-ari": { type: "house", region: "Central Thailand", text: "A three-floor townhouse in leafy Ari with a roof terrace for sunset dinners.", curated: true, outdoor: true,
    rooms: [["Top floor", 20, true, 520], ["Terrace room", 16, true, 470], ["Middle room", 14, false, 420], ["Street room", 12, false, 380]] },
  "pl-bkk-thonglor": { type: "apartment", region: "Central Thailand", text: "A large high-floor apartment in Thonglor – a pool on the roof and cafés downstairs.", curated: false, outdoor: false,
    rooms: [["City view", 18, true, 560], ["Corner room", 15, false, 470], ["Quiet room", 13, false, 430], ["Small room", 11, false, 400]] },
  "pl-chiangmai": { type: "house", region: "Northern Thailand", text: "A mountain house outside the old city, cool at night, with a big garden and two desks per floor.", curated: true, outdoor: true,
    rooms: [["Mountain view", 18, true, 420], ["Garden room", 16, true, 400], ["Studio room", 15, false, 380], ["Corner room", 14, false, 370], ["Small room", 12, false, 360], ["Box room", 10, false, 350]] },
  "pl-u3-ericeira": { type: "house", region: "Lisbon district", text: "A surf house ten minutes' walk from Ribeira d'Ilhas – boards dry outside, the kitchen is the heart.", curated: true, outdoor: true,
    rooms: [["Ocean room", 18, true, 850], ["Garden room", 15, false, 720], ["Attic", 14, false, 680], ["Small room", 11, false, 650]] },
  "pl-kpg": { type: "house", region: "Surat Thani", text: "A hillside house above Srithanu with a sea view and a yoga deck – the beach is a scooter ride away.", curated: false, outdoor: true,
    rooms: [["Sea view", 18, true, 520], ["Deck room", 16, true, 470], ["Garden room", 14, false, 420], ["Corner room", 13, false, 400], ["Small room", 11, false, 380]] },
  "pl-lisbon": { business: "Casa Graça Lda.", type: "apartment", region: "Lisbon", text: "A large old flat with high ceilings, a balcony over the garden square and the tram at the door.", curated: true, outdoor: false,
    rooms: [["Balcony room", 20, true, 1000], ["Garden view", 17, false, 900], ["Library room", 15, false, 850], ["Courtyard room", 14, false, 800], ["Small room", 11, false, 750]] },
  "pl-tenerife": { type: "house", region: "Canary Islands", text: "A whitewashed house with a garden in El Médano – wind for the kiters, sun all year.", curated: false, outdoor: true,
    rooms: [["Garden suite", 20, true, 800], ["Sea room", 16, true, 720], ["Patio room", 14, false, 660], ["Corner room", 13, false, 640], ["Small room", 11, false, 600]] },
  "pl-cdmx": { business: "Imprenta Roma S.A. de C.V.", type: "loft", region: "CDMX", text: "An open loft in an old printing house in Roma Norte – a long work table and a rooftop.", curated: true, outdoor: true,
    rooms: [["Window room", 18, true, 800], ["Studio room", 16, false, 720], ["Quiet room", 14, false, 650], ["Small room", 12, false, 600]] },
  "pl-medellin": { type: "house", region: "Antioquia", text: "A house with a big terrace in calm Laureles – green streets, cafés and the stadium nearby.", curated: false, outdoor: true,
    rooms: [["Terrace suite", 20, true, 750], ["Garden room", 16, true, 700], ["Middle room", 14, false, 660], ["Corner room", 13, false, 630], ["Small room", 11, false, 600]] },
};
/** The Host-from-your-place places listed now too (owner lives there – a Hosted House). */
const LISTED_TOO: Record<string, Omit<PlaceListing, "rooms" | "status">> = {
  "pl-u3-ericeira": { type: "house", location: { city: "Ericeira", area: "Ribeira d'Ilhas", country: "Portugal" }, roomKinds: ["private", "private", "private", "private"], beds: 4, workspace: { wifiMbps: 200, desks: 3 }, extras: ["Board room", "Garden"], minStayWeeks: 3, availability: [{ from: "2027-01-01", to: "2027-09-30" }], price: { mode: "room", amount: 0 }, ownerHosts: true, licenseConfirmed: true },
  "pl-chiangmai": { type: "house", location: { city: "Chiang Mai", area: "Mae Rim", country: "Thailand" }, roomKinds: ["private", "private", "private", "private", "private", "private"], beds: 6, workspace: { wifiMbps: 150, desks: 6 }, extras: ["Big garden", "Mountain view"], minStayWeeks: 3, availability: [{ from: "2026-12-01", to: "2027-06-30" }], price: { mode: "room", amount: 0 }, ownerHosts: true, licenseConfirmed: true },
};

/**
 * ⚠ MOCK (CLAUDE.md "Places-Karten – Menschen im Ausschnitt"): who said "I'd join" (the opt-in on the place's page) – so every variant of the
 * card's notch shows: a friend of Lukas (u12, u15 → "Kai wants to go"), others ("Lena +2 want to go"), one person; the rest without anyone.
 * Two places listed less than 14 days ago ("New"). Saved hearts never feed this – they stay private.
 */
const WANT_TO_GO: Record<string, string[]> = {
  "pl-bali-canggu": ["u12", "u30", "u24"],
  "pl-bali-ubud": ["u25", "u31", "u33"],
  "pl-bkk-ari": ["u26"],
  "pl-lisbon": ["u15", "u27"],
  // CLAUDE.md "Places im Produkt": interest in Bangkok and Chiang Mai too.
  "pl-bkk-thonglor": ["u28", "u32"],
  "pl-chiangmai": ["u29"],
};
/** ⚠ MOCK (CLAUDE.md "Places im Produkt"): Houses that live in a Simpulo Place (simpuloPlaceId) – the booked IRL House Bangkok in Thonglor. */
// CLAUDE.md "House-Seite: Kopf mit Cover, Details in Farbe": three more Houses live in a Simpulo Place, so its "o" line shows in the demo.
const SIMPULO_LINKS: Record<string, string> = { s22: "pl-bkk-thonglor", s13: "pl-bali-ubud", s44: "pl-bali-canggu", x8: "pl-lisbon" };
const LISTED_AT: Record<string, string> = { "pl-kpg": "2026-12-02T09:00:00.000Z", "pl-tenerife": "2026-12-06T09:00:00.000Z" };

/** The users' view of a place: the type, region, line, Curated, outdoor space, the rooms (EUR → the place's currency) and the rent as their sum. */
function forUsers(place: Place): Place {
  const seed = FOR_USERS[place.id];
  const base = place.listing ?? (LISTED_TOO[place.id] ? { ...structuredClone(LISTED_TOO[place.id]), status: "live" as const } : undefined);
  if (!seed || !base) return place;
  const rate = RATES_PER_EUR[place.currency as CurrencyCode] ?? 1;
  const round = (n: number) => (rate >= 1000 ? Math.round(n / 10_000) * 10_000 : rate >= 10 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10);
  const rooms = seed.rooms.map(([name, sizeM2, ensuite, eur], i) => ({ id: `${place.id}-r${i + 1}`, name, sizeM2, ensuite, pricePerMonth: round(eur * rate) }));
  const monthlyRent = rooms.reduce((sum, r) => sum + r.pricePerMonth, 0);
  const area = `${base.location.city}, ${seed.region}`;
  return {
    ...place,
    ...(WANT_TO_GO[place.id] && { wantToGo: [...WANT_TO_GO[place.id]] }),
    ...(LISTED_AT[place.id] && { createdAt: LISTED_AT[place.id] }),
    // Local paths by the scheme /mock/places/<id>/01.jpg … 05.jpg – while a file is missing, the page tone shows (places/PlacePhoto.tsx).
    photos: [1, 2, 3, 4, 5].map((n) => `/mock/places/${place.id}/0${n}.jpg`),
    monthlyRent,
    listing: {
      ...base,
      area,
      exactAddress: `${base.location.area} ${12 + place.id.length}, ${base.location.city}`,
      operator: "owner",
      legal: seed.business
        ? { providerType: "business", details: `${seed.business} · Registered in ${base.location.country} · Tax ID on file with Simpulo (mock).` }
        : { providerType: "private", details: `Private owner in ${base.location.country}. Simpulo holds the owner's identity and address (mock).` },
      type: seed.type,
      location: { ...base.location, region: seed.region },
      shortDescription: seed.text,
      curated: seed.curated,
      outdoorSpace: seed.outdoor,
      rooms,
      roomKinds: rooms.map(() => "private" as const),
      price: { mode: "month", amount: monthlyRent },
    },
  };
}

/** ⚠ MOCK (CLAUDE.md "Crew-ready-Standard"): the crew facts of the listed places – most are crew-ready; Thonglor (one bathroom for four),
 *  Sathorn (a coliving floor, not the whole place) and Lukas's Barceloneta apartment (no photo of every bedroom yet) are not. */
const CREW_FACTS: Record<string, PlaceCrewFacts> = {
  "pl-u1-barceloneta": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: false, extras: ["rooftop"] },
  "pl-u1-canggu": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 4, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["pool", "garden"] },
  "pl-bkk-ari": { entireUnit: true, bedroomsWithDoor: 4, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["rooftop"] },
  "pl-bkk-thonglor": { entireUnit: true, bedroomsWithDoor: 3, bathrooms: 1, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["pool"] },
  "pl-bkk-sathorn": { entireUnit: false, bedroomsWithDoor: 6, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["design"] },
  "pl-bali-canggu": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 5, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["pool", "garden", "design"] },
  "pl-bali-ubud": { entireUnit: true, bedroomsWithDoor: 4, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["garden"] },
  "pl-bali-uluwatu": { entireUnit: true, bedroomsWithDoor: 4, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["pool", "design"] },
  "pl-chiangmai": { entireUnit: true, bedroomsWithDoor: 6, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["garden"] },
  "pl-u3-ericeira": { entireUnit: true, bedroomsWithDoor: 4, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["garden"] },
  "pl-kpg": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["garden"] },
  "pl-lisbon": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["design"] },
  "pl-tenerife": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["garden", "pool"] },
  "pl-cdmx": { entireUnit: true, bedroomsWithDoor: 4, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["rooftop", "design"] },
  "pl-medellin": { entireUnit: true, bedroomsWithDoor: 5, bathrooms: 3, commonArea: true, kitchen: true, photosPerBedroom: true, extras: ["rooftop"] },
};
/** ⚠ MOCK (CLAUDE.md "Einstieg für Besitzer"): the Ari townhouse was listed by the team for its owner – Simpulo runs it. */
const ADMIN_LISTED: Record<string, Partial<PlaceListing>> = {
  "pl-bkk-ari": { createdByAdmin: true, managedBySimpulo: true, ownerContact: { whatsapp: "+66 81 234 5678", email: "ari-owner@example.com" } },
};
const withCrew = (place: Place): Place =>
  place.listing ? { ...place, listing: { ...place.listing, ...(CREW_FACTS[place.id] && { crew: structuredClone(CREW_FACTS[place.id]) }), ...structuredClone(ADMIN_LISTED[place.id] ?? {}) } } : place;

/** The mock places, and the Houses with their `placeId` – only real Houses of the place's owner, never an example. */
export function withMockPlaces(stays: Stay[]): { stays: Stay[]; places: Place[] } {
  const placeOf = new Map(MOCK_PLACES.flatMap((p) => p.windows.map((id) => [id, p] as const)));
  // Only a House in the place's own town is its window (the foundation pass moves some Houses to the hubs – "Quiet Corner Pererenan" is no
  // window of the apartment in Barceloneta). CLAUDE.md "Owner view – Messages" › Mock consistent.
  const names = (xs: (string | undefined)[]) => xs.filter((x): x is string => Boolean(x)).map((x) => x.toLowerCase());
  const sameTown = (s: Stay, p: Place) => {
    const here = names([p.address.city, p.address.region, p.listing?.location.city, p.listing?.location.area]);
    return names([s.city, s.region, s.location?.city, s.location?.area]).some((n) => here.some((h) => h.includes(n) || n.includes(h)));
  };
  return {
    stays: stays.map((s) => {
      const place = placeOf.get(s.id);
      // A House in a Simpulo Place has no outside listing.
      const linked = SIMPULO_LINKS[s.id] && !s.isExample ? { ...s, simpuloPlaceId: SIMPULO_LINKS[s.id], listing: undefined, accommodationLink: undefined } : s;
      return place && !s.isExample && (place.rounds || s.hostId === place.ownerId) && sameTown(s, place) ? { ...linked, placeId: place.id } : linked;
    }),
    places: MOCK_PLACES.map((entry) => {
      const { windows, rounds, ...place } = entry;
      void windows;
      void rounds;
      return { ...place, photos: [...place.photos], rules: [...place.rules], address: { ...place.address }, ...(place.listing && { listing: structuredClone(place.listing) }) };
    }).concat(LISTED.map(({ listing, ...base }) => placeFromListing({ ...base, photos: [...base.photos], createdAt: SAVED_AT }, structuredClone(listing)))).map(forUsers).map(withCrew),
  };
}

/** ⚠ MOCK (CLAUDE.md "Besitzer-Ansicht"): two crews asking Lukas for his live villa in Canggu, both still open. */
export const MOCK_PLACE_REQUESTS: readonly PlaceRequest[] = [
  { id: "pr-1", placeId: "pl-u1-canggu", houseTitle: "Founders month in Canggu", hostId: "u5", crewIds: ["u5", "u2", "u7", "u12"], from: "2027-04-03", to: "2027-05-01", createdAt: "2026-12-06T09:20:00.000Z", status: "pending" },
  // Booked: IRL House Bangkok (s22) in the Thonglor apartment – its crew (Lukas among them) sees the owner chat in the House's info.
  { id: "pr-3", placeId: "pl-bkk-thonglor", houseTitle: "IRL House Bangkok", hostId: "u19", crewIds: ["u19", "u1", "u7", "u2"], from: "2026-12-06", to: "2026-12-20", createdAt: "2026-10-18T10:00:00.000Z", status: "confirmed", stayId: "s22" },
  { id: "pr-2", placeId: "pl-u1-canggu", houseTitle: "Surf & focus, May", hostId: "u8", crewIds: ["u8", "u4", "u10"], from: "2027-05-08", to: "2027-06-05", createdAt: "2026-12-05T16:45:00.000Z", status: "pending" },
];

/** The owner chat's id for a request – one per booking/request (CLAUDE.md "Owner view – Messages"). */
export const ownerThreadId = (requestId: string) => `owner-${requestId}`;

/** ⚠ MOCK: an owner chat per request (owner ↔ the crew), with a few lines – apart from the crew's own House chat. */
export function mockOwnerThreads(places: readonly Place[], requests: readonly PlaceRequest[]): Thread[] {
  const LINES: Record<string, readonly [who: "host" | "owner", text: string, at: string][]> = {
    "pr-1": [["host", "Hi! We're four founders looking for a quiet month to build – is the gym usable at 6 am?", "2026-12-06T09:25:00.000Z"]],
    "pr-2": [["host", "Hey, would early check-in on the 8th work? Our flight lands at 7.", "2026-12-05T16:50:00.000Z"]],
    "pr-3": [
      ["owner", "Welcome to Thonglor! The code for the door comes the day before you arrive.", "2026-12-04T08:00:00.000Z"],
      ["host", "Thank you – can we use the rooftop for a stream on Saturday evening?", "2026-12-04T09:10:00.000Z"],
      ["owner", "Of course, just keep it down after 22:00 for the neighbours.", "2026-12-04T10:30:00.000Z"],
    ],
  };
  return requests.flatMap((r) => {
    const place = places.find((p) => p.id === r.placeId);
    if (!place) return [];
    const id = ownerThreadId(r.id);
    const messages = (LINES[r.id] ?? []).map(([who, text, at], i) => ({ id: `${id}-${i}`, threadId: id, senderId: who === "owner" ? place.ownerId : r.hostId, text, createdAt: at }));
    return [{ id, type: "owner" as const, placeRequestId: r.id, placeId: place.id, participantIds: [place.ownerId, ...r.crewIds.filter((u) => u !== place.ownerId)], messages }];
  });
}
