// Place → Round → Room → Stay (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"). A place lives over several rounds; each round (what the app has
// always called a House – the type Stay) has a fixed time, a host (and maybe a co-host) and rooms with their own stays. A House without a
// saved place is its own place with one round – so nothing old changes. Pure, the clock comes in as `today`.
import { HOUSE_RULES } from "@/config/houses";
import type { HouseMemory, LivedWith, Place, Stay } from "@/lib/types";
import { daysBetween, holds, roomsOf, type Room } from "./rules";

/** A House is a round of a place. */
export type Round = Stay;
export type RoundStatus = "draft" | "open" | "running" | "ended";

/** The round's state on a day: draft (not published) · open (published, not started) · running · ended (or cancelled). */
export function roundStatus(round: Pick<Stay, "status" | "startDate" | "endDate">, today: string): RoundStatus {
  if (round.status === "draft" || round.status === "draft_unclaimed") return "draft";
  if (round.status === "closed" || round.status === "completed" || round.endDate <= today) return "ended";
  return round.startDate <= today ? "running" : "open";
}

/** A place as the rounds see it: its saved data (or the House's own, for a House without one), its rounds by start, their moments and who
 *  lived there with whom. */
export interface PlaceView {
  id: string;
  name: string;
  location: Stay["location"];
  photos: string[];
  createdBy: string;
  rounds: Round[];
  moments: HouseMemory[];
  /** Everyone who lived with someone here, over all rounds (from the "Lived with" records) */
  livedWith: LivedWith[];
}

type PlaceData = { stays: readonly Stay[]; places: readonly Place[]; livedWith?: readonly LivedWith[]; memories?: readonly HouseMemory[] };

/** The place id of a round – its saved place, else the House's own (a House without a place is its own place with one round). */
export const placeIdOf = (round: Pick<Stay, "id" | "placeId">) => round.placeId ?? `place-${round.id}`;

/** The rounds of a place, by start – drafts and cancelled ones left out. */
export function roundsOfPlace(data: Pick<PlaceData, "stays">, placeId: string): Round[] {
  return data.stays
    .filter((s) => placeIdOf(s) === placeId && s.status !== "draft" && s.status !== "draft_unclaimed" && !s.cancelledAt)
    .toSorted((a, b) => a.startDate.localeCompare(b.startDate));
}

/** The place of a round, with all its rounds. */
export function placeOf(data: PlaceData, round: Stay): PlaceView {
  const id = placeIdOf(round);
  const saved = round.placeId ? data.places.find((p) => p.id === round.placeId) : undefined;
  const rounds = roundsOfPlace(data, id);
  const ids = new Set(rounds.map((r) => r.id));
  const first = rounds[0] ?? round;
  return {
    id,
    name: saved?.name ?? round.title,
    location: round.location,
    photos: saved?.photos ?? round.photos ?? [],
    createdBy: saved?.ownerId ?? first.hostId,
    rounds,
    moments: (data.memories ?? []).filter((m) => ids.has(m.houseId) && !m.removedAt),
    livedWith: (data.livedWith ?? []).filter((l) => ids.has(l.houseId)),
  };
}

/** How many people lived in a round: everyone with a stay in its rooms (unnamed counted ones too). */
export function peopleOf(round: Stay, rooms: readonly Room[] = roomsOf(round)): number {
  const named = new Set(rooms.flatMap((r) => r.stays.filter((s) => holds(s) && s.personId).map((s) => s.personId)));
  return named.size + rooms.flatMap((r) => r.stays.filter((s) => holds(s) && !s.personId)).length;
}

/** Rooms with a confirmed stay at the round's start – what the start check counts. */
export const confirmedRoomsOf = (round: Pick<Stay, "startDate">, rooms: readonly Room[]) =>
  rooms.filter((r) => r.stays.some((s) => s.status === "confirmed" && s.from <= round.startDate && s.to > round.startDate)).length;

export const minRoomsOf = (round: Pick<Stay, "minRoomsToStart" | "spotsTotal">) => Math.min(round.minRoomsToStart ?? HOUSE_RULES.minRoomsToStart, Math.max(1, round.spotsTotal));

/** The start check (startCheckDaysBefore days before the start): fewer confirmed rooms than needed and the host hasn't decided yet. */
export function startCheckDue(round: Stay, rooms: readonly Room[], today: string): boolean {
  if (roundStatus(round, today) !== "open" || round.startDecision || round.isExample) return false;
  const left = daysBetween(today, round.startDate);
  return left <= HOUSE_RULES.startCheckDaysBefore && confirmedRoomsOf(round, rooms) < minRoomsOf(round);
}

/** "Keep the House going?" (handoverAskDaysBefore days before the end, while running or about to): the host hasn't chosen a way yet – or the
 *  person they passed the keys to said no. */
export function handoverDue(round: Stay, today: string): boolean {
  if (round.isExample || round.status === "closed" || round.status === "completed" || round.endDate <= today) return false;
  if (round.handover && !round.handover.declinedAt) return false;
  return daysBetween(today, round.endDate) <= HOUSE_RULES.handoverAskDaysBefore;
}

/** The invitation "Become the next host" waiting for this person. */
export const nextHostAsk = (round: Stay, userId: string, today: string) =>
  round.handover?.decision === "pass" && round.handover.toId === userId && !round.handover.acceptedAt && !round.handover.declinedAt && round.endDate > today;

/** Who the host can pass the keys to: the crew there at the end (not the host). */
export function crewAtEnd(round: Stay, rooms: readonly Room[] = roomsOf(round)): string[] {
  const lastDay = new Date(Date.parse(`${round.endDate}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  return [...new Set(rooms.flatMap((r) => r.stays.filter((s) => s.status === "confirmed" && s.personId && s.personId !== round.hostId && s.from <= lastDay && s.to > lastDay).map((s) => s.personId)))];
}

/** Rounds per place over a set of Houses (Admin): rounds ÷ places, and how many places have more than one. */
export function roundsPerPlace(stays: readonly Stay[]): { places: number; rounds: number; avg: number; multi: number } {
  const counts = new Map<string, number>();
  for (const s of stays) counts.set(placeIdOf(s), (counts.get(placeIdOf(s)) ?? 0) + 1);
  const places = counts.size;
  const rounds = stays.length;
  return { places, rounds, avg: places ? rounds / places : 0, multi: [...counts.values()].filter((n) => n > 1).length };
}
