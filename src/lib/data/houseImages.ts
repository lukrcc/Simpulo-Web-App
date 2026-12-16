// The House picture collection (CLAUDE.md "Start a House – Bild automatisch"): per place several pictures, optionally with theme tags. Start a
// House picks one by itself (place + theme, else any of the place, else a calm neutral one) and "Change photo" offers a few of the place.
// Built from pictures Simpulo already has (the Suggested Houses' and the places' – public/destinations, public/mock/places, public/mock/homes),
// never from an outside listing (Airbnb & co.). Shaped for a picture API to hang on later as a fallback (Unsplash: `source`, the credit).
import type { Vibe } from "@/lib/mock";
import { SUGGESTED_HOUSES } from "./suggestedHouses";

export interface HouseImage {
  id: string;
  src: string;
  alt: string;
  /** The place keys it belongs to (lower case: a city, a region) */
  places: readonly string[];
  /** Themes it fits (empty: any) */
  tags: readonly Vibe[];
  /** "library": Simpulo's own; "api": a picture API (later – Unsplash, hotlinked, with its credit) */
  source: "library" | "api";
  photographerName?: string;
  photographerUrl?: string;
}

/**
 * A later picture API as a fallback when the library has too few for a place (TODO(backend): Unsplash over the server – the key never in the
 * browser, see lib/server/unsplash.ts). Not connected: the library is all there is for now.
 */
export type HouseImageProvider = (place: string, vibe: Vibe | null, count: number) => Promise<HouseImage[]>;

const placeDir = (dir: string) => [1, 2, 3, 4, 5].map((n) => `/mock/places/${dir}/0${n}.jpg`);

/** The places' own sets (the Simpulo Places' photos and the destinations' pictures), with the themes they suit. */
const SETS: { places: string[]; alt: string; srcs: string[]; tags?: Record<string, Vibe[]> }[] = [
  { places: ["bali", "canggu"], alt: "Canggu, Bali", srcs: ["/destinations/canggu.jpg", ...placeDir("pl-bali-canggu")], tags: { "/destinations/canggu.jpg": ["surf-water", "wellness", "social"] } },
  { places: ["bali", "ubud"], alt: "Ubud, Bali", srcs: placeDir("pl-bali-ubud"), tags: { [placeDir("pl-bali-ubud")[0]]: ["wellness"] } },
  { places: ["bangkok"], alt: "Bangkok", srcs: placeDir("pl-bkk-ari") },
  { places: ["chiang mai"], alt: "Chiang Mai", srcs: ["/destinations/chiang-mai.jpg", ...placeDir("pl-chiangmai")], tags: { "/destinations/chiang-mai.jpg": ["remote-work", "wellness"] } },
  { places: ["lisbon"], alt: "Lisbon", srcs: ["/destinations/lisbon.jpg", ...placeDir("pl-lisbon")], tags: { "/destinations/lisbon.jpg": ["founder", "creator", "social"] } },
  { places: ["mexico city"], alt: "Mexico City", srcs: placeDir("pl-cdmx") },
  { places: ["medellin"], alt: "Medellín", srcs: placeDir("pl-medellin") },
  { places: ["tbilisi"], alt: "Tbilisi", srcs: ["/destinations/tbilisi.jpg"] },
  { places: ["ericeira"], alt: "Ericeira", srcs: ["/destinations/ericeira.jpg"], tags: { "/destinations/ericeira.jpg": ["surf-water"] } },
  { places: ["madeira", "funchal"], alt: "Madeira", srcs: ["/destinations/funchal-madeira.jpg"], tags: { "/destinations/funchal-madeira.jpg": ["adventure", "remote-work"] } },
  { places: ["tarifa"], alt: "Tarifa", srcs: ["/destinations/tarifa.jpg"], tags: { "/destinations/tarifa.jpg": ["surf-water"] } },
  { places: ["krabi"], alt: "Krabi", srcs: ["/destinations/krabi.jpg"] },
  { places: ["mallorca", "palma"], alt: "Mallorca", srcs: ["/destinations/palma-mallorca.jpg"] },
  { places: ["da nang"], alt: "Da Nang", srcs: ["/mock/homes/villa-1.webp", "/mock/homes/rooftop-2.webp", "/mock/homes/desk-5.webp"] },
];

/** A calm neutral one for any place without pictures – a shared home. */
export const NEUTRAL_HOUSE_IMAGE: HouseImage = { id: "neutral-1", src: "/mock/homes/rooftop-7.webp", alt: "A shared home", places: [], tags: [], source: "library" };

const ALIASES: Record<string, string> = { "chiangmai": "chiang mai", medellín: "medellin", "ciudad de méxico": "mexico city", danang: "da nang", cdmx: "mexico city" };

/** The collection: the sets above, and each Suggested House's place picture with its theme as a tag (the same data, no new source). */
export const HOUSE_IMAGES: readonly HouseImage[] = (() => {
  const bySrc = new Map<string, HouseImage>();
  SETS.forEach((set) =>
    set.srcs.forEach((src, i) => {
      const prev = bySrc.get(src);
      const tags = set.tags?.[src] ?? [];
      bySrc.set(src, prev ? { ...prev, places: [...new Set([...prev.places, ...set.places])], tags: [...new Set([...prev.tags, ...tags])] } : { id: `img-${set.places[set.places.length - 1].replace(/\s/g, "")}-${i + 1}`, src, alt: set.alt, places: set.places, tags, source: "library" });
    }),
  );
  // A Suggested House whose picture is its place's (not a mood picture): that picture also fits its theme.
  for (const h of SUGGESTED_HOUSES) {
    const src = h.photos?.[0];
    const image = src ? bySrc.get(src) : undefined;
    if (image && h.vibe && !image.tags.includes(h.vibe)) bySrc.set(src!, { ...image, tags: [...image.tags, h.vibe] });
  }
  return [...bySrc.values()];
})();

/** The place key of a typed place ("Canggu, Bali, Indonesia" → its known keys, the most precise first). */
function keysOf(place: string): string[] {
  const q = place.toLowerCase();
  const keys = new Set<string>();
  for (const [alias, key] of Object.entries(ALIASES)) if (q.includes(alias)) keys.add(key);
  for (const image of HOUSE_IMAGES) for (const key of image.places) if (q.includes(key)) keys.add(key);
  // The most precise first: a town before its region ("canggu" before "bali").
  return [...keys].sort((a, b) => q.indexOf(a) - q.indexOf(b));
}

/** Up to `count` pictures of a place (its own first), for "Change photo". */
export function houseImagesFor(place: string, count = 5): HouseImage[] {
  const keys = keysOf(place);
  const out: HouseImage[] = [];
  for (const key of keys) for (const image of HOUSE_IMAGES) if (image.places.includes(key) && !out.includes(image)) out.push(image);
  return out.slice(0, count);
}

/** The picture a House gets by itself: place + theme, else any of the place, else the neutral one. */
export function autoHouseImage(place: string, vibe: Vibe | "" | null): HouseImage {
  const images = houseImagesFor(place, Infinity);
  return (vibe ? images.find((i) => i.tags.includes(vibe)) : undefined) ?? images[0] ?? NEUTRAL_HOUSE_IMAGE;
}
