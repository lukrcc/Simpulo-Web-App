"use client";

// Find people's alerts (CLAUDE.md "Find people – Kein-Treffer-Screen + gespeicherte Suche"): a saved search hears about (1) a new House that
// fits it and (2) a new person whose search is compatible. Checked ONLY on the event – a House published, a search saved – through the one
// matching function (lib/findMatch: searchesForNewHouse, matchedSeekers → matchScore), never by polling.
// TODO(backend): a Firebase Cloud Function on create of a House / a search document runs the same pure functions server-side and sends.
// Today (mock) the Dev menu fires the two events for the signed-in person's own searches.
import { usePlatformPhase } from "@/config/platform";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { MOCK_SEEKERS } from "@/lib/data/seekers";
import { matchedSeekers, searchesForNewHouse } from "@/lib/findMatch";
import { useFindSearches } from "@/lib/findSearches";
import { notify } from "@/lib/notify";
import { tEn } from "@/lib/i18n/translate";
import { useStore } from "@/lib/store";
import { autoStartMatches, formingHouseOf } from "@/lib/autoStart";

const monthWord = (m: string) => new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

/** The two mock events; each returns whether something was sent (false: no active search, or nothing fits). */
export function useFindAlerts(): { newHouse: () => boolean; newPerson: () => boolean; autoStart: () => boolean } {
  const store = useStore();
  const phase = usePlatformPhase();
  const me = store.currentUserId;
  const searches = useFindSearches(me);
  const active = searches.filter((s) => (s.status ?? "searching") === "searching");
  const today = new Date().toISOString().slice(0, 10);
  return {
    // A House "was just published": the first open one any active search fits (the event: searchesForNewHouse).
    newHouse: () => {
      if (!me || active.length === 0) return false;
      const open = getVisibleHouses(store.stays, phase).filter((st) => !st.isExample && st.status === "published" && st.startDate > today);
      for (const house of open) {
        const hit = searchesForNewHouse(house, active)[0];
        if (!hit) continue;
        notify(me, "newHouse", { key: "findNewHouse", values: { title: house.title, place: hit.location.labels[0] ?? house.location.city }, eventId: `find-house-${house.id}-${Date.now()}`, stayId: house.id, href: `/house/${house.slug}`, house: house.title });
        return true;
      }
      return false;
    },
    // A person "just saved" a compatible search (the event: the new search against yours, matchScore through matchedSeekers).
    newPerson: () => {
      if (!me) return false;
      for (const s of active) {
        const hit = matchedSeekers(MOCK_SEEKERS, s, me)[0]?.item;
        if (!hit) continue;
        const name = store.users.find((u) => u.id === hit.userId)?.name.split(" ")[0];
        if (!name) continue;
        const where = s.location.labels[0] ?? tEn("explore.go.find.anywhereTitle");
        const when = s.months.length ? monthWord([...s.months].sort()[0]) : tEn("explore.go.find.anyMonth");
        notify(me, "searchPerson", { key: "findNewPerson", values: { name, place: where, month: when }, eventId: `find-person-${hit.id}-${Date.now()}`, href: `/go?search=${encodeURIComponent(s.id)}` });
        return true;
      }
      return false;
    },
    // Auto-start (CLAUDE.md "Find people – Auto-Start"): the event "a search was saved" again for your newest live search with the switch on.
    autoStart: () => {
      if (!me) return false;
      for (const s of active) {
        if (s.autoStart === false) continue;
        const hits = autoStartMatches(s, MOCK_SEEKERS, me);
        if (!hits.length) continue;
        const { stay, memberIds } = formingHouseOf(s, hits, me, today);
        store.autoStartHouse(stay, memberIds);
        return true;
      }
      return false;
    },
  };
}
