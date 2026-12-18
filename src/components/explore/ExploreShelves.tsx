"use client";

// Explore while browsing (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben", "Explore – jede Reihe auf dunklem Band"): under the chips
// and the greeting ONE carousel ("For you ✨" on the dark band, normal cards, running out to the right), then "All Houses" – a grid (4 · 2 · 1 columns) that loads more by itself, real Houses
// mixed with ideas (badge "Idea", about every 4th–6th card, more while there are few real Houses). After every 3 grid rows a sideways insert
// from lib/data/exploreShelves.ts (Creator Houses · Founder & Focus Houses · Your people are in · Places waiting for a crew), empty ones skipped,
// each once. All cards exactly the normal Explore card. The people chips filter the carousel, the grid and the inserts.
import { coverChoicesOf } from "@/lib/covers/getHouseCover";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { HouseCard } from "@/components/HouseCard";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { IdeasGrid } from "@/components/explore/IdeasGrid";
import { EXPLORE_GRID_THRESHOLD } from "@/config/explore";
import { PlaceCard } from "@/components/places/PlaceCard";
import { Shelf } from "@/components/ui/Shelf";
import { realThenIdeas } from "@/lib/exploreMix";
import { houseImagesFor } from "@/lib/data/houseImages";
import { EXPLORE_SHELVES, fillShelf, SHELF_MAX, SHELF_MIN_SHOWN, type ExploreShelf } from "@/lib/data/exploreShelves";
import { taxonomyOf, type PeopleKey } from "@/lib/data/taxonomy";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { findUser, getCrew, getCurrentUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { useYourPeople } from "@/lib/useYourPeople";
import { cn, firstName, housePhotos, openSpots } from "@/lib/utils";
import { peopleSignal } from "@/lib/yourPeople";


/** Where "See all →" leads: the filtered view of the row. */
function seeAllOf(shelf: ExploreShelf): string {
  // The results page with its grid (CLAUDE.md "Explore nur aus Reihen"), titled with the row's name (?shelf=).
  if (shelf.id === "places") return "/places";
  if (shelf.id === "forYou") return "/houses?shelf=all";
  if (shelf.id === "network") return "/houses?shelf=network&friends=1";
  if (shelf.filter.ideasOnly) return `/houses?shelf=${shelf.id}`;
  if (shelf.filter.people?.length) return `/houses?shelf=${shelf.id}&t=${shelf.filter.people.join(",")}`;
  return `/houses?shelf=${shelf.id}`;
}

/** The covers of a row without repeats: a cover already in the row takes the House's next own photo, else one of its place's pictures. */
function rowCovers(stays: readonly Stay[], photosOf: (s: Stay) => string[]): Map<string, string[]> {
  const used = new Set<string>();
  const out = new Map<string, string[]>();
  for (const s of stays) {
    const own = photosOf(s);
    // The curated pool choices first (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"), then the House's other photos and its place's.
    const choices = [...coverChoicesOf(s).map((c) => c.src), ...own, ...houseImagesFor(`${s.location.city}, ${s.region}`, Infinity).map((i) => i.src)];
    const cover = choices.find((p) => !used.has(p)) ?? own[0];
    if (!cover) continue;
    used.add(cover);
    out.set(s.id, [cover, ...own.filter((p) => p !== cover)]);
  }
  return out;
}

/** A row's line icon (CLAUDE.md "Explore-Reihen mit Linien-Icons"): the navigation's set and stroke, orange, about 0.8 × the title's cap
 *  height. The first time its row scrolls into view it draws itself once (stroke-dashoffset, ~600ms); `sparkle` (Where to next) then
 *  twinkles softly every few seconds. Reduced motion: still (tokens.css .shelf-icon). */
function ShelfIcon({ icon: Icon, sparkle }: { icon: LucideIcon; sparkle?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || drawn) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setDrawn(true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [drawn]);
  return <Icon ref={ref} aria-hidden strokeWidth={1.75} data-drawn={drawn || undefined} data-sparkle={sparkle || undefined} className="shelf-icon size-[0.56em] shrink-0 self-center text-(--brand-action)" />;
}

/** A section head (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben"): the title, its icon right beside it, a grey subtitle, "See all →" right. */
export function ExploreSectionHead({ id, title, icon, sub, href, aside }: { id: string; title: string; icon?: LucideIcon; sub?: string; href?: string; /** Right on the title's height instead of "See all →" (the Spotlight's greeting) */ aside?: ReactNode }) {
  const tRows = useTranslations("common.ui.rows");
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 id={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-row text-ink">
        <span>{title}</span>
        {icon && <ShelfIcon icon={icon} sparkle={id === "shelf-forYou"} />}
        {sub && <span className="text-body font-normal text-muted">{sub}</span>}
      </h2>
      {aside && <div className="min-w-0 shrink-0">{aside}</div>}
      {href && !aside && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1.5 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
          {tRows("seeAll")}
          <ArrowRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/** A row's last card "See all N →" (CLAUDE.md "Explore nur aus Reihen"): the cards' size, calm – a light field, the words and an arrow. */
function SeeAllCard({ href, label }: { href: string; label: string }) {
  return (
    <div className="explore-slide shrink-0">
      <Link href={href} data-row-end className="press group flex aspect-4/5 w-full flex-col items-center justify-center gap-3 rounded-(--card-radius) bg-(--fill) text-center text-ink transition-colors duration-150 hover:bg-ink/10">
        <span className="grid size-12 place-items-center rounded-full bg-(--surface) shadow-(--shadow-sm)">
          <ArrowRight aria-hidden className="size-5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </span>
        <span className="px-6 text-h3">{label}</span>
      </Link>
    </div>
  );
}

/** "For you" shows at most this many cards, then its end card (no loop, no repeat). */
const FOR_YOU_MAX = SHELF_MAX;

export function ExploreShelves({ forYou, real, ideas, chips }: { forYou: readonly Stay[]; real: readonly Stay[]; ideas: readonly Stay[]; chips: readonly PeopleKey[]; }) {
  const t = useTranslations("explore.shelves");
  const store = useStore();
  const me = getCurrentUser(store);
  const people = useYourPeople();
  const now = useNow();
  const [openIdea, setOpenIdea] = useState<Stay | null>(null);
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const peopleIds = useMemo(() => new Set(people.map((p) => p.user.id)), [people]);
  const byChips = useMemo(() => (s: Stay) => chips.length === 0 || chips.some((k) => taxonomyOf(s).people.includes(k)), [chips]);

  // The inserts, in their order, each once; empty ones skipped.
  const places = useMemo(() => publicPlaces(store.places), [store.places]);
  const inserts = useMemo(() => {
    if (today === null) return [];
    const ctx = { today, chips, openSpots, inNetwork: (s: Stay) => (s.isExample ? (s.interestedIds ?? []).some((id) => peopleIds.has(id)) : peopleSignal(store, s, people) !== null) };
    return EXPLORE_SHELVES.filter((shelf) => shelf.id !== "forYou").flatMap((shelf) => {
      if (shelf.filter.places) return chips.length > 0 || places.length < SHELF_MIN_SHOWN ? [] : [{ shelf, stays: [] as Stay[] }];
      const stays = fillShelf(shelf, real, ideas, ctx);
      return stays.length >= SHELF_MIN_SHOWN ? [{ shelf, stays }] : [];
    });
  }, [today, chips, real, ideas, people, peopleIds, store, places]);

  const forYouShelf = EXPLORE_SHELVES.find((shelf) => shelf.id === "forYou");
  // The carousel: its real Houses first, then all fitting ideas (pinned first; the chips apply, upcoming only).
  const carousel = useMemo(() => {
    if (today === null) return [];
    return realThenIdeas(forYou.filter((s) => !s.isExample), [...forYou.filter((s) => s.isExample), ...ideas.filter((s) => s.endDate >= today && byChips(s))]).slice(0, FOR_YOU_MAX);
  }, [forYou, ideas, today, byChips]);

  // Every House and idea that fits the chips (the Spotlight's "See all N").
  const everything = useMemo(() => {
    if (today === null) return [];
    const upcoming = (s: Stay) => s.endDate >= today;
    return realThenIdeas(real.filter((s) => upcoming(s) && byChips(s)), ideas.filter((s) => upcoming(s) && byChips(s)));
  }, [today, real, ideas, byChips]);

  // Adaptive (CLAUDE.md "Kuratierte Ideas mit festem Bild + adaptives Explore"): under EXPLORE_GRID_THRESHOLD real open Houses the page is
  // "Where to next" (the real Houses as a row, only with at least one) and the ideas as a grid; from the threshold on, the rows below.
  const realOpen = today === null ? [] : real.filter((s) => s.status === "published" && s.acceptingRequests && s.startDate >= today && byChips(s)).toSorted((a, b) => a.startDate.localeCompare(b.startDate));
  const gridMode = realOpen.length < EXPLORE_GRID_THRESHOLD;

  if (today === null) return null;

  const photosOf = (s: Stay) => housePhotos(s, s.isExample ? undefined : findUser(store, s.hostId));
  // `covers`: the row's photos without a repeated cover (rowCovers).
  const card = (stay: Stay, slide: boolean, covers?: Map<string, string[]>) => (
    <div key={stay.id} data-shelf-card={stay.isExample ? "idea" : "house"} className={cn("relative", slide && "explore-slide shrink-0")}>
      {stay.isExample ? (
        <HouseCard stay={stay} variant={slide ? "shelf" : "grid"} photos={covers?.get(stay.id)} onOpen={() => setOpenIdea(stay)} />
      ) : (
        <HouseCard stay={stay} variant={slide ? "shelf" : "grid"} photos={covers?.get(stay.id)} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
      )}
    </div>
  );
  const row = (stays: readonly Stay[], slide: boolean) => {
    const covers = rowCovers(stays, photosOf);
    return stays.map((s) => card(s, slide, covers));
  };
  // A sideways row (CLAUDE.md "Explore – sauberes Karussell"): the normal House cards on the light page, on the page edge, running out to the
  // right, arrows and swipe; a small head (title, icon right beside it, "See all →" or the greeting right on its height).
  const carouselRow = (id: string, head: { title: string; icon?: LucideIcon; href: string }, cards: ReactNode, total: ReactNode): ReactNode => (
    <section key={id} data-shelf={id} aria-labelledby={`shelf-${id}`} className="py-6 md:py-7">
      <ExploreSectionHead id={`shelf-${id}`} title={head.title} icon={head.icon} href={head.href} />
      <Shelf variant="flat" top="mt-4">
        {cards}
        {total}
      </Shelf>
    </section>
  );
  const insertRow = ({ shelf, stays }: (typeof inserts)[number]): ReactNode =>
    carouselRow(
      shelf.id,
      { title: t(shelf.id as "creators"), icon: shelf.icon, href: seeAllOf(shelf) },
      shelf.filter.places
        ? places.slice(0, SHELF_MAX).map((place) => (
            <div key={place.id} className="explore-slide shrink-0">
              <PlaceCard place={place} />
            </div>
          ))
        : row(stays.slice(0, SHELF_MAX), true),
      <SeeAllCard key="see-all" href={seeAllOf(shelf)} label={t("seeAllCount", { count: shelf.filter.places ? places.length : stays.length })} />,
    );

  if (gridMode && forYouShelf) {
    const gridIdeas = realThenIdeas([], ideas.filter((s) => s.endDate >= today && byChips(s)));
    return (
      <div data-explore-shelves data-explore-mode="grid" className="page-container explore-width pb-16">
        {realOpen.length > 0 &&
          carouselRow("forYou", { title: me ? t("forYouName", { name: firstName(me) }) : t("forYou"), icon: forYouShelf.icon, href: seeAllOf(forYouShelf) }, row(realOpen.slice(0, SHELF_MAX), true), realOpen.length > SHELF_MAX ? <SeeAllCard key="see-all" href={seeAllOf(forYouShelf)} label={t("seeAllCount", { count: realOpen.length })} /> : null)}
        <IdeasGrid ideas={gridIdeas} title={t("ideasGrid")} sub={t("ideasGridSub")} />
      </div>
    );
  }

  return (
    <div data-explore-shelves data-explore-mode="rows" className="page-container explore-width pb-16">
      {/* No head row any more (CLAUDE.md "Explore-Kopf aufgeräumt ohne Kapseln"): "Spotlight ✨" is the first heading under the navigation. */}
      {/* Then only rows, in EXPLORE_SHELVES' order; empty ones are gone. */}
      {carousel.length > 0 && forYouShelf &&
        // The first row's title is personal (CLAUDE.md "Erste Explore-Reihe – Titel personalisiert"): "Where to next, {Name}?" / "Where to next?".
        carouselRow("forYou", { title: me ? t("forYouName", { name: firstName(me) }) : t("forYou"), icon: forYouShelf.icon, href: seeAllOf(forYouShelf) }, row(carousel, true), <SeeAllCard key="see-all" href={seeAllOf(forYouShelf)} label={t("seeAllCount", { count: everything.length })} />)}
      {inserts.map(insertRow)}
      <IdeaPanel idea={openIdea} onClose={() => setOpenIdea(null)} />
    </div>
  );
}
