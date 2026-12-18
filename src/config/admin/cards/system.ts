import type { CardDef } from "./types";
import { COVER_PHOTO_POOLS } from "@/lib/covers/getHouseCover";

/** System: Phase · Tools · Launch-Checkliste · Werte · Log (→ Log) – fewer than eight, so the cards are larger. */
export const SYSTEM_CARDS: readonly CardDef[] = [
  { topic: "phase", icon: "Rocket", tab: "settings", main: "phase", subs: ["allowed"] },
  { topic: "tools", icon: "Wrench", tab: "tools", main: "tools", subs: ["toolsAll", "toolGroups"] },
  { topic: "launch", icon: "ListChecks", tab: "prepare", focus: "launch", main: "criteria", subs: ["realHouses", "waitlistConfirmed"] },
  { topic: "values", icon: "SlidersHorizontal", tab: "settings", focus: "values", main: "values", subs: ["hideCategory", "removeAll"] },
  // Freigaben (CLAUDE.md "Link-Vorschau für Unterkunfts-Links"): how many product features are released.
  { topic: "releases", icon: "SlidersHorizontal", tab: "settings", focus: "releases", main: "releases", target: false },
  // Bilder (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): the curated cover pools – approved pictures, full pools.
  // Hidden while COVER_PHOTO_POOLS is off (cards show the crew mosaic) – the code stays.
  ...(COVER_PHOTO_POOLS ? [{ topic: "images", icon: "Image", tab: "images", main: "covers", subs: ["coverPools", "coverFull"], target: false } as const] : []),
  { topic: "log", icon: "ScrollText", tab: "", href: "/admin/log", main: "log", subs: ["today"] },
];
