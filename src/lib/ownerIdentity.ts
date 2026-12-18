"use client";

// The owner's identity check (CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung"): a place is saved as a draft; only once the owner's ID
// and bank account are confirmed (the embedded Stripe check – mock here) does it go "In review". One helper for the dashboard and the Dev menu.
import { useCallback } from "react";
import { getCurrentUser, useStore } from "./store";
import { verificationOf } from "./verification";
import type { Place, User } from "./types";

/** ID and bank account confirmed (the payout account ready). */
export const isIdentityVerified = (user: Pick<User, "verified" | "verification"> | null | undefined) => verificationOf(user).level === "payouts_ready";

/** A saved place waiting only for the identity check. */
export const awaitsIdentity = (p: Place) => p.listing?.status === "draft" && Boolean(p.listing.submittedAt);

/** Sets the identity (mock): on – verified, and every saved draft goes "In review"; off – back to none (places stay as they are). */
export function useSetOwnerIdentity() {
  const store = useStore();
  return useCallback(
    (on: boolean) => {
      const me = getCurrentUser(store);
      if (!me) return;
      const at = new Date().toISOString();
      store.updateCurrentUser(on ? { verified: true, verification: { ...verificationOf(me), level: "payouts_ready", verifiedAt: at, payoutStatus: "verified" } } : { verified: false, verification: { level: "none" } });
      if (on) for (const p of store.places) if (p.ownerId === me.id && awaitsIdentity(p)) store.updatePlace(p.id, {}, { status: "in_review" });
    },
    [store],
  );
}
