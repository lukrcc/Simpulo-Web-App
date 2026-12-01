// Where a House's photos come from (CLAUDE.md "Bildquellen für Houses"): the host's own photos of the place, or area photos from Simpulo's
// library (honestly labelled "Area photo"); a link to the listing is only a link – never its pictures. No AI-generated images as House
// photos. One place to read it, so card, House page and Open a House agree.
import type { Stay } from "@/lib/mock";

export type PhotoSource = "own" | "area_library" | "listing_preview";
export interface PhotoInfo {
  source: PhotoSource;
  /** Library photos: the library entry, its licence and photographer */
  libraryId?: string;
  license?: string;
  credit?: string;
  /** Who added it (user id) */
  uploadedBy?: string;
  /** The listing's preview image as the cover (release "previewImageAsCover"): its domain and link – shown as "Photo: {domain}" */
  domain?: string;
  link?: string;
}
/** The cover's listing credit, when the cover is the listing's preview image. */
export const coverListing = (stay: Pick<Stay, "photoInfo" | "photos">): PhotoInfo | null => {
  const info = stay.photos?.[0] ? stay.photoInfo?.[stay.photos[0]] : undefined;
  return info?.source === "listing_preview" ? info : null;
};

/** A photo's source (unset: the host's own). */
export const photoSourceOf = (stay: Pick<Stay, "photoInfo">, src: string | undefined): PhotoSource => (src ? (stay.photoInfo?.[src]?.source ?? "own") : "own");
/** The cover (first photo) is an area photo – it carries the "Area photo" label. */
export const coverIsArea = (stay: Pick<Stay, "photoInfo" | "photos">) => photoSourceOf(stay, stay.photos?.[0]) === "area_library";
/** A listing's domain ("airbnb.com"). */
export function listingDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
