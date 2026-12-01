"use client";

// Every "Pay" opens the move-in sheet (CLAUDE.md "Move-in-Blatt") – this name stays for the places that open it (House page, House area,
// Your houses' card task, My share).
import { MoveInSheet } from "@/components/checkout/MoveInSheet";
import type { Stay } from "@/lib/types";

export function PaySheet({ stay, open, onClose }: { stay: Stay; open: boolean; onClose: () => void }) {
  return <MoveInSheet stay={stay} open={open} onClose={onClose} />;
}
