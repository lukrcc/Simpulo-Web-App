"use client";

// Profiles open in the app ONLY as a pop-up over the current page (CLAUDE.md "Profil als Pop-up"): useProfileModal().openProfile(userId) –
// no router.push, no link, the URL never changes, the page behind keeps its scroll. The provider sits once in the root layout and renders the
// ProfileCard (with its editing) through ModalOverlay's portal. /u/[userId] is only for links from outside.
import { createContext, useContext, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ProfileCardShell } from "@/components/profile/ProfileCard";
import { profileHref } from "@/lib/privacy";
import { useStore } from "@/lib/store";

interface ProfileModalApi {
  /** Open a person's card (the account id); `edit`: your own straight in editing */
  openProfile: (userId: string, options?: { edit?: boolean }) => void;
  closeProfile: () => void;
}

const ProfileModalContext = createContext<ProfileModalApi | null>(null);

export function ProfileModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ userId: string; edit: boolean; key: number } | null>(null);
  const api = useMemo<ProfileModalApi>(
    () => ({
      openProfile: (userId, options) => setOpen({ userId, edit: Boolean(options?.edit), key: Date.now() }),
      closeProfile: () => setOpen(null),
    }),
    [],
  );
  return (
    <ProfileModalContext.Provider value={api}>
      {children}
      {open && <OpenProfile key={open.key} userId={open.userId} edit={open.edit} onClose={api.closeProfile} />}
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
  return (
    api ?? {
      openProfile: (userId) => window.location.assign(profileHref(userId)),
      closeProfile: () => undefined,
    }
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
