"use client";

// The platform icon of a place's link (lib/platforms getPlatform): a local icon for known platforms, the favicon service for any other
// domain – both through next/image (the server fetches the remote one). It fails or there's no link: the neutral house icon.
import { House } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { getPlatform } from "@/lib/platforms";
import { cn } from "@/lib/utils";

export function PlatformIcon({ url, size = 16, className }: { url: string | null | undefined; size?: number; className?: string }) {
  const platform = getPlatform(url);
  const [failed, setFailed] = useState<string | null>(null);
  if (!platform || failed === platform.icon) return <House aria-hidden className={cn("shrink-0", className)} style={{ width: size, height: size }} strokeWidth={1.75} />;
  return (
    <Image
      src={platform.icon}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(platform.icon)}
      className={cn("shrink-0 rounded-[3px] object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}
