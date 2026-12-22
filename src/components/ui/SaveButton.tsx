"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type MouseEvent } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { usePreviewGuard } from "@/components/PreviewMode";
import { pressFeedback } from "./pressFeedback";
import { getCurrentUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { glassCircle } from "./glass";

interface SaveButtonProps {
  stay: Pick<Stay, "id" | "title">;
  /** "onImage": on photos, a dark glass circle. "surface": on the page, in the grey IconButton. */
  variant?: "onImage" | "surface";
  className?: string;
  /** A Simpulo Place instead of a House (CLAUDE.md "Places für Nutzer"): `stay.id` is the place's id, saved in savedPlaceIds */
  place?: boolean;
}

/**
 * Heart: saves the House to the user's "Saved" list (the mock store keeps it per House). Logged out → log in first,
 * then it's saved. A click presses the button in; switching on fills the heart with a short pop, switching off only
 * empties it. Reduced motion: just the fill.
 */
export function SaveButton({ stay, variant = "onImage", className, place = false }: SaveButtonProps) {
  const t = useTranslations("common.ui.save");
  const store = useStore();
  const requireAuth = useRequireAuth();
  const guard = usePreviewGuard();
  const me = getCurrentUser(store);
  const saved = (place ? me?.settings?.savedPlaceIds : me?.savedStayIds)?.includes(stay.id) ?? false;
  const heartRef = useRef<SVGSVGElement>(null);
  const wasSaved = useRef(saved);

  // The pop plays when the heart turns on – also after logging in first – never on load and never when it turns off.
  useEffect(() => {
    const icon = heartRef.current;
    if (saved && !wasSaved.current && icon) {
      icon.classList.remove("heart-pop");
      void icon.getBoundingClientRect();
      icon.classList.add("heart-pop");
    }
    wasSaved.current = saved;
  }, [saved]);

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    // Cards are links – the heart must not open the House.
    e.preventDefault();
    e.stopPropagation();
    pressFeedback(e.currentTarget);
    guard(() => requireAuth(() => (place ? store.toggleSavedPlace(stay.id) : store.toggleSaved(stay.id)), { reason: "save" }));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? t("saved") : t("saveShort")}
      className={cn("press-feedback", variant === "surface" ? glassCircle : "heart-glass flex size-10 shrink-0 items-center justify-center rounded-full", className)}
    >
      {/* Liked = filled in the logo's orange (--brand-accent, CLAUDE.md "Herz in Simpulo-Orange"); on a photo the white outline stays. Not liked: an outline in the icon colour. */}
      <Heart ref={heartRef} data-saved={saved || undefined} onAnimationEnd={(e) => e.currentTarget.classList.remove("heart-pop")} className={variant === "surface" ? cn("size-5", saved && "fill-(--brand-accent) text-(--brand-accent)") : "heart-on-image"} />
    </button>
  );
}
