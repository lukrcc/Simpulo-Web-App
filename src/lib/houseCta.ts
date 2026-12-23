// The House page's ONE action (CLAUDE.md "House-Detailseite neu"): the whole capsule in the head row is a button, and what it does depends
// only on where the viewer stands. Pure – no store, no clock: the caller passes the facts, the page renders the answer.
//   visitor "Request to join" (open House: "Join") · asked "Requested" (tap = details / cancel) · accepted and the share due "Pay your share"
//   · in (accepted or paid) "Open chat" · host "Manage House" + a badge of open requests · full "Notify me"
//   · everything the capsule can't say itself (an invite, a waitlist offer, an example, invite only …): "other" – the page's own action.

export type HouseCtaKind = "request" | "join" | "requested" | "pay" | "chat" | "manage" | "notify" | "inviteOnly" | "noSpot" | "other";

export interface HouseCtaFacts {
  isHost: boolean;
  /** In the crew: accepted (spot held) or paid */
  isIn: boolean;
  /** A pending request or waitlist request of the viewer */
  asked: boolean;
  /** Accepted and the share is due now (crew complete, place chosen) */
  paymentDue: boolean;
  /** Free spots the viewer could still take */
  spotsLeft: number;
  /** "open" joins straight in, "private" needs an invite */
  joinMode: "open" | "request" | "private";
  /** The viewer holds an open invite to this House */
  invited: boolean;
  /** The plain request can start here (signed-in gates, requests open, no special state) */
  canRequest: boolean;
  /** Open requests waiting for the host (the host's badge) */
  openRequests: number;
  /** Spots are free, but none of them for this person (the crew mix, lib/crewMix) */
  noSpotForMe?: boolean;
}

export interface HouseCta {
  kind: HouseCtaKind;
  /** The host's badge: open requests to review */
  badge?: number;
}

export function getHouseCta(f: HouseCtaFacts): HouseCta {
  if (f.isHost) return { kind: "manage", ...(f.openRequests > 0 && { badge: f.openRequests }) };
  if (f.isIn) return { kind: f.paymentDue ? "pay" : "chat" };
  if (f.asked) return { kind: "requested" };
  if (f.invited) return { kind: "other" };
  if (f.spotsLeft === 0) return { kind: "notify" };
  if (f.joinMode === "private") return { kind: "inviteOnly" };
  // The crew mix leaves no spot for this person (CLAUDE.md "Crew-Mix als Host-Einstellung"): disabled, with "Save" as the way to hear more.
  if (f.noSpotForMe) return { kind: "noSpot" };
  if (f.canRequest) return { kind: f.joinMode === "open" ? "join" : "request" };
  return { kind: "other" };
}
