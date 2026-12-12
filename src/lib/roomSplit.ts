// Open a House › Crew & rooms (CLAUDE.md "Open-a-House-Flow neu"): the whole rent split over the rooms by tier (small 0.8 · standard 1 ·
// large 1.2, an own bath +0.15 – config/policies.ts ROOM_SPLIT), the rents add up to the whole rent exactly (the rounding rest goes to the
// largest room), each guest pays their rent + the guests' fee, the host their own rent (HOST_PAYS_FEE_ON_OWN_ROOM). Manual rents (Advanced)
// replace the split when every room has one.
import { HOST_PAYS_FEE_ON_OWN_ROOM, ROOM_SPLIT } from "@/config/policies";
import { feeForStay } from "@/lib/fees";

export type RoomTierKey = "small" | "standard" | "large";
export interface RoomInput {
  tier: RoomTierKey;
  ownBath: boolean;
  /** Advanced: a rent typed by hand ("" = split) */
  manual: string;
}
export interface RoomShare {
  tier: RoomTierKey;
  ownBath: boolean;
  rent: number;
  pays: number;
  host: boolean;
}

export const weightOf = (r: Pick<RoomInput, "tier" | "ownBath">) => ROOM_SPLIT[r.tier] + (r.ownBath ? ROOM_SPLIT.ownBath : 0);
export const withFee = (rent: number, months = 1) => Math.round(rent + feeForStay(rent, months));

/** The rooms' rents and what each pays. `same`: an even split (every room standard, no bath). */
export function splitRent(total: number, rooms: readonly RoomInput[], { same, manual, hostRoom }: { same: boolean; manual: boolean; hostRoom: number }): RoomShare[] {
  if (!(total > 0) || rooms.length === 0) return [];
  const list = same ? rooms.map(() => ({ tier: "standard" as const, ownBath: false, manual: "" })) : rooms;
  const typed = manual && !same ? list.map((r) => Math.round(Number(r.manual))) : [];
  let rents: number[];
  if (typed.length > 0 && typed.every((n) => n > 0)) rents = typed;
  else {
    const weights = list.map(weightOf);
    const sum = weights.reduce((a, b) => a + b, 0);
    rents = weights.map((w) => Math.floor((total * w) / sum));
    // The rounding rest goes to the largest room.
    const largest = weights.indexOf(Math.max(...weights));
    rents[largest] += total - rents.reduce((a, b) => a + b, 0);
  }
  return list.map((r, i) => {
    const host = i === hostRoom;
    return { tier: r.tier, ownBath: r.ownBath, rent: rents[i], pays: host && !HOST_PAYS_FEE_ON_OWN_ROOM ? rents[i] : withFee(rents[i]), host };
  });
}

/** The tiers a Simpulo Place's room prices speak for: cheaper → small, dearer → large. */
export function tiersFromPrices(prices: readonly number[]): RoomTierKey[] {
  if (prices.length === 0) return [];
  const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
  return prices.map((p) => (p < avg * 0.92 ? "small" : p > avg * 1.08 ? "large" : "standard"));
}
