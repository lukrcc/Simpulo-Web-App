"use client";

// The one-time hint at the view switch (CLAUDE.md "Besitzer-Ansicht"): after the first place sent in (a listing past "draft"), a small card in
// the tooltip glass "Your places live here now" with ×, pointing at the switch – from 744px above the capsule beside the tab bar (the profile
// and every owner page), on phones in the owner page's head beside "Travel view". Closed once, never again (User.settings.seenHints).
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import { placesOf } from "@/lib/ownPlaces";
import { getCurrentUser, useStore } from "@/lib/store";
import { useTabBarGeometry } from "@/lib/useTabBarGeometry";
import { cn } from "@/lib/utils";
import { OWNER_HINT } from "@/lib/viewMode";

/** Due: signed in, a place sent in at least once, not closed yet. */
export function useOwnerHintDue(): boolean {
  const store = useStore();
  const me = getCurrentUser(store);
  if (!me || me.settings?.seenHints?.includes(OWNER_HINT)) return false;
  return placesOf(store, me.id).some((p) => p.listing && p.listing.status !== "draft");
}

function HintCard({ className }: { className?: string }) {
  const t = useTranslations("owner");
  const store = useStore();
  return (
    <div role="status" data-owner-hint className={cn("tooltip-box flex items-start gap-3 shadow-(--shadow-float)", className)}>
      <span className="flex-1">{t("hint")}</span>
      <button type="button" onClick={() => store.markHintSeen(OWNER_HINT)} aria-label={t("hintClose")} className="-mr-1 grid size-6 shrink-0 place-items-center rounded-full opacity-80 hover:opacity-100">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** From 744px: centred over the tab bar, 8px above it. Mounted where the switch is (profile and owner layouts). */
export function OwnerSwitchHint() {
  const due = useOwnerHintDue();
  const pathname = usePathname();
  const geo = useTabBarGeometry();
  const here = pathname === "/profile" || pathname.startsWith("/owner/");
  if (!due || !here || !geo) return null;
  return createPortal(
    // Centred over the tab bar (CLAUDE.md "Header final" E) – never on top of "Owner view", which stays bottom right.
    <div className="fixed inset-x-0 z-40 mx-auto hidden w-fit max-w-[calc(100vw-32px)] md:block" style={{ bottom: geo.bottom + 8 }}>
      <HintCard />
    </div>,
    document.body,
  );
}

/** Phones: in the owner page's head, beside "Travel view". */
export function OwnerSwitchHintInline() {
  const due = useOwnerHintDue();
  return due ? <HintCard className="md:hidden" /> : null;
}
