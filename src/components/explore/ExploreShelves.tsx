"use client";

// Explore while browsing (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben", "Explore – jede Reihe auf dunklem Band"): under the chips
// and the greeting ONE carousel ("For you ✨" on the dark band, normal cards, running out to the right), then "All Houses" – a grid (4 · 2 · 1 columns) that loads more by itself, real Houses
// mixed with ideas (badge "Idea", about every 4th–6th card, more while there are few real Houses). After every 3 grid rows a sideways insert
// from lib/data/exploreShelves.ts (Creator Houses · Founder & Focus Houses · Your people are in · Places waiting for a crew), empty ones skipped,
// each once. All cards exactly the normal Explore card. The people chips filter the carousel, the grid and the inserts.
import { coverChoicesOf } from "@/lib/covers/getHouseCover";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Img } from "@/components/ui/Img";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { HouseCard } from "@/components/HouseCard";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { HOUSE_CARD_VARS, IDEAS_ROW_THRESHOLD } from "@/config/explore";
import { PlaceCard } from "@/components/places/PlaceCard";
import { FormatCard } from "@/components/formats/FormatCard";
import { useExploreCuration } from "@/lib/admin/exploreCurationStore";
import { formatsOf, type CommunityFormat } from "@/lib/formats";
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

/**
 * A row's end card (CLAUDE.md "Explore – Endkarte der Reihen"): half a card wide (SEE_ALL_CARD_RATIO), the same height and rounding; the warm
 * "group" ground, no border. A 2×2 of the next (not yet shown) items, then bottom left "+N more" in the card title's size, the unit under it
 * and a small arrow. The whole card is the link; no "See all" words (the row's head has them), no round button.
 */
function SeeAllCard({ href, more, kind, previews }: { href: string; more: number; kind: "houses" | "ideas" | "places"; previews: readonly string[] }) {
  const t = useTranslations("explore.shelves");
  if (more <= 0) return null;
  return (
    <div data-row-end-slot className="shrink-0" style={{ width: "calc(var(--row-card-w) * var(--see-all-ratio, 0.5))" }}>
      <Link
        href={href}
        data-row-end
        aria-label={t("moreLabel", { count: more })}
        style={{ height: "calc(var(--row-card-w) * 5 / 4)" }}
        className="press group flex w-full flex-col justify-between overflow-hidden rounded-[clamp(14px,calc(var(--row-card-w)*0.06),22px)] bg-(--group-bg) p-4 text-ink transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--group-bg)_80%,var(--surface-page))] md:p-5"
      >
        {previews.length > 0 ? (
          <ul aria-hidden className="grid grid-cols-2 gap-1.5">
            {previews.slice(0, 4).map((src) => (
              <li key={src} className="relative aspect-square overflow-hidden rounded-lg bg-(--fill)">
                <Img src={src} alt="" fill sizes="80px" className="object-cover" />
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        <span className="flex items-end justify-between gap-2">
          <span className="flex min-w-0 flex-col">
            <span className="text-card-title font-bold tabular-nums">{t("moreCount", { count: more })}</span>
            <span className="text-small text-muted">{t("moreUnit", { kind, count: more })}</span>
          </span>
          <ArrowRight aria-hidden className="mb-0.5 size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]" />
        </span>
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
  const inserts = useMemo(() => {
    if (today === null) return [];
    const ctx = { today, chips, openSpots, inNetwork: (s: Stay) => (s.isExample ? (s.interestedIds ?? []).some((id) => peopleIds.has(id)) : peopleSignal(store, s, people) !== null) };
    return EXPLORE_SHELVES.filter((shelf) => shelf.id !== "forYou").flatMap((shelf) => {
      if (shelf.filter.places) return chips.length > 0 || places.length === 0 ? [] : [{ shelf, stays: [] as Stay[], formats: [] as CommunityFormat[] }];
      if (shelf.filter.formats) return formats.length === 0 ? [] : [{ shelf, stays: [] as Stay[], formats }];
      if (shelf.filter.ideasOnly && mixIdeas) return [];
      const stays = fillShelf(shelf, real, ideas, ctx, mixIdeas);
      const min = shelf.filter.network ? 1 : SHELF_MIN_SHOWN;
      // A theme row mixes in the formats of its categories.
      const mixed = shelf.filter.people ? formats.filter((f) => shelf.filter.people!.includes(f.category)) : [];
      return stays.length + mixed.length >= min ? [{ shelf, stays, formats: mixed }] : [];
    });
  }, [today, chips, real, ideas, people, peopleIds, store, places, mixIdeas, formats]);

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
  // A theme row: its real Houses, then the mixed-in formats, then its ideas – at most SHELF_MAX cards.
  const themeRow = (stays: readonly Stay[], mixed: readonly CommunityFormat[]): ReactNode[] => {
    const own = stays.filter((s) => !s.isExample);
    const rest = stays.filter((s) => s.isExample);
    const shownOwn = own.slice(0, SHELF_MAX);
    const shownFormats = mixed.slice(0, Math.max(0, SHELF_MAX - shownOwn.length));
    const shownIdeas = rest.slice(0, Math.max(0, SHELF_MAX - shownOwn.length - shownFormats.length));
    const covers = rowCovers([...shownOwn, ...shownIdeas], photosOf);
    return [...shownOwn.map((s) => card(s, true, covers)), ...shownFormats.map(formatCard), ...shownIdeas.map((s) => card(s, true, covers))];
  };
  // The end card of a House row: what's left after the SHELF_MAX shown (own Houses first, then ideas – themeRow's order), its next four.
  const endCard = (href: string, stays: readonly Stay[], mixedCount: number, shownIds?: ReadonlySet<string>) => {
    const own = stays.filter((s) => !s.isExample);
    const rest = stays.filter((s) => s.isExample);
    const shownOwn = Math.min(own.length, SHELF_MAX);
    const shownFormats = Math.min(mixedCount, SHELF_MAX - shownOwn);
    const shownIdeas = Math.min(rest.length, SHELF_MAX - shownOwn - shownFormats);
    const left = shownIds ? stays.filter((s) => !shownIds.has(s.id)) : [...own.slice(shownOwn), ...rest.slice(shownIdeas)];
    const more = shownIds ? left.length : stays.length + mixedCount - shownOwn - shownFormats - shownIdeas;
    const kind = left.length > 0 && left.every((s) => s.isExample) ? "ideas" : "houses";
    return <SeeAllCard key="see-all" href={href} kind={kind} more={more} previews={left.slice(0, 4).map((s) => photosOf(s)[0]).filter(Boolean)} />;
  };
  const insertRow = ({ shelf, stays, formats: mixed }: (typeof inserts)[number]): ReactNode =>
    carouselRow(
      shelf.id,
      { title: t(shelf.id as "creators"), icon: shelf.icon, href: shelf.filter.formats ? undefined : seeAllOf(shelf) },
      shelf.filter.places
        ? places.slice(0, SHELF_MAX).map((place) => (
            <div key={place.id} className="explore-slide shrink-0">
              <PlaceCard place={place} />
            </div>
          ))
        : shelf.filter.formats
          ? mixed.slice(0, SHELF_MAX).map(formatCard)
          : themeRow(stays, mixed),
      shelf.filter.formats ? null : shelf.filter.places ? (
        <SeeAllCard key="see-all" href={seeAllOf(shelf)} kind="places" more={places.length - Math.min(places.length, SHELF_MAX)} previews={places.slice(SHELF_MAX, SHELF_MAX + 4).map((p) => p.photos[0]).filter(Boolean)} />
      ) : (
        endCard(seeAllOf(shelf), stays, mixed.length)
      ),
    );

  return (
    <div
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
        carouselRow("forYou", { title: me ? t("forYouName", { name: firstName(me) }) : t("forYou"), icon: forYouShelf.icon, href: seeAllOf(forYouShelf) }, row(carousel, true), endCard(seeAllOf(forYouShelf), everything, 0, new Set(carousel.map((s) => s.id))))}
      {inserts.map(insertRow)}
      <IdeaPanel idea={openIdea} onClose={() => setOpenIdea(null)} />
    </div>
  );
}
