// The open-spots card on the House page (CLAUDE.md "Offene-Plätze-Karte: Zustände nach User-Status"): ONE pure function decides its state
// from who looks and how the House stands – the card (stay/CrewRow.tsx) only draws it. No UI, no clock.

export type OpenSpotCardState =
  /** Not in, nothing asked: your own face at 40 % + empty circles, "Your spot?", "Request to join" → the join sheet. */
  | "visitor"
  /** Asked (a pending request or a waitlist request): your face with ⏳, "Requested · waiting for {host}", "+ Bring a friend", withdraw. */
  | "requested"
  /** The host or the crew: empty circles, "x spots free", "+ Invite someone" → the invite sheet. */
  | "member"
  /** Free spots, but none for this person (the crew mix): "No spot for you right now". */
  | "noSpot"
  /** Invited (the answer is the capsule's): only "x spots free". */
  | "info"
  /** Full, closed or started: no card. */
  | "hidden";

export type OpenSpotViewer = {
  isHost: boolean;
  isMember: boolean;
  /** pending or waitlist_requested */
  requested: boolean;
  invited: boolean;
  /** Free spots, but the crew mix leaves none for this person (lib/crewMix getOpenSpotsFor = 0). */
  noSpotForMe: boolean;
};

export type OpenSpotHouse = {
  /** Free spots after held invites (lib/invites openSpotRows). */
  free: number;
  /** Takes requests at all (lib/invites spotsOpen). */
  open: boolean;
};

export function getOpenSpotCardState(viewer: OpenSpotViewer, house: OpenSpotHouse): OpenSpotCardState {
  if (!house.open || house.free <= 0) return "hidden";
  if (viewer.isHost || viewer.isMember) return "member";
  if (viewer.requested) return "requested";
  if (viewer.invited) return "info";
  if (viewer.noSpotForMe) return "noSpot";
  return "visitor";
}
