"use client";

// "Contact Simpulo" (CLAUDE.md "Admin-Postfach"): one sheet (components/help/ContactSimpuloSheet, once in AppShell), opened from the owner's
// place page, Earnings, the host's House and Settings – with the role and what it's about. The answers come in Messages › Simpulo Support.
import { useSyncExternalStore } from "react";
import type { InquiryRole } from "./types";

export interface ContactPrefill {
  role: InquiryRole;
  stayId?: string;
  placeId?: string;
  /** The topic to start with ("Report a problem" → crew › place) */
  topic?: import("./types").InquiryTopic;
}

let current: ContactPrefill | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openContactSimpulo(prefill: ContactPrefill) {
  current = prefill;
  emit();
}
export function closeContactSimpulo() {
  current = null;
  emit();
}
export function useContactSimpulo(): ContactPrefill | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
