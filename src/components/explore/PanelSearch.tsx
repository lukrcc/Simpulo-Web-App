"use client";

// The search panel's field (CLAUDE.md "Such-Panel – Fokus, Vorschläge"), from 744px in the Houses panel:
// ① empty – three short rows of capsules: Recent (the last 3 applied searches, mock, kept in this browser), Popular now (the top 5 places
//   with their Houses) and Starting soon (Houses starting in the next 14 days – sets that filter);
// ② typing – live suggestions grouped Houses · Places (Simpulo Places) · Cities · Themes · Hosts (3 each + "See all" for Houses and Places, empty groups hidden); ↑/↓ choose, Enter takes, Esc clears
//   the field first (a second Esc closes the panel); a place or theme sets the filter (the panel's draft), a host or House opens its page;
// ③ nothing found – "No Houses in {term} yet." with "Open a House in {place}" and "Find my people for {place}" (the place prefilled); every
//   such search is logged once (search_no_results, mock – for the admin later).
import { startHref } from "@/lib/startSuggested";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchState } from "@/components/explore/ExploreSearch";
import { usePlatformPhase } from "@/config/platform";
import { useFormat } from "@/i18n/format";
import { normalizePlace } from "@/lib/admin/places";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { foldPlace } from "@/lib/data/destinationTypes";
import { placeByName } from "@/lib/data/places";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { regionOfStay, type ExploreFilters } from "@/lib/exploreFilters";
import { useProfileModal } from "@/components/profile/ProfileModal";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { findUser, useStore } from "@/lib/store";
import { themeOptionsOf } from "@/lib/themeOptions";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";

const CHIP =
  "inline-flex h-10 items-center gap-2 rounded-full bg-(--search-chip) px-4 text-nav font-medium text-ink transition-colors duration-150 hover:bg-(--search-chip-hover) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

/** How many suggestions per group, how many popular places, how far ahead "Starting soon" looks. */
const PER_GROUP = 3;
const POPULAR = 5;
const SOON_DAYS = 14;

// ── Recent searches (mock: this browser only, never in production – config/storage.ts) ─────────────────────────────────────────────
const RECENT_KEY = "simpulo:mock:recent-searches:v1";
const RECENT_MAX = 3;
export interface RecentSearch {
  label: string;
  ex: ExploreFilters;
}
export function readRecent(): RecentSearch[] {
  if (!USES_MOCK_DATA) return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentSearch[]).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
/** Remembers an applied search (the panel's "Show n houses") – the newest first, the same label once. */
export function rememberSearch(entry: RecentSearch) {
  if (!USES_MOCK_DATA || !entry.label) return;
  try {
    const next = [entry, ...readRecent().filter((r) => r.label !== entry.label)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // storage off – nothing remembered
  }
}

/** A short label of a search: up to three of its places, themes and lifestyles, else the number of filters. */
export function useSearchLabel(): (e: ExploreFilters) => string {
  const t = useTranslations("explore.searchBar.detail");
  const tModel = useTranslations("house.model");
  const format = useFormat();
  return (e) => {
    const parts = [...e.regions, ...e.vibes.map((v) => format.vibe(v)), ...e.lifestyles.map((l) => tModel(`lifestyles.${l}.name`))];
    if (e.soon) parts.push(t("startingSoon"));
    if (parts.length > 0) return parts.slice(0, 3).join(" · ") + (parts.length > 3 ? ` +${parts.length - 3}` : "");
    const n = [e.when, e.budget, e.durations.length, e.houseTypes.length, e.free.length, e.work.length, e.languages.length].filter(Boolean).length;
    return n > 0 ? t("recentFilters", { count: n }) : "";
  };
}

type Hit = { key: string; label: string; run: () => void };

export function PanelSearch({ draft, setDraft, children, popular: showPopular = true }: { draft: SearchState; setDraft: (s: SearchState) => void; /** The panel's sections – between the hits and the small Recent / Starting soon rows (CLAUDE.md "Search-Panel und Filter-Pop-up") */ children?: React.ReactNode; /** The "Popular now" row (off when the panel's Where shows the cities) */ popular?: boolean }) {
  const t = useTranslations("explore.searchBar.detail");
  const tModel = useTranslations("house.model");
  const format = useFormat();
  const store = useStore();
  const phase = usePlatformPhase();
  const router = useRouter();
  const { openProfile } = useProfileModal();
  const now = useNow();
  const hydrated = useHydrated();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const houses = useMemo(() => getVisibleHouses(store.stays, phase), [store.stays, phase]);
  const e = draft.ex;
  const set = (p: Partial<ExploreFilters>) => setDraft({ ...draft, ex: { ...draft.ex, ...p } });

  // The cursor in the field at once (no scroll – the page behind is locked anyway).
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);

  // ① Empty
  const recent = useMemo(() => (hydrated ? readRecent() : []), [hydrated]);
  const popular = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of houses) counts.set(regionOfStay(h), (counts.get(regionOfStay(h)) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, POPULAR);
  }, [houses]);
  const soon = useMemo(() => {
    if (now === null) return null;
    const from = new Date(now).toISOString().slice(0, 10);
    const to = new Date(now + SOON_DAYS * 86_400_000).toISOString().slice(0, 10);
    return { from, to, count: houses.filter((h) => h.startDate && h.startDate >= from && h.startDate <= to).length };
  }, [houses, now]);

  // ② Typing
  const text = foldPlace(q.trim().toLowerCase());
  const groups = useMemo(() => {
    if (!text) return [];
    const has = (label: string) => foldPlace(label.toLowerCase()).includes(text);
    const places: Hit[] = [...new Set(houses.map(regionOfStay))]
      .filter(has)
      .slice(0, PER_GROUP)
      .map((c) => ({ key: `place-${c}`, label: c, run: () => (set({ regions: e.regions.includes(c) ? e.regions : [...e.regions, c] }), setQ("")) }));
    const themes: Hit[] = themeOptionsOf(houses)
      .map((o) => ({ o, label: o.lifestyle ? tModel(`lifestyles.${o.lifestyle}.name`) : format.vibe(o.vibe!) }))
      .filter(({ label }) => has(label))
      .slice(0, PER_GROUP)
      .map(({ o, label }) => ({
        key: `theme-${o.id}`,
        label,
        run: () => (set({ lifestyles: o.lifestyle && !e.lifestyles.includes(o.lifestyle) ? [...e.lifestyles, o.lifestyle] : e.lifestyles, vibes: o.vibe && !e.vibes.includes(o.vibe) ? [...e.vibes, o.vibe] : e.vibes, sub: null }), setQ("")),
      }));
    const hosts: Hit[] = [...new Set(houses.map((h) => h.hostId))]
      .map((id) => findUser(store, id))
      .filter((u): u is NonNullable<typeof u> => !!u && has(u.name))
      .slice(0, PER_GROUP)
      .map((u) => ({ key: `host-${u.id}`, label: u.name.split(" ")[0], run: () => openProfile(u.id) }));
    const spots: Hit[] = publicPlaces(store.places)
      .filter((p) => [p.name, p.listing?.location.city, p.listing?.location.area].some((v) => v && has(v)))
      .slice(0, PER_GROUP)
      .map((p) => ({ key: `spot-${p.id}`, label: `${p.name} · ${p.listing?.location.city ?? p.address.city}`, run: () => router.push(`/places/${p.id}`) }));
    const found: Hit[] = houses
      .filter((h) => has(h.title))
      .slice(0, PER_GROUP)
      .map((h) => ({ key: `house-${h.id}`, label: h.title, run: () => router.push(h.isExample ? startHref(h) : `/house/${h.slug}`) }));
    // Houses first, then Places (CLAUDE.md "Places im Produkt"): at most 3 each, each with "See all"; then cities, themes, hosts.
    const groups: { key: string; title: string; hits: Hit[]; seeAll?: string }[] = [
      { key: "houses", title: t("groupHouses"), hits: found, seeAll: `/houses?q=${encodeURIComponent(q.trim())}` },
      { key: "spots", title: t("groupSimpuloPlaces"), hits: spots, seeAll: "/places" },
      { key: "places", title: t("groupPlaces"), hits: places },
      { key: "themes", title: t("groupThemes"), hits: themes },
      { key: "hosts", title: t("groupHosts"), hits: hosts },
    ];
    return groups.filter((g) => g.hits.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, houses, e, store]);
  const flat = groups.flatMap((g) => g.hits);
  const none = text !== "" && flat.length === 0;

  // ③ Nothing found: logged once per term, once the term has stood for a moment.
  const logged = useRef(new Set<string>());
  useEffect(() => {
    if (!none) return;
    const term = normalizePlace(q.trim());
    if (!term || logged.current.has(term)) return;
    const id = window.setTimeout(() => {
      logged.current.add(term);
      store.track("search_no_results", { query: term });
    }, 800);
    return () => window.clearTimeout(id);
  }, [none, q, store]);
  const term = q.trim();
  const named = placeByName(term);
  const openHref = named ? `/create?place=${encodeURIComponent(named.id)}` : `/create?city=${encodeURIComponent(term)}`;
  const goHref = named ? `/go?place=${encodeURIComponent(named.id)}` : "/go";

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">{t("searchLabel")}</span>
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" strokeWidth={2} />
        <input
          ref={inputRef}
          type="search"
          value={q}
          role="combobox"
          aria-expanded={flat.length > 0}
          aria-controls="panel-search-hits"
          aria-activedescendant={flat[active] ? `hit-${flat[active].key}` : undefined}
          onChange={(ev) => (setQ(ev.target.value), setActive(0))}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowDown" && flat.length) {
              ev.preventDefault();
              setActive((i) => (i + 1) % flat.length);
            } else if (ev.key === "ArrowUp" && flat.length) {
              ev.preventDefault();
              setActive((i) => (i - 1 + flat.length) % flat.length);
            } else if (ev.key === "Enter" && flat[active]) {
              ev.preventDefault();
              flat[active].run();
            } else if (ev.key === "Escape" && q) {
              // The first Esc clears the field; the panel closes on the next one.
              ev.preventDefault();
              ev.stopPropagation();
              ev.nativeEvent.stopImmediatePropagation();
              setQ("");
            }
          }}
          placeholder={t("searchPlaceholderAll")}
          className="h-12 w-full rounded-full bg-(--search-chip) pl-12 pr-5 text-body-lg text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-(--focus-ring) [&::-webkit-search-cancel-button]:hidden"
        />
      </label>

      {flat.length > 0 && (
        <div id="panel-search-hits" role="listbox" aria-label={t("searchLabel")} className="grid grid-cols-2 gap-x-8 gap-y-3 md:grid-cols-5">
          {groups.map((g) => (
            <div key={g.key} className="flex min-w-0 flex-col gap-1">
              <span className="text-small font-semibold text-muted">{g.title}</span>
              {g.hits.map((h) => {
                const i = flat.indexOf(h);
                return (
                  <button
                    key={h.key}
                    id={`hit-${h.key}`}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={h.run}
                    className={cn("truncate rounded-full px-3 py-1.5 text-left text-body text-ink", i === active && "bg-(--search-chip)")}
                  >
                    {h.label}
                  </button>
                );
              })}
              {g.seeAll && (
                <button type="button" onClick={() => router.push(g.seeAll!)} className="w-fit rounded-full px-3 py-1 text-left text-small font-semibold text-muted transition-colors hover:text-ink">
                  {t("seeAll")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {none && (
        <div className="flex flex-col gap-3">
          <p className="text-body text-ink">{t("noneIn", { term })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => router.push(openHref)} className={CHIP}>
              {t("openIn", { place: named?.name.split(",")[0] ?? term })}
            </button>
            <button type="button" onClick={() => router.push(goHref)} className={CHIP}>
              {t("findPeopleFor", { place: named?.name.split(",")[0] ?? term })}
            </button>
          </div>
        </div>
      )}
      {children}
      {text === "" && (
        <div className="flex flex-col gap-2">
          {recent.length > 0 && (
            <Row title={t("recent")}>
              {recent.map((r) => (
                <button key={r.label} type="button" onClick={() => setDraft({ ...draft, ex: r.ex })} className={CHIP}>
                  {r.label}
                </button>
              ))}
            </Row>
          )}
          {showPopular && popular.length > 0 && (
            <Row title={t("popularNow")}>
              {popular.map(([city, count]) => (
                <button key={city} type="button" data-on={e.regions.includes(city) || undefined} onClick={() => set({ regions: e.regions.includes(city) ? e.regions.filter((r) => r !== city) : [...e.regions, city] })} className={cn(CHIP, "data-on:bg-(--chip-on-bg) data-on:shadow-[inset_0_0_0_1.5px_var(--text)] data-on:text-(--chip-on-text)")}>
                  {city}
                  <span className="text-muted">{count}</span>
                </button>
              ))}
            </Row>
          )}
          {soon && soon.count > 0 && (
            <Row title={t("startingSoon")}>
              <button type="button" data-on={e.soon !== null || undefined} onClick={() => set({ soon: e.soon ? null : { from: soon.from, to: soon.to } })} className={cn(CHIP, "data-on:bg-(--chip-on-bg) data-on:shadow-[inset_0_0_0_1.5px_var(--text)] data-on:text-(--chip-on-text)")}>
                {t("startingSoonCount", { count: soon.count, days: SOON_DAYS })}
              </button>
            </Row>
          )}
        </div>
      )}

    </div>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="w-28 shrink-0 text-small font-semibold text-muted">{title}</span>
      <div className="flex min-w-0 flex-wrap gap-2">{children}</div>
    </div>
  );
}
