"use client";

// A House chat's picture (CLAUDE.md "Messages – Sidebar-Fehler + Chat-Muster"): the House's cover from getHouseCover(house), else its own
// photos; no picture – or it fails to load – the title's initials on a neutral tone. Never empty, never a black circle. Always a block box,
// so its size holds wherever it sits (an inline box ignored its size in the rail: the link around it shrank to a dot).
import { useState } from "react";
import { Img } from "@/components/ui/Img";
import { getHouseCover } from "@/lib/covers/getHouseCover";
import type { Stay, User } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";

/** The picture a House chat shows: getHouseCover first, its own photos as the fallback. */
export function houseAvatarSrc(stay: Stay, host?: Pick<User, "photos">): string | undefined {
  return getHouseCover(stay)?.src ?? housePhotos(stay, host)[0];
}

/** "Fitness House Canggu" → "FH". */
export function houseInitials(title: string): string {
  return title
    .split(/\s+/)
    .filter((w) => /\p{L}|\p{N}/u.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function HouseAvatar({ src, title, size, className }: { src: string | undefined; title: string; size: number; /** Shape and size classes (rounded-full, size-7 …) */ className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src)
    return (
      <span aria-hidden data-house-avatar-fallback className={cn("flex shrink-0 select-none items-center justify-center bg-(--fill) font-semibold leading-none text-ink", className)} style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) }}>
        {houseInitials(title)}
      </span>
    );
  return (
    <span className={cn("relative block shrink-0 overflow-hidden bg-(--fill)", className)} style={{ width: size, height: size }}>
      <Img src={src} alt="" fill sizes={`${size}px`} onError={() => setFailed(src)} className="object-cover" />
    </span>
  );
}
