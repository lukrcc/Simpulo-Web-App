import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The colours of a card's symbol square (CLAUDE.md "Karten-Baustein"): tokens --card-icon-<tone> in globals.css, light and dark. */
export type CardTone = "green" | "blue" | "gray" | "orange" | "teal" | "pink" | "indigo";

/**
 * The symbol square top left in a card (CLAUDE.md "Karten-Baustein"): 28px, radius 8, filled in the card's colour, a white symbol 16px. The
 * colour only here – the card's surface, its numbers and words stay neutral.
 */
export function CardIcon({ icon: Icon, tone, className }: { icon: LucideIcon; tone: CardTone; className?: string }) {
  return (
    <span aria-hidden data-card-icon={tone} className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg text-white", className)} style={{ backgroundColor: `var(--card-icon-${tone})` }}>
      <Icon className="size-4" strokeWidth={2} />
    </span>
  );
}

/** The small arrow ↗ top right of a card that leads somewhere (variant "clickable", `.card-link` in globals.css): 14px, --text-tertiary. */
export function CardArrow({ className }: { className?: string }) {
  return <ArrowUpRight aria-hidden data-card-arrow className={cn("absolute right-4 top-4 size-3.5 text-(--text-tertiary)", className)} strokeWidth={2} />;
}
