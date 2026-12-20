"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { firstTouch } from "@/lib/growth";
import type { AuthReason } from "@/config/auth-copy";
import { TermsGate } from "@/components/consent/Agreements";
import { AuthSheet } from "./AuthSheet";

/**
 * The one auth gate. Logged in → runs `action` right away. Logged out → opens the AuthSheet, its heading and line chosen by why it
 * opened (`reason`, config/auth-copy.ts; `hostName` for "join" and "message"), and runs `action` after a successful login; cancelling
 * discards it. The action gets the user id, since right after login the store's closures may not know it yet. Reading never goes
 * through here – only actions that need an account.
 */
export interface AuthAsk {
  reason: AuthReason;
  hostName?: string;
}
type RequireAuth = (action?: (userId: string) => void, ask?: AuthAsk) => void;

interface PendingAction {
  action?: (userId: string) => void;
  ask?: AuthAsk;
}

const AuthContext = createContext<RequireAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const { currentUserId } = store;
  // Someone already signed in who opens a friend's link or scans their QR code (?ref={them}&src=friend): friends both ways (CLAUDE.md
  // "Profile ohne Seiten-Scrollen"). New accounts are connected after signing up (below).
  const addFriend = store.addFriend;
  useEffect(() => {
    if (!currentUserId) return;
    const touch = firstTouch();
    if (touch?.refUserId && touch.utmSource === "friend" && touch.refUserId !== currentUserId) addFriend(touch.refUserId);
  }, [currentUserId, addFriend]);
  // A page load through a share card's link (?card=…, CLAUDE.md "Teilen aus der App"): one share_visit per load – Admin › Marketing › Teilen
  // counts visitors per shared link. Waits for the session, so a signed-in visitor carries their id.
  const { track } = store;
  const sharedVisit = useRef(false);
  useEffect(() => {
    if (!store.sessionRestored || sharedVisit.current) return;
    const card = firstTouch().shareCard;
    if (!card) return;
    sharedVisit.current = true;
    track("share_visit", { card });
  }, [store.sessionRestored, track]);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const router = useRouter();
  // Not signed in yet, came through someone's QR code or link (met_in_person): ask to sign in once – afterwards you're connected both
  // ways (the effect above for an existing account, onSuccess below for a new one). CLAUDE.md "Your people statt Friends".
  const askedConnect = useRef(false);
  useEffect(() => {
    if (!store.sessionRestored || currentUserId || askedConnect.current) return;
    const touch = firstTouch();
    if (!touch?.refUserId || touch.utmSource !== "friend") return;
    askedConnect.current = true;
    const them = store.users.find((u) => u.id === touch.refUserId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the visit's origin is only known in the browser
    setPending({ ask: { reason: "connect", hostName: them?.name.split(" ")[0] } });
  }, [store.sessionRestored, currentUserId, store.users]);

  const requireAuth = useCallback<RequireAuth>(
    (action, ask) => {
      if (currentUserId) action?.(currentUserId);
      else setPending({ action, ask });
    },
    [currentUserId],
  );

  return (
    <AuthContext.Provider value={requireAuth}>
      {children}
      {/* Rendered after the page, so it stacks above sheets opened by the page (e.g. the request sheet). */}
      <AuthSheet
        open={pending !== null}
        reason={pending?.ask?.reason ?? "login"}
        hostName={pending?.ask?.hostName}
        onClose={() => setPending(null)}
        onSuccess={(userId, info) => {
          const action = pending?.action;
          setPending(null);
          action?.(userId);
          // A new account that came through a friend's invite link (?ref={them}&src=friend): you're friends now, both ways (CLAUDE.md "Profil als
          // Netzwerk-Seite").
          const touch = info?.registered ? firstTouch() : null;
          if (touch?.refUserId && touch.utmSource === "friend") {
            store.addFriend(touch.refUserId);
            // "Invite a friend" (CLAUDE.md "Teilen aus der App – Freund einladen"): who brought you – the credit comes with your first stay.
            store.recordReferral(touch.refUserId);
          }
          // A new account signing in for nothing else (no request, no House waiting): the onboarding (CLAUDE.md "Onboarding").
          if (info?.registered && !action) router.push("/settings/profile?setup=1");
        }}
      />
      {/* The Terms for sessions that didn't come through the sheet (a returning visit, a new version) – never over the sign-in sheet. */}
      {pending === null && <TermsGate />}
    </AuthContext.Provider>
  );
}

export function useRequireAuth(): RequireAuth {
  const requireAuth = useContext(AuthContext);
  if (!requireAuth) throw new Error("useRequireAuth must be used inside <AuthProvider>");
  return requireAuth;
}
