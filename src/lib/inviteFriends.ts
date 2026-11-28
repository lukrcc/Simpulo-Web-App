"use client";

// "Invite friends" (CLAUDE.md "Netzwerk im Profil"): one sheet for the whole app (components/people/InviteFriendsSheet.tsx, mounted once in
// AppShell), opened from wherever "Invite friends" stands – openInviteFriends(). The old page /invite redirects to /profile?invite=1, which
// opens it there.
import { useSyncExternalStore } from "react";

let open = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openInviteFriends() {
  open = true;
  emit();
}

export function closeInviteFriends() {
  open = false;
  emit();
}

export function useInviteFriendsOpen(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => false,
  );
}
