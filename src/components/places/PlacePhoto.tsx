"use client";

// A Place's photo (CLAUDE.md "Places für Nutzer"): the local mock path /mock/places/<id>/0N.jpg – while the file isn't there, a calm
// placeholder in the page tone instead of a broken image (the photo just stays hidden).
import { useState } from "react";
import { Img } from "@/components/ui/Img";
import { cn } from "@/lib/utils";

export function PlacePhoto({ src, sizes, className, priority, eager }: { src: string | undefined; sizes: string; className?: string; priority?: boolean; /** Load at once (not lazy) */ eager?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span aria-hidden className={cn("absolute inset-0 bg-(--surface-page)", className)}>
      {src && failed !== src && <Img src={src} alt="" fill sizes={sizes} priority={priority} loading={priority ? undefined : eager ? "eager" : "lazy"} className="object-cover" onError={() => setFailed(src)} />}
    </span>
  );
}
