// Simpulo's area photo library (CLAUDE.md "Bildquellen für Houses"): photos of the areas around the hubs, for a House without photos of its
// own – always labelled "Area photo". Structure only; the entries come from the data (lib/imageLibrary.ts), added in Admin › Houses ›
// Bildbibliothek. Never AI-generated images.

/** The library's places (a House matches by its city, area or region). */
export const LIBRARY_PLACES = ["Canggu", "Ubud", "Uluwatu", "Bangkok", "Chiang Mai"] as const;
/** Where an image comes from. */
export const LIBRARY_LICENSES = ["own", "unsplash", "pexels", "stock"] as const;
export type LibraryLicense = (typeof LIBRARY_LICENSES)[number];
/** A place with Houses but fewer photos than this is flagged in the admin. */
export const LIBRARY_MIN_PER_PLACE = 6;
/** Suggestions in Open a House › Cover & title. */
export const LIBRARY_SUGGESTIONS = 8;
