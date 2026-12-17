"use client";

// The guided steps' frame (CLAUDE.md "Abläufe – ein Step-Gerüst"): "Find my people" (/go) and "Start a House" (/create) share it.
// The progress: one segment per step, no numbers – done and current graphite, open light grey; 4px, rounded, no lines.
// The step on top, right under the top bar. Bottom: one bar over the full width – left the segmented progress (360–480px, one segment a step),
// right flush with the page margin the counter (Find my people), Back (a round light button with ←, as high as Next, hidden on the first step) and Next (the black capsule;
// the caller hands it in). No ← in the top bar.
// From 744px the whole frame is exactly the window under the top bar and over the tab bar's room: nothing scrolls, the step's content scales
// with the height (clamp / dvh, the .flow-shell rules in globals.css). Phones: the step in the page's flow, the bar fixed at the bottom
// (over the tab bar, on the keyboard). Full width on the page grid (the other pages' side margins); an optional preview column on the right.
// From 1100px a fixed stage (CLAUDE.md "Abläufe – feste Bühne"): the step and the preview card share one height = the card's (--flow-stage-h),
// both centred together in the frame; the bar sits at the bottom of the left column, its lower edge level with the card's – the same place in
// every step, with or without a card. What doesn't fit the stage scales down (zoom), it never scrolls. An optional head (Start a House's step 0)
// sits in the reserved room above the stage.
import { ArrowLeft } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/ActionButton";
import { cn } from "@/lib/utils";

export function FlowShell({
  steps,
  current,
  progressLabel,
  onBack,
  backLabel,
  side,
  above,
  actions,
  aside,
  children,
  className,
  noBar = false,
  head,
  fills,
  variant = "bar",
  progressFill = 0,
  stepHead,
  wide = false,
  noBack = false,
  hideProgress = false,
  ...rest
}: {
  /** "steps": no Back at all – not even its room (Find my people's result: "Done" + "Edit search" instead) */
  noBack?: boolean;
  /** "steps": no progress bar (a result) */
  hideProgress?: boolean;
  /** "steps": the content over the full width (a result with several cards) – else at most 40rem */
  wide?: boolean;
  /** "steps" (CLAUDE.md "Start a House – ein Layout für alle Schritte"): the step's heading + line – top left in the content column, in a row of
   *  fixed height, the same place in every step */
  stepHead?: ReactNode;
  /** "steps" (Start a House, CLAUDE.md "Start a House – Layout der Teilschritte"): Back + Next left under the content, one continuous
   *  progress bar bottom centre (orange) – "bar": progress left, the buttons right in one bar at the bottom (Find my people) */
  variant?: "bar" | "steps";
  /** "steps": the share done (0–1) */
  progressFill?: number;
  /** Each segment's share filled (0–1) – Start a House's chapters fill as their steps are done; else done/current full */
  fills?: readonly number[];
  /** Above the stage, in the room kept free for it in every step (Start a House's step 0: its title and line) */
  head?: ReactNode;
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
  /** Centred right above Back + Next (Find my people's live counter, CLAUDE.md "Find people – Schritt 1 leichter") */
  above?: ReactNode;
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
        fills ? (
          <li key={i} aria-current={i === current ? "step" : undefined} className="relative h-1 flex-1 overflow-hidden rounded-full bg-ink/12">
            <span className="absolute inset-y-0 left-0 rounded-full bg-ink transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${Math.round(Math.min(1, Math.max(0, fills[i] ?? 0)) * 100)}%` }} />
          </li>
        ) : (
          <li key={i} aria-current={i === current ? "step" : undefined} className={cn("h-1 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none", i <= current ? "bg-ink" : "bg-ink/12")} />
        )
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
  // The step's content fits the stage: measured at full size, then scaled down (zoom) to the room there is – never a scroll bar.
  const fitRef = useRef<HTMLDivElement>(null);
  const fitInnerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = fitRef.current;
    const inner = fitInnerRef.current;
    if (!outer || !inner) return;
    const desktop = window.matchMedia("(min-width: 68.75rem)");
    const fit = () => {
      inner.style.zoom = "1";
      if (!desktop.matches) return;
      const room = outer.clientHeight;
      const need = inner.scrollHeight;
      if (room > 0 && need > room + 1) inner.style.zoom = String(Math.max(0.6, room / need));
    };
    fit();
    const ro = new ResizeObserver(() => requestAnimationFrame(fit));
    ro.observe(outer);
    for (const child of Array.from(inner.children)) ro.observe(child);
    const mo = new MutationObserver(() => requestAnimationFrame(fit));
    mo.observe(inner, { childList: true, subtree: true, characterData: true });
    desktop.addEventListener("change", fit);
    return () => {
      ro.disconnect();
      mo.disconnect();
      desktop.removeEventListener("change", fit);
    };
  }, [variant, noBar]);
  const stepsVariant = variant === "steps";
  // "steps": Back (round) + Next, left-aligned right under the content – their left edge the heading's.
  const buttons = (
    <div className="flex flex-nowrap items-center gap-3">
      {/* No Back (the first step): none at all – what's there stands exactly in the middle. */}
      {!noBack && onBack && (
        <Button variant="soft" icon onClick={onBack} aria-label={backLabel} className="shrink-0">
        <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
        </Button>
      )}
      {actions}
    </div>
  );
  // Start a House's steps (CLAUDE.md "Start a House – ein Layout für alle Schritte"): ONE centred container (at most 1200px) – left the content
  // column (the heading on top at a fixed height, the step's content centred in the room below), right the preview card centred; Back + Next
  // fixed at the bottom centre, right over the progress bar – the same place in every step. Nothing scrolls; too much content scales down.
  if (stepsVariant && !noBar) {
    return (
      <div {...rest} data-flow-shell data-flow-layout="steps" className={cn("flow-shell page-grid flex flex-col md:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))] md:overflow-hidden", className)}>
        <div className="mx-auto flex w-full max-w-[1200px] min-h-0 flex-1 flex-col pb-32 pt-6 md:pb-0 md:pt-(--flow-gap)">
          <div data-flow-stage className={cn("flex min-h-0 flex-1 flex-col", aside ? "split:grid split:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] split:gap-16" : null)}>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {stepHead && <div data-flow-head className="shrink-0 md:h-[calc(min(var(--text-h1),4.4dvh)*1.15+8px+3em)] md:overflow-hidden">{stepHead}</div>}
              <div ref={fitRef} className="flex min-h-0 flex-1 flex-col justify-center pt-(--flow-gap-s) md:overflow-hidden">
                <div ref={fitInnerRef} data-flow-content className={cn("mx-auto w-full", !wide && "max-w-[40rem]")}>
                  {children}
                </div>
              </div>
            </div>
            {aside && (
              <aside className="hidden min-h-0 items-center justify-center split:flex">
                <div className="w-full">{aside}</div>
              </aside>
            )}
          </div>
          {/* Back + Next in the middle; a counter (Find my people) bottom left – the buttons never move. */}
          {above && <div data-flow-above className="hidden shrink-0 justify-center pt-(--flow-gap-s) md:flex">{above}</div>}
          <div data-flow-bar className="hidden shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 pt-(--flow-gap-s) md:grid">
            <div className="min-w-0">{side}</div>
            {buttons}
            <span />
          </div>
          <div className="hidden shrink-0 justify-center py-(--flow-gap-s) md:flex">
            <div role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressFill * 100)} className={cn("relative h-1.5 w-[40%] overflow-hidden rounded-full bg-ink/10", hideProgress && "invisible")}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-(--accent) transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${Math.round(Math.min(1, Math.max(0, progressFill)) * 100)}%` }} />
            </div>
          </div>
        </div>
        {/* Phones: the same continuous orange bar (no segments), Back + Next beside it. */}
        <div data-flow-bar-phone className="fixed inset-x-0 bottom-[max(var(--vv-kb,0px),var(--tabbar-clear))] z-30 bg-(--bg) pb-[max(12px,var(--safe-bottom))] pt-3 md:hidden">
          <div className="page-grid flex flex-nowrap items-center gap-3">
            <div role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressFill * 100)} className={cn("relative h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-ink/10", hideProgress && "invisible")}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-(--accent)" style={{ width: `${Math.round(Math.min(1, Math.max(0, progressFill)) * 100)}%` }} />
            </div>
            <span className="flex-1" />
            {buttons}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div {...rest} data-flow-shell className={cn("flow-shell page-grid flex flex-col md:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))] md:overflow-hidden", className)}>
      {/* The centring area: the stage centred – with a head (Start a House's step 0) head + stage together; "bar" keeps a row free on top in
          every step so nothing jumps. */}
      <div data-flow-stage-area className={cn("min-h-0 flex-1 pb-32 pt-6 md:flex md:flex-col md:pb-0 md:pt-(--flow-gap) split:grid split:grid-cols-[minmax(0,1fr)] split:pt-0", stepsVariant ? (head ? "split:grid-rows-[1fr_auto_var(--flow-stage-row)_1fr]" : "split:grid-rows-[1fr_var(--flow-stage-row)_1fr]") : "split:grid-rows-[minmax(var(--flow-head-min),1fr)_var(--flow-stage-row)_1fr]")}>
        {stepsVariant ? (
          <>
            <div aria-hidden className="hidden split:block" />
            {head && <div className="mb-(--flow-gap) shrink-0">{head}</div>}
          </>
        ) : head ? (
          <div className="mb-(--flow-gap) shrink-0 split:mb-0 split:self-start split:pt-(--flow-gap)">{head}</div>
        ) : (
          <div aria-hidden className="hidden split:block" />
        )}
        <div data-flow-stage className={cn("min-h-0 md:flex-1 split:h-full", columns)}>
          {/* The step – "steps": its buttons right under it; "bar": the bar under it, its lower edge on the stage's (= the card's). */}
          <div className="flex min-h-0 min-w-0 flex-col md:h-full">
            {/* Step 0 (no bar): only the height clips – its card row runs sideways to the window's edge (CLAUDE.md "Schritt 0 Kartenreihe"). */}
            <div ref={fitRef} className={cn("flex min-h-0 flex-col", noBar ? "split:overflow-y-clip" : "split:overflow-hidden", stepsVariant && !noBar ? "flex-[0_1_auto]" : "flex-1")}>
              <div ref={fitInnerRef} className="flex min-h-0 flex-1 flex-col">
                {children}
              </div>
            </div>
            {!noBar && stepsVariant && (
              <div data-flow-bar className="hidden shrink-0 pt-(--flow-gap) md:block">
                {buttons}
              </div>
            )}
            {!noBar && !stepsVariant && (
              <div data-flow-bar className="hidden shrink-0 pt-(--flow-gap-s) split:block">
                {bar(false)}
              </div>
            )}
          </div>
          {/* The preview column: the card at the stage's top, flush with the right page margin. */}
          {aside && (
            <aside className="relative hidden min-h-0 split:block">
              <div className="w-full">{aside}</div>
            </aside>
          )}
        </div>
      </div>
      {/* "steps": one continuous progress bar, bottom centre, 40 % wide, 6px, orange (the brand accent) on light grey – not on step 0. */}
      {stepsVariant && !noBar && (
        <div className="hidden shrink-0 justify-center py-(--flow-gap-s) md:flex">
          <div role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressFill * 100)} className="relative h-1.5 w-[40%] overflow-hidden rounded-full bg-ink/10">
            <span className="absolute inset-y-0 left-0 rounded-full bg-(--accent) transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${Math.round(Math.min(1, Math.max(0, progressFill)) * 100)}%` }} />
          </div>
        </div>
      )}
      {/* "bar" on tablets (744–1099px): the bar closes the frame (no line). Phones: fixed at the bottom, over the tab bar and on the keyboard. */}
      {!noBar && (
      <>
      {!stepsVariant && (
        <div data-flow-bar-tablet className="hidden shrink-0 py-(--flow-gap-s) md:block split:hidden">
          {bar(false)}
        </div>
      )}
      <div data-flow-bar-phone className="fixed inset-x-0 bottom-[max(var(--vv-kb,0px),var(--tabbar-clear))] z-30 bg-(--bg) pb-[max(12px,var(--safe-bottom))] pt-3 md:hidden">
        <div className="page-grid">{bar(true)}</div>
      </div>
      </>
      )}
    </div>
  );
}
