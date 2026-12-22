"use client";

import { User as UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Img } from "./Img";

interface PersonPhotoProps {
  src: string | undefined;
  alt: string;
  /** Pixel size (square) */
  size: number;
  className?: string;
  /** The person's name for the fallback's initials – when `alt` is empty (decorative photos) */
  name?: string;
}

/** Muted tones for the initials' circle (CLAUDE.md "Avatar-Fallback"); white initials hold ≥ 4.5 : 1 on each. */
const TONES = Array.from({ length: 8 }, (_, i) => `var(--avatar-tone-${i + 1})`);

/** A stable tone from the name (the same person, the same colour everywhere). */
export function toneOf(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

/** "Ingrid" → "I", "Mateo Ruiz" → "MR". */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length === 0 ? "" : parts.length === 1 ? parts[0].charAt(0).toUpperCase() : (parts[0].charAt(0) + parts.at(-1)!.charAt(0)).toUpperCase();
}

/**
 * A person's round photo – the ONE avatar of the app (Avatar, cards' notches, Spotlight, Your people, Messages use it). No photo, or the photo
 * fails to load (onError): a muted coloured circle with the initials, its colour stable from the name; without a name the grey placeholder.
 */
export function PersonPhoto({ src, alt, size, className, name }: PersonPhotoProps) {
  const t = useTranslations("common.ui.personPhoto");
  const [failed, setFailed] = useState<string | null>(null);
  const who = (name ?? alt).trim();
  if (!src || failed === src) {
    const initials = initialsOf(who);
    if (!initials) {
      return (
        <span role="img" aria-label={t("noPhoto", { name: alt })} style={{ width: size, height: size }} className={cn("flex shrink-0 items-center justify-center rounded-full bg-line text-muted", className)}>
          <UserIcon style={{ width: size * 0.55, height: size * 0.55 }} aria-hidden />
        </span>
      );
    }
    return (
      <span
        role="img"
        aria-label={alt || who}
        data-avatar-fallback
        style={{ width: size, height: size, backgroundColor: toneOf(who), fontSize: Math.max(10, Math.round(size * 0.4)) }}
        className={cn("flex shrink-0 select-none items-center justify-center rounded-full font-semibold leading-none text-white", className)}
      >
        {initials}
      </span>
    );
  }
  return <Img src={src} alt={alt} width={size} height={size} onError={() => setFailed(src)} className={cn("shrink-0 rounded-full object-cover", className)} />;
}
