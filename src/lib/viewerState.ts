// Who is looking at a House (CLAUDE.md "Hausseite je Nutzerstatus"): the public House page is the ONE page of a House and changes with
// this – the capsule, the free cards and the sections under the crew read only this. PURE: no hook, no clock.
import type { JoinRequest, Stay } from "@/lib/types";

export type ViewerState = "visitor" | "requested" | "member" | "host";

interface ViewerData {
  joinRequests: readonly JoinRequest[];
}

/**
 * host – the House is theirs · member – their request was accepted (or they are in the crew otherwise, `inCrew`) · requested – their latest
 * request waits (a request or a waitlist request) · visitor – everyone else, signed out too.
 */
export function getViewerState(stay: Stay, me: string | null, data: ViewerData, inCrew = false): ViewerState {
  if (!me || !stay) return "visitor";
  if (stay.hostId === me) return "host";
  // Without data (or before it loaded) a visitor – never a throw. A loop instead of findLast, for older browsers too.
  const requests = data?.joinRequests ?? [];
  let mine: JoinRequest | undefined;
  for (const r of requests) if (r.stayId === stay.id && r.userId === me) mine = r;
  if (inCrew || mine?.status === "accepted") return "member";
  if (mine?.status === "pending" || mine?.status === "waitlist_requested") return "requested";
  return "visitor";
}
