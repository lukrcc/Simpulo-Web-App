"use client";

// /people – "Find my people"'s results (CLAUDE.md "Houses aufräumen"): the sections that left /houses, taken over unchanged (their redesign
// follows separately). With a trip from /go (?place=&month=&vibe=): Groups forming · People going your way for it (IntentResults only
// "people", with "Save this trip"); without one: the dark strip "People going your way" / "Groups forming now" (IntentStrip, as it stood under
// the Spotlight), and when that is empty the same sections for any place in the next months. Hydration: first render without groups/people
// (the clock and the intents come after the mount – both components keep that).
import { useSearchParams } from "next/navigation";
import { IntentResults } from "@/components/explore/IntentResults";
import { IntentStrip, useIntentStrip } from "@/components/explore/IntentStrip";
import { RowTile } from "@/components/ui/RowTile";
import { showsPersonalRows, usePlatformPhase } from "@/config/platform";
import { VIBES } from "@/lib/catalog";
import { placeById } from "@/lib/data/places";
import type { Vibe } from "@/lib/types";

export function FindPeople() {
  const params = useSearchParams();
  const phase = usePlatformPhase();
  const strip = useIntentStrip();
  const place = placeById(params.get("place"));
  const m = params.get("month");
  const month = m && /^\d{4}-\d{2}$/.test(m) ? m : null;
  const vibes = (params.get("vibe")?.split(",") ?? []).filter((x): x is Vibe => VIBES.some((v) => v.key === x));
  const trip = place !== null || month !== null || vibes.length > 0;
  // The strip as it stood on /houses: only after the launch (showsPersonalRows).
  if (!trip && strip && showsPersonalRows(phase)) {
    return (
      <div data-find-people className="pt-(--section-gap)">
        <RowTile>
          <IntentStrip data={strip} />
        </RowTile>
      </div>
    );
  }
  return (
    <div data-find-people className="page-grid pb-16 pt-(--section-gap)">
      <IntentResults only="people" place={place} month={month} vibes={vibes} houses={null} />
    </div>
  );
}
