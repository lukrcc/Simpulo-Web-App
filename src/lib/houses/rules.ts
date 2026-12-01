// The flowing House (CLAUDE.md "Fließendes House"): a House is rooms; each room has its own stays (from–to, requested or confirmed). Houses
// without rooms of their own (every House so far) are read as before: the host and everyone accepted in a room each for the whole time, so
// nothing changes for them. Pure, no clock. The rules: config/houses.ts HOUSE_RULES.
import { HOUSE_RULES } from "@/config/houses";
import type { JoinRequest, Stay } from "@/lib/mock";

export interface RoomStay {
  personId: string;
  /** YYYY-MM-DD, the arrival; `to` the departure (exclusive night) */
  from: string;
  to: string;
  /** "left": they were there and went (their `to` is the day they left) – the nights count, the room is free after */
  status: "requested" | "confirmed" | "left";
}
export interface Room {
  id: string;
  label: string;
  type: "private" | "shared";
  stays: RoomStay[];
}
export interface FreeWindow {
  roomId: string;
  from: string;
  to: string;
}

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.max(0, Math.round((ms(to) - ms(from)) / DAY));
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const IN = new Set(["accepted", "payment_due", "paid"]);
/** A stay that holds its room: confirmed, or lived and left. */
export const holds = (s: Pick<RoomStay, "status">) => s.status !== "requested";

/** The House's rooms: its own (Stay.rooms) – or, for a House without them, one room per spot: the host and every accepted guest (a request with
 *  its own room and dates keeps them), the rest of the counted crew without a name, pending requests as "requested". */
export function roomsOf(stay: Pick<Stay, "id" | "hostId" | "startDate" | "endDate" | "spotsTotal" | "spotsFilled" | "rooms">, requests: readonly JoinRequest[] = []): Room[] {
  // Its own rooms – with the requests for a room of its own laid in (confirmed once accepted, "requested" while pending).
  if (stay.rooms && stay.rooms.length > 0) {
    const asked = requests.filter((r) => r.stayId === stay.id && r.roomId && r.from && r.to && (r.status === "accepted" || r.status === "pending"));
    if (asked.length === 0) return stay.rooms;
    return stay.rooms.map((room) => ({ ...room, stays: [...room.stays, ...asked.filter((r) => r.roomId === room.id && !room.stays.some((s) => s.personId === r.userId)).map((r): RoomStay => ({ personId: r.userId, from: r.from!, to: r.to!, status: r.status === "accepted" ? "confirmed" : "requested" }))] }));
  }
  const rooms: Room[] = Array.from({ length: Math.max(1, stay.spotsTotal) }, (_, i) => ({ id: `${stay.id}-r${i + 1}`, label: `Room ${i + 1}`, type: "private", stays: [] }));
  const whole = (personId: string, status: RoomStay["status"]): RoomStay => ({ personId, from: stay.startDate, to: stay.endDate, status });
  rooms[0].stays.push(whole(stay.hostId, "confirmed"));
  const mine = requests.filter((r) => r.stayId === stay.id);
  const inCrew = mine.filter((r) => IN.has(r.status));
  // A request for a room of its own (the flowing House) goes there; everyone else fills the next empty room.
  const place = (r: JoinRequest, status: RoomStay["status"]) => {
    const entry: RoomStay = { personId: r.userId, from: r.from ?? stay.startDate, to: r.to ?? stay.endDate, status };
    const target = rooms.find((room) => room.id === r.roomId) ?? rooms.find((room) => room.stays.length === 0);
    target?.stays.push(entry);
  };
  for (const r of inCrew) place(r, "confirmed");
  // The counted crew beyond the known requests (mock histories): unnamed, the whole time.
  const known = 1 + inCrew.length;
  for (let k = known; k < Math.min(stay.spotsFilled, rooms.length); k++) rooms.find((room) => room.stays.length === 0)?.stays.push(whole("", "confirmed"));
  for (const r of mine.filter((x) => x.status === "pending")) if (r.roomId) place(r, "requested");
  return rooms;
}

/** The gaps between a room's confirmed stays within the House's time (at least one night); with `today` only what's still ahead. */
export function freeRoomWindows(stay: Pick<Stay, "startDate" | "endDate">, rooms: readonly Room[], today?: string): FreeWindow[] {
  if (today && today > stay.startDate) return freeRoomWindows({ startDate: today < stay.endDate ? today : stay.endDate, endDate: stay.endDate }, rooms);
  const out: FreeWindow[] = [];
  for (const room of rooms) {
    const taken = room.stays.filter(holds).toSorted((a, b) => a.from.localeCompare(b.from));
    let cursor = stay.startDate;
    for (const s of taken) {
      if (s.from > cursor) out.push({ roomId: room.id, from: cursor, to: s.from < stay.endDate ? s.from : stay.endDate });
      if (s.to > cursor) cursor = s.to;
    }
    if (cursor < stay.endDate) out.push({ roomId: room.id, from: cursor, to: stay.endDate });
  }
  return out.filter((w) => daysBetween(w.from, w.to) > 0);
}

/** Occupied room-nights ÷ all room-nights (0–1) – the fill rate of a flowing House. */
export function roomNightOccupancy(stay: Pick<Stay, "startDate" | "endDate">, rooms: readonly Room[]): number {
  const nights = daysBetween(stay.startDate, stay.endDate);
  if (!nights || rooms.length === 0) return 0;
  let used = 0;
  for (const room of rooms)
    for (const s of room.stays) if (holds(s)) used += daysBetween(s.from > stay.startDate ? s.from : stay.startDate, s.to < stay.endDate ? s.to : stay.endDate);
  return Math.min(1, used / (nights * rooms.length));
}

/** Who's in the House on a day (confirmed stays covering it). */
export function currentCrew(rooms: readonly Room[], date: string): string[] {
  return rooms.flatMap((r) => r.stays.filter((s) => holds(s) && s.from <= date && s.to > date).map((s) => s.personId));
}

/** The first day from which a room is free for at least the minimum stay; null when none. */
export function nextFreeFrom(stay: Pick<Stay, "startDate" | "endDate">, rooms: readonly Room[], today?: string): string | null {
  return freeRoomWindows(stay, rooms, today).filter((w) => daysBetween(w.from, w.to) >= HOUSE_RULES.minStayDays).map((w) => w.from).toSorted()[0] ?? null;
}

/** Is a room free for the House's whole time (a "full spot from the start")? */
export const hasWholeRoom = (stay: Pick<Stay, "startDate" | "endDate">, rooms: readonly Room[], today?: string) => {
  const from = today && today > stay.startDate ? today : stay.startDate;
  return freeRoomWindows(stay, rooms, today).some((w) => w.from === from && w.to === stay.endDate);
};

export type StayProblem = "outside" | "tooShort" | "taken" | "overlap";

/** The rules for a requested stay in a room: inside the House, at least minStayDays, the room free then, and at least minOverlapDays together
 *  with minOverlapPeople others. */
export function checkRoomStay(stay: Pick<Stay, "startDate" | "endDate">, rooms: readonly Room[], want: { roomId: string; from: string; to: string }): StayProblem[] {
  const problems: StayProblem[] = [];
  if (!want.from || !want.to || want.from < stay.startDate || want.to > stay.endDate || want.to <= want.from) problems.push("outside");
  if (daysBetween(want.from, want.to) < HOUSE_RULES.minStayDays) problems.push("tooShort");
  const room = rooms.find((r) => r.id === want.roomId);
  if (!room || room.stays.some((s) => holds(s) && s.from < want.to && s.to > want.from)) problems.push("taken");
  const together = rooms.flatMap((r) => r.stays.filter((s) => holds(s) && r.id !== want.roomId)).filter((s) => daysBetween(s.from > want.from ? s.from : want.from, s.to < want.to ? s.to : want.to) >= HOUSE_RULES.minOverlapDays);
  if (together.length < HOUSE_RULES.minOverlapPeople) problems.push("overlap");
  return problems;
}

/** The free window (room) that holds a period best – the request's room. */
export const roomFor = (stay: Pick<Stay, "startDate" | "endDate">, rooms: readonly Room[], from: string, to: string) => freeRoomWindows(stay, rooms).find((w) => w.from <= from && w.to >= to)?.roomId ?? null;

export { HOUSE_RULES, iso as isoDay };
