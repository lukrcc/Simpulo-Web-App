"use client";

// Explore while browsing (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben", "Explore – jede Reihe auf dunklem Band"): under the chips
// and the greeting ONE carousel ("For you ✨" on the dark band, normal cards, running out to the right), then "All Houses" – a grid (4 · 2 · 1 columns) that loads more by itself, real Houses
// mixed with ideas (badge "Idea", about every 4th–6th card, more while there are few real Houses). After every 3 grid rows a sideways insert
// from lib/data/exploreShelves.ts (Creator Houses · Founder & Focus Houses · Your people are in · Places waiting for a crew), empty ones skipped,
// each once. All cards exactly the normal Explore card. The people chips filter the carousel, the grid and the inserts.
import { coverChoicesOf } from "@/lib/covers/getHouseCover";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { Img } from "@/components/ui/Img";
import { CardTab } from "@/components/ui/CardTab";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { HouseCard } from "@/components/HouseCard";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { HOUSE_CARD_VARS, IDEAS_ROW_THRESHOLD } from "@/config/explore";
import { PlaceCard } from "@/components/places/PlaceCard";
import { FormatCard } from "@/components/formats/FormatCard";
import { useExploreCuration } from "@/lib/admin/exploreCurationStore";
import { formatsOf, ideasOf, type CommunityFormat } from "@/lib/formats";
import { MOCK_IDEAS } from "@/lib/data/provenIdeas";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { IDEAS_PAGE, PROVEN_IDEAS_MAX } from "@/config/explore";
import { Shelf } from "@/components/ui/Shelf";
import { realThenIdeas } from "@/lib/exploreMix";
import { houseImagesFor } from "@/lib/data/houseImages";
import { endPreviews, EXPLORE_SHELVES, fillShelf, remainingCount, SHELF_MAX, SHELF_MIN_SHOWN, shownInRow, type EndPreview, type ExploreShelf } from "@/lib/data/exploreShelves";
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
  return <Icon ref={ref} aria-hidden strokeWidth={1.75} data-drawn={drawn || undefined} data-sparkle={sparkle || undefined} className="shelf-icon size-[0.56em] shrink-0 self-center text-ink" />;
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

// The stack's three places, drawn back to front (the two fanned ones behind, the front one on top – all three show). Every pose lives in the
// component's own classes – not in globals.css (the dev server serves that file one save late; with the poses missing the three cards sat on
// top of each other and only the front one showed). Rest: back +7°, 90 %, −16 % · middle −7°, 95 %, −8 % · front 0°. Hover (Tailwind's hover
// only applies with a real pointer, `hover: hover`) ±12°, the back cards 9px further out, the front one 3px up; touch (data-fanned, set once)
// ±10°; reduced motion: no change of pose (motion-safe), only the arrow moves. Only transform animates, 260ms cubic-bezier(.2,.8,.2,1).
const STACK = [
  {
    slot: 2,
    tone: "--see-all-stack-1",
    cls: "z-0 brightness-[0.84] [transform:translateX(24%)_rotate(7deg)_scale(0.9)] motion-safe:group-hover:[transform:translateX(calc(24%_+_9px))_rotate(12deg)_scale(0.9)] motion-safe:group-data-[fanned]:[transform:translateX(calc(24%_+_6px))_rotate(10deg)_scale(0.9)]",
  },
  {
    slot: 1,
    tone: "--see-all-stack-2",
    cls: "z-[1] brightness-[0.92] [transform:translateX(-24%)_rotate(-7deg)_scale(0.95)] motion-safe:group-hover:[transform:translateX(calc(-24%_-_9px))_rotate(-12deg)_scale(0.95)] motion-safe:group-data-[fanned]:[transform:translateX(calc(-24%_-_6px))_rotate(-10deg)_scale(0.95)]",
  },
  { slot: 0, tone: "--see-all-stack-3", cls: "z-[2] [transform:translateY(0)] motion-safe:group-hover:[transform:translateY(-3px)]" },
] as const;

/**
 * A row's end card (CLAUDE.md "Explore – Endkarte der Reihen"): the silhouette of every card – a normal card's size, its rounding and the cut-out
 * tab top left (only Simpulo's orange "o", where a host's avatar sits) – on the warm "group" ground, no border. Between tab and number a fanned
 * stack of three small cards with the covers of the row's next not-yet-shown entries (slightly muted, small images, lazy); missing ones are
 * plain silhouettes in the card's tones. Bottom left, where a card has title + place: the number still to come (card title size, regular,
 * text colour) and under it "more Houses" small and muted with a small arrow. The whole card is the link; hover a darker ground, the fan
 * opens 2° further, the arrow 3px to the right.
 */
function SeeAllCard({ href, more, kind, previews }: { href: string; more: number; kind: "houses" | "ideas" | "places"; previews: readonly EndPreview[] }) {
  const t = useTranslations("explore.shelves");
  // Touch (no hover): the fan opens once when the card is ≥ 60 % in view – never again (globals.css reads data-fanned).
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [fanned, setFanned] = useState(false);
  useEffect(() => {
    const el = linkRef.current;
    if (!el || fanned || !window.matchMedia("(hover: none)").matches || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.intersectionRatio >= 0.6)) {
          setFanned(true);
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [fanned]);
  if (more <= 0) return null;
  return (
    <div className="explore-slide shrink-0">
      <Link ref={linkRef} href={href} data-row-end data-see-all data-fanned={fanned || undefined} aria-label={t("moreLabel", { count: more })} className="group block w-full">
        <NotchedCard
          className="aspect-4/5 w-full"
          clipClassName="rounded-(--card-r) bg-(--see-all-bg)"
          tab={
            <CardTab
              content={
                // The "o" in the avatar's box – same place and size as a host's photo on the other cards.
                <span className="grid size-(--card-avatar) shrink-0 place-items-center">
                  <SimpuloO className="size-full text-signal" />
                </span>
              }
            />
          }
        >
          {/* The hover's darker ground: a layer that fades in (opacity only – no colour animation). */}
          <span aria-hidden className="absolute inset-0 bg-(--see-all-bg-hover) opacity-0 transition-opacity duration-[260ms] group-hover:opacity-100" />
          <span className="relative flex h-full flex-col">
            {/* Room for the tab, then the stack centred between tab and number. */}
            <span aria-hidden className="h-(--card-tab-h) shrink-0" />
            {/* The stack's room between tab and number, a size container: the stack is 45 % of the card wide, at most 70 % of the room high
                (so it never touches tab or number), centred both ways by absolute position – independent of grid sizing quirks. */}
            <span aria-hidden className="relative min-h-0 flex-1 [container-type:size]">
              <span className="absolute left-1/2 top-1/2 aspect-4/5 w-[min(45cqw,56cqh)] -translate-x-1/2 -translate-y-1/2">
                {STACK.map((place) => {
                  const preview = previews[place.slot];
                  return (
                    // A print's thin light border (2.5px in the print tone) and only the small card shadow – no halo around the stack.
                    <span
                      key={preview ? preview.id : `empty-${place.slot}`}
                      data-stack-card={place.slot}
                      className={cn(
                        "absolute inset-0 rounded-[calc(var(--card-r)*0.45)] bg-(--see-all-print) p-[2.5px] shadow-(--see-all-stack-shadow) transition-transform duration-[260ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
                        place.cls,
                      )}
                    >
                      <span className="relative block size-full overflow-hidden rounded-[calc(var(--card-r)*0.45-2.5px)]" style={{ background: `var(${place.tone})` }}>
                        {preview && <Img src={preview.src} alt="" fill sizes="200px" loading="lazy" className="object-cover opacity-85" />}
                      </span>
                    </span>
                  );
                })}
              </span>
            </span>
            <span className="flex shrink-0 flex-col p-5">
              <span className="text-card-title font-normal tabular-nums text-ink">{more}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-small text-(--see-all-muted)">
                <span className="min-w-0 truncate">{t("moreUnit", { kind, count: more })}</span>
                <ArrowRight aria-hidden className="size-3.5 shrink-0 transition-transform duration-[260ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:translate-x-[3px]" />
              </span>
            </span>
          </span>
        </NotchedCard>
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

  // Ideas in the theme rows or as their own last row (CLAUDE.md "Explore – Reihen nach Themen"): while real open Houses are under
  // IDEAS_ROW_THRESHOLD of all cards (real + active upcoming ideas), every row shows its real Houses first, then its fitting ideas, and there's
  // no "Ideas to start"; from the threshold on the ideas leave the theme rows and "Ideas to start" comes last.
  const realOpenCount = today === null ? 0 : real.filter((s) => s.status === "published" && s.acceptingRequests && s.startDate >= today).length;
  const ideaCount = today === null ? 0 : ideas.filter((s) => s.endDate >= today).length;
  const mixIdeas = realOpenCount + ideaCount === 0 || realOpenCount / (realOpenCount + ideaCount) < IDEAS_ROW_THRESHOLD;

  // The inserts, in their order, each once; empty ones skipped ("Your people are in" and Places only with content).
  const places = useMemo(() => publicPlaces(store.places), [store.places]);
  // Community formats (CLAUDE.md "Community-Formate"): their own row, and in the theme rows after the real Houses (like ideas); hidden ones
  // (Admin › Explore-Kuration › Formate) never show.
  const hiddenFormats = useExploreCuration().hiddenFormats;
  const formats = useMemo(() => (today === null || now === null ? [] : formatsOf(store, today, now, hiddenFormats ?? []).filter((f) => chips.length === 0 || chips.includes(f.category))), [store, today, now, hiddenFormats, chips]);
  // "Proven ideas": the shared formats plus (test data) the mock ideas – proven first by runs, then the new ones.
  const provenIdeas = useMemo(() => ideasOf(formats, USES_MOCK_DATA ? MOCK_IDEAS.filter((f) => chips.length === 0 || chips.includes(f.category)) : []), [formats, chips]);
  const inserts = useMemo(() => {
    if (today === null) return [];
    const ctx = { today, chips, openSpots, inNetwork: (s: Stay) => (s.isExample ? (s.interestedIds ?? []).some((id) => peopleIds.has(id)) : peopleSignal(store, s, people) !== null) };
    return EXPLORE_SHELVES.filter((shelf) => shelf.id !== "forYou").flatMap((shelf) => {
      if (shelf.filter.places) return chips.length > 0 || places.length === 0 ? [] : [{ shelf, stays: [] as Stay[], formats: [] as CommunityFormat[], all: [] as Stay[] }];
      if (shelf.filter.formats) return provenIdeas.length === 0 ? [] : [{ shelf, stays: [] as Stay[], formats: provenIdeas, all: [] as Stay[] }];
      if (shelf.filter.ideasOnly && mixIdeas) return [];
      const stays = fillShelf(shelf, real, ideas, ctx, mixIdeas);
      const min = shelf.filter.network ? 1 : SHELF_MIN_SHOWN;
      // A theme row mixes in the formats of its categories.
      const mixed = shelf.filter.people ? formats.filter((f) => shelf.filter.people!.includes(f.category)) : [];
      // `all`: the row's Houses AND its fitting ideas – even where the row itself shows no ideas – for the end card's number (remainingCount).
      const all = mixIdeas ? stays : fillShelf(shelf, real, ideas, ctx, true);
      return stays.length + mixed.length >= min ? [{ shelf, stays, formats: mixed, all }] : [];
    });
  }, [today, chips, real, ideas, people, peopleIds, store, places, mixIdeas, formats, provenIdeas]);

  const forYouShelf = EXPLORE_SHELVES.find((shelf) => shelf.id === "forYou");
  // The carousel: its real Houses first, then all fitting ideas (pinned first; the chips apply, upcoming only).
  const carousel = useMemo(() => {
    if (today === null) return [];
    return realThenIdeas(forYou.filter((s) => !s.isExample), mixIdeas ? [...forYou.filter((s) => s.isExample), ...ideas.filter((s) => s.endDate >= today && byChips(s))] : []).slice(0, FOR_YOU_MAX);
  }, [forYou, ideas, today, byChips, mixIdeas]);

  // Every House and idea that fits the chips (the Spotlight's "See all N").
  const everything = useMemo(() => {
    if (today === null) return [];
    const upcoming = (s: Stay) => s.endDate >= today;
    return realThenIdeas(real.filter((s) => upcoming(s) && byChips(s)), ideas.filter((s) => upcoming(s) && byChips(s)));
  }, [today, real, ideas, byChips]);

  // Check (dev): every configured row with content is drawn – the rows on screen must equal "Where to next" (if it has cards) + `inserts`.
  // A row that silently vanishes (e.g. a `return` alone on its line in insertRow) shows up as an error in the console.
  const rootRef = useRef<HTMLDivElement>(null);
  const expectedRows = (carousel.length > 0 && forYouShelf ? 1 : 0) + inserts.length;
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !rootRef.current) return;
    const drawn = rootRef.current.querySelectorAll(":scope > [data-shelf-row]").length;
    if (drawn !== expectedRows) console.error(`[explore] ${drawn} Reihen gezeichnet, ${expectedRows} mit Inhalt erwartet`);
  }, [expectedRows]);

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
  const carouselRow = (id: string, head: { title: string; icon?: LucideIcon; href?: string }, cards: ReactNode, total: ReactNode): ReactNode => (
    <section key={id} data-shelf-row={id} aria-labelledby={`shelf-${id}`} className="py-6 md:py-7">
      <ExploreSectionHead id={`shelf-${id}`} title={head.title} icon={head.icon} href={head.href} />
      <Shelf variant="flat" top="mt-4">
        {cards}
        {total}
      </Shelf>
    </section>
  );
  const formatCard = (f: CommunityFormat) => (
    <div key={`format-${f.id}`} data-shelf-card="format" className="explore-slide shrink-0">
      <FormatCard format={f} />
    </div>
  );
  // A theme row: its real Houses, then the mixed-in formats, then its ideas – at most SHELF_MAX cards (shownInRow).
  const themeRow = (stays: readonly Stay[], mixed: readonly CommunityFormat[]): ReactNode[] => {
    const shown = shownInRow(stays, mixed.length);
    const covers = rowCovers([...shown.own, ...shown.ideas], photosOf);
    return [...shown.own.map((s) => card(s, true, covers)), ...mixed.slice(0, shown.formats).map(formatCard), ...shown.ideas.map((s) => card(s, true, covers))];
  };
  // The end card of a row: its number from the pure remainingCount (lib/data/exploreShelves.ts); 0 → no card, the row stays.
  // A preview's cover: the card's own first photo (the same the card would show).
  const coverOf = (s: Stay) => photosOf(s)[0];
  const endCard = (href: string, row: (typeof inserts)[number] | "forYou") => {
    if (row === "forYou") {
      const { count, left } = remainingCount({ all: everything, shownIds: new Set(carousel.map((s) => s.id)) });
      return <SeeAllCard key="see-all" href={href} kind={left.length > 0 && left.every((s) => s.isExample) ? "ideas" : "houses"} more={count} previews={endPreviews(left, coverOf)} />;
    }
    if (row.shelf.filter.formats) {
      const left = row.formats.slice(PROVEN_IDEAS_MAX);
      if (left.length === 0) return null;
      return <SeeAllCard key="see-all" href={href} kind="ideas" more={left.length} previews={endPreviews(left, (f) => (f.image.kind === "type" ? undefined : f.image.src))} />;
    }
    if (row.shelf.filter.places) {
      const { count, left } = remainingCount({ all: places, shownIds: new Set(places.slice(0, SHELF_MAX).map((p) => p.id)) });
      return <SeeAllCard key="see-all" href={href} kind="places" more={count} previews={endPreviews(left, (p) => p.photos[0])} />;
    }
    const shown = shownInRow(row.stays, row.formats.length);
    const { count, left } = remainingCount({ all: row.all, formats: row.formats.length, shownIds: new Set([...shown.own, ...shown.ideas].map((s) => s.id)), shownFormats: shown.formats });
    return <SeeAllCard key="see-all" href={href} kind={left.length > 0 && left.every((s) => s.isExample) ? "ideas" : "houses"} more={count} previews={endPreviews(left, coverOf)} />;
  };
  const insertRow = (insert: (typeof inserts)[number]): ReactNode => {
    const { shelf, stays, formats: mixed } = insert;
    return carouselRow(
      shelf.id,
      { title: t(shelf.id as "creators"), icon: shelf.icon, href: shelf.filter.formats ? IDEAS_PAGE : seeAllOf(shelf) },
      shelf.filter.places
        ? places.slice(0, SHELF_MAX).map((place) => (
            <div key={place.id} className="explore-slide shrink-0">
              <PlaceCard place={place} />
            </div>
          ))
        : shelf.filter.formats
          ? mixed.slice(0, PROVEN_IDEAS_MAX).map(formatCard)
          : themeRow(stays, mixed),
      endCard(shelf.filter.formats ? IDEAS_PAGE : seeAllOf(shelf), insert),
    );
  };

  return (
    <div
      ref={rootRef}
      data-explore-shelves
      data-explore-mode="rows"
      className="page-container explore-width pb-16"
      // The rows' card width by formula (CLAUDE.md "Explore-Reihen – angeschnittene Karte sichtbar"): the numbers from config/explore.ts, set
      // with the server's HTML – globals.css picks n per width.
      style={HOUSE_CARD_VARS as CSSProperties}
    >
      {/* No head row any more (CLAUDE.md "Explore-Kopf aufgeräumt ohne Kapseln"): "Spotlight ✨" is the first heading under the navigation. */}
      {/* Then only rows, in EXPLORE_SHELVES' order; empty ones are gone. */}
      {carousel.length > 0 && forYouShelf &&
        // The first row's title is personal (CLAUDE.md "Erste Explore-Reihe – Titel personalisiert"): "Where to next, {Name}?" / "Where to next?".
        carouselRow("forYou", { title: me ? t("forYouName", { name: firstName(me) }) : t("forYou"), icon: forYouShelf.icon, href: seeAllOf(forYouShelf) }, row(carousel, true), endCard(seeAllOf(forYouShelf), "forYou"))}
      {inserts.map(insertRow)}
      <IdeaPanel idea={openIdea} onClose={() => setOpenIdea(null)} />
    </div>
  );
}
