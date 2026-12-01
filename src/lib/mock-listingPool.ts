// Mock (dev, demo): the links to the place behind the analysis' Houses (CLAUDE.md "Unterkunfts-Links auswerten") – per hub a small pool of
// listings that crews book again and again (the first ones most, and full Houses more often in the good ones), so Admin › Analyse › Orte ›
// Unterkünfte and "Places crews loved" have something to show. Deterministic.
import type { HouseOutcome } from "./data/adapter";
import { normalizeListing } from "./listings";

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const NAMES = ["Villa Kayu", "Casa Luz", "The Long House", "Garden Loft", "Rumah Teduh", "Sunset Rooftop", "Courtyard House", "Blue Door"];

function poolOf(hub: string) {
  const s = slug(hub);
  return NAMES.map((name, i) => {
    const n = hash(`${hub}-${i}`);
    const url =
      i % 4 === 0 || i === 5
        ? `https://www.airbnb.com/rooms/${(n % 900_000_000) + 40_000_000}`
        : i % 4 === 1
          ? `https://www.booking.com/hotel/xx/${slug(name)}-${s}.html`
          : i % 4 === 2
            ? `https://www.vrbo.com/${(n % 9_000_000) + 1_000_000}`
            : `https://www.flatio.com/rent/${slug(name)}-${s}`;
    return { ...normalizeListing(url)!, title: `${name} ${hub}` };
  });
}

export function withListingPool(out: HouseOutcome[]): HouseOutcome[] {
  const pools = new Map<string, ReturnType<typeof poolOf>>();
  return out.map((o) => {
    const h = hash(`listing-${o.id}`);
    if (h % 100 >= 62) return o;
    const pool = pools.get(o.hub) ?? poolOf(o.hub);
    pools.set(o.hub, pool);
    // Full Houses lean to the first four listings; the rest spread over all (the first ones a little more).
    const full = o.fillRate >= 0.999;
    const r = ((h >>> 8) % 1000) / 1000;
    const index = full ? Math.floor(Math.pow(r, 1.6) * 4) : Math.floor(Math.pow(r, 1.2) * pool.length);
    return { ...o, listing: pool[Math.min(pool.length - 1, index)] };
  });
}
