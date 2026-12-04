// The minimum profile (CLAUDE.md "Profil final", 7): before the first "Request to join" or "Open a House" without it, the sheet "Quick intro ·
// 30 sec" asks for a photo, the name, a language and three answers (sleep, tidy, rhythm) – then the action goes on. The rest stays optional.
// The sheet is components/profile/QuickIntroSheet.tsx (once, in AppShell).
import { livingOf } from "@/config/living";
import type { User } from "./types";

/** Photo, name, at least one language, and how they sleep, how tidy, how social at home. */
export function hasMinimumProfile(user: User): boolean {
  const living = livingOf(user);
  return user.photos.length > 0 && Boolean(user.name.trim()) && user.languages.length > 0 && Boolean(living.rhythm && living.order && living.social);
}

type Pending = { then?: () => void } | null;
let pending: Pending = null;
const listeners = new Set<(p: Pending) => void>();

/** Open the sheet; `then` runs once it's saved (the action that asked for it). */
export function openQuickIntro(then?: () => void) {
  pending = { then };
  for (const l of listeners) l(pending);
}
export function closeQuickIntro() {
  pending = null;
  for (const l of listeners) l(pending);
}
export function onQuickIntro(listener: (p: Pending) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
