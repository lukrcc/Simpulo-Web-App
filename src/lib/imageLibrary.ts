"use client";

// The area photo library (CLAUDE.md "Bildquellen für Houses"): the entries – in dev and demo a seed of demo photos (lib/mock-imageLibrary.ts),
// plus what the admin added (AdminData.imageLibrary). TODO(backend): one collection imageLibrary/{id}, read by everyone, written by admins.
import { useMemo } from "react";
import { LIBRARY_SUGGESTIONS, type LibraryLicense } from "@/config/image-library";
import type { Lifestyle } from "@/config/house-model";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { useAdminData } from "@/lib/admin/store";
import { MOCK_IMAGE_LIBRARY } from "@/lib/mock-imageLibrary";

export interface LibraryImage {
  id: string;
  src: string;
  /** One of LIBRARY_PLACES (or another place the admin typed) */
  place: string;
  lifestyles: Lifestyle[];
  license: LibraryLicense;
  photographer: string;
  /** A demo image of the mock data – shown as such */
  demo?: boolean;
  /** YYYY-MM-DD */
  addedAt: string;
}

/** Every library image: the demo seed (not in production) and the admin's. */
export function useImageLibrary(): LibraryImage[] {
  const data = useAdminData();
  return useMemo(() => [...(USES_MOCK_DATA ? MOCK_IMAGE_LIBRARY : []), ...(data.imageLibrary ?? [])], [data.imageLibrary]);
}

/** Does a House's place text (city, area, region) belong to a library place? */
export const inPlace = (place: string, ...names: (string | undefined)[]) => names.some((n) => n && n.toLowerCase().includes(place.toLowerCase()));

/** Suggestions for a House: its place first (then its lifestyle within), at most LIBRARY_SUGGESTIONS. */
export function librarySuggestions(library: readonly LibraryImage[], where: { city?: string; region?: string }, lifestyle: Lifestyle | ""): LibraryImage[] {
  const here = library.filter((img) => inPlace(img.place, where.city, where.region));
  return here.toSorted((a, b) => Number(lifestyle !== "" && b.lifestyles.includes(lifestyle)) - Number(lifestyle !== "" && a.lifestyles.includes(lifestyle))).slice(0, LIBRARY_SUGGESTIONS);
}
