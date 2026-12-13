"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSpotlightThemeLines } from "./themeLines";
import { useFormat } from "@/i18n/format";
import { EMPTY_FILTERS, withFilters } from "@/lib/exploreFilters";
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
export function SpotlightGreeting({ name, vibes, countOf, onPick, launch }: GreetingProps) {
  const t = useTranslations("explore.spotlightGreeting");
  const tIntro = useTranslations("explore.spotlightIntro");
  const tPlatform = useTranslations("platform");
  const format = useFormat();
  const { lines } = useSpotlightThemeLines(name === null);
  const { index, out, pause } = useThemeClock(launch ? 0 : vibes.length);
  const title = launch ? tIntro("second") : name ? t("whereNextName", { name }) : t("guestTitle");
  const shown = vibes[index % Math.max(1, vibes.length)];
  const { intents } = useIntentState();
  const store = useStore();
  const crowd = useMatching(ALL_ANSWERS, intents, store.currentUserId);
  const fade = cn("transition-opacity duration-[250ms] ease-in-out motion-reduce:transition-none", out && "opacity-0");
  return (
    <div data-spotlight-greeting className="pointer-events-none relative grid motion-safe:animate-[fade-in_150ms_ease-out] grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6">
      {launch && <p className="spot-kicker col-span-2 mb-2">{launch.label}</p>}
      {/* The headline (CLAUDE.md "Korrektur Einstieg"): "Where to next, {Name}?" back in its place; before the launch the launch title. */}
      <h2 data-spot-title className="spot-title col-span-2 truncate">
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
      ) : (
        <>
          {/* Under the headline: faces + how many plan their next trip (a link to /go – the capsule is the main way in). Right: the theme link on its clock. */}
          {/* The one place with the faces: "{n} people are planning their next trip · Find yours →" – a link to /go. */}
{/* Nobody counted (CLAUDE.md "Daten: Test / Launch" – no invented people): the line is gone, never "0 people". */}
          {/* Until the count is known (after the mount): a calm placeholder of the line's height – no wrong number, no 0, no jump. */}
          {crowd === null ? (
            <span aria-hidden data-hero-people-placeholder className="mt-3 block h-7" />
          ) : crowd.count > 0 ? (
                    <Link href="/go" data-hero-people className="group pointer-events-auto mt-3 w-fit">
            <MatchFaces
              count={crowd.count}
              userIds={crowd.userIds}
              size={28}
              ring="var(--bg)"
              label={(n) => `${t("planning", { count: n })} · ${t("findYours")}`}
              className="text-body text-muted transition-colors duration-150 group-hover:text-ink [&>span:last-child]:underline-offset-4 group-hover:[&>span:last-child]:underline"
            />
          </Link>
          ) : (
            <span />
          )}
          {shown && (
            <Link
              href={`/houses${withFilters(new URLSearchParams(), { ...EMPTY_FILTERS, vibes: [shown] })}`}
              onClick={(e) => {
                e.preventDefault();
                onPick(shown);
              }}
              onMouseEnter={() => pause(true)}
              onMouseLeave={() => pause(false)}
              data-theme-link
              aria-live="polite"
              className={cn("spot-link pointer-events-auto col-start-2 self-end whitespace-nowrap pr-8 underline-offset-4 hover:underline", fade)}
            >
              {lines[shown] ? t("themeHouses", { count: countOf(shown), theme: format.vibe(shown) }) : t("housesOpen", { count: countOf(shown) })}
            </Link>
          )}
        </>
      )}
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
