"use client";

// The months as capsules in a grid (3 a row on phones, 6 from 744px – two rows for a year): one component for "Find my people" (several
// months) and "Start a House" (one). Neutral fill, picked graphite with white words (dark mode the other way round).
import type { ReactNode } from "react";
import { useMonthName } from "@/components/explore/SearchFields";
import { cn } from "@/lib/utils";

export const CHOICE = "flex min-h-12 items-center justify-center rounded-2xl px-3 text-body transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-(--focus-ring) disabled:cursor-not-allowed disabled:opacity-35";
export const CHOICE_ON = "bg-(--chip-on-bg) text-(--chip-on-text) font-semibold shadow-[inset_0_0_0_1.5px_var(--text)]";
export const CHOICE_OFF = "bg-(--search-chip) text-ink hover:bg-(--search-chip-hover)";

export function MonthCapsules({ months, isOn, onPick, label, isDisabled, after, id, className }: { months: readonly string[]; isOn: (month: string) => boolean; onPick: (month: string) => void; label: string; isDisabled?: (month: string) => boolean; /** One more capsule in the grid (Find my people's "I'm flexible") */ after?: ReactNode; id?: string; className?: string }) {
  const monthName = useMonthName();
  return (
    <div role="group" aria-label={label} id={id} className={cn("grid grid-cols-3 gap-2 md:grid-cols-6", className)}>
      {months.map((m) => {
        const on = isOn(m);
        return (
          <button key={m} type="button" aria-pressed={on} disabled={isDisabled?.(m)} onClick={() => onPick(m)} className={cn(CHOICE, on ? CHOICE_ON : CHOICE_OFF)}>
            {monthName(m, true)}
          </button>
        );
      })}
      {after}
    </div>
  );
}
