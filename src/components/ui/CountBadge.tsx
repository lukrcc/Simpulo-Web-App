import { cn } from "@/lib/utils";

/**
 * THE badge on a round button (CLAUDE.md "Badges nur über die gemeinsame Badge-Komponente"): accent orange, a white number, no ring
 * (CLAUDE.md "Top-Bar: Überblendung beim Scrollen"), top right on the circle; the number, "9+" from 10. Only Messages
 * (unread) and Manage (open tasks) carry one – lib/useNavBadges.ts; Saved has none.
 */
export function CountBadge({ count, className, side = "right" }: { count?: number; className?: string; /** "left": top left on the button (Messages in the top bar) */ side?: "left" | "right" }) {
  if (!count || count <= 0) return null;
  return (
    <span
      aria-hidden
      data-count-badge
      className={cn(
        "pointer-events-none absolute inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-(--accent) px-1 text-badge font-bold leading-none tabular-nums text-on-signal",
        className ?? (side === "left" ? "-left-1.5 -top-1.5" : "-right-1.5 -top-1.5"),
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
