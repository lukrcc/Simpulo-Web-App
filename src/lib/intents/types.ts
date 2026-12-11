// The intent model (CLAUDE.md "Intent als Datenmodell"; DECISIONS.md "Zwei Türen": the search IS the intent). Plain data – no React, no
// browser – so it moves to the backend (Firestore `intents/{id}`, `groupsForming/{id}`) unchanged.
import type { CurrencyCode } from "@/lib/currency";
import type { Vibe } from "@/lib/mock";

export type IntentWhere = { type: "city" | "region" | "open"; /** "Lisbon", "Bali", "Anywhere" */ label: string };

export type IntentStatus = "active" | "matched" | "expired";

export interface Intent {
  id: string;
  userId: string;
  where: IntentWhere;
  /** "YYYY-MM", in order; one month or a run of them */
  months: string[];
  durationWeeks: { min: number; max: number };
  vibes: Vibe[];
  budget: { min: number; max: number; currency: CurrencyCode };
  /** "Show me to others" – only visible intents are matched as People (DECISIONS / Intent-Engine privacy) */
  visible: boolean;
  createdAt: string;
  status: IntentStatus;
  /** Where it came from: the search ("Save this trip"), /go, or the waitlist page – there without an account (userId ""), only the email */
  source?: "search" | "go" | "waitlist";
  email?: string;
}

/** What a group forming asks for – the same criteria as an intent, without the person. */
export type GroupCriteria = Pick<Intent, "where" | "months" | "durationWeeks" | "vibes" | "budget">;

export type GroupFormingStatus = "forming" | "crew" | "expired";

export interface GroupForming {
  id: string;
  criteria: GroupCriteria;
  /** Who said "I'm in" */
  memberIds: string[];
  targetSize: number;
  /** createdAt + GROUP_FORMING.expiresDays */
  expiresAt: string;
  status: GroupFormingStatus;
  createdBy: "admin" | "user";
  createdAt: string;
  /** Proposed by the admin to these people (their intents were picked) – the concierge start */
  proposedTo?: string[];
  /** "Pass": these people don't see the group again */
  passedBy?: string[];
  /** The crew's places to vote on (once a crew): from Simpulo Places or a link */
  shortlist?: ShortlistPlace[];
  /** The vote runs until then (48 h from the first place added); the default after it: most votes */
  voteEndsAt?: string;
}

export interface ShortlistPlace {
  id: string;
  title: string;
  /** A Simpulo Place */
  placeId?: string;
  /** Or a link to a listing */
  url?: string;
  addedBy: string;
  addedAt: string;
  /** Who voted for it – one vote per member over all places */
  votes: string[];
}

/** A House as the matcher sees it – mapped from a Stay by the caller (houseCandidateOf), so the matcher stays free of the app's types. */
export interface MatchHouse {
  id: string;
  city: string;
  /** "Bali, Indonesia" */
  region: string;
  country: string;
  startDate: string;
  endDate: string;
  vibe: Vibe;
  tags: readonly string[];
  /** Per person, incl. fee */
  price: { amount: number; currency: CurrencyCode } | null;
  openSpots: number;
}

export type MatchKind = "house" | "group" | "person";

export interface MatchScore {
  /** 0–1 each */
  time: number;
  place: number;
  vibe: number;
  budget: number;
  /** Days the two time windows share */
  overlapDays: number;
  /** Weighted sum, 0–1 */
  total: number;
}

export interface Match<T> {
  kind: MatchKind;
  item: T;
  score: MatchScore;
}

export interface IntentMatches {
  houses: Match<MatchHouse>[];
  groups: Match<GroupForming>[];
  people: Match<Intent>[];
}
