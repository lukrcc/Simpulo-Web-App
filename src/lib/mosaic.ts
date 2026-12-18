// The House mosaic's layout (CLAUDE.md "House-Titelbilder als Mosaik der Crew"): one field per spot, fixed per capacity, the host's field the
// big one (never more than ~50 % of the area). Pure – the cards (HouseMosaic) and the server-made share image (ogCard) read the same rects.
// Rects in percent of the picture (x, y, w, h); the first is always the host's, then the others in reading order.
import { CATEGORY_COLOR, taxonomyOf, type PeopleKey } from "@/lib/data/taxonomy";

export interface MosaicRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const r = (x: number, y: number, w: number, h: number): MosaicRect => ({ x, y, w, h });
const third = 100 / 3;

/** The fields for 2–8 spots (fewer or more are clamped). */
export function mosaicLayout(capacity: number): MosaicRect[] {
  const n = Math.min(8, Math.max(2, Math.round(capacity) || 2));
  switch (n) {
    case 2: // 1 big + 1
      return [r(0, 0, 100, 50), r(0, 50, 100, 50)];
    case 3: // 1 big left + 2 stacked right
      return [r(0, 0, 50, 100), r(50, 0, 50, 50), r(50, 50, 50, 50)];
    case 4: // 1 big + 3
      return [r(0, 0, 100, 50), r(0, 50, third, 50), r(third, 50, third, 50), r(2 * third, 50, third, 50)];
    case 5: // 1 big + 4 (2 × 2)
      return [r(0, 0, 100, 50), r(0, 50, 50, 25), r(50, 50, 50, 25), r(0, 75, 50, 25), r(50, 75, 50, 25)];
    case 6: // two rows: the host 2/3 of the top row, its right column split in two; three under it
      return [r(0, 0, 2 * third, 50), r(2 * third, 0, third, 25), r(2 * third, 25, third, 25), r(0, 50, third, 50), r(third, 50, third, 50), r(2 * third, 50, third, 50)];
    case 7: // two rows of 4 columns: the host 2 columns, then 2, then 4
      return [r(0, 0, 50, 50), r(50, 0, 25, 50), r(75, 0, 25, 50), r(0, 50, 25, 50), r(25, 50, 25, 50), r(50, 50, 25, 50), r(75, 50, 25, 50)];
    default: // 8: two even rows of 4 – the host the first field
      return [0, 1, 2, 3].flatMap((i) => [r(i * 25, 0, 25, 50)]).concat([0, 1, 2, 3].map((i) => r(i * 25, 50, 25, 50)));
  }
}

/** The order of the fields' people: the big field is NEVER the host (they're named in the card's tab already) – it shows the first other
 *  member to join; the host takes the first small field. With the host alone the big field stays free (icon, "+N spots") and the host sits
 *  in field 2. Ideas: nobody. `undefined` = a free field; `null` = taken by someone not known here (mock) – just the colour. */
export function mosaicPeople<P extends { id: string }>(stay: { isExample?: boolean; hostId: string }, crew: P[], filled: number, count: number): (P | null | undefined)[] {
  if (stay.isExample) return Array.from({ length: count }, () => undefined);
  const host = crew.find((u) => u.id === stay.hostId) ?? null;
  const others = crew.filter((u) => u.id !== stay.hostId);
  const taken = Math.min(count, Math.max(filled, crew.length));
  const out: (P | null | undefined)[] = Array.from({ length: count }, () => undefined);
  // Unknown taken spots (more filled than people we know) come after the known others.
  const rest: (P | null)[] = [...others, ...Array.from({ length: Math.max(0, taken - 1 - others.length) }, () => null)];
  if (rest.length > 0) out[0] = rest.shift()!;
  if (count > 1) out[1] = host;
  for (let i = 2; i < count && rest.length > 0; i++) out[i] = rest.shift()!;
  return out;
}

/** The House's main category (its colour and icon): the first people key, "open" without any. */
export function mainCategoryOf(stay: Parameters<typeof taxonomyOf>[0]): PeopleKey {
  return taxonomyOf(stay).people[0] ?? "open";
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A free field's ground: a soft gradient in the category's colour, its angle and a faint pattern varied by House id + field index. */
export function freeFieldStyle(houseId: string, index: number, category: PeopleKey): { backgroundImage: string; backgroundColor: string; backgroundSize: string } {
  const { soft, ink } = CATEGORY_COLOR[category];
  const h = hash(`${houseId}:${index}`);
  const angle = 100 + (h % 140);
  const pattern = h % 3;
  // The pattern's size goes in its own property – a "0 0 / 12px 12px" inside background-image made the whole declaration invalid.
  const layer =
    pattern === 0
      ? `radial-gradient(circle at ${20 + (h % 60)}% ${15 + ((h >> 4) % 50)}%, ${ink}22 0, transparent 55%)`
      : pattern === 1
        ? `repeating-linear-gradient(${angle + 45}deg, ${ink}0d 0 2px, transparent 2px 14px)`
        : `radial-gradient(${ink}14 1px, transparent 1.5px)`;
  return {
    backgroundColor: soft,
    backgroundImage: `${layer}, linear-gradient(${angle}deg, ${soft}, color-mix(in srgb, ${soft} 70%, ${ink}))`,
    backgroundSize: pattern === 2 ? "12px 12px, auto" : "auto",
  };
}

/** The darkening at the mosaic's foot (title, place, price stay readable) in the category's own deep colour – a near-black shade turned the
 *  light free fields grey. White words on it hold ≥ 4.5 : 1 (the category inks are dark). */
export function mosaicShade(category: PeopleKey): string {
  const { ink } = CATEGORY_COLOR[category];
  return `linear-gradient(to bottom, transparent 45%, color-mix(in srgb, ${ink} 62%, transparent) 62%, color-mix(in srgb, ${ink} 92%, black) 100%)`;
}

/** A person without a visible photo: their initials on the category's colour. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "·";
}
