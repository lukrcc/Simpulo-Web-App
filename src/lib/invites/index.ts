"use client";

// Bringing people into a House – one place for who can invite and whom the invite sheet suggests (components/InviteSheet.tsx). The order:
// Your people · Saved · in for this House ("I'm in for …"). No search for people (lib/privacy.ts) – anyone else gets the link. Never: the host, anyone already in or asking,
// blocked either way, or who said "Don't invite me again" to you. No friend list, no followers, no requests. Same rules on the server later.
import { MOCK_SEEKERS } from "../data/seekers";
import { houseSide, seekerSide } from "../matching/sides";
import { matchScore } from "../matching/score";
import { useTodayIso } from "../birthDate";
import { peopleInFor } from "../inFor";
import { didntWorkOut } from "../requests";
import { isCrewMember, settingsOf, useStore } from "../store";
import type { Stay, User } from "../types";
import { openSpots } from "../utils";
import { yourPeople } from "../yourPeople";
import { inviteRoom, topFits } from "./spots";

export * from "./spots";

type Store = ReturnType<typeof useStore>;

export interface InviteSuggestions {
  people: User[];
  saved: User[];
  inFor: User[];
}

/** Who can't be invited to this House by `me` (or is there already). */
function excludedFor(store: Store, me: string, stay: Stay): Set<string> {
  const mine = settingsOf(store.users.find((u) => u.id === me));
  const out = new Set<string>([me, stay.hostId, ...mine.blockedUserIds]);
  for (const r of store.joinRequests) if (r.stayId === stay.id && !didntWorkOut(r)) out.add(r.userId);
  for (const u of store.users) {
    const theirs = settingsOf(u);
    if (theirs.blockedUserIds.includes(me) || (theirs.noInvitesFrom ?? []).includes(me)) out.add(u.id);
  }
  return out;
}

/**
 * An open spot's "Good fit" (CLAUDE.md "Open spot – einladen"), for the host and the crew only: 3–5 people from Find people whose search fits
 * this House (lib/matching – the same score as everywhere), then who's in for it, then your people – never the excluded ones (above).
 */
export function goodFits(store: Store, me: string, stay: Stay, today: string, max = 5): User[] {
  const out = excludedFor(store, me, stay);
  const house = houseSide(stay, { location: { placeIds: [], labels: [] } });
  const scored: { item: User; score: number }[] = [];
  for (const k of MOCK_SEEKERS) {
    const user = store.users.find((u) => u.id === k.userId);
    if (!user || out.has(user.id) || user.suspendedAt) continue;
    const m = matchScore(house, seekerSide(k));
    if (m.ok) scored.push({ item: user, score: 100 + m.score });
  }
  const { inFor, people } = inviteSuggestions(store, me, stay, today);
  inFor.forEach((u, i) => scored.push({ item: u, score: 60 - i }));
  people.forEach((u, i) => scored.push({ item: u, score: 30 - i }));
  return topFits(scored, max);
}

/** Search by Simpulo name for an open spot: first names and @handles, never the excluded ones, at most `max`. */
export function searchInvitees(store: Store, me: string, stay: Stay, query: string, max = 6): User[] {
  const q = query.trim().toLowerCase().replace(/^@/, "");
  if (q.length < 2) return [];
  const out = excludedFor(store, me, stay);
  return store.users
    .filter((u) => !out.has(u.id) && !u.suspendedAt)
    .filter((u) => u.name.toLowerCase().includes(q) || (u.socials ?? []).some((s) => s.value.toLowerCase().replace(/^@/, "").includes(q)))
    .slice(0, max);
}

/** The sheet's sections, each without the ones before it. */
export function inviteSuggestions(store: Store, me: string, stay: Stay, today: string): InviteSuggestions {
  const out = excludedFor(store, me, stay);
  const people = yourPeople(store, me)
    .map((p) => p.user)
    .filter((u) => !out.has(u.id));
  people.forEach((u) => out.add(u.id));
  const saved = (settingsOf(store.users.find((u) => u.id === me)).savedPeopleIds ?? []).flatMap((id) => (out.has(id) ? [] : (store.users.find((u) => u.id === id) ?? [])));
  saved.forEach((u) => out.add(u.id));
  const inFor = peopleInFor(store.inFor, stay, today, out).flatMap((id) => store.users.find((u) => u.id === id) ?? []);
  return { people, saved, inFor };
}

/** Can `me` bring people into this House right now: host or in the crew, a free spot, not started yet, open to join. */
export function canInvite(store: Store, stay: Stay | undefined, me: string | null, today: string | null): boolean {
  if (!stay || !me || !today) return false;
  if (stay.status !== "published" && stay.status !== "booked") return false;
  return isCrewMember(store, stay, me) && openSpots(stay) > 0 && inviteRoom(stay, store.joinRequests, stay.id) > 0 && stay.startDate > today;
}

/** The hook: true when the current user (host or member) can invite to this House – free spots, not started. */
export function useCanInvite(houseId: string): boolean {
  const store = useStore();
  const today = useTodayIso();
  const stay = store.stays.find((s) => s.id === houseId || s.slug === houseId);
  return canInvite(store, stay, store.currentUserId, today);
}

// Joining as a group – slots, per-person request counts, who drops out after the hold.
export * from "./group";
