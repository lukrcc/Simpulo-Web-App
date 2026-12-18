// "Verified" in two steps (CLAUDE.md "Verifizierung in zwei Stufen"): 1 – the ID check (asked at the first "Request to join", "Move in"
// or House opened, never while just looking around); 2 – payouts (asked once the first deposit reaches the host). One place to read it,
// one gate that runs the interrupted action afterwards. The sheet is components/verification/VerifySheet.tsx (once, in AppShell).
import { useStore, getCurrentUser } from "@/lib/store";
import { hasMinimumProfile, openQuickIntro } from "@/lib/quickIntro";
import type { User, Verification } from "@/lib/types";

/** The user's verification – from `verified` when the field isn't set (older data). */
export function verificationOf(user: Pick<User, "verified" | "verification"> | undefined | null): Verification {
  if (!user) return { level: "none" };
  const v = user.verification ?? (user.verified ? { level: "verified" } : { level: "none" });
  // One source for the payout state (CLAUDE.md "Settings › Verification und Payments"): "payouts ready" only while the payout account itself
  // is ready – an account that needs info (restricted) or is still in review never reads as ready (that was the "ready" vs "Needs info" clash).
  if (v.level === "payouts_ready" && v.payoutStatus && v.payoutStatus !== "verified") return { ...v, level: "verified" };
  return v;
}
export const isVerified = (user: Pick<User, "verified" | "verification"> | undefined | null) => verificationOf(user).level !== "none";

type Pending = { then: () => void } | null;
let pending: Pending = null;
const listeners = new Set<(p: Pending) => void>();

/** Open the check; `then` runs once it went through (the action that asked for it). */
export function openVerify(then: () => void) {
  pending = { then };
  for (const l of listeners) l(pending);
}
export function closeVerify() {
  pending = null;
  for (const l of listeners) l(pending);
}
export function onVerifyRequest(listener: (p: Pending) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The gate: verified (or signed out – login comes first) → `then` right away; else the check, then `then`. */
export function useRequireVerified() {
  const store = useStore();
  return (then: () => void, userId?: string) => {
    const user = userId ? store.users.find((u) => u.id === userId) : getCurrentUser(store);
    if (!user) return then();
    const verify = () => (isVerified(user) ? then() : openVerify(then));
    // First the minimum profile (CLAUDE.md "Profil final", 7: "Quick intro · 30 sec"), then the ID check, then the action.
    if (!hasMinimumProfile(user)) return openQuickIntro(verify);
    verify();
  };
}
