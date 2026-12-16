"use client";

// The words of a House card on Your houses and the You tab: what a task asks ("Review 4 requests", "Answer invite") and the calm status
// ("Waiting for host", "Waitlist #2", "You're in", "2 spots left"). Pay never says "0h": due today or overdue in words.
import { useTranslations } from "next-intl";
import { useCardTask } from "@/lib/needsYou";
import { didntWorkOut } from "@/lib/requests";
import { useStore } from "@/lib/store";
import type { JoinRequest, Stay } from "@/lib/types";
import { openSpots } from "@/lib/utils";
import { waitlistPosition } from "@/lib/waitlist";

/** What a task asks, as the tile's label: "Review 4 requests", "Pay · 48h", "Answer invite" (houses.home.task.*.action). */
export function useTaskLabel() {
  const t = useTranslations("houses.home.task");
  return (task: NonNullable<ReturnType<ReturnType<typeof useCardTask>>>, now: string) => {
    const left = task.date ? Date.parse(task.date) - Date.parse(now) : null;
    // A payment due today or already overdue says so in words – never "Pay · 0h".
    if (task.kind === "pay" && task.date && left !== null) {
      if (left < 0) return t("pay.overdue");
      if (task.date.slice(0, 10) <= now.slice(0, 10) || left < 24 * 3_600_000) return t("pay.dueToday");
    }
    const hours = left !== null ? Math.max(1, Math.ceil(left / 3_600_000)) : 0;
    return t(`${task.kind}.action`, { count: task.count ?? 0, hours });
  };
}

/**
 * The card pill's text when nothing is asked of you – short, so it never needs an ellipsis: "Cancelled", "Didn't work out", "Waiting for host",
 * "Waitlist #2", "Happening now", "Booked", "You're in", "2 spots left", "Crew complete".
 */
export function useStatusText() {
  const t = useTranslations("houses.home");
  const store = useStore();
  return (stay: Stay, now: string, request?: JoinRequest): string => {
    const today = now.slice(0, 10);
    if (stay.status === "closed") return t("guest.cancelled");
    if (request && didntWorkOut(request)) return t("guest.didntWorkOut");
    if (request?.status === "pending" || request?.status === "waitlist_requested") return t("guest.waitingForHost");
    if (request?.status === "waitlisted") return t("guest.waitlisted", { position: waitlistPosition(store, stay.id, request.userId) ?? 1 });
    // A spot reserved in the beta (no payment until launch).
    if (request?.reserved && request.status === "accepted") return t("guest.reserved");
    if (stay.startDate <= today) return t("liveNow");
    if (stay.bookingConfirmedAt) return t("guest.booked");
    // A guest who's in (accepted, paid or not): "You're in". The host: the spots still open, else the crew is complete.
    if (request) return t("guest.youreIn");
    const spots = openSpots(stay);
    if (spots > 0 && stay.acceptingRequests) return t("liveSpotsLeft", { count: spots });
    return t("host.complete");
  };
}
