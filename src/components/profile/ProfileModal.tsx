"use client";

// Profiles open in the app ONLY as a pop-up over the current page (CLAUDE.md "Profil als Pop-up"): useProfileModal().openProfile(userId) –
// no router.push, no link, the URL never changes, the page behind keeps its scroll. The provider sits once in the root layout and renders the
// ProfileCard (with its editing) through ModalOverlay's portal. /u/[userId] is only for links from outside.
import { createContext, useContext, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ProfileCardShell } from "@/components/profile/ProfileCard";
import { profileHref } from "@/lib/privacy";
import type { ProfileContext } from "@/lib/profile";
import { useStore } from "@/lib/store";

interface ProfileModalApi {
  /** Open a person's card (the account id); `edit`: your own straight in editing */
  openProfile: (userId: string, options?: { edit?: boolean; origin?: ProfileOrigin }) => void;
  closeProfile: () => void;
}

const ProfileModalContext = createContext<ProfileModalApi | null>(null);

/**
 * Where a card opened (CLAUDE.md "Profil-Popup: Aktionen nach Kontext"): a House page wraps itself with its House (and how to open its join
 * sheet), Find people's result with "findPeople". Every openProfile inside picks it up – the card's actions follow from it.
 */
export interface ProfileOrigin {
  context: ProfileContext;
  /** On a House page: open this House's join sheet (the card closes first) */
  onJoin?: () => void;
}
const DEFAULT_ORIGIN: ProfileOrigin = { context: { kind: "default" } };
const ProfileOriginContext = createContext<ProfileOrigin>(DEFAULT_ORIGIN);

export function ProfileOriginProvider({ origin, children }: { origin: ProfileOrigin; children: ReactNode }) {
  return <ProfileOriginContext.Provider value={origin}>{children}</ProfileOriginContext.Provider>;
}

/** The open card's origin (its actions read it). */
export const useProfileOrigin = (): ProfileOrigin => useContext(ProfileOriginContext);

export function ProfileModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ userId: string; edit: boolean; key: number; origin: ProfileOrigin } | null>(null);
  const api = useMemo<ProfileModalApi>(
    () => ({
      openProfile: (userId, options) => setOpen({ userId, edit: Boolean(options?.edit), key: Date.now(), origin: options?.origin ?? DEFAULT_ORIGIN }),
      closeProfile: () => setOpen(null),
    }),
    [],
  );
  return (
    <ProfileModalContext.Provider value={api}>
      {children}
      {open && (
        <ProfileOriginContext.Provider value={open.origin}>
          <OpenProfile key={open.key} userId={open.userId} edit={open.edit} onClose={api.closeProfile} />
        </ProfileOriginContext.Provider>
      )}
    </ProfileModalContext.Provider>
  );
}

function OpenProfile({ userId, edit, onClose }: { userId: string; edit: boolean; onClose: () => void }) {
  const store = useStore();
  const user = store.users.find((u) => u.id === userId && !u.deletedAt);
  const isMe = Boolean(user && user.id === store.currentUserId);
  return <ProfileCardShell modal user={user} isMe={isMe} startEditing={edit && isMe} onClose={onClose} />;
}

/** The pop-up's controls. Outside the provider (never in the app) it falls back to the page for links from outside. */
export function useProfileModal(): ProfileModalApi {
  const api = useContext(ProfileModalContext);
  const origin = useContext(ProfileOriginContext);
  return useMemo<ProfileModalApi>(
    () =>
      api
        ? { openProfile: (userId, options) => api.openProfile(userId, { origin, ...options }), closeProfile: api.closeProfile }
        : { openProfile: (userId) => window.location.assign(profileHref(userId)), closeProfile: () => undefined },
    [api, origin],
  );
}

/**
 * A person's name or avatar that opens their card – a button, never a link. Inside a clickable card (a House card's notch) the click stays
 * here (no navigation of the card behind).
 */
export function ProfileTrigger({ userId, className, children, label, onOpen, ...rest }: { userId: string; className?: string; children?: ReactNode; label?: string; onOpen?: () => void } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const { openProfile } = useProfileModal();
  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      {...rest}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onOpen?.();
        openProfile(userId);
      }}
    >
      {children}
    </button>
  );
}
