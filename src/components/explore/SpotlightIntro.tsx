"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Vibe } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/ActionButton";
import { MatchFaces } from "./MatchFaces";
import { useMatching } from "@/lib/intents/crowd";
import { useIntentState } from "@/lib/intents/store";
import { useStore } from "@/lib/store";

/** Nothing answered: everyone counts. */
const ALL_ANSWERS = { where: null, months: null, weeks: null, vibes: null } as const;

interface GreetingProps {
  /** Signed in: "Where to next, {name}?"; null (visitors): "Where to next?" */
  name: string | null;
  /** The categories the theme block on the right cycles through (in this order) */
  vibes: readonly Vibe[];
  /** Open Houses of a category */
  countOf: (vibe: Vibe) => number;
  /** Sets that category's chip and scrolls to the grid */
  onPick: (vibe: Vibe) => void;
  /** Before the launch and in the beta (config/platform.ts): the launch line, and on the right "Come for the place, stay for the people."
   *  with "Join the waitlist" and "Become a Founding Host" instead of the category sentence */
  launch?: LaunchHero;
  /** Right on the headline's row from 1024px, under the people line below (CLAUDE.md "Explore-Kopf aufgeräumt"): the people chips */
  aside?: ReactNode;
}

export interface LaunchHero {
  /** "Opening May 2027" */
  label: string;
  onJoin: () => void;
  hostHref: string;
}

/** The theme changes on its own clock, not with the cards. */
const THEME_EVERY_MS = 8000;
/** Out, then in at the same place. */
const FADE_MS = 250;

/**
 * The Spotlight's text (CLAUDE.md "Houses-Hero – zwei Zeilen links, eine rechts"), signed in and out alike: left the headline "Where to next,
 * {Name}?" (visitors "Where to next?", a horizontal text gradient) and right under it the changing theme sentence; right one link only,
 * "8 Creator Houses →" (without a theme sentence "8 Houses open →"), its baseline on the sentence's – one grid row, items-baseline, no
 * measuring. Sentence and link change together (one clock, one fade). Only the link takes the pointer.
 */
export function SpotlightGreeting({ name, launch, aside }: GreetingProps) {
  const t = useTranslations("explore.spotlightGreeting");
  const tIntro = useTranslations("explore.spotlightIntro");
  const tPlatform = useTranslations("platform");
  const title = launch ? tIntro("second") : name ? t("whereNextName", { name }) : t("guestTitle");
  // Signed in or out after the launch (CLAUDE.md "Explore-Kopf – Kapseln über der ersten Reihe"): no big headline – one line over the cards.
  if (!launch) return <ExploreHeadRow name={name} chips={aside} />;
  return (
    // One row from 1024px (CLAUDE.md "Explore-Kopf aufgeräumt"): the headline left, the people chips right on its vertical middle; the line
    // under the headline. Narrower: headline, line, then the chips (sideways scrolling).
    <div data-spotlight-greeting className={cn("pointer-events-none relative grid motion-safe:animate-[fade-in_150ms_ease-out] gap-x-6", launch ? "grid-cols-[minmax(0,1fr)_auto] items-baseline" : "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto]")}>
      {launch && <p className="spot-kicker col-span-2 mb-2">{launch.label}</p>}
      {/* The headline (CLAUDE.md "Korrektur Einstieg"): "Where to next, {Name}?" back in its place; before the launch the launch title. */}
      <h2 data-spot-title className={cn("spot-title truncate", launch ? "col-span-2" : "lg:col-start-1 lg:row-start-1 lg:self-center")}>
        {title}
      </h2>

      {launch ? (
        <>
          <p data-theme-sentence className="spot-line mt-1 truncate">
            {tPlatform("hero.sub")}
          </p>
          <div className="pr-8">
            <LaunchActions launch={launch} oneRow />
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * The small greeting (CLAUDE.md "Explore-Kopf – Kapseln über der ersten Reihe"): "Where to next, {Name}?" (20px, bold) and under it the
 * faces + "N planning · Find yours →" (a link to /go). Right-aligned beside the chips from 1024px (`align="end"`), on top on phones.
 */
export function HeroGreeting({ name, align = "start", className }: { name: string | null; align?: "start" | "end"; className?: string }) {
  const t = useTranslations("explore.spotlightGreeting");
  const { intents } = useIntentState();
  const store = useStore();
  const crowd = useMatching(ALL_ANSWERS, intents, store.currentUserId);
  return (
    <div data-spotlight-greeting className={cn("flex min-w-0 flex-col gap-1", align === "end" ? "items-start lg:items-end lg:text-right" : "items-start", className)}>
      <h2 data-spot-title className="max-w-full truncate text-h3 font-bold text-ink">
        {name ? t("whereNextName", { name }) : t("guestTitle")}
      </h2>
      {/* Nobody counted (CLAUDE.md "Daten: Test / Launch"): no line, never "0 people"; until the count is known a placeholder of its height. */}
      {crowd === null ? (
        <span aria-hidden data-hero-people-placeholder className="block h-6" />
      ) : crowd.count > 0 ? (
        <Link href="/go" data-hero-people className="group w-fit">
          <MatchFaces
            count={crowd.count}
            userIds={crowd.userIds}
            size={24}
            ring="var(--bg)"
            label={(n) => `${t("planningShort", { count: n })} · ${t("findYours")}`}
            className="text-small text-muted transition-colors duration-150 group-hover:text-ink [&>span:last-child]:underline-offset-4 group-hover:[&>span:last-child]:underline"
          />
        </Link>
      ) : null}
    </div>
  );
}

/**
 * The line right over the first row of cards (CLAUDE.md "Explore-Kopf – Kapseln über der ersten Reihe"): the people chips left (they filter
 * the row), the small greeting right-aligned – both on one vertical middle. Phones: the greeting on top, the chips under it (sideways).
 */
export function ExploreHeadRow({ name, chips }: { name: string | null; chips: ReactNode }) {
  return (
    <div data-explore-head-row className="flex flex-col gap-3 lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-6">
      <HeroGreeting name={name} align="end" className="shrink-0" />
      <div className="min-w-0">{chips}</div>
    </div>
  );
}

/** One clock for sentence and link: every THEME_EVERY_MS out (250ms), the next in at the same place (250ms); paused while the pointer is on
 *  the link and in a hidden tab; reduced motion: no automatic change. */
function useThemeClock(count: number) {
  const [index, setIndex] = useState(0);
  const [out, setOut] = useState(false);
  const paused = useRef(false);
  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let swap = 0;
    const id = window.setInterval(() => {
      if (paused.current || document.hidden) return;
      setOut(true);
      swap = window.setTimeout(() => {
        setIndex((i) => (i + 1) % count);
        setOut(false);
      }, FADE_MS);
    }, THEME_EVERY_MS);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(swap);
    };
  }, [count]);
  return { index, out, pause: (on: boolean) => (paused.current = on) };
}

/** "Join the waitlist" (primary) and "Become a Founding Host" (a thin outline button, to the host application). */
export function LaunchActions({ launch, className, oneRow = false }: { launch: LaunchHero; className?: string; /** Beside the Spotlight: never wrapping (the block keeps the category block's height) */ oneRow?: boolean }) {
  const t = useTranslations("platform");
  return (
    <div className={cn("pointer-events-auto flex gap-2", oneRow ? "flex-nowrap" : "flex-wrap", className)}>
      <Button variant="primary" size="sm" onClick={launch.onJoin}>
        {t("waitlist.join")}
      </Button>
      <Button variant="secondary" size="sm" href={launch.hostHref}>
        {t("hero.becomeHost")}
      </Button>
    </div>
  );
}

/** Phones (below lg, above the carousel): the same launch hero – the launch line, "Find your people.", the sentence and the two actions. */
export function LaunchIntro({ launch, className }: { launch: LaunchHero; className?: string }) {
  const t = useTranslations("platform");
  const tIntro = useTranslations("explore.spotlightIntro");
  return (
    <div className={cn("page-container pb-6 pt-6", className)}>
      <p className="text-eyebrow uppercase text-muted">{launch.label}</p>
      <h1 className="mt-2 text-h1 text-ink">{tIntro("second")}</h1>
      <p className="mt-2 text-body-lg text-muted">{t("hero.sub")}</p>
      <LaunchActions launch={launch} className="mt-5" />
    </div>
  );
}



/**
 * The same head on another tab (CLAUDE.md "Places-Überschrift wie auf Houses"): the headline (size and gradient of "Where to next"), the
 * changing grey sentence under it on the same clock and fade, on the right one link on the sentence's baseline.
 */
export function CyclingHead({ title, sentences, link, href, below }: { title: string; sentences: readonly string[]; link: string; href: string; /** Right under the heading (the view switch) */ below?: ReactNode }) {
  const { index, out, pause } = useThemeClock(sentences.length);
  const sentence = sentences[index % Math.max(1, sentences.length)] ?? "";
  return (
    <div data-cycling-head className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 motion-safe:animate-[fade-in_150ms_ease-out]">
      <h1 className="spot-title col-span-2 truncate">{title}</h1>
      {below && <div className="col-span-2 mt-3">{below}</div>}
      <p aria-live="polite" className={cn("spot-line mt-1 truncate transition-opacity duration-[250ms] ease-in-out motion-reduce:transition-none", out && "opacity-0")}>
        {sentence}
      </p>
      <a href={href} onMouseEnter={() => pause(true)} onMouseLeave={() => pause(false)} className="spot-link whitespace-nowrap underline-offset-4 hover:underline">
        {link}
      </a>
    </div>
  );
}
