import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** The text on a counter: the number, "99+" from 100. */
export const badgeText = (count: number) => (count > 99 ? "99+" : String(count));

/**
 * THE counter badge (CLAUDE.md "Badges vereinheitlicht") – every count in the app goes through it: the notch (Houses, Messages), the tab bar,
 * the chat list, the search capsule's filters, the Admin sidebar. 16px high, at least 16px wide (one digit a circle, two a capsule), 10px bold
 * white, "99+" from 100; red `--badge-red` (light #FF3B30, dark #FF453A) – orange is never a counter. On an icon (CLAUDE.md "Notch-Badges
 * endgültig vereinheitlicht"): its centre exactly on the icon box's top-left corner (`side="left"`, default – the same for every icon, the
 * pill grows from that centre) with a thin ring (1.5px) in the bar's colour `--badge-ring` (the notch, the tab bar set it); `inline` sits
 * in the flow (a list row, no ring).
 */
export function CountBadge({ count, className, side = "left", inline = false, label }: { count?: number; className?: string; /** Top left (default, the icons) or top right on the element */ side?: "left" | "right"; /** In the flow instead of on an icon */ inline?: boolean; /** For screen readers (else the badge is hidden from them) */ label?: string }) {
  if (!count || count <= 0) return null;
  const text = badgeText(count);
  // Fixed px only, nothing inherited (CLAUDE.md "Notch-Badges pixelgenau"): one digit a 16 × 16 circle, more a pill (width auto, 0 4px).
  const style: CSSProperties = {
    boxSizing: "border-box",
    height: 16,
    minWidth: 16,
    width: text.length > 1 ? "auto" : 16,
    padding: text.length > 1 ? "0 4px" : 0,
    borderRadius: 8,
    fontSize: 10,
    lineHeight: "16px",
    fontWeight: 700,
    fontVariantNumeric: "tabular-nums",
    textAlign: "center",
    backgroundColor: "var(--badge-red, #ff3b30)",
    color: "#ffffff",
    transform: "none",
    ...(!inline && side === "left" && { top: -6, left: -6 }),
    ...(!inline && side === "right" && { top: -6, right: -6 }),
  };
  return (
    <span
      aria-hidden={label ? undefined : true}
      data-count-badge
      style={style}
      className={cn("pointer-events-none inline-block shrink-0 whitespace-nowrap", !inline && "absolute shadow-[0_0_0_1.5px_var(--badge-ring,transparent)]", className)}
    >
      {label ? (
        <>
          <span aria-hidden>{text}</span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        text
      )}
    </span>
  );
}
