// Mock (dev, demo): 3–5 fitting extras per House (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras") – from what the House already
// says: its amenities, who it's for, what it's into, where it is. Fixed per House id, so server and browser agree.
import { HOUSE_EXTRAS_MAX, type HouseExtraKey } from "@/config/houseExtras";
import type { Stay } from "./mock";

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const BEACH = /bali|canggu|uluwatu|ericeira|phangan|tenerife|madeira|lisbon|lisboa|cape town|da nang|phuket|krabi|algarve|tarifa|gili|siargao|barcelona/i;

export function withHouseExtras(stay: Stay): Stay {
  if (stay.houseExtras) return stay;
  const want: HouseExtraKey[] = [];
  const add = (k: HouseExtraKey) => {
    if (!want.includes(k)) want.push(k);
  };
  const words = [stay.vibe, ...(stay.moreVibes ?? []), ...(stay.people ?? []), ...(stay.activities ?? []), ...(stay.into ?? []), stay.title].join(" ").toLowerCase();
  const where = `${stay.location.city} ${stay.city} ${stay.region}`;
  if (/surf/.test(words)) add("surfNearby");
  if (/fitness|active|gym|muay|train/.test(words)) add("gym");
  if (/wellness|yoga|calm|slow|retreat/.test(words)) add("yoga");
  if (/remote|founder|focus|creator|build|work/.test(words)) add("coworking");
  for (const a of stay.amenities ?? []) {
    if (a === "pool") add("pool");
    if (a === "wifi") add("fastWifi");
    if (a === "kitchen") add("kitchen");
    if (a === "washer") add("washer");
    if (a === "workspace") add("coworking");
  }
  if (BEACH.test(where)) add("beach");
  const n = hash(stay.id);
  // Fill up from a quiet pool, the House's own order.
  const fill: HouseExtraKey[] = ["kitchen", "fastWifi", "garden", "washer", "bikes", "rooftop", "sauna"];
  for (let i = 0; want.length < 3 && i < fill.length; i++) add(fill[(n + i) % fill.length]);
  const count = Math.min(HOUSE_EXTRAS_MAX, 3 + (n % 3), want.length);
  return { ...stay, houseExtras: want.slice(0, Math.max(3, count)) };
}

/** Everyday host lines (CLAUDE.md "House-Seite: Karten schlichter + Tiefe") – short, the way people talk. */
const EVERYDAY_WHY = [
  "I'm here for a month and want company.",
  "Working alone got lonely – I'd rather share a table.",
  "Looking for people who like early mornings.",
  "I want a routine, and people who keep it with me.",
  "Big house, too quiet. Come fill it.",
  "Cooking for one is boring.",
  "Same plan as last year, new people.",
  "I'd rather share a kitchen than eat alone.",
];

/**
 * The host's "Why this House?" in the mock (dev, demo): about one in seven left empty (no line on the House page), about half a short
 * everyday sentence, the rest the House's own text – cut to its first sentence when longer than WHY_MAX. Fixed per House id.
 */
export function withEverydayWhy(stay: Stay, max: number): Stay {
  const n = hash(`why-${stay.id}`) % 100;
  if (n < 14) return { ...stay, whyText: "" };
  if (n < 60) return { ...stay, whyText: EVERYDAY_WHY[hash(stay.id) % EVERYDAY_WHY.length] };
  const own = stay.whyText.trim();
  if (own.length <= max) return stay;
  const first = own.split(/(?<=[.!?])\s/)[0];
  return { ...stay, whyText: first.length <= max ? first : `${first.slice(0, max - 1).trimEnd()}…` };
}
