"use client";

// The guided steps' frame (CLAUDE.md "Abläufe – ein Step-Gerüst"): "Find my people" (/go) and "Start a House" (/create) share it.
// The progress: one segment per step, no numbers – done and current graphite, open light grey; 4px, rounded, no lines.
// The step on top, right under the top bar. Bottom: one bar over the full width – left the segmented progress (360–480px, one segment a step),
// right flush with the page margin the counter (Find my people), Back (a round light button with ←, as high as Next, hidden on the first step) and Next (the black capsule;
// the caller hands it in). No ← in the top bar.
// From 744px the whole frame is exactly the window under the top bar and over the tab bar's room: nothing scrolls, the step's content scales
// with the height (clamp / dvh, the .flow-shell rules in globals.css). Phones: the step in the page's flow, the bar fixed at the bottom
// (over the tab bar, on the keyboard). Full width on the page grid (the other pages' side margins); an optional preview column on the right.
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/ActionButton";
import { cn } from "@/lib/utils";

export function FlowShell({
  steps,
  current,
  progressLabel,
  onBack,
  backLabel,
  side,
  actions,
  aside,
  children,
  className,
  noBar = false,
  ...rest
}: {
  /** No bottom bar at all (Start a House's step 0: a card is the next step) */
  noBar?: boolean;
  /** How many steps the flow has (one segment each) */
  steps: number;
  /** The current step, 0-based */
  current: number;
  /** For screen readers: "Step 2 of 4" */
  progressLabel: string;
  /** One step back – null/undefined on the first step (no Back then) */
  onBack?: (() => void) | null;
  backLabel: string;
  /** Beside Next, left of it (a counter, Skip) */
  side?: ReactNode;
  /** Next (and what belongs to it) – the caller's own buttons */
  actions: ReactNode;
  /** A column on the right from 1100px (Start a House's preview card) */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
} & { [data: `data-${string}`]: string | boolean | undefined }) {
  const columns = aside ? "split:grid split:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] split:gap-16" : "";
  // The segmented progress: compact, at the left page margin, in the middle of the buttons' height.
  const progress = (phone: boolean) => (
    <ol aria-label={progressLabel} className={cn("flex shrink-0 gap-1", phone ? "w-20" : "w-[clamp(360px,32vw,480px)] min-w-24 shrink")}>
      {Array.from({ length: Math.max(1, steps) }, (_, i) => (
        <li key={i} aria-current={i === current ? "step" : undefined} className={cn("h-1 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none", i <= current ? "bg-ink" : "bg-ink/12")} />
      ))}
    </ol>
  );
  // Left the progress; right, flush with the page margin: [counter] [Back] [Next]. Back is a light capsule as high and round as Next; on the
  // first step it's hidden but keeps its room – nothing beside it moves, Next never jumps.
  const bar = (phone: boolean) => (
    <div className="flex flex-nowrap items-center gap-3">
      {progress(phone)}
      <span className="flex-1" />
      {!phone && side}
      <Button variant="soft" icon onClick={onBack ?? undefined} aria-label={backLabel} aria-hidden={!onBack || undefined} tabIndex={onBack ? undefined : -1} className={cn("shrink-0", !onBack && "invisible")}>
        <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
      </Button>
      {actions}
    </div>
  );
  return (
    <div {...rest} data-flow-shell className={cn("flow-shell page-grid flex flex-col md:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))] md:overflow-hidden", className)}>
      <div className={cn("min-h-0 flex-1 pb-32 pt-6 md:pb-0 md:pt-(--flow-gap)", columns)}>
        {/* The step: a column as high as the space; the step's own content fits it (it scales, it doesn't scroll). */}
        <div className="flex min-h-0 min-w-0 flex-col md:h-full">{children}</div>
        {/* The preview column: its content centred in the height there is. */}
        {aside && (
          <aside className="hidden min-h-0 items-center justify-center split:flex">
            <div className="w-full">{aside}</div>
          </aside>
        )}
      </div>
      {/* From 744px: the bar closes the frame (no line). Phones: fixed at the bottom, over the tab bar and on the keyboard. */}
      {!noBar && (
      <>
      <div data-flow-bar className="hidden shrink-0 py-(--flow-gap-s) md:block">
        {bar(false)}
      </div>
      <div data-flow-bar-phone className="fixed inset-x-0 bottom-[max(var(--vv-kb,0px),var(--tabbar-clear))] z-30 bg-(--bg) pb-[max(12px,var(--safe-bottom))] pt-3 md:hidden">
        <div className="page-grid">{bar(true)}</div>
      </div>
      </>
      )}
    </div>
  );
}
