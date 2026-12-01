"use client";

// The room tiers' factors (CLAUDE.md "Preis pro Zimmer über Stufen"): the Admin's over the defaults (config/houses.ts ROOM_FACTORS).
import { ROOM_FACTORS, type RoomTier } from "@/config/houses";
import { useAdminData } from "@/lib/admin/store";

export function useRoomFactors(): Record<RoomTier, number> {
  const own = useAdminData().roomFactors;
  return { ...ROOM_FACTORS, ...own };
}
