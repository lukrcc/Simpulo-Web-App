import { cn } from "@/lib/utils";

/**
 * THE badge on a round button (CLAUDE.md "Badges nur über die gemeinsame Badge-Komponente"): accent orange, a white number, a 2px ring
 * (white in light mode, the page's ground in dark – --badge-ring-color), top right on the circle; the number, "9+" from 10. Only Messages
 * (unread) and Manage (open tasks) carry one – lib/useNavBadges.ts; Saved has none.
 */
export function CountBadge({ count, className }: { count?: number; className?: string }) {
  if (!count || count <= 0) return null;
  return (
    <span
      aria-hidden
      data-count-badge
      className={cn(
        "pointer-events-none absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-(--accent) px-1 text-badge font-semibold leading-none tabular-nums text-on-signal shadow-[0_0_0_2px_var(--badge-ring-color)]",
        className,
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
