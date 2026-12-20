"use client";

import { coverChoicesOf } from "@/lib/covers/getHouseCover";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { isPeople } from "@/lib/data/taxonomy";
import { depthOf, depthShiftDays } from "@/config/depth";
import { boostShiftDays } from "@/lib/houseHelp";
import { feedLayout, type FeedItem } from "@/lib/highlight";
import { ExploreTools, searchQuery, type SearchState } from "@/components/explore/ExploreSearch";
import { EMPTY_PLACE_FILTERS } from "@/lib/placeFilters";
import { pushSearch } from "@/lib/exploreFilterState";
import { PlacesView } from "@/components/places/PlacesView";
import { usePlacesVisible } from "@/components/places/usePlacesVisible";
import { useSearchParams } from "next/navigation";
import { ActiveFilterChips, ResultsHead } from "@/components/explore/ActiveFilters";
import { useTranslations } from "next-intl";
import { Fragment, Suspense, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from "react";
import { SpotlightCoverflow } from "@/components/SpotlightCoverflow";
import { FeedEnd } from "@/components/explore/FeedEnd";
import { useInfiniteFeed } from "@/lib/useInfiniteFeed";
import { cameBackTo } from "@/lib/houseTransition";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { PlaceCard } from "@/components/places/PlaceCard";
import { CollectionRow } from "@/components/explore/CollectionRow";
import { PeopleGoingRow } from "@/components/explore/PeopleGoingRow";
import { SortCapsule, SortList } from "@/components/explore/Filters";
import { EXPLORE_COUNTS, EXPLORE_GRID, EXPLORE_RHYTHM, EXPLORE_SPACING, HIGHLIGHT_MIN_COLS, IDEAS_PER_PLACE, SPOTLIGHT_MIN } from "@/config/explore";
import { Container } from "@/components/layout/Container";
import { scrollUnderHeader } from "@/lib/scrollUnderHeader";
import { ExplorePrelaunch } from "@/components/explore/ExplorePrelaunch";
import { BeFirstHere, NearbyShelf, NoHouseYet, NotifyLine } from "@/components/explore/NoHouseYet";
import { IntentResults, useSaveTrip } from "@/components/explore/IntentResults";
import { ExploreShelves } from "@/components/explore/ExploreShelves";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { realThenIdeas } from "@/lib/exploreMix";
import { taxonomyOf } from "@/lib/data/taxonomy";
import { ExploreSearchPanel } from "@/components/explore/ExploreSearchPanel";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { canPay, launch, showsExamples, useDepthChoice, usePlatformPhase } from "@/config/platform";
import { HOST_APPLY_HREF, useJoinWaitlist } from "@/components/platform/useJoinWaitlist";
import { LaunchIntro } from "@/components/explore/SpotlightIntro";
import { useMonthName } from "@/components/explore/SearchFields";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Heart, Plus } from "lucide-react";
import { headerActionPlus, openHouseCapsule } from "@/components/ui/ActionButton";
import { createHrefOf } from "@/components/create/model";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { SpotlightHero } from "@/components/SpotlightHero";
import { HouseCard } from "@/components/HouseCard";
import { FullBleedSection } from "@/components/ui/FullBleedSection";
import { RowTile } from "@/components/ui/RowTile";
import { useFormat } from "@/i18n/format";
import { COLLECTIONS, type Collection, type Shelf } from "@/lib/collections";
import { citySlugOf } from "@/lib/data/stays";
import { forYouScore } from "@/lib/ranking";
import { useYourPeople } from "@/lib/useYourPeople";
import {
  activeCount,
  countryOf,
  EMPTY_FILTERS,
  eurRange,
  matchesFilters,
  SORT_KEYS,
  withFilters,
  type ExploreFilters,
  type SortKey,
} from "@/lib/exploreFilters";
import { setExploreFilters, useExploreFilters } from "@/lib/exploreFilterState";
import { onePerHost, useHeroStays } from "@/lib/heroRotation";
import { SPOTLIGHT_VISIBLE, withoutSpotlightUpFront } from "@/lib/exploreLayout";
import { placeById } from "@/lib/data/places";
import { stayInPlace } from "@/lib/savedSearches";
import { hasHeadStart, isListedStay, isPreLaunch } from "@/lib/launch";
import { findUser, getCrew, getCurrentUser, settingsOf, useStore } from "@/lib/store";
import type { Place, Stay, Vibe } from "@/lib/types";
import { cn, housePhotos, openSpots } from "@/lib/utils";
import { houseImagesFor } from "@/lib/data/houseImages";
import { answersSlowly, responseRate } from "@/lib/requests";
import { useNow } from "@/lib/useNow";
import { useGridColumns } from "@/lib/useGridColumns";
import { useExploreCuration } from "@/lib/admin/exploreCurationStore";
import { buildRow, buildSpotlight, type CuratedRow } from "@/lib/data/exploreCuration";
import { CuratedRowView } from "@/components/explore/CuratedRowView";
import { ExploreFilterRow, type ShowKind } from "@/components/explore/ExploreFilterRow";

/** The Spotlight loops over at most this many Houses. */
const MAX_SPOTLIGHT = 16;
/** One cell of the feed: a House, or – in the "Ideas" view – a Place (CLAUDE.md "Explore – Places neu platziert"). */
type Entry = { kind: "stay"; stay: Stay } | { kind: "place"; place: Place };
const entryKey = (e: Entry) => (e.kind === "stay" ? e.stay.id : `place:${e.place.id}`);
/** A Place in the grid (Ideas): its own card, one cell. */
type PlaceItem = { place: Place };
type GridItem = FeedItem | PlaceItem;
/** Ideas: about IDEAS_PER_PLACE Suggested Houses, then one Place; what's left of either at the end. */
function mixIdeas(stays: readonly Stay[], places: readonly Place[]): Entry[] {
  const out: Entry[] = [];
  let p = 0;
  stays.forEach((stay, i) => {
    out.push({ kind: "stay", stay });
    if ((i + 1) % IDEAS_PER_PLACE === 0 && p < places.length) out.push({ kind: "place", place: places[p++] });
  });
  for (; p < places.length; p++) out.push({ kind: "place", place: places[p] });
  return out;
}

/** Back from a House (sessionStorage, read only after the mount): the feed's view, filters, how far it was loaded and the scroll. */
const FEED_MEMORY = "simpulo:explore-feed";
type FeedMemory = { key: string; show: ShowKind; count: number; scrollY: number };

/** What a page's feed is limited to: a collection, a city or a vibe (their own pages). None = Explore itself. */
/** `placeId` + `title`: a place page from the footer (/[place], CLAUDE.md "Footer unter Explore") – Explore filtered to the place, its own heading. */
export type FeedScope = { collection: Collection["id"] } | { citySlug: string } | { vibe: Vibe } | { placeId: string; title: string };

function inScope(stay: Stay, scope: FeedScope | undefined): boolean {
  if (!scope) return true;
  if ("collection" in scope) return COLLECTIONS.find((c) => c.id === scope.collection)?.filter(stay) ?? false;
  if ("citySlug" in scope) return citySlugOf(stay) === scope.citySlug;
  if ("placeId" in scope) {
    const place = placeById(scope.placeId);
    return place ? stayInPlace(stay, place) : false;
  }
  return stay.vibe === scope.vibe;
}

interface ExploreFeedProps {
  scope?: FeedScope;
  /** The page brings its own heading and layout (city / vibe pages): no H1, no Container of its own */
  headless?: boolean;
}

/**
 * The Explore grid with its filters – on Explore itself and, scoped, on the collection, city and vibe pages. Filters
 * are multi-select (OR within one, AND across them) and live in the URL. Spotlight and collection rows only on the
 * unscoped, unfiltered Explore.
 */
/**
 * The feed with its view (Houses, or Places – ?view=places). useSearchParams sits in its own small boundary (CLAUDE.md "Suspense für
 * Routen-Hooks"): while the URL isn't known (prerender), the fallback is the same feed in its Houses view – same height, same place, nothing
 * jumps; the real view streams in after.
 */
export function ExploreFeed(props: ExploreFeedProps = {}) {
  return (
    <Suspense fallback={<FeedView {...props} view={null} />}>
      <FeedWithView {...props} />
    </Suspense>
  );
}

function FeedWithView(props: ExploreFeedProps) {
  return <FeedView {...props} view={useSearchParams().get("view")} />;
}

function FeedView({ scope, headless = false, view }: ExploreFeedProps & { view: string | null }) {
  const t = useTranslations("explore");
  const tf = useTranslations("explore.filtersUi");
  const tModel = useTranslations("house.model");
  const tCollections = useTranslations("explore.collections");
  const tc = useTranslations("common");
  const format = useFormat();
  const store = useStore();
  // The one filter state – in the URL (src/lib/exploreFilterState.ts); every control below reads and writes only it.
  const filters = useExploreFilters();
  // Places only while they show (CLAUDE.md "Places für Nutzer": in Beta and Live from PLACES_VIEW_MIN on) – else the Houses.
  const placesVisible = usePlacesVisible();
  const placesView = !scope && !headless && view === "places" && placesVisible;
  // The search's free text (?q=, the header's field – CLAUDE.md "Explore – Houses | Places").
  const text = filters.text?.trim().toLowerCase() ?? "";
  const collection = scope && "collection" in scope ? COLLECTIONS.find((c) => c.id === scope.collection) : undefined;

  const resultsRef = useRef<HTMLDivElement>(null);
  // An idea opened from the results (CLAUDE.md "Suggestions sichtbar machen"): "This House doesn't exist yet".
  const [openIdea, setOpenIdea] = useState<Stay | null>(null);
  // The results' head ("16 houses", the active filters): where every filter change glides to (CLAUDE.md "Filtern ohne Springen").
  const headRef = useRef<HTMLDivElement>(null);
  const scrollPending = useRef(false);
  const gridEndRef = useRef<HTMLDivElement>(null);
  // Every change goes into the URL right away (no navigation), so it can be shared and survives a reload. The page then
  // glides to the start of the House list, its top just under the header (with its filter row).
  const setFilters = useCallback((next: ExploreFilters, key?: string) => {
    setExploreFilters(next, key);
    scrollPending.current = true;
  }, []);
  const update = (patch: Partial<ExploreFilters>) => setFilters({ ...filters, ...patch }, Object.keys(patch).join(","));

  // Houses of people you blocked never show up.
  const blocked = settingsOf(getCurrentUser(store)).blockedUserIds;
  // The Houses anyone may see in this phase (lib/data/visibleHouses.ts – the one source: real ones, and before the launch / in the beta the
  // example Houses), then listing, head start and blocking.
  const phase = usePlatformPhase();
  // The kind filter on top (CLAUDE.md "Explore-Kuration"): All · Open Houses (real only) · Ideas (Suggested only) – for the Spotlight, the
  // rows and the grid alike.
  // The feed shows the open Houses only (CLAUDE.md "Explore – Ideas for you"): the ideas and the Places have their own rows after it – the
  // "All Houses" menu is gone.
  const show: ShowKind = "open";
  // After any filter change (Short trips, Themes, the panel, Where · When, the sort): once the new results are drawn, the page glides to the
  // results' head – the count and the active filters in view (CLAUDE.md "Filtern ohne Springen").
  useEffect(() => {
    if (!scrollPending.current) return;
    scrollPending.current = false;
    return glideToHead(headRef, 0);
  }, [filters, show]);
  const allVisible = useMemo(() => getVisibleHouses(store.stays, phase), [store.stays, phase]);
  const visible = useMemo(() => allVisible.filter((s) => !s.isExample), [allVisible]);
  // "Ideas for you": the Suggested Houses, real ones' order kept (CLAUDE.md "Explore – Ideas for you").
  const ideas = useMemo(() => allVisible.filter((s) => s.isExample), [allVisible]);
  const curation = useExploreCuration();
  // Hosts who paused their account (Settings › Your data): their Houses are off Explore until they're back.
  const pausedHosts = useMemo(() => new Set(store.users.filter((u) => u.privacy?.paused).map((u) => u.id)), [store.users]);
  const listed = useMemo(() => visible.filter((s) => (isListedStay(s) || hasHeadStart(s, store.houseInvites, store.currentUserId)) && !blocked.includes(s.hostId) && !pausedHosts.has(s.hostId)), [visible, store.houseInvites, store.currentUserId, blocked, pausedHosts]);
  const base = useMemo(() => listed.filter((s) => inScope(s, scope)), [listed, scope]);
  // The hero (bento / carousel): open Houses with a free spot that haven't started, in the session's weighted order.
  const candidates = useHeroStays(listed, (s) => findUser(store, s.hostId));
  // The Spotlight from the curation (Admin › Explore-Kuration): the pinned Houses in their order, real first; fewer than the minimum – the
  // usual candidates fill up (one House per host, real first; CLAUDE.md "Suggested Houses").
  const featured = useMemo(() => {
    const pinned = buildSpotlight(curation.spotlight, listed);
    if (pinned.length >= SPOTLIGHT_MIN) return pinned;
    const one = onePerHost(candidates).filter((s) => !pinned.some((p) => p.id === s.id));
    return [...pinned, ...one.filter((s) => !s.isExample), ...one.filter((s) => s.isExample)];
  }, [candidates, curation.spotlight, listed]);
  // The people chips over the first row (CLAUDE.md "Explore als thematische Reihen") filter it – and every shelf below.
  const peopleChips = useMemo(() => filters.taxa.filter(isPeople), [filters.taxa]);
  const spotlightStays = useMemo(
    () => (peopleChips.length === 0 ? featured : featured.filter((s) => peopleChips.some((k) => taxonomyOf(s).people.includes(k)))).slice(0, MAX_SPOTLIGHT),
    [featured, peopleChips],
  );

  const verifiedHosts = useMemo(() => new Set(store.users.filter((u) => u.verified).map((u) => u.id)), [store.users]);
  // Hosts who let many requests expire (under 70 % answered, last 90 days; internal, never shown) sit a little lower in the default order.
  // The browser's clock (none during the prerender), to the day: the order doesn't move while you look at it.
  const now = useNow();
  const today = now === null ? null : Math.floor(now / 86_400_000) * 86_400_000;
  const slowHosts = useMemo(
    () => (today === null ? new Set<string>() : new Set([...new Set(store.stays.map((s) => s.hostId))].filter((id) => answersSlowly(responseRate(store, id, today))))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only stays and requests decide it
    [store.stays, store.joinRequests, today],
  );
  // Interest ranking: the answer to "How much community do you need?" (User.communityNeed) moves Houses at the fitting depth up a little in the
  // default order (config/depth.ts depthShiftDays) – a recommendation, never a filter. Only while the depth choice is on.
  const depthOn = useDepthChoice();
  const need = getCurrentUser(store)?.communityNeed;
  // Admin › Houses › "Im Explore hervorheben": a House that needs help sits higher for a while (lib/houseHelp.ts, config/policies.ts HIGHLIGHT_POLICY).
  const shiftDaysOf = useCallback(
    (s: Stay) => (slowHosts.has(s.hostId) ? SLOW_HOST_SHIFT_DAYS : 0) + (depthOn ? depthShiftDays(depthOf(s, true), need) : 0) + (today === null ? 0 : boostShiftDays(s, today)),
    [slowHosts, depthOn, need, today],
  );

  const sortOptions = SORT_KEYS.map((key) => ({ value: key, label: t(`sortOptions.${key}`) }));

  // "For you" (lib/ranking.ts): the person's themes (interests, Houses joined, hosted or saved, what they're in for), Your people, open
  // spots, how soon and how new – never Simpulo's fee or revenue. Unfiltered Explore always shows this order (no sort menu there).
  const people = useYourPeople();
  // "Friends inside" (the search's ⚙ › People): the Houses with someone from Your people in the crew or hosting.
  const friendHouses = useMemo(() => {
    const ids = new Set(people.map((p) => p.user.id));
    return new Set(base.filter((s) => ids.has(s.hostId) || getCrew(store, s).some((u) => ids.has(u.id))).map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the people and the Houses decide it
  }, [people, base, store.joinRequests]);
  const me = getCurrentUser(store);
  // "Saved" (the ♡ beside the header's search, ?saved=1): only the Houses you saved.
  const savedHouses = useMemo(() => new Set(me?.savedStayIds ?? []), [me?.savedStayIds]);
  const forYou = useMemo(() => {
    const themes = new Set<string>([
      ...(me?.interests ?? []),
      ...store.stays.filter((s) => s.hostId === me?.id || (me?.savedStayIds ?? []).includes(s.id)).map((s) => s.vibe),
      ...store.joinRequests.filter((r) => r.userId === me?.id).flatMap((r) => store.stays.find((s) => s.id === r.stayId)?.vibe ?? []),
      ...store.inFor.filter((x) => x.userId === me?.id).flatMap((x) => x.categories),
    ]);
    const ctx = {
      today: new Date(today ?? 0).toISOString().slice(0, 10),
      themes,
      people: new Set(people.map((p) => p.user.id)),
      crewOf: (s: Stay) => [s.hostId, ...getCrew(store, s).map((u) => u.id)],
      openSpotsOf: openSpots,
      shiftDays: shiftDaysOf,
    };
    return new Map(base.map((s) => [s.id, forYouScore(s, ctx)]));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the store's Houses, requests and in-for decide it
  }, [base, me, people, store.stays, store.joinRequests, store.inFor, today, shiftDaysOf]);
  const scoreOf = (s: Stay) => forYou.get(s.id) ?? 0;
  const order: SortKey = !scope && activeCount(filters) === 0 ? "forYou" : filters.sort;
  // "Ideas to start"'s "See all" (?shelf=ideasStart): the ideas only – no real House.
  const results = (filters.shelf === "ideasStart" ? [] : base)
    .filter((s) => matchesFilters(s, filters, undefined, verifiedHosts, friendHouses, savedHouses) && (!text || matchesText(s, text, format.vibe(s.vibe), findUser(store, s.hostId)?.name)))
    .toSorted(
      (a, b) =>
        // Real Houses before the examples (the beta's founding Houses first; live has no examples), then the ones not taking requests after
        // the open ones, each group in the chosen order.
        Number(Boolean(a.isExample)) - Number(Boolean(b.isExample)) ||
        Number(!a.acceptingRequests) - Number(!b.acceptingRequests) ||
        compareBy(order, a, b, shiftDaysOf, scoreOf),
    );
  // The search's ideas (CLAUDE.md "Suggestions sichtbar machen"): the same filters apply to them ("any month" fits every month); all matching
  // real Houses first, then all matching ideas (pinned first) – on the results page only (a scoped page or a headless list keeps its Houses).
  const searching = !scope && !headless && activeCount(filters) > 0 && !filters.savedOnly;
  const matchesIdea = (s: Stay, ex: ExploreFilters) => {
    const q = ex.text?.trim().toLowerCase() ?? "";
    return matchesFilters(s, ex, undefined, verifiedHosts, friendHouses, savedHouses) && (!q || matchesText(s, q, format.vibe(s.vibe), undefined));
  };
  const ideaResults = searching && today !== null ? ideas.filter((s) => s.endDate >= new Date(today).toISOString().slice(0, 10) && matchesIdea(s, filters)) : [];
  const mixed = realThenIdeas(results, ideaResults);
  const countryCount = new Set(results.map(countryOf)).size;
  // The header's search (CLAUDE.md "Explore – Houses | Places"): what a state would show, and applying it (the URL).
  const searchState: SearchState = { ex: filters, pf: EMPTY_PLACE_FILTERS };
  const countFor = (st: SearchState) => {
    const q = st.ex.text?.trim().toLowerCase() ?? "";
    return base.filter((s) => matchesFilters(s, st.ex, undefined, verifiedHosts, friendHouses, savedHouses) && (!q || matchesText(s, q, format.vibe(s.vibe), findUser(store, s.hostId)?.name))).length;
  };
  // The search panel's "Show N Houses & ideas": both counted, the same filters on both.
  const countBoth = (ex: ExploreFilters) => ({ houses: countFor({ ex, pf: EMPTY_PLACE_FILTERS }), ideas: today === null ? 0 : ideas.filter((s) => s.endDate >= new Date(today).toISOString().slice(0, 10) && matchesIdea(s, ex)).length });
  const applySearch = (st: SearchState) => {
    pushSearch(searchQuery(new URLSearchParams(window.location.search), st), "search");
    scrollPending.current = true;
  };
  const resultLabel = tc("houses", { count: results.length });

  // Layout: a plain grid of equal cards, cut into sections of complete rows (see lib/exploreLayout). Everything below
  // follows from the real counts – the mock's data presets only change what's there.
  const [columnProbe, setColumnProbe] = useState<HTMLDivElement | null>(null);
  const cols = useGridColumns(columnProbe);
  // Any filter or a search text is a search (no Spotlight, no bands).
  const filtered = activeCount(filters) > 0;
  // A scoped page (collection, city, vibe) shows a plain grid: no Spotlight, no collection rows.
  const scoped = scope !== undefined;
  // Searching (any filter) shows only the results: no Spotlight, no bands.
  // Browsing with at most the people chips on: the Spotlight ("forYou") and the thematic shelves instead of the feed (CLAUDE.md "Explore als
  // thematische Reihen"); any other filter is a search (the grid).
  const shelvesMode = !scoped && !headless && activeCount({ ...filters, taxa: filters.taxa.filter((k) => !isPeople(k)) }) === 0 && !filters.savedOnly;
  const showSpotlight = !scoped && (!filtered || shelvesMode) && spotlightStays.length >= (peopleChips.length > 0 ? 3 : SPOTLIGHT_MIN);
  // The Spotlight's Houses don't open the grid as well.
  const spotlightIds = useMemo(() => new Set(showSpotlight ? featured.slice(0, SPOTLIGHT_VISIBLE).map((s) => s.id) : []), [featured, showSpotlight]);
  const ordered = withoutSpotlightUpFront(mixed, spotlightIds, cols || 4);

  // The endless feed (CLAUDE.md "Explore – endloses Scrollen"): batches of 24 from fetchExplorePage, the next ~600px before the end. A new
  // filter or view starts at batch 1 again. "Ideas" mixes in the Places (about 3 Suggested : 1 Place) – only while browsing (the House filters
  // don't apply to Places); "Open" never shows Places.
  const pageKey = withFilters(new URLSearchParams(), filters);
  const feedKey = `${show}|${pageKey}`;
  const ideasMix = false;
  const livePlaces = useMemo(() => (ideasMix ? publicPlaces(store.places) : []), [ideasMix, store.places]);
  const entries: Entry[] = ideasMix ? mixIdeas(ordered, livePlaces) : ordered.map((stay) => ({ kind: "stay", stay }));
  const feed = useInfiniteFeed({ list: entries, keyOf: entryKey, resetKey: feedKey });
  const cards = feed.items.flatMap((e) => (e.kind === "stay" ? [e.stay] : []));
  // Back from a House: the same view, batches and scroll (only when this page was reached by going back, and the filters still match).
  // After the mount: the remembered state (never in the first render – CLAUDE.md "Hydration"); the view first, then – once the feed has that
  // view's list – the batches, then the scroll (twice: once drawn, once the images settled).
  const pendingRestore = useRef<FeedMemory | null>(null);
  useEffect(() => {
    let memory: FeedMemory | null = null;
    try {
      memory = JSON.parse(sessionStorage.getItem(FEED_MEMORY) ?? "null") as FeedMemory | null;
      sessionStorage.removeItem(FEED_MEMORY);
    } catch {}
    if (!memory || !cameBackTo(window.location.pathname) || memory.key.slice(memory.key.indexOf("|") + 1) !== pageKey) return;
    pendingRestore.current = memory;
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after the mount
  }, []);
  const restoreRef = useRef(feed.restore);
  useEffect(() => {
    restoreRef.current = feed.restore;
  });
  useEffect(() => {
    const memory = pendingRestore.current;
    if (!memory || memory.key !== feedKey) return;
    pendingRestore.current = null;
    const jump = () => window.scrollTo({ top: memory.scrollY, behavior: "instant" });
    const frame = requestAnimationFrame(() => {
      restoreRef.current(feedKey, memory.count);
      requestAnimationFrame(jump);
    });
    const later = window.setTimeout(jump, 200);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
    };
  }, [feedKey]);
  // Opening a House (or a Place) from the feed remembers where it was.
  const rememberFeed = (e: ReactMouseEvent) => {
    const link = (e.target as HTMLElement).closest("a[href]");
    const href = link?.getAttribute("href") ?? "";
    if (!/^\/(house|h|places)\//.test(href)) return;
    try {
      sessionStorage.setItem(FEED_MEMORY, JSON.stringify({ key: feedKey, show, count: feed.items.length, scrollY: window.scrollY } satisfies FeedMemory));
    } catch {}
  };
  // Fewer results than the grid has columns (measured): a dashed tile and a "Nearby" shelf fill in.
  const few = cols > 0 && mixed.length > 0 && mixed.length < cols;

  // Under the Spotlight, before the grid: at most two shelves – "Your people are going" (from one House), then one by state (Just opened, else
  // Starting soon, else Short trips; from 4). Only while browsing: searching (a chip or filter on), or a scoped page, has none.
  // The dark strip under the Spotlight (CLAUDE.md "Intent-Streifen auf /houses"): "People going your way" / "Groups forming now" – no Houses in it.
  // Not during the prerender (the shelves read the clock): only once the browser's clock is there.
  const browsing = !scoped && !filtered && !headless && today !== null;
  const joinWaitlist = useJoinWaitlist({ from: "landing" });
  const launchHero = showsExamples(phase) ? { label: launch.targetLabel, onJoin: joinWaitlist, hostHref: HOST_APPLY_HREF } : undefined;
  // Browsing after the launch: the carousel and "All Houses" instead of the Spotlight (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben").
  const carouselMode = shelvesMode && !launchHero;
  // The bands between the grid's rows (browsing only): Just opened, then Short trips – never the same House in two of them.
  // The bands of the rhythm (EXPLORE_RHYTHM): in their order, empty ones skipped, never the same House in two of them.
  // The rows from the curation (Admin › Explore-Kuration, CLAUDE.md "Explore-Kuration"): the visible ones in their order, each by its rule and
  // sort, a real House with free spots before the Suggested ones, then sortWithinRow (where the algorithm docks later); empty rows skipped.
  const bands = useMemo((): Band[] => {
    if (!browsing) return [];
    return curation.rows.flatMap((row): Band[] => {
      if (!row.visible) return [];
      const stays = buildRow(row, base, me ?? null);
      return stays.length > 0 ? [{ key: row.id, kind: "curated", row, stays }] : [];
    });
  }, [browsing, base, curation.rows, me]);
  // What this search would be saved as ("Notify me").
  const draft = useMemo(() => ({ place: placeById(filters.place), month: filters.month, category: filters.vibes[0] ?? null }), [filters.place, filters.month, filters.vibes]);
  const searched = draft.place !== null || draft.month !== null;
  // The search as an intent (CLAUDE.md "Suche = Intent auf /houses"): Houses only – not a scoped page (city, theme, collection), not Places.
  // The results page (CLAUDE.md "Suche – Ergebnisseite") shows the grid itself – no "Open Houses" heading, no extra sections; "♡ Save search"
  // sits in its head. Kept as a switch for the people's view (/people).
  const intentSearch = false && searched;

  const clearFilters = () => setFilters({ ...EMPTY_FILTERS, sort: filters.sort });
  // Explore searching: the count as the title, the active filters as chips (each removable), "Clear all".
  const searchView = !scoped && !headless && filtered;
  const monthName = useMonthName();
  const tSubTheme = useTranslations("common.subThemes");
  const tSearch = useTranslations("explore.searchBar");
  const tTax = useTranslations("taxonomy");
  const tSearchRow = useTranslations("explore.searchRow");
  const tCreatorWords = useTranslations("creator");
  const taxonName = useTaxonName();
  // A row's "See all" (CLAUDE.md "Explore nur aus Reihen"): the results page under the row's name.
  const tShelves = useTranslations("explore.shelves");
  const shelfTitle = (id: string) => (id === "all" ? tShelves("allHousesIdeas") : tShelves.has(id as "creators") ? tShelves(id as "creators") : id);
  const activeChips: { key: string; label: string; patch: Partial<ExploreFilters> }[] = [
    ...(filters.place ? [{ key: "place", label: placeById(filters.place)?.name.split(",")[0] ?? filters.place, patch: { place: null } }] : []),
    ...(filters.month ? [{ key: "month", label: monthName(filters.month, true), patch: { month: null } }] : []),
    // The search panel's months (CLAUDE.md "Such-Panel als Morph"): one chip for all of them.
    ...(filters.months.length > 0 ? [{ key: "months", label: filters.months.map((m) => monthName(m, "bare")).join(", "), patch: { months: [] as string[] } }] : []),
    ...filters.vibes.map((vibe) => ({ key: `vibe-${vibe}`, label: format.vibe(vibe), patch: { vibes: filters.vibes.filter((v) => v !== vibe), sub: null } })),
    // The people chips show themselves in the bar – only the activities as mini chips.
    ...filters.taxa.filter((k) => !isPeople(k)).map((k) => ({ key: `taxon-${k}`, label: taxonName(k), patch: { taxa: filters.taxa.filter((x) => x !== k) } })),
    ...(filters.houseVibe ? [{ key: "house-vibe", label: tTax(`vibes.${filters.houseVibe}`), patch: { houseVibe: null } }] : []),
    ...filters.filming.map((k) => ({ key: `film-${k}`, label: tSearchRow("chipFilming", { value: tCreatorWords(`filming.${k}.name`) }), patch: { filming: filters.filming.filter((x) => x !== k) } })),
    ...(filters.sub ? [{ key: "sub", label: tSubTheme(filters.sub as "running"), patch: { sub: null } }] : []),
    ...filters.lengths.map((length) => ({ key: `len-${length}`, label: length === "weekend" ? tf("shortTrips") : tf(`lengthOptions.${length}`), patch: { lengths: filters.lengths.filter((l) => l !== length) } })),
    ...filters.crewSizes.map((size) => ({ key: `crew-${size}`, label: `${tf("crewSize")} ${size.replace("-", "–")}`, patch: { crewSizes: filters.crewSizes.filter((c) => c !== size) } })),
    ...(filters.budget ? [{ key: "budget", label: `${tf("price")} ${filters.budget.min}–${filters.budget.max}`, patch: { budget: null } }] : []),
    ...(filters.spots ? [{ key: "spots", label: `${tf("spots")} ${tf("spotsOptions.atLeast", { count: filters.spots })}`, patch: { spots: null } }] : []),
    ...(filters.who ? [{ key: "who", label: tf(`whoOptions.${filters.who}`), patch: { who: null } }] : []),
    ...(filters.age ? [{ key: "age", label: `${tf("age")} ${tf(`ageOptions.${filters.age}`)}`, patch: { age: null } }] : []),
    ...(filters.accommodation ? [{ key: "stay", label: tf(`accommodationOptions.${filters.accommodation}`), patch: { accommodation: null } }] : []),
    ...(filters.hostExperience ? [{ key: "xp", label: `${tf("hostExperience")} · ${tf(`hostExperienceOptions.${filters.hostExperience}`)}`, patch: { hostExperience: null } }] : []),
    ...filters.languages.map((language) => ({ key: `lang-${language}`, label: format.language(language), patch: { languages: filters.languages.filter((l) => l !== language) } })),
    ...(filters.verifiedOnly ? [{ key: "verified", label: tf("verifiedChip"), patch: { verifiedOnly: false } }] : []),
    ...filters.lifestyles.map((l) => ({ key: `life-${l}`, label: tModel(`lifestyles.${l}.name`), patch: { lifestyles: filters.lifestyles.filter((x) => x !== l) } })),
    ...(filters.hostOffers ? [{ key: "offers", label: tf("hostOffersChip"), patch: { hostOffers: false } }] : []),
    ...(filters.soon ? [{ key: "soon", label: tSearch("detail.startingSoon"), patch: { soon: null } }] : []),
    ...(filters.depth ? [{ key: "depth", label: `${tf("depth")} · ${tf(`depthOptions.${filters.depth}`)}`, patch: { depth: null } }] : []),
    ...(filters.friendsInside ? [{ key: "friends", label: tSearch("detail.friendsInside"), patch: { friendsInside: false } }] : []),
    ...(filters.contentOnly ? [{ key: "content", label: tSearch("detail.contentHouses"), patch: { contentOnly: false } }] : []),
    ...filters.houseTypes.map((k) => ({ key: `type-${k}`, label: tSearch(`detail.${k}`), patch: { houseTypes: filters.houseTypes.filter((x) => x !== k) } })),
    ...filters.regions.map((r) => ({ key: `region-${r}`, label: r, patch: { regions: filters.regions.filter((x) => x !== r) } })),
    ...(filters.when ? [{ key: "when", label: filters.when.from === filters.when.to ? monthName(filters.when.from, true) : tSearch("detail.monthRange", { from: monthName(filters.when.from, true), to: monthName(filters.when.to, true) }), patch: { when: null } }] : []),
    ...filters.durations.map((d) => ({ key: `dur-${d}`, label: tSearch(`detail.dur.${d}`), patch: { durations: filters.durations.filter((x) => x !== d) } })),
    ...filters.work.map((w) => ({ key: `work-${w}`, label: tSearch(`detail.work.${w}`), patch: { work: filters.work.filter((x) => x !== w) } })),
    ...filters.free.map((f) => ({ key: `free-${f}`, label: tSearch(`detail.free.${f}`), patch: { free: filters.free.filter((x) => x !== f) } })),
    ...(filters.text ? [{ key: "q", label: tSearch("textChip", { text: filters.text }), patch: { text: null } }] : []),
    ...(filters.shelf ? [{ key: "shelf", label: shelfTitle(filters.shelf), patch: { shelf: null } }] : []),
    ...(filters.host ? [{ key: "host", label: findUser(store, filters.host)?.name.split(" ")[0] ?? filters.host, patch: { host: null } }] : []),
  ];
  // The search's picks stand as chips in the header's field (CLAUDE.md "Explore – Houses | Places"); the results' head shows only the rest.
  const isSearchChip = (key: string) => ["place", "month", "sub", "q", "host", "len-week", "len-month"].includes(key) || key.startsWith("vibe-");
  const detailChips = activeChips.filter((c) => !isSearchChip(c.key));
  // The results head (CLAUDE.md "Ergebnis-Titel ohne Doppelung"): the title names the choice – one filter: its name ("Short Trips", a theme,
  // a place); several: "{N} houses" –, beside it grey "{N} houses · {M} countries"; the number never twice (with "{N} houses" as the title
  // only the countries). Unfiltered "Open Houses": the number only from EXPLORE_COUNTS.showTotalCountMin, else only "{M} countries" (and that
  // only from showCountriesMin). Filtered views and the "See all" pages always show the number.
  const countriesLabel = tc("countries", { count: countryCount });
  const bothCounts = t("summary", { houses: resultLabel, countries: countriesLabel });
  const selectionTitle = activeChips.length === 1 ? activeChips[0].label : resultLabel;
  const headTitle = searchView ? selectionTitle : collection ? tCollections(`${collection.id}.title`) : scope && "title" in scope ? scope.title : t("title");
  const headSummary =
    searchView || scoped
      ? searchView && selectionTitle === resultLabel
        ? countriesLabel
        : bothCounts
      : results.length >= EXPLORE_COUNTS.showTotalCountMin
        ? bothCounts
        : countryCount >= EXPLORE_COUNTS.showCountriesMin
          ? countriesLabel
          : undefined;
  // Browsing Explore (CLAUDE.md "Rhythmus aus Raster und Reihen"): Spotlight → signed in "Your people are going" → a block of 2 rows → "Just
  // opened" → a block → "Short trips" → a block → the further rows in the same pattern. The grid laid out in advance (lib/highlight.ts):
  // blocks of full rows (a wide card – a real last spot, 3+ columns, at most one per 8 – counts as two cells), a House from the row right
  // before a block waits for a later one, and while more pages are to come a last half row stays out (it comes with the next page).
  const chunk = EXPLORE_RHYTHM.rowsPerBlock * (cols || 4);
  const interleave = browsing && feed.items.length > chunk && !few;
  const isWide = (stay: Stay) => cols >= HIGHLIGHT_MIN_COLS && canPay(phase) && !stay.isExample && openSpots(stay) === 1;
  const peopleIds = useMemo(() => new Set<string>(), []);
  // Ideas (Suggested Houses and Places mixed): plain blocks of single cells, no wide cards.
  const chunks: GridItem[][] = ideasMix
    ? (() => {
        const items: GridItem[] = feed.items.map((e) => (e.kind === "stay" ? { stay: e.stay, wide: false } : { place: e.place }));
        if (!interleave) return [items];
        const out: GridItem[][] = [];
        for (let i = 0; i < items.length; i += chunk) out.push(items.slice(i, i + chunk));
        return out;
      })()
    : browsing && !few && cols > 0
      ? feedLayout(cards, cols, interleave ? EXPLORE_RHYTHM.rowsPerBlock : Number.POSITIVE_INFINITY, isWide, {
          // Block 0 follows "Your people are going", block i the row bands[i − 1].
          avoid: (block) => {
            const band = bands[block - 1];
            return block === 0 ? peopleIds : band?.kind === "collection" ? new Set(band.shelf.stays.map((s) => s.id)) : band?.kind === "curated" ? new Set(band.stays.map((s) => s.id)) : undefined;
          },
          fullRowsOnly: feed.hasMore,
        })
      : [cards.map((stay) => ({ stay, wide: false }))];
  // The list's end (the header's tab closes here): the sentinel, the skeletons while a batch loads, "Retry", "You've seen all".
  const gridEnd = () => (
    <>
      <div ref={gridEndRef} aria-hidden className="h-0" />
      <FeedEnd sentinelRef={feed.sentinelRef} loading={feed.loading} error={feed.error} hasMore={feed.hasMore} houses={few ? 0 : ordered.length} onRetry={() => void feed.loadMore()} className={EXPLORE_SPACING.showMore} />
      {results.length > 0 && !few && <NotifyLine draft={draft} className={EXPLORE_SPACING.showMore} />}
    </>
  );
  const openOfVibe = (vibe: Vibe) => listed.filter((s) => s.vibe === vibe && s.acceptingRequests).length;
  const preLaunch = !scoped && isPreLaunch(store.stays);

  // Explore itself (not a city / vibe / collection page, not before the launch): the quick search lives in the header's bar.
  // Explore and every "See all" page (/collections/…, CLAUDE.md "Aufräumen – ein Design") – the full middle; not the city / vibe landing pages.
  const quickSearch = !headless && !preLaunch;
  // Before the launch: no Spotlight, no grid. The slogan and the same search, ending where an empty result ends.
  // Explore › Places (CLAUDE.md "Places für Nutzer"): only Place cards – the feed below stays Houses only.
  if (placesView) return <PlacesView />;
  if (preLaunch) return <ExplorePrelaunch />;

  const Wrap = headless ? Fragment : Container;
  // The one search (CLAUDE.md "Suche nur in Explore"): the bar over the cards, the active filters as removable chips under it.
  const barChips = activeChips.length > 0 ? <ActiveFilterChips chips={activeChips} label={tf("sectionActive")} removeLabel={(label) => tf("remove", { label })} clearLabel={tf("clearAll")} onRemove={(chip) => update(chip.patch)} onClear={clearFilters} /> : undefined;
  const filterRow = !scoped && !headless ? <ExploreFilterRow filters={filters} update={update} chips={barChips} /> : null;
  return (
    <div className="explore-root" onClickCapture={rememberFeed}>
      {/* The search panel under the logo pill (CLAUDE.md "Suche in der Logo-Pille"): one, opened by the pill, ⌘K / "/" and the phones' line. */}
      {filterRow && <ExploreSearchPanel filters={filters} update={update} count={countBoth} stays={listed} />}
      {/* The header's search (CLAUDE.md "Explore – Houses | Places"): Houses | Places · the field · ⚙ in the bar from 744px; the round 🔍
          and the full-screen search on phones. No second bar, no search or filter buttons in the page. */}
      {quickSearch && <ExploreTools view="houses" state={searchState} onApply={applySearch} count={countFor} />}
      {/* The filter row (CLAUDE.md "Explore – Filterleiste"): under the greeting, over the Spotlight (from 744px inside it, on phones above
          it). Without a Spotlight (a quick filter or a search is on) it stays on top, so it can be switched off again. Explore itself only. */}
      {filterRow && !showSpotlight && !carouselMode && (searchView ? <Container className="pt-2 md:hidden"><ExploreFilterRow filters={filters} update={update} people={false} /></Container> : <Container className="pt-2">{filterRow}</Container>)}
      {/* Carousel below lg, bento block from lg up – each hides itself at the other size. */}
      {/* Browsing (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben"): the chips and the greeting, then ONE carousel of normal cards,
          then "All Houses" with its inserts (ExploreShelves) – no big Spotlight. Before the launch the launch hero below stays. */}
      {carouselMode && (
        <>
          {/* Phones: the small greeting stays on top (the band's light corner is too narrow there); from 744px it stands right over the
              Spotlight band (CLAUDE.md "Explore – Bänder mit Reiter"), the people chips beside "All Houses". */}
          {filterRow && <Container className="explore-width pt-2 md:hidden">{filterRow}</Container>}
          {barChips && <Container className="explore-width hidden pt-4 md:block">{barChips}</Container>}
        </>
      )}
      {showSpotlight && !carouselMode && (
        <>
          {/* Below lg the carousel is another component; the title for visitors goes above it here. */}
          {/* Before the launch and in the beta: the launch hero ("Opening May 2027", "Find your people.", the waitlist and the founding host). */}
          {launchHero && <LaunchIntro launch={launchHero} className="md:hidden" />}
          {/* Phones (CLAUDE.md "Explore-Kopf – Kapseln über der ersten Reihe"): the small greeting on top, then the chips (sideways), then the cards. */}
          {filterRow && <Container className="pt-2 md:hidden">{filterRow}</Container>}
          <SpotlightHero stays={spotlightStays} />
          {/* From 744px (CLAUDE.md "Explore-Kopf aufgeräumt"): the people chips beside the headline; under it only the active filters' chips. */}
          <SpotlightCoverflow
            stays={spotlightStays}
            countOf={openOfVibe}
            onPickVibe={(vibe) => update({ vibes: vibe ? [vibe as Vibe] : [] })}
            launchHero={launchHero}
            toolbar={filterRow && (launchHero || barChips) ? <ExploreFilterRow filters={filters} update={update} chips={barChips} people={Boolean(launchHero)} /> : undefined}
          />
        </>
      )}

      {/* Explore's rhythm (browsing): Spotlight → band "Just opened" → "Open Houses" (two rows) → band "Short trips" → two rows → band "Your people
          are going" → the rest and "Show 24 more". Bands: full width, a soft tint (.band), the same card size as the grid. Searching: only the
          count, the active filters as chips and the grid. All spacing: EXPLORE_SPACING. */}
      {shelvesMode ? (
        <ExploreShelves
          forYou={carouselMode ? spotlightStays : []}
          real={base.filter((s) => !s.isExample)}
          ideas={ideas}
          chips={peopleChips}
        />
      ) : (
      <Wrap>
        <div data-explore-blocks>
          {/* "All" (CLAUDE.md "Explore – Places neu platziert"): "Places waiting for a crew" right after the Spotlight, before the endless feed –
              at most 10, "See all →" opens Ideas. Ideas mixes the Places into the feed; Open shows none. */}
          {/* Groups and people belong to "Find my people" (CLAUDE.md "Houses aufräumen"): the intent strip ("Groups forming now", "People going
              your way") lives on /people now – /houses keeps Houses only. */}
          <FullBleedSection inner={headless ? undefined : "explore-width"} padding={cn(showSpotlight ? EXPLORE_SPACING.underHero : searchView ? "pt-4" : EXPLORE_SPACING.scopedTop, interleave ? "pb-0" : EXPLORE_SPACING.feedEnd)}>
            {!headless && (
              <>
                {/* The page's one H1 (Explore is the home page; a /collections page is titled by its collection). Right on its baseline the
                    sort. Searching on Explore: the count is the title, the active filters follow as chips. */}
                {/* THE results head (explore/ActiveFilters ResultsHead): title + grey summary + sort; the active filters; one line of
                    description ("See all" pages: the collection's line). */}
                <div ref={headRef} data-results-head>
                  {/* "Saved" on (CLAUDE.md "Inhalte umziehen"): one line over the head – "Saved Houses · {n}" and "Show all". */}
                  {filters.savedOnly && (
                    <p data-saved-hint className="mb-3 flex flex-wrap items-baseline gap-x-3 text-body text-muted">
                      <span className="font-semibold text-ink">{t("savedHint", { count: results.length })}</span>
                      <button type="button" onClick={() => update({ savedOnly: false })} className="font-semibold text-ink underline-offset-4 hover:underline">
                        {t("savedShowAll")}
                      </button>
                    </p>
                  )}
                  {/* Unfiltered Explore (CLAUDE.md "Startseite-Raster ohne Zahlen und Sortierung"): the title alone, small and calm – no count, no
                      sort menu, the order is "For you". Results and "See all" pages: title, "N houses · M countries" and the sort. */}
                  {searchView ? (
                    <SearchResultsHead
                      title={filters.shelf ? shelfTitle(filters.shelf) : undefined}
                      place={draft.place}
                      count={results.length}
                      ideas={ideaResults.length}
                      month={filters.months[0] ?? filters.month}
                      vibes={filters.vibes}
                      sort={
                        <SortCapsule variant="tertiary" label={t(`sortOptions.${filters.sort}`)}>
                          <SortList options={sortOptions} value={filters.sort} onChange={(sort) => update({ sort })} />
                        </SortCapsule>
                      }
                      chips={activeChips.length > 0 ? <ActiveFilterChips chips={activeChips} label={tf("sectionActive")} removeLabel={(label) => tf("remove", { label })} clearLabel={tf("clearAll")} onRemove={(chip) => update(chip.patch)} onClear={clearFilters} /> : undefined}
                    />
                  ) : (
                  <ResultsHead
                    title={headTitle}
                    calm={!searchView && !scoped}
                    summary={searchView || scoped ? headSummary : undefined}
                    description={collection && !searchView ? tCollections(`${collection.id}.subline`) : undefined}
                    sort={
                      searchView || scoped ? (
                        <SortCapsule variant="tertiary" label={t(`sortOptions.${filters.sort}`)}>
                          <SortList options={sortOptions} value={filters.sort} onChange={(sort) => update({ sort })} />
                        </SortCapsule>
                      ) : undefined
                    }
                    chips={!filterRow && detailChips.length > 0 ? <ActiveFilterChips chips={detailChips} label={tf("sectionActive")} removeLabel={(label) => tf("remove", { label })} clearLabel={tf("clearAll")} onRemove={(chip) => update(chip.patch)} onClear={clearFilters} /> : undefined}
                  />
                  )}
                </div>
              </>
            )}
            {/* Where a filter change scrolls to: the grid's start right under the tab. */}
            {/* Searching: the results keep at least a window's height, so the glide to the head never runs out of page and nothing jumps
                when the cards change (CLAUDE.md "Filtern ohne Springen"). */}
            <div ref={resultsRef} data-explore-results className={cn(!headless && (searchView ? "mt-4" : EXPLORE_SPACING.headContent), searchView && "min-h-[calc(100svh-var(--header-total)-160px)]")}>
              <div ref={setColumnProbe} aria-hidden className={cn(EXPLORE_GRID, "h-0")} />
              {intentSearch ? (
                // Houses with a place or a month (CLAUDE.md "Suche = Intent auf /houses"): Open Houses · Groups forming · People going your
                // way, "Save this trip"; all empty: "No one yet – be the first." with the Open-your-own capsule under it.
                <IntentResults
                  only="houses"
                  place={draft.place}
                  month={draft.month}
                  vibes={filters.vibes}
                  empty={<NothingFits draft={draft} />}
                  houses={
                    mixed.length === 0 ? null : (
                      <>
                        <FeedGrid items={chunks[0] ?? []} fresh={feed.fresh} onOpenIdea={setOpenIdea} />
                        {few && <NearbyShelf draft={draft} stays={base} results={results} />}
                        {gridEnd()}
                      </>
                    )
                  }
                />
              ) : mixed.length === 0 ? (
                // Nothing: open this House, or save the search – and what's closest.
                // Before the launch and in the beta: "Be the first here" (the waitlist, host here) instead of "No House here yet".
                // Houses itself (CLAUDE.md "Header-Kapseln nur auf Houses/Places"): "Nothing fits? Open your own House." + the capsule.
                !scoped ? <NothingFits draft={draft} /> : showsExamples(phase) ? <BeFirstHere draft={draft} onClear={filtered ? clearFilters : undefined} /> : <NoHouseYet draft={draft} stays={base} title={searched ? undefined : t("noResults.title")} onClear={filtered ? clearFilters : undefined} />
              ) : (
                <>
                  <FeedGrid items={chunks[0] ?? []} fresh={feed.fresh} onOpenIdea={setOpenIdea} />
                  {/* Fewer than a row: a shelf "Nearby" follows (Houses only – no action tiles in the grid). */}
                  {few && <NearbyShelf draft={draft} stays={base} results={results} />}
                </>
              )}
              {!interleave && !intentSearch && gridEnd()}
            </div>
          </FullBleedSection>
          {/* The rhythm: a band, then the next cards – as long as there are cards (and after "Show 24 more" too); the list's end last. */}
          {interleave &&
            chunks.slice(1).map((part, i) => (
              <Fragment key={part[0] ? ("place" in part[0] ? `place:${part[0].place.id}` : part[0].stay.id) : i}>
                {bands[i] && <BandRow band={bands[i]} />}
                <FullBleedSection inner="explore-width" padding={cn(bands[i] ? "pt-0" : "pt-6", i === chunks.length - 2 && EXPLORE_SPACING.feedEnd)}>
                  <FeedGrid items={part} fresh={feed.fresh} onOpenIdea={setOpenIdea} />
                  {i === chunks.length - 2 && gridEnd()}
                </FullBleedSection>
              </Fragment>
            ))}
        </div>
      </Wrap>
      )}
      <IdeaPanel idea={openIdea} onClose={() => setOpenIdea(null)} />
    </div>
  );
}

/**
 * The list's grid. Browsing with 3+ columns (`highlight`): each block shows its most urgent House two columns wide in its first row (lib/highlight:
 * one spot left › starts within 7 days › just opened), with the reason as a capsule – on the left in even blocks, on the right in odd ones;
 * the rest flows around it, no holes (grid-auto-flow: dense).
 */
/**
 * Glides to the results' head (CLAUDE.md "Filtern ohne Springen"), after `delay` ms. The page's height can still change while it glides (the
 * Spotlight and the bands go, the cards come): once the glide has ended it aligns the head once more – it always lands just under the header.
 * Returns the cleanup.
 */
function glideToHead(headRef: RefObject<HTMLElement | null>, delay: number): () => void {
  let timer = 0;
  let start = 0;
  const again = () => {
    window.removeEventListener("scrollend", again);
    window.clearTimeout(timer);
    scrollUnderHeader(headRef.current);
  };
  start = window.setTimeout(() => {
    requestAnimationFrame(() => {
      scrollUnderHeader(headRef.current);
      window.addEventListener("scrollend", again, { once: true });
      timer = window.setTimeout(again, 900);
    });
  }, delay);
  return () => {
    window.clearTimeout(start);
    window.clearTimeout(timer);
    window.removeEventListener("scrollend", again);
  };
}

/**
 * The feed's grid. Regel: Im Explore-Feed nur Houses, keine eingestreuten Aktionskarten (CLAUDE.md "Explore-Feed nur Houses") – no "Open your
 * own House", no "Open a House here", no "Tell hosts where you'd go" between the cards; those live outside the feed (the empty result, the
 * header's "Open a House").
 */
function FeedGrid({ items, fresh, onOpenIdea }: { items: readonly GridItem[]; /** The batch that came last: it fades in */ fresh?: ReadonlySet<string>; /** An idea's card opens the idea panel */ onOpenIdea?: (idea: Stay) => void }) {
  const store = useStore();
  // Laid out in advance (lib/highlight.ts feedLayout): a wide card spans two columns where it stands – never in the last one, no gaps. In the
  // Ideas view a Place takes one cell with its own card (places/PlaceCard).
  // No photo twice in the list (CLAUDE.md "Suche – Ergebnisseite"): a cover already shown takes the House's next own photo, else one from its
  // place's image collection (lib/data/houseImages) – rotated, never the same picture side by side.
  const covers = useMemo(() => {
    const used = new Set<string>();
    const out = new Map<string, string[]>();
    for (const item of items) {
      if ("place" in item) continue;
      const own = housePhotos(item.stay, findUser(store, item.stay.hostId));
      const pick = [...coverChoicesOf(item.stay).map((c) => c.src), ...own].find((p) => !used.has(p)) ?? houseImagesFor(item.stay.location.area ?? item.stay.location.city, 12).map((i) => i.src).find((p) => !used.has(p)) ?? own[0];
      if (!pick) continue;
      used.add(pick);
      if (pick !== own[0]) out.set(item.stay.id, [pick, ...own.filter((p) => p !== pick)]);
    }
    return out;
  }, [items, store]);
  return (
    <div className={EXPLORE_GRID}>
      {items.map((item) =>
        "place" in item ? (
          <PlaceCard key={`place:${item.place.id}`} place={item.place} className={cn(fresh?.has(`place:${item.place.id}`) && "animate-page-in")} />
        ) : (
          <Fragment key={item.stay.id}>
            {item.stay.isExample ? (
              <HouseCard stay={item.stay} photos={covers.get(item.stay.id)} onOpen={onOpenIdea ? () => onOpenIdea(item.stay) : undefined} className={cn(fresh?.has(item.stay.id) && "animate-page-in")} />
            ) : (
              <HouseCard stay={item.stay} host={findUser(store, item.stay.hostId)} crew={getCrew(store, item.stay)} photos={covers.get(item.stay.id)} wide={item.wide} className={cn(item.wide && "col-span-2", fresh?.has(item.stay.id) && "animate-page-in")} />
            )}
          </Fragment>
        ),
      )}
    </div>
  );
}

/**
 * The results page's head (CLAUDE.md "Suche – Ergebnisseite"): one line – ← (back to Explore without filters), the title (the place, else
 * "Results") and "N Houses"; right in the same line the sort ("For you") and "♡ Save search". Under it the active filters as chips + "Clear
 * all". No countries (one place is one country – and the count is the title's job).
 */
function SearchResultsHead({ title, place, count, ideas = 0, month, vibes, sort, chips }: { /** Instead of the place / "Results": a row's name ("See all") */ title?: string; place: ReturnType<typeof placeById>; count: number; /** The ideas among the results ("N Houses · M ideas") */ ideas?: number; month: string | null; vibes: readonly Vibe[]; sort: ReactNode; chips?: ReactNode }) {
  const t = useTranslations("explore.resultsPage");
  const { save, saved } = useSaveTrip(place, month, vibes);
  return (
    <div data-search-results-head>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" aria-label={t("back")} data-no-tooltip className="press grid size-10 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-ink/5">
            <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
          </Link>
          <h1 className="min-w-0 truncate text-section text-ink">{title ?? (place ? place.name.split(",")[0] : t("title"))}</h1>
          <p className="shrink-0 text-body text-muted">{ideas > 0 ? t("countBoth", { count, ideas }) : t("count", { count })}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {sort}
          <button type="button" data-save-search aria-pressed={saved} onClick={save} disabled={saved} className="press inline-flex h-10 items-center gap-2 rounded-full border border-(--line) px-4 text-nav font-semibold text-ink transition-colors hover:bg-ink/5 disabled:opacity-100">
            <Heart aria-hidden className={cn("size-4", saved && "fill-current text-ink")} strokeWidth={2} />
            {saved ? t("saved") : t("saveSearch")}
          </button>
        </div>
      </div>
      {chips && <div className="mt-3">{chips}</div>}
    </div>
  );
}

/** Houses with no match: one calm line and the light capsule with the orange plus – Open a House with the search's place, month and theme. */
function NothingFits({ draft }: { draft: Parameters<typeof createHrefOf>[0] }) {
  const t = useTranslations("explore.searchBar");
  const entry = useOpenHouseEntry();
  return (
    <div className="flex flex-col items-center gap-5 py-16 text-center">
      <h2 className="text-h2 text-ink">{t("nothingFits")}</h2>
      <Link href={entry.allowed ? createHrefOf(draft) : entry.href} data-preview-action className={openHouseCapsule}>
        <span aria-hidden className={cn(headerActionPlus, "size-7")}>
          <Plus strokeWidth={2.5} />
        </span>
        <span className="text-(--text)!">{entry.allowed ? t("openYourOwn") : entry.label}</span>
      </Link>
    </div>
  );
}

/** How far back a slow host's House moves in the default order: as if it started this many days later. */
const SLOW_HOST_SHIFT_DAYS = 7;

/**
 * The chosen order: soonest start, lowest price per person (≈ EUR, Houses without a price last) or just opened. "Soonest" is the default (the
 * recommended order): a host who answers under 70 % of requests counts as starting a week later there, a House at the depth that fits the
 * viewer a few days earlier (`shiftDays`) – higher or lower, never hidden.
 */
function compareBy(sort: SortKey, a: Stay, b: Stay, shiftDays?: (s: Stay) => number, scoreOf?: (s: Stay) => number): number {
  // "For you" (the default): the higher score first (lib/ranking.ts – never Simpulo's fee or revenue); ties: the sooner start.
  if (sort === "forYou" && scoreOf) return scoreOf(b) - scoreOf(a) || a.startDate.localeCompare(b.startDate);
  if (sort === "soonest" || sort === "forYou") {
    const start = (s: Stay) => Date.parse(s.startDate) + (shiftDays?.(s) ?? 0) * 86_400_000;
    return start(a) - start(b) || a.startDate.localeCompare(b.startDate);
  }
  // Without `createdAt` (a Suggested House) last.
  if (sort === "newest") return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  const price = (s: Stay) => eurRange(s)?.min ?? Number.POSITIVE_INFINITY;
  return price(a) - price(b) || a.startDate.localeCompare(b.startDate);
}

/** One band of Explore's rhythm: a collection's shelf or "Your people are going". */
type Band = { key: string; kind: "people" } | { key: string; kind: "collection"; shelf: Shelf } | { key: string; kind: "curated"; row: CuratedRow; stays: Stay[] };

function BandRow({ band }: { band: Band }) {
  // Every row but "Your people are going" in a light tile (CLAUDE.md "Rhythmus aus Raster und Reihen").
  return <RowTile>{band.kind === "people" ? <PeopleGoingRow /> : band.kind === "curated" ? <CuratedRowView row={band.row} stays={band.stays} /> : <CollectionRow collection={band.shelf.collection} stays={band.shelf.stays} />}</RowTile>;
}

/** A view's search text against a House: its title, short name, place, theme, host and its months ("mar", "march"). */
function matchesText(s: Stay, text: string, vibeLabel: string, hostName: string | undefined): boolean {
  const month = (iso: string, style: "short" | "long") => new Intl.DateTimeFormat("en", { month: style, timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
  const hay = [s.title, s.shortName, s.city, s.region, s.location?.city, s.location?.area, s.location?.country, vibeLabel, hostName, month(s.startDate, "short"), month(s.startDate, "long"), month(s.endDate, "long")]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return text.split(/\s+/).every((word) => hay.includes(word));
}

