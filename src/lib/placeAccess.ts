// Who may see a House's place link (CLAUDE.md "Start a House – Find a place" › Sichtbarkeit): the host and the crew – in the House, or their
// request accepted. Everyone else sees the site, the rooms and the price per person (placeChoiceFor strips the URL). The same check runs on
// the server later (TODO(backend): Security Rules / the read model never sends the URL to others).
import type { JoinRequest, Stay } from "@/lib/mock";
import { placeChoiceFor, type PlaceChoice } from "@/lib/data/placeSearchSources";

export function canSeePlaceUrl(stay: Pick<Stay, "id" | "hostId"> & Partial<Pick<Stay, "linkVisibility">>, viewerId: string | null | undefined, requests: readonly Pick<JoinRequest, "stayId" | "userId" | "status">[]): boolean {
  // The host made the link public (Manage House › Settings): everyone sees it.
  if (stay.linkVisibility === "public") return true;
  if (!viewerId) return false;
  if (stay.hostId === viewerId) return true;
  return requests.some((r) => r.stayId === stay.id && r.userId === viewerId && r.status === "accepted");
}

/** The House's place as this viewer may see it. */
export function visiblePlaceChoice(stay: Pick<Stay, "id" | "hostId" | "placeChoice">, viewerId: string | null | undefined, requests: readonly Pick<JoinRequest, "stayId" | "userId" | "status">[]): PlaceChoice | undefined {
  return placeChoiceFor(stay.placeChoice, canSeePlaceUrl(stay, viewerId, requests));
}
