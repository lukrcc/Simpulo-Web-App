"use client";

// / (CLAUDE.md "Besucher-Explore = eingeloggtes Explore"): Explore for everyone – visitors see exactly the feed signed-in people see (the
// same sections, order and cards). The former start page's sections are /how-it-works.
import { ExploreFeed } from "./ExploreFeed";

export function HomeEntry() {
  return <ExploreFeed />;
}
