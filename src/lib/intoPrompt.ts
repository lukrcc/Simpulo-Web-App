"use client";

// "What are you into?" (CLAUDE.md "Interessen, Skills, Crew-Art"): a short one-time question – after the first request to join a House and
// after Find people's result. askIntoOnce() only asks; the sheet (components/profile/IntoPrompt.tsx, once in AppShell) shows itself only for a
// signed-in person without interests who hasn't answered or skipped it (UserSettings.seenHints "intoPrompt").
import { useSyncExternalStore } from "react";

export const INTO_PROMPT_HINT = "intoPrompt";

let asked = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function askIntoOnce() {
  if (asked) return;
  asked = true;
  emit();
}

export function closeIntoPrompt() {
  asked = false;
  emit();
}

export function useIntoPromptAsked(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => asked,
    () => false,
  );
}
