// Mock: price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen") – Houses with mixed tiers, one with a shared room, one still
// picking its place (an even split until then), and the tiers in a round with rooms of its own. Only dev and demo (through mock.ts).
import type { RoomPlanEntry } from "./houses/rules";
import type { Stay } from "./mock";

const PLANS: Record<string, RoomPlanEntry[]> = {
  // Fitness House Canggu (booked, full)
  s1: [
    { name: "Garden suite", tier: "best", features: ["bath", "balcony"] },
    { name: "Pool room", tier: "standard", features: ["ac"] },
    { name: "Corner room", tier: "standard" },
    { name: "Little room", tier: "cozy" },
    { name: "Studio nook", tier: "cozy", features: ["ac"] },
  ],
  // Muay Thai House Phuket (booked, full)
  s4: [
    { name: "Top floor", tier: "best", features: ["bath", "ac"] },
    { name: "Front room", tier: "standard", features: ["ac"] },
    { name: "Back room", tier: "standard" },
    { name: "Box room", tier: "cozy" },
  ],
  // Dev House Nha Trang (booked, spots left) – with a shared room (two beds)
  s7: [
    { name: "Sea view", tier: "best", features: ["balcony", "ac"] },
    { name: "Desk room", tier: "standard", features: ["ac"] },
    { name: "Small room", tier: "cozy" },
    { name: "Bunk room", tier: "shared" },
  ],
  // Founder House Lisbon (picking the place together – an even split for now)
  s3: [{ tier: "best", features: ["bath"] }, { tier: "standard" }, { tier: "standard" }, { tier: "standard" }, { tier: "cozy" }],
};

/** A round's own rooms with tiers (Mountain Coliving Chiang Mai). */
const ROUND_TIERS: Record<string, Record<string, RoomPlanEntry["tier"]>> = { s5: { "s5-r1": "best", "s5-r4": "cozy", "s5-r6": "cozy" } };

/** Key info in the House area (CLAUDE.md "House-Bereich mit Reitern"): the Wi-Fi of a few booked Houses. */
const WIFI: Record<string, string> = { s1: "CangguFit · surf2027", s4: "MuayThaiHouse · 8limbs!" };

/** Check-in and move-out times (CLAUDE.md "Your houses Overview – Feinschliff"): a few own ones, else 15:00 / 11:00. */
const TIMES: Record<string, [string, string]> = { s1: ["14:00", "11:00"], s22: ["15:00", "12:00"], s3: ["16:00", "10:00"] };

export function withRoomPlan(raw: Stay): Stay {
  const [checkInTime, checkOutTime] = TIMES[raw.id] ?? ["15:00", "11:00"];
  const timed = { ...raw, practical: { checkInTime, checkOutTime, ...raw.practical } };
  const stay = WIFI[raw.id] ? { ...timed, practical: { ...timed.practical, wifi: WIFI[raw.id] } } : timed;
  const plan = PLANS[stay.id];
  const tiers = ROUND_TIERS[stay.id];
  // An outside House (a link, CLAUDE.md "Preisaufteilung") has no rooms – only the host's own place (s1, Lukas' villa) keeps its plan.
  const external = Boolean(stay.listing?.url || stay.accommodationLink);
  if (plan && !external) return { ...stay, roomPlan: plan };
  if (tiers && stay.rooms) return { ...stay, rooms: stay.rooms.map((r) => (tiers[r.id] ? { ...r, tier: tiers[r.id] } : r)) };
  return stay;
}
