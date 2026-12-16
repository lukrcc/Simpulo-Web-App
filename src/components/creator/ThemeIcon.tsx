// A theme's small icon (config/explore.ts VIBE_ICONS) – in every theme list: Start a House, Find my people, Explore's chips.
import { VIBE_ICONS } from "@/config/explore";
import type { Vibe } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ThemeIcon({ vibe, className }: { vibe: Vibe; className?: string }) {
  const Icon = VIBE_ICONS[vibe];
  return Icon ? <Icon aria-hidden className={cn("size-4 shrink-0", className)} strokeWidth={1.75} /> : null;
}
