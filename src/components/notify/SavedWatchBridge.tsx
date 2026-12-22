"use client";

// Saved = watching (CLAUDE.md "Merken als Beobachten"): compares each saved House with what this person last saw of it and sends the change
// as a notification (lib/savedWatch.ts – the pure diff). Mock only: the last snapshot lives in this browser (simpulo:mock:saved-watch:{user});
// TODO(backend): a Cloud Function on a House's update does the same for everyone who saved it.
import { useCallback, useEffect } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { inSaved } from "@/lib/houseLifecycle";
import { tEn } from "@/lib/i18n/translate";
import { notify } from "@/lib/notify";
import { housePricePerPerson } from "@/lib/pricing";
import { findUser, getCrew, getCurrentUser, useStore } from "@/lib/store";
import { savedWatchEvents, type WatchSnapshot } from "@/lib/savedWatch";
import { firstName } from "@/lib/utils";

const keyOf = (userId: string) => `simpulo:mock:saved-watch:${userId}`;

function read(userId: string): Record<string, WatchSnapshot> {
  try {
    return JSON.parse(localStorage.getItem(keyOf(userId)) ?? "{}") as Record<string, WatchSnapshot>;
  } catch {
    return {};
  }
}

function write(userId: string, snaps: Record<string, WatchSnapshot>) {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(snaps));
  } catch {
    // Storage blocked: the next visit starts fresh (says nothing).
  }
}

export function SavedWatchBridge() {
  const store = useStore();
  const me = getCurrentUser(store);
  const ready = store.sessionRestored;
  useEffect(() => {
    if (!USES_MOCK_DATA || !ready || !me) return;
    const today = new Date().toISOString().slice(0, 10);
    const before = read(me.id);
    const next: Record<string, WatchSnapshot> = {};
    for (const id of me.savedStayIds ?? []) {
      const stay = store.stays.find((s) => s.id === id);
      if (!stay || stay.isExample || !inSaved(stay, today)) continue;
      const crew = getCrew(store, stay).map((u) => u.id);
      const snap: WatchSnapshot = { filled: stay.spotsFilled, total: stay.spotsTotal, price: housePricePerPerson(stay, stay.currency)?.amount ?? null, crew };
      next[id] = snap;
      for (const ev of savedWatchEvents(before[id], snap)) {
        const who = ev.userId ? findUser(store, ev.userId) : undefined;
        const price = snap.price === null ? "" : new Intl.NumberFormat("en", { style: "currency", currency: stay.currency, maximumFractionDigits: 0 }).format(snap.price);
        const href = ev.key === "savedFull" ? "/you#saved" : `/house/${stay.slug}`;
        notify(me.id, "savedWatch", { key: ev.key, values: { title: stay.title, price, name: who ? firstName(who) : tEn("messages.notify.savedSomeone") }, eventId: `saved-${ev.key}-${id}-${snap.filled}-${snap.price}`, stayId: stay.id, href, house: stay.shortName ?? stay.title });
      }
    }
    write(me.id, next);
  }, [ready, me, store]);
  return null;
}

/** Dev menu › Flows › "Saved alerts": the four lines for the first saved House, as if it had changed (mock only). False: nothing saved. */
export function useSavedAlertsDemo(): () => boolean {
  const store = useStore();
  return useCallback(() => {
    const me = getCurrentUser(store);
    const stay = store.stays.find((s) => (me?.savedStayIds ?? []).includes(s.id) && !s.isExample);
    if (!me || !stay) return false;
    const who = getCrew(store, stay).find((u) => u.id !== stay.hostId) ?? findUser(store, stay.hostId);
    const price = housePricePerPerson(stay, stay.currency);
    const priceText = price ? new Intl.NumberFormat("en", { style: "currency", currency: stay.currency, maximumFractionDigits: 0 }).format(price.amount) : "";
    const values = { title: stay.title, price: priceText, name: who ? firstName(who) : tEn("messages.notify.savedSomeone") };
    (["savedLastSpot", "savedPriceChanged", "savedJoined", "savedFull"] as const).forEach((key, i) =>
      notify(me.id, "savedWatch", { key, values, eventId: `saved-demo-${key}-${stay.id}-${Date.now() + i}`, stayId: stay.id, href: key === "savedFull" ? "/you#saved" : `/house/${stay.slug}`, house: stay.shortName ?? stay.title }),
    );
    return true;
  }, [store]);
}
