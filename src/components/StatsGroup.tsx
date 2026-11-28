"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardArrow, CardIcon, type CardTone } from "@/components/ui/CardIcon";
import { cn } from "@/lib/utils";

export interface StatsGroupBlock {
  key: string;
  /** Under the number */
  label: string;
  /** The large number (or a short word) */
  value: ReactNode;
  /** One grey line under the label ("1 to confirm"); empty: none */
  line?: ReactNode;
  /** Where the block leads – or `onClick` (a window); neither: a plain block */
  href?: string;
  onClick?: () => void;
  /** The symbol square on top (separate cards, CLAUDE.md "Karten-Baustein"): the symbol and its colour */
  icon?: LucideIcon;
  tone?: CardTone;
}

/**
 * The numbers as one white group (CLAUDE.md "Profil neu geordnet – Kennzahlen als weiße Gruppe"): radius 24, the raised surface (light white,
 * dark --surface), equal columns – a large number, the label under it, a grey line under that; no lines between the columns. A block with a
 * goal is clickable as a whole (a soft fill on hover). The profile and Your houses use it (it replaced the dark strip there). Phones: 2 × 2.
 */
export function StatsGroup({ blocks, className, separate = false }: { blocks: readonly StatsGroupBlock[]; className?: string; /** Each block a card of its own, --card-gap apart (Your houses, CLAUDE.md "Seitenraster") */ separate?: boolean }) {
  return (
    <div
      data-stats-group
      className={cn(
        "grid grid-cols-2 md:grid-cols-[repeat(var(--stats-cols),minmax(0,1fr))]",
        separate ? "gap-(--card-gap)" : "gap-1 rounded-[24px] bg-surface p-2",
        className,
      )}
      style={{ ["--stats-cols" as string]: String(blocks.length) }}
    >
      {blocks.map((block) => {
        const clickable = Boolean(block.href || block.onClick);
        // Separate cards (CLAUDE.md "Karten-Baustein"): the symbol square and the title on top, the large number under it, the grey line;
        // a card that leads somewhere is "clickable" (the arrow, the press), the others only show.
        const body = separate ? (
          <>
            <span className="flex min-w-0 items-center gap-2.5 pr-5">
              {block.icon && block.tone && <CardIcon icon={block.icon} tone={block.tone} />}
              <span className="truncate text-body font-medium text-ink">{block.label}</span>
            </span>
            <span className="mt-3 block truncate text-h1 tabular-nums text-ink">{block.value}</span>
            <span className="block min-h-5 truncate text-small text-muted">{block.line}</span>
            {clickable && <CardArrow />}
          </>
        ) : (
          <>
            <span className="block truncate text-h1 tabular-nums text-ink">{block.value}</span>
            <span className="mt-1 block truncate text-body font-medium text-ink">{block.label}</span>
            <span className="block min-h-5 truncate text-small text-muted">{block.line}</span>
          </>
        );
        const cls = cn("min-w-0 text-left", separate ? cn("relative rounded-(--card-radius) bg-surface px-6 py-5", clickable && "card-link") : cn("rounded-[18px] px-4 py-3", clickable && "transition-colors duration-150 hover:bg-ink/4"));
        return block.href ? (
          <Link key={block.key} href={block.href} className={cls}>
            {body}
          </Link>
        ) : block.onClick ? (
          <button key={block.key} type="button" onClick={block.onClick} className={cls}>
            {body}
          </button>
        ) : (
          <div key={block.key} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
