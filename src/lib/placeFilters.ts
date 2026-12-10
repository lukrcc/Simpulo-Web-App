// The Places view's own filters (CLAUDE.md "Explore – Houses | Places"): type, rooms, price per room, pool, workspaces, crew-ready – and from
// the search the crew size a place fits. They live in the URL beside Explore's filters (?ptype=villa,house&prooms=5&pprice=600&pool=1&desks=4
// &ready=1&fits=5); place, month and the free text are Explore's own (lib/exploreFilters.ts) and count for Places too.
import { convert, isCurrency } from "./currency";
import { isCrewReady } from "./crewReady";
import { placeById } from "./data/places";
import { foldPlace } from "./data/destinationTypes";
import type { ExploreFilters } from "./exploreFilters";
import { availableMonthsOf, cheapestRoom, hasPool, placeLocation, roomsOf } from "./simpuloPlaces";
import type { Place, PlaceType } from "./types";

export const PLACE_TYPE_KEYS: readonly PlaceType[] = ["villa", "house", "apartment", "loft", "coliving"];
export const ROOM_MINS = [4, 5, 6] as const;
export const DESK_MINS = [3, 4, 5] as const;
/** Price per room and month, at most (EUR). */
export const ROOM_PRICE_STEPS = [450, 600, 800, 1000] as const;
/** The search's "Crew size" for Places: a place that fits at least this many. */
export const FITS_SIZES = [3, 4, 5, 6, 7, 8] as const;

export interface PlaceFilters {
  types: PlaceType[];
  rooms: number | null;
  /** The cheapest room at most this (EUR) */
  maxPrice: number | null;
  pool: boolean;
  desks: number | null;
  crewReady: boolean;
  /** Fits a crew of at least this many (one per room) */
  fits: number | null;
}

export const EMPTY_PLACE_FILTERS: PlaceFilters = { types: [], rooms: null, maxPrice: null, pool: false, desks: null, crewReady: false, fits: null };

const num = (v: string | null) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);

export function parsePlaceFilters(params: URLSearchParams): PlaceFilters {
  return {
    types: PLACE_TYPE_KEYS.filter((t) => (params.get("ptype") ?? "").split(",").includes(t)),
    rooms: num(params.get("prooms")),
    maxPrice: num(params.get("pprice")),
    pool: params.get("pool") === "1",
    desks: num(params.get("desks")),
    crewReady: params.get("ready") === "1",
    fits: num(params.get("fits")),
  };
}

/** The Places filters as a query string on top of the URL's other parameters. */
export function withPlaceFilters(params: URLSearchParams, f: PlaceFilters): string {
  const next = new URLSearchParams(params);
  const set = (key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key));
  set("ptype", f.types.length ? f.types.join(",") : null);
  set("prooms", f.rooms ? String(f.rooms) : null);
  set("pprice", f.maxPrice ? String(f.maxPrice) : null);
  set("pool", f.pool ? "1" : null);
  set("desks", f.desks ? String(f.desks) : null);
  set("ready", f.crewReady ? "1" : null);
  set("fits", f.fits ? String(f.fits) : null);
  const query = next.toString();
  return query ? `?${query.replace(/%2C/g, ",")}` : "";
}

/** The ⚙ panel's filters that are on (not the search's crew size). */
export const placeDetailCount = (f: PlaceFilters) => [f.types.length > 0, f.rooms !== null, f.maxPrice !== null, f.pool, f.desks !== null, f.crewReady].filter(Boolean).length;

/** How many a place fits – one person per room. */
export const crewOfPlace = (p: Place) => roomsOf(p).length;

/** A place against the search (place, month, text) and the Places filters. */
export function matchesPlace(p: Place, ex: Pick<ExploreFilters, "place" | "month" | "text">, f: PlaceFilters): boolean {
  const l = p.listing;
  if (!l) return false;
  const hay = foldPlace([p.name, placeLocation(p), l.location.city, l.location.area, l.location.region ?? "", l.location.country].join(" ").toLowerCase());
  if (ex.text && !foldPlace(ex.text.toLowerCase()).split(/\s+/).every((w) => hay.includes(w))) return false;
  if (ex.place) {
    const place = placeById(ex.place);
    if (place && !hay.includes(foldPlace(place.name.split(",")[0].toLowerCase()))) return false;
  }
  if (ex.month && !availableMonthsOf(p).includes(ex.month)) return false;
  if (f.types.length && !f.types.includes(l.type)) return false;
  if (f.rooms && roomsOf(p).length < f.rooms) return false;
  if (f.maxPrice && isCurrency(p.currency) && convert(cheapestRoom(p), p.currency, "EUR") > f.maxPrice) return false;
  if (f.pool && !hasPool(p)) return false;
  if (f.desks && l.workspace.desks < f.desks) return false;
  if (f.crewReady && !isCrewReady(p)) return false;
  if (f.fits && crewOfPlace(p) < f.fits) return false;
  return true;
}
