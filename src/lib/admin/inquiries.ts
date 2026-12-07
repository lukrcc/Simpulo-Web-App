// Admin › Anfragen (CLAUDE.md "Admin-Postfach für Crews, Hosts und Eigentümer"): the requests through "Contact Simpulo" – support tickets with
// an `inquiry`. One place for which ones the team sees (owners' only behind OWNER_PLACES_ENABLED or for places the team listed), which are
// open, and how long they've waited – the page, the side list's count and the overview card read it.
import { ownerPartsFor } from "@/lib/ownerParts";
import type { InquiryRole, Place, SupportTicket } from "@/lib/types";

/** Open longer than this: the age in orange. */
export const INQUIRY_LATE_HOURS = 24;

export type Inquiry = SupportTicket & { inquiry: NonNullable<SupportTicket["inquiry"]> };

/** The requests the team sees, the newest first. */
export function inquiriesOf(tickets: readonly SupportTicket[], places: readonly Place[]): Inquiry[] {
  return tickets
    .filter((t): t is Inquiry => Boolean(t.inquiry) && !t.mergedInto)
    .filter((t) => t.inquiry.role !== "owner" || ownerPartsFor(places.find((p) => p.id === t.inquiry.placeId)))
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const isOpen = (t: Inquiry) => !t.inquiry.doneAt;
export const isUnread = (t: Inquiry) => !t.inquiry.readAt;

/** Hours since it came in. */
export const waitedHours = (t: Inquiry, now: number) => Math.max(0, (now - Date.parse(t.createdAt)) / 3_600_000);

/** Open requests and the oldest wait (hours). */
export function openInquiryStats(list: readonly Inquiry[], now: number): { open: number; oldestHours: number | null } {
  const open = list.filter(isOpen);
  return { open: open.length, oldestHours: open.length ? Math.max(...open.map((t) => waitedHours(t, now))) : null };
}

export const ROLES: readonly InquiryRole[] = ["crew", "host", "owner"];
