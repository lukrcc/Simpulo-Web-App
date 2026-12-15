// Fallback cover images (CLAUDE.md "Cover-Bilder"): per hub city 5, plus 5 neutral ones – shown when Unsplash isn't there (no key locally, an
// error, the rate limit). Placeholder entries from Simpulo's own image folder (public/) – to be swapped for licensed city photos. The shape is
// the search's (`CoverOption`), so the picker shows them the same way.

/** One picture to pick as a House's cover – from Unsplash, a fallback, or an upload. */
export interface CoverOption {
  id: string;
  /** The picture (Unsplash: urls.regular, linked directly – never copied) */
  url: string;
  /** The preview in the grid (Unsplash: urls.small) */
  smallUrl: string;
  alt: string;
  /** Unsplash only: the credit and the download to report when picked */
  photographerName?: string;
  photographerUrl?: string;
  downloadLocation?: string;
}

/** What a House keeps of its cover (`Stay.cover`). Unsplash pictures stay on Unsplash (hotlinked). */
export interface HouseCover {
  source: "unsplash" | "upload" | "fallback";
  url: string;
  smallUrl: string;
  photographerName?: string;
  photographerUrl?: string;
  unsplashId?: string;
}

const local = (key: string, files: readonly string[], alt: string): CoverOption[] =>
  files.map((src, i) => ({ id: `fb-${key}-${i + 1}`, url: src, smallUrl: src, alt }));

const places = (dir: string) => [1, 2, 3, 4, 5].map((n) => `/mock/places/${dir}/0${n}.jpg`);

/** The hub cities (lower case, as typed – "Bali" and its towns share one set). */
export const COVER_FALLBACKS: Record<string, CoverOption[]> = {
  bangkok: local("bangkok", places("pl-bkk-ari"), "Bangkok"),
  "chiang mai": local("chiangmai", ["/destinations/chiang-mai.jpg", ...places("pl-chiangmai").slice(0, 4)], "Chiang Mai"),
  bali: local("bali", ["/destinations/canggu.jpg", ...places("pl-bali-canggu").slice(0, 4)], "Bali"),
  lisbon: local("lisbon", ["/destinations/lisbon.jpg", ...places("pl-lisbon").slice(0, 4)], "Lisbon"),
  "mexico city": local("cdmx", places("pl-cdmx"), "Mexico City"),
  medellin: local("medellin", places("pl-medellin"), "Medellín"),
  "buenos aires": local("buenosaires", ["/mock/homes/rooftop-1.webp", "/mock/homes/kitchen-2.webp", "/mock/homes/desk-3.webp", "/mock/homes/rooftop-6.webp", "/mock/homes/villa-2.webp"], "Buenos Aires"),
  "da nang": local("danang", ["/mock/homes/villa-1.webp", "/mock/homes/rooftop-2.webp", "/mock/homes/desk-5.webp", "/mock/homes/kitchen-4.webp", "/mock/homes/villa-5.webp"], "Da Nang"),
};

/** Neutral ones for any other place. */
export const NEUTRAL_COVERS: CoverOption[] = local("neutral", ["/mock/homes/rooftop-7.webp", "/mock/homes/desk-1.webp", "/mock/homes/kitchen-1.webp", "/mock/homes/villa-4.webp", "/mock/homes/rooftop-8.webp"], "A shared home");

const ALIASES: Record<string, string> = { canggu: "bali", ubud: "bali", uluwatu: "bali", "chiangmai": "chiang mai", medellín: "medellin", "ciudad de méxico": "mexico city", "danang": "da nang" };

/** The city's fallbacks (found anywhere in the text – a city or a search), else the neutral ones. */
export function fallbackCovers(text: string): CoverOption[] {
  const q = text.toLowerCase();
  for (const [alias, key] of Object.entries(ALIASES)) if (q.includes(alias)) return COVER_FALLBACKS[key];
  for (const [key, list] of Object.entries(COVER_FALLBACKS)) if (q.includes(key)) return list;
  return NEUTRAL_COVERS;
}
