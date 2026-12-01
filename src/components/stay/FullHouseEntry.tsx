"use client";

// The House page's one entry into Open a House (CLAUDE.md "Einstiege in Open a House"), before "More houses like this":
// d) the viewer's request didn't work out, or they wait on the waitlist – "Open your own House nearby – your rules." (its place and dates);
// c) otherwise a full House – "Love this vibe? Open the next one." (a copy: place, lifestyle, theme, price range).
// Never for the host or the crew, never after the House ended, never for an example.
import { OpenEntryCard } from "@/components/OpenEntryCard";
import { copyHref, createHref } from "@/components/create/model";
import { canOpenHouse, usePlatformPhase } from "@/config/platform";
import { useTodayIso } from "@/lib/birthDate";
import { isCrewMember, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { openSpots } from "@/lib/utils";

const DIDNT_WORK = new Set(["declined", "expired", "waitlist_requested", "waitlisted"]);

export function FullHouseEntry({ stay, className }: { stay: Stay; className?: string }) {
  const store = useStore();
  const today = useTodayIso();
  const phase = usePlatformPhase();
  const me = store.currentUserId;
  if (!today || stay.isExample || !canOpenHouse(phase) || stay.endDate < today || (me && isCrewMember(store, stay, me))) return null;
  const mine = me ? store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me) : undefined;
  if (mine && DIDNT_WORK.has(mine.status)) {
    const from = stay.startDate > today ? stay.startDate : undefined;
    return <OpenEntryCard entry="declined" href={createHref({ region: stay.region, city: stay.city, from, to: from && stay.endDate })} className={className} />;
  }
  if (openSpots(stay) > 0) return null;
  return <OpenEntryCard entry="fullHouse" href={copyHref(stay)} className={className} />;
}
