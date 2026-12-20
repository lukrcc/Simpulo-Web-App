"use client";

// Sharing a House (CLAUDE.md "Teilen aus der App – ein Share-Knopf"): the one share button with the House invite card – on a phone the
// system share menu (picture + link + text), on a desktop Copy link + Download image. Every link carries ?ref={you}&src={channel}&card=house.
import type { Stay } from "@/lib/types";
import { useShare } from "./ShareCardSheet";
import { useShareCards } from "./shareCards";

/** `open()` shares the House; render `sheet` once (the desktop sheet). */
export function useHouseShareSheet(stay: Stay) {
  const cards = useShareCards();
  const { share, sheet } = useShare(cards.house(stay));
  return { open: share, sheet };
}
