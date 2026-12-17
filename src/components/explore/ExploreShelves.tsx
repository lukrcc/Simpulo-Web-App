"use client";

// Explore while browsing (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben", "Explore – jede Reihe auf dunklem Band"): under the chips
// and the greeting ONE carousel ("For you ✨" on the dark band, normal cards, running out to the right), then "All Houses" – a grid (4 · 2 · 1 columns) that loads more by itself, real Houses
// mixed with ideas (badge "Idea", about every 4th–6th card, more while there are few real Houses). After every 3 grid rows a sideways insert
// from lib/data/exploreShelves.ts (Creator Houses · Founder & Focus Houses · Your people are in · Places waiting for a crew), empty ones skipped,
// each once. All cards exactly the normal Explore card. The people chips filter the carousel, the grid and the inserts.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HouseCard } from "@/components/HouseCard";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { PlaceCard } from "@/components/places/PlaceCard";
import { Shelf } from "@/components/ui/Shelf";
import { TabBand } from "@/components/explore/TabBand";
import { ALL_HOUSES_BATCH } from "@/config/explore";
import { realThenIdeas } from "@/lib/exploreMix";
import { houseImagesFor } from "@/lib/data/houseImages";
import { EXPLORE_SHELVES, fillShelf, SHELF_MIN_SHOWN, type ExploreShelf } from "@/lib/data/exploreShelves";
import { taxonomyOf, type PeopleKey } from "@/lib/data/taxonomy";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { findUser, getCrew, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { useYourPeople } from "@/lib/useYourPeople";
import { cn, housePhotos, openSpots } from "@/lib/utils";
import { peopleSignal } from "@/lib/yourPeople";

/** Grid rows between two inserts. */
const ROWS_PER_INSERT = 3;

/** Where "See all →" leads: the filtered view of the row. */
function seeAllOf(shelf: ExploreShelf): string {
  if (shelf.id === "places") return "/places";
  if (shelf.id === "network") return "/houses?friends=1";
  if (shelf.filter.people?.length) return `/houses?t=${shelf.filter.people.join(",")}`;
  return "/houses";
}

/** The covers of a row without repeats: a cover already in the row takes the House's next own photo, else one of its place's pictures. */
function rowCovers(stays: readonly Stay[], photosOf: (s: Stay) => string[]): Map<string, string[]> {
  const used = new Set<string>();
  const out = new Map<string, string[]>();
  for (const s of stays) {
    const own = photosOf(s);
    const cover = own.find((p) => !used.has(p)) ?? houseImagesFor(`${s.location.city}, ${s.region}`, Infinity).map((i) => i.src).find((p) => !used.has(p)) ?? own[0];
    if (!cover) continue;
    used.add(cover);
    out.set(s.id, [cover, ...own.filter((p) => p !== cover)]);
  }
  return out;
}

/** A section head (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben"): the title, its icon right beside it, a grey subtitle, "See all →" right. */
export function ExploreSectionHead({ id, title, icon, sub, href }: { id: string; title: string; icon?: string; sub?: string; href?: string }) {
  const tRows = useTranslations("common.ui.rows");
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 id={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-row text-ink">
        <span>{title}</span>
        {icon && <span aria-hidden>{icon}</span>}
        {sub && <span className="text-body font-normal text-muted">{sub}</span>}
      </h2>
      {href && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1.5 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
          {tRows("seeAll")}
          <ArrowRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/** "For you" shows at most this many cards, then its end card (no loop, no repeat). */
const FOR_YOU_MAX = 24;

/**
 * The end of a sideways row (CLAUDE.md "Explore – Abschlusskarten"): a card of the cards' size, dark with the logo's orange ring cut off top right
 * and an orange arrow – "For you": "Not your vibe? Tell us what you want →" (Find people); the other bands: "See all N →".
 */
function EndCard({ href, title, text }: { href: string; title: string; text?: string }) {
  return (
    <div className="explore-slide shrink-0">
      <Link href={href} data-row-end className="ground-dark press relative flex aspect-4/5 w-full flex-col justify-end gap-2 overflow-hidden rounded-(--card-radius) p-6 pr-20 text-ink ring-1 ring-inset ring-white/10 transition-[filter] duration-150 hover:brightness-110">
        <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -right-[22%] -top-[18%] w-[78%] opacity-45">
          <circle cx="50" cy="50" r="38" fill="none" stroke="var(--accent)" strokeWidth="14" />
        </svg>
        <span className="relative text-h3">{title}</span>
        {text && <span className="relative text-small text-muted">{text}</span>}
        <span aria-hidden className="absolute bottom-6 right-6 grid size-11 place-items-center rounded-full bg-(--accent) text-on-image">
          <ArrowRight className="size-5" />
        </span>
      </Link>
    </div>
  );
}

export function ExploreShelves({ forYou, real, ideas, chips, cols, greeting, headChips }: { forYou: readonly Stay[]; real: readonly Stay[]; ideas: readonly Stay[]; chips: readonly PeopleKey[]; /** The grid's measured columns */ cols: number; /** Right over the Spotlight band: "Where to next, {Name}?" */ greeting?: ReactNode; /** The people chips beside "All Houses" */ headChips?: ReactNode }) {
  const t = useTranslations("explore.shelves");
  const tRows = useTranslations("common.ui.rows");
  const store = useStore();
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

  // "All Houses": the upcoming real Houses (soonest first) with the ideas mixed in, the chips applied.
  const all = useMemo(() => {
    if (today === null) return [];
    const upcoming = (s: Stay) => s.endDate >= today;
    // All fitting real Houses (soonest first), then all fitting ideas (pinned first) – no share, no limit.
    return realThenIdeas(
      real.filter((s) => upcoming(s) && byChips(s)).toSorted((a, b) => a.startDate.localeCompare(b.startDate)),
      ideas.filter((s) => upcoming(s) && byChips(s)),
    );
  }, [today, real, ideas, byChips]);

  // Endless: ALL_HOUSES_BATCH cards at a time (rounded up to full rows), the next ~600px before the end.
  // The columns come from the grid itself (auto-fill with the fixed card width); until it is measured, the feed's count.
  const gridRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(0);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMeasured(getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length));
    ro.observe(el);
    return () => ro.disconnect();
  }, [today]);
  const perRow = Math.max(1, measured || cols || 4);
  const [pages, setPages] = useState(1);
  const shown = all.slice(0, Math.ceil((pages * ALL_HOUSES_BATCH) / perRow) * perRow);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = shown.length < all.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setPages((p) => p + 1), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, shown.length]);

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
  // An insert (CLAUDE.md "Explore – Raster gleich Karussell"): on a dark band across the full window, the head in light type, the row on the
  // page edge, running out to the right.
  // A sideways row (CLAUDE.md "Explore – jede Reihe auf dunklem Band"): always on the dark band across the full window, with its head (title,
  // icon right beside it, grey subtitle, "See all →"); the row on the page edge, running out to the right. "For you" and every insert alike.
  const bandRow = (id: string, head: { title: string; icon?: string; href?: string; aside?: ReactNode }, cards: ReactNode): ReactNode => (
    <TabBand
      key={id}
      id={id}
      title={head.title}
      icon={head.icon}
      className="my-8 md:my-10"
      aside={
        head.aside ??
        (head.href && (
          <Link href={head.href} className="group inline-flex shrink-0 items-center gap-1.5 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
            {tRows("seeAll")}
            <ArrowRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        ))
      }
    >
      <Shelf variant="flat" top="mt-0">
        {cards}
      </Shelf>
    </TabBand>
  );
  // An insert keeps "See all →" in its head and ends with "See all N →" (the filtered results).
  const insertRow = ({ shelf, stays }: (typeof inserts)[number]): ReactNode =>
    bandRow(
      shelf.id,
      { title: t(shelf.id as "creators"), icon: shelf.icon, href: seeAllOf(shelf) },
      <>
        {shelf.filter.places
          ? places.map((place) => (
              <div key={place.id} className="explore-slide shrink-0">
                <PlaceCard place={place} />
              </div>
            ))
          : row(stays, true)}
        <EndCard key="end" href={seeAllOf(shelf)} title={t("seeAllCount", { count: shelf.filter.places ? places.length : stays.length })} />
      </>,
    );
  // The grid cut into blocks of ROWS_PER_INSERT rows, an insert after each (as long as there are inserts).
  const block = ROWS_PER_INSERT * perRow;
  const blocks: Stay[][] = [];
  for (let i = 0; i < shown.length; i += block) blocks.push(shown.slice(i, i + block));

  return (
    <div data-explore-shelves className="page-container explore-width pb-16">
      {/* The first row – "For you ✨" – on its dark band like every sideways row: no "See all", at most FOR_YOU_MAX cards, then the end card
          "Not your vibe? Tell us what you want →" (Find people). */}
      {carousel.length > 0 &&
        bandRow(
          "forYou",
          { title: t("forYou"), icon: forYouShelf?.icon, aside: greeting },
          <>
            {row(carousel, true)}
            <EndCard key="end" href="/go" title={t("forYouEnd")} />
          </>,
        )}
      {/* "All Houses": the vertical grid on the light page – after a band its margin is the gap, without one the same 32 / 40px. */}
      <section data-explore-all aria-labelledby="explore-all" className={cn(carousel.length === 0 && "pt-8 md:pt-10")}>
        {/* The people chips right beside the title (CLAUDE.md "Explore – Bänder mit Reiter") – they filter the Spotlight, the grid and the bands. */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <ExploreSectionHead id="explore-all" title={t("allHouses")} />
          {headChips && <div className="min-w-0">{headChips}</div>}
        </div>
        <div className="mt-4">
          {blocks.map((part, i) => (
            <Fragment key={part[0]?.id ?? i}>
              <div ref={i === 0 ? gridRef : undefined} className={cn("explore-card-grid", i > 0 && "mt-6")}>
                {/* No cover twice in a grid row. */}
                {Array.from({ length: Math.ceil(part.length / perRow) }, (_, r) => row(part.slice(r * perRow, (r + 1) * perRow), false))}
              </div>
              {part.length === block && inserts[i] && insertRow(inserts[i])}
            </Fragment>
          ))}
          {/* Fewer Houses than a block: the inserts still come, after the grid. */}
          {!more && inserts.slice(blocks.filter((b) => b.length === block).length).map(insertRow)}
          <div ref={sentinel} aria-hidden className="h-px" />
        </div>
      </section>
      <IdeaPanel idea={openIdea} onClose={() => setOpenIdea(null)} />
    </div>
  );
}
