"use client";

// /go – Find my people (CLAUDE.md "Find my people – Ablauf und Ergebnis"): the same frame as Start a House (FlowShell "steps": the heading top
// left at a fixed place, the content in the middle, Back · Next bottom centre over the orange progress bar, nothing scrolls, Enter = Next).
// One question a screen: [your saved searches] · Where? (up to 3 places or "Open to anywhere") · When? (months or "I'm flexible") · How long? ·
// Themes (up to 3) · Vibe (own thing · balanced · together). A single choice moves on by itself after ~300ms. Bottom left the live count
// ("214 people match", narrowed only once a step has an answer; 0 → "Be the first"). Then the result on the same page – the faces fly together
// (~800ms): A Houses fit · B no House, but people want the same · C nobody (on the list). Every search reaching its result is saved by itself.
import { Bell, Check, Globe, Link2, Mail, MapPin, Search, Smartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setFlowBack, useStepHistory } from "@/lib/flowSteps";
import { MatchFaces } from "@/components/explore/MatchFaces";
import { FlowShell } from "@/components/flow/FlowShell";
import { ChoiceCard } from "@/components/create/NewFlowSteps";
import { FOUND_MS, FoundTogether, SearchingPulse } from "@/components/find/FindAnimations";
import { useMonthName } from "@/components/explore/SearchFields";
import { Img } from "@/components/ui/Img";
import { getPlaceImage } from "@/lib/data/placeImage";
import { priceForMember } from "@/lib/pricing";
import { useFormatMoney } from "@/lib/formatMoney";
import { convert } from "@/lib/currency";
import { stayNights } from "@/lib/fees";
import { HouseCard } from "@/components/HouseCard";
import { Button } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { askIntoOnce } from "@/lib/intoPrompt";
import { CREW_MIX, type CrewMix } from "@/lib/crewProfile";
import { GROUP_PROPOSAL_MIN_OTHERS, MAX_ACTIVE_SEARCHES, SEARCH_MAX_DAYS, HISTOGRAM_MIN_POINTS, FIND_COUNTER_MIN, MATCHING_ANIMATION_MS, GO_CREATOR_STEPS, GO_DURATIONS, GO_HIDDEN_STEPS, GO_MAX_PLACES, GO_STEPS, type GoDurationKey } from "@/config/go";
import { InterestsStep, PeopleStep } from "@/components/creator/TaxonomySteps";
import { legacyVibesOf, migrateThemes, taxonomyOf, type ActivityKey, type PeopleKey } from "@/lib/data/taxonomy";
import { CreatorFilmingStep } from "@/components/creator/CreatorSteps";
import type { CreatorInfo, Filming } from "@/lib/creator";
import { usePlatformPhase } from "@/config/platform";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { copyText } from "@/lib/clipboard";
import { MOCK_SEEKERS } from "@/lib/data/seekers";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { ALL_PLACES, placeById } from "@/lib/data/places";
import { useDevSetting } from "@/lib/devSettings";
import { almostFits, matchedHouses, matchedSeekers, matchingHouses, matchingSeekers, resultOf, type AlmostMiss, type FindResult } from "@/lib/findMatch";
import { useSearchStates } from "@/lib/searchLifecycle";
import { Shelf } from "@/components/ui/Shelf";
import { ProfileOriginProvider, type ProfileOrigin } from "@/components/profile/ProfileModal";
import { deleteFindSearch, isLiveSearch, newFindSearchId, saveFindSearch, searchExpiry, useFindSearches, type FindSearch } from "@/lib/findSearches";
import { IDEAS } from "@/lib/data/ideas";
import type { Stay } from "@/lib/types";
import { IdeasRow } from "@/components/explore/IdeasRows";
import { stayInPlace } from "@/lib/savedSearches";
import { SimpuloQR } from "@/components/SimpuloQR";
import { appQrLink } from "@/lib/links";
import { NATIVE_APP_URLS } from "@/config/app-links";
import { useHasApp } from "@/lib/install";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { autoStartMatches, formingHouseOf } from "@/lib/autoStart";
import { Sheet } from "@/components/ui/Sheet";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { QrCode } from "lucide-react";
import { countMatching } from "@/lib/intents/crowd";
import { useIntentState } from "@/lib/intents/store";
import type { IntentWhere } from "@/lib/intents/types";
import { getCrew, useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import { YourPeopleRow } from "@/components/you/YouPeople";
import { SharePrompt } from "@/components/share/SharePrompt";
import { HUB_LOCATIONS } from "@/config/hubs";
import { useShareCards } from "@/components/share/shareCards";
import { cn, openSpots } from "@/lib/utils";
import { BudgetField, LanguagesField, WomenOnlyField, WorkHoursField } from "@/components/find/PreferenceFields";
import { browserTimeZone, SHORT_STAY_WEEKS, type MonthlyBudget, type Sport, type WorkHours } from "@/lib/findPrefs";

type Step = (typeof GO_STEPS)[number];
type HouseVibe = "own" | "balanced" | "together";
interface PlacePick {
  placeId: string;
  label: string;
  type: IntentWhere["type"];
}

/** Single choices move on by themselves (where only with "Open to anywhere"). */
const AUTO_MS = 300;

/** Cards opened from the result are a match (CLAUDE.md "Profil-Popup: Aktionen nach Kontext"). */
const FIND_ORIGIN: ProfileOrigin = { context: { kind: "findPeople" } };

export function GoSomewhere() {
  const t = useTranslations("explore.go");
  const tf = useTranslations("explore.go.find");
  const fm = useFormatMoney();
  const tHouseVibe = useTranslations("create.newFlow");
  const tCrew = useTranslations("crewMix");
  const store = useStore();
  const now = useNow();
  const hydrated = useHydrated();
  const platformPhase = usePlatformPhase();
  const showToast = useToast();
  const monthName = useMonthName();
  const params = useSearchParams();
  const { intents } = useIntentState();
  const dataMode = useDevSetting("dataMode");
  const forced = useDevSetting("findResult");
  const me = store.currentUserId;
  const saved = useFindSearches(me);
  // The searches as a lasting state (CLAUDE.md "Find my people – Suche als Zustand"): status and "N new" from the one hook.
  const states = useSearchStates(now === null ? null : new Date(now).toISOString().slice(0, 10));
  const launch = USES_MOCK_DATA && dataMode === "launch";
  const seekers = useMemo(() => (launch ? [] : MOCK_SEEKERS), [launch]);

  // The answers – null: not answered (yet). Prefilled from the URL (the search capsule's summary opens /go with them).
  const [places, setPlaces] = useState<PlacePick[] | null>(() => {
    const p = placeById(params.get("place"));
    return p ? [{ placeId: p.id, label: p.name.split(",")[0], type: p.id.includes(":") ? "region" : "city" }] : null;
  });
  const [months, setMonths] = useState<string[] | null>(() => {
    const m = params.get("month");
    return m && /^\d{4}-\d{2}$/.test(m) ? [m] : null;
  });
  const [duration, setDuration] = useState<GoDurationKey | null>(() => GO_DURATIONS.find((x) => x.length === params.get("len"))?.key ?? null);
  // The three layers (CLAUDE.md "Themes in drei Ebenen"): who · what · how. An old ?vibe= link is migrated.
  const [peopleSel, setPeopleSel] = useState<PeopleKey[]>(() => migrateThemes(params.get("vibe")?.split(",") ?? []).people);
  const [acts, setActs] = useState<ActivityKey[]>(() => migrateThemes(params.get("vibe")?.split(",") ?? []).activities);
  /** The old themes beside them (the crowd count, Explore's link) */
  const themes = legacyVibesOf(peopleSel, acts);
  const [houseVibe, setHouseVibe] = useState<HouseVibe | null>(null);
  const [crewMix, setCrewMix] = useState<CrewMix | null>(null);
  // Only with the theme Creator (CLAUDE.md "Creator-Unterschritte"): what you make, your size, filming in the House.
  const [creator, setCreator] = useState<CreatorInfo | null>(null);
  const [filming, setFilming] = useState<Filming | null>(null);
  const isCreator = peopleSel.includes("creators");
  // CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only": the monthly budget (null = flexible), languages (English preselected),
  // women only (only for a profile that says woman), Remote workers' work hours, Active's sports.
  const [budget, setBudget] = useState<MonthlyBudget | null>(null);
  const [languages, setLanguages] = useState<string[]>(["English"]);
  const [womenOnly, setWomenOnly] = useState(false);
  const [workHours, setWorkHours] = useState<WorkHours[]>([]);
  // Older searches' sports are kept (not asked any more – they count as tags in the matching).
  const [sports, setSports] = useState<Sport[]>([]);
  // "What are you into?" – the tags (CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt").
  const [into, setInto] = useState<string[]>([]);
  const isRemote = peopleSel.includes("remote");
  const isWoman = store.users.find((u) => u.id === store.currentUserId)?.gender === "woman";
  const [timeZone, setTimeZone] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => setTimeZone(browserTimeZone()));
    return () => cancelAnimationFrame(id);
  }, []);
  /** Your people picked – taking Creators off clears the creator answers. */
  const pickPeople = (next: PeopleKey[]) => {
    setPeopleSel(next);
    // "Open to all" is exclusive and goes on by itself (CLAUDE.md "Find my people – 8 Kategorien").
    if (next.length === 1 && next[0] === "open") autoNext("people");
    if (!next.includes("creators")) {
      setCreator(null);
      setFilming(null);
    }
    if (!next.includes("active")) setSports([]);
    if (!next.includes("remote")) setWorkHours([]);
  };
  // This run's search (its id from the start – a saved one opened takes its own).
  const [searchId, setSearchId] = useState<string>(() => newFindSearchId());
  // null until the first move: with saved searches (after the mount – they live in this browser) the flow starts at them, else at Where.
  const [picked, setStep] = useState<Step | null>(null);
  // No search yet: straight to step 1 – no page in between.
  // Always step 1 (CLAUDE.md "Find my people – direkter Einstieg"): the searches live in the You tab (Searching), not here.
  const step: Step = picked ?? "people";
  // Before the result (CLAUDE.md "Find my people – Suche und Gefunden"): the search (~2s radar), then – Dev menu, for later – the "found"
  // moment; with "reduce motion" only a short fade.
  const [phase, setPhase] = useState<"search" | "found" | "fade" | null>(null);
  // The "found" moment (FoundTogether) stays for later – no Dev switch any more (CLAUDE.md "Dev-Menü entschlackt").
  const foundDemo = false;
  const [query, setQuery] = useState("");
  const autoRef = useRef<number | undefined>(undefined);
  const gatherRef = useRef<number | undefined>(undefined);

  const monthsList = useMemo(
    () =>
      now === null
        ? []
        : Array.from({ length: 12 }, (_, i) => {
            const d = new Date(now);
            return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1)).toISOString().slice(0, 7);
          }),
    [now],
  );
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const dur = GO_DURATIONS.find((d) => d.key === duration);
  const part = { location: { placeIds: (places ?? []).map((p) => p.placeId), labels: (places ?? []).map((p) => p.label) }, months: months ?? [], themes, people: peopleSel, activities: acts, vibe: houseVibe ?? undefined, crewMix: crewMix ?? undefined, creator: isCreator ? (creator ?? undefined) : undefined, filming: isCreator ? (filming ?? undefined) : undefined, durationStep: dur?.step ?? null, budget: budget ?? undefined, languages, womenOnly, workHours, sports, interests: into };
  const myGender = store.users.find((u) => u.id === me)?.gender ?? null;
  const genderOf = (id: string) => store.users.find((u) => u.id === id)?.gender ?? null;

  // The live count: everyone who wants what's answered so far – the saved plans, the mock crowd and the seekers (one each, never oneself).
  const match = useMemo(() => {
    if (!hydrated) return null;
    const users = new Set<string>();
    const wheres: (IntentWhere | null)[] = places?.length ? places.map((p) => ({ type: p.type, label: p.label })) : [places ? { type: "open", label: "" } : null];
    for (const where of wheres) {
      countMatching({ where, months, weeks: dur ? { ...dur.weeks } : null, vibes: themes }, intents, me, launch).userIds.forEach((id) => users.add(id));
    }
    matchingSeekers(seekers, part, me).forEach((k) => users.add(k.userId));
    return { count: users.size, userIds: [...users] };
  }, [hydrated, places, months, dur, themes, intents, me, launch, seekers]); // eslint-disable-line react-hooks/exhaustive-deps

  // The result: the Houses and the seekers that fit (or what the Dev menu forces).
  const houseMatches = useMemo(() => (today ? matchedHouses(getVisibleHouses(store.stays, platformPhase), part, today, myGender) : []), [store.stays, platformPhase, today, places, months, peopleSel, acts, houseVibe, crewMix, creator, filming, duration, budget, languages, womenOnly, workHours, sports, into, myGender]);
  const houses = useMemo(() => houseMatches.map((m) => m.item), [houseMatches]);
  // The reasons under each suggestion (CLAUDE.md "Matching-Logik zentral"): 1–2 short lines from the one matching function.
  const reasonsOf = new Map(houseMatches.map((m) => [m.item.id, m.match.reasons.slice(0, 2)])); // eslint-disable-line react-hooks/exhaustive-deps
  const peopleMatches = useMemo(() => matchedSeekers(seekers, part, me, genderOf, myGender), [seekers, places, months, peopleSel, acts, houseVibe, crewMix, creator, filming, duration, budget, languages, womenOnly, workHours, sports, into, me, myGender]);
  const people = useMemo(() => peopleMatches.map((m) => m.item), [peopleMatches]);
  // "Not for me": this search's hidden Houses (kept on the search).
  const current = saved.find((x) => x.id === searchId);
  const hidden = useMemo(() => new Set(current?.hiddenHouseIds ?? []), [current?.hiddenHouseIds]);
  const fitHouses = houses.filter((h) => !hidden.has(h.id));
  const result: FindResult = forced !== "auto" ? forced : resultOf(fitHouses.length, people.length);
  const shownHouses = result === "a" ? (fitHouses.length ? fitHouses : matchingHouses(getVisibleHouses(store.stays, platformPhase), { location: { placeIds: [], labels: [] }, months: [], themes: [], people: [], activities: [] }, today).slice(0, 3)) : [];
  const shownPeople = people.length ? people : result === "b" ? seekers.filter((k) => k.userId !== me).slice(0, 3) : [];
  // The budget's histogram: every open House's all-in price a person a month (priceForMember, in EUR, a stay's total brought to 30 nights).
  const budgetPrices = useMemo(
    () =>
      today
        ? getVisibleHouses(store.stays, platformPhase)
            .filter((st) => !st.isExample && st.status === "published" && st.startDate > today)
            .flatMap((st) => {
              const p = monthlyEur(st);
              return p === null ? [] : [p];
            })
        : [],
    [store.stays, platformPhase, today],
  );
  // "Almost a fit" (no-match screen): open Houses that miss exactly one hard criterion – from the one matching function (lib/findMatch).
  const almost = useMemo(
    () => (step === "result" && today ? almostFits(getVisibleHouses(store.stays, platformPhase), part, today, myGender, monthlyEur).filter((x) => !hidden.has(x.item.id)).slice(0, 12) : []),
    [step, store.stays, platformPhase, today, places, months, peopleSel, acts, houseVibe, crewMix, creator, filming, duration, budget, languages, womenOnly, workHours, sports, into, myGender, hidden], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // "Ideas to start": the ideas in the search's places and/or of its categories (both, if any fit both; else either).
  const ideasToStart = useMemo(() => {
    const active = IDEAS.filter((i) => (i as { active?: boolean }).active !== false);
    const wanted = (places ?? []).flatMap((p) => placeById(p.placeId) ?? []);
    const inPlace = wanted.length ? active.filter((i) => wanted.some((p) => stayInPlace(i, p))) : [];
    const cats = peopleSel.filter((k) => k !== "open");
    const ofCat = cats.length ? active.filter((i) => taxonomyOf(i).people.some((k) => (cats as string[]).includes(k))) : [];
    const both = inPlace.filter((i) => ofCat.includes(i));
    return both.length ? both : [...inPlace, ...ofCat.filter((i) => !inPlace.includes(i))];
  }, [places, peopleSel]);
  const resultRef = useRef(result);
  useEffect(() => {
    resultRef.current = result;
  });

  // Steps: start only with saved searches; each its own address – the browser's back goes step by step.
  const order: Step[] = GO_STEPS.filter((s) => s !== "start" && !GO_HIDDEN_STEPS.includes(s) && (isCreator || !(GO_CREATOR_STEPS as readonly string[]).includes(s)));
  const index = order.indexOf(step);
  const stepBack = useStepHistory(step, (raw) => {
    if ((GO_STEPS as readonly string[]).includes(raw)) setStep(raw as Step);
  });
  const go = (next: Step) => {
    window.clearTimeout(autoRef.current);
    setStep(next);
    window.clearTimeout(gatherRef.current);
    if (next !== "result") return setPhase(null);
    // The search animation always plays (CLAUDE.md "Find people – Kein-Treffer-Screen + gespeicherte Suche") – without a House it ends on a
    // positive line ("No House yet – N people want this too" / "You're the first").
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase(reduce ? "fade" : "search");
    gatherRef.current = window.setTimeout(
      () => {
        if (reduce || !foundDemo) return setPhase(null);
        setPhase("found");
        gatherRef.current = window.setTimeout(() => setPhase(null), FOUND_MS);
      },
      reduce ? 250 : MATCHING_ANIMATION_MS,
    );
  };
  const back = () => {
    const prev = order[index - 1];
    if (prev) stepBack(prev);
  };
  const backRef = useRef(back);
  useEffect(() => {
    backRef.current = back;
  });
  const goBack = useCallback(() => backRef.current(), []);
  const canBack = index > 0;
  useEffect(() => setFlowBack(canBack ? goBack : null), [canBack, goBack]);
  useEffect(() => () => setFlowBack(null), []);
  // A single choice: on after ~300ms.
  useEffect(
    () => () => {
      window.clearTimeout(autoRef.current);
      window.clearTimeout(gatherRef.current);
    },
    [],
  );
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });
  const autoNext = (from: Step) => {
    window.clearTimeout(autoRef.current);
    const to = order[order.indexOf(from) + 1];
    autoRef.current = window.setTimeout(() => goRef.current(to), AUTO_MS);
  };

  // Reaching the result saves the search (one per run; opened again, the same one) and marks what's there as seen.
  const total = houses.length + people.length;

  // Where? (optional): what's typed, from lib/data's places – the ones that start with it first.
  // Picked ones stay in the list with a check (a tap takes them off).
  const placeHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ALL_PLACES.filter((p) => !p.id.startsWith("world:") && p.name.toLowerCase().includes(q))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
      .slice(0, 6);
  }, [query]);
  // Without typing (CLAUDE.md "Find my people – Ort-Schritt", "Marketing-Fahrplan › Grundsätze"): the hub places first (config/hubs.ts
  // HUB_LOCATIONS – early searches overlap), then the cities with the most Houses; 7 in all.
  const popularPlaces = useMemo(() => {
    const byName = (name: string) => ALL_PLACES.find((p) => !p.id.startsWith("world:") && p.name.split(",")[0].trim().toLowerCase() === name.toLowerCase());
    const hubs = HUB_LOCATIONS.flatMap((h) => byName(h) ?? []);
    const counts = new Map<string, number>();
    for (const st of getVisibleHouses(store.stays, platformPhase)) counts.set(st.location.city, (counts.get(st.location.city) ?? 0) + 1);
    const rest = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([city]) => byName(city) ?? [])
      .filter((p) => !hubs.some((h) => h.id === p.id));
    return [...hubs, ...rest].slice(0, 7);
  }, [store.stays, platformPhase]);
  const [placeActive, setPlaceActive] = useState(0);
  const togglePlace = (p: (typeof ALL_PLACES)[number]) => {
    const now = places ?? [];
    if (now.some((x) => x.placeId === p.id)) return setPlaces(now.filter((x) => x.placeId !== p.id));
    if (now.length >= GO_MAX_PLACES) return;
    setPlaces([...now, { placeId: p.id, label: p.name.split(",")[0], type: p.id.includes(":") ? "region" : "city" }]);
    setQuery("");
    setPlaceActive(0);
  };
  const pickAnywhere = () => {
    setPlaces([]);
    setQuery("");
    autoNext("where");
  };

  // The search's faces: the matching people first (no countdown from everyone – no total is shown).
  const searchFaces = useMemo(() => {
    const ids = [...people.map((k) => k.userId), ...(match?.userIds ?? [])];
    const found = [...new Set(ids)].flatMap((id) => store.users.find((u) => u.id === id && u.photos[0]) ?? []);
    return (found.length >= 4 ? found : [...found, ...store.users.filter((u) => u.photos[0] && u.id !== me)]).slice(0, 8);
  }, [people, match, store.users, me]);
  // The "found" moment's House (a demo for now): the first that fits, else the first open one.
  const foundStay = shownHouses[0] ?? (today ? getVisibleHouses(store.stays, platformPhase).find((st) => !st.isExample && st.status === "published" && st.startDate > today && openSpots(st) > 0) : undefined);
  // Duplicates (CLAUDE.md "Find my people – direkter Einstieg"): an active search (searching or paused) with the same answers is not saved
  // again – the result says "You're already looking for this" with a link to it in the You tab.
  const sameAnswers = (x: FindSearch) =>
    JSON.stringify([[...x.location.placeIds].sort(), [...x.months].sort(), x.durationStep, [...(x.people ?? [])].sort(), [...(x.activities ?? [])].sort(), x.vibe]) ===
    JSON.stringify([[...part.location.placeIds].sort(), [...(months ?? [])].sort(), dur?.step ?? null, [...peopleSel].sort(), [...acts].sort(), houseVibe ?? "balanced"]);
  const dupOf = step === "result" ? (states.find((x) => x.search.id !== searchId && (x.status === "searching" || x.status === "paused") && sameAnswers(x.search))?.search ?? null) : null;
  // At most MAX_ACTIVE_SEARCHES live searches (lib/findSearches enforces it for every caller). A new one beyond: BEFORE saving, the sheet
  // "Pause one to start this one" with the live ones to tap.
  const liveOthers = states.filter((x) => x.search.id !== searchId && x.status === "searching");
  // Derived, not stored: this search isn't saved yet and the others already fill the limit.
  const overLimit = step === "result" && !dupOf && !saved.some((x) => x.id === searchId) && liveOthers.length >= MAX_ACTIVE_SEARCHES;
  const [limitDismissed, setLimitDismissed] = useState(false);
  const [livePanel, setLivePanel] = useState(false);
  const [autoStart, setAutoStart] = useState(true);
  const saveSearch = (opts?: { autoStart?: boolean }) => {
    if (now === null) return;
    const id = searchId;
    const at = new Date(now).toISOString();
    const prev = saved.find((s) => s.id === id);
    const next: FindSearch = {
      // Its life: kept – an expired or found one edited searches again; "N new" starts from what's here now.
      status: prev?.status === "paused" ? "paused" : "searching",
      hiddenHouseIds: prev?.hiddenHouseIds ?? [],
      seenHouseIds: houses.map((h) => h.id),
      id,
      ownerId: me,
      createdAt: prev?.createdAt ?? at,
      updatedAt: at,
      location: part.location,
      datesMode: "flexible",
      months: months ?? [],
      durationStep: dur?.step ?? null,
      themes,
      people: peopleSel,
      activities: acts,
      vibe: houseVibe ?? "balanced",
      ...(crewMix && { crewMix }),
      ...(isCreator && creator && { creator, filming: filming ?? "none" }),
      ...(budget && { budget }),
      languages,
      ...(isWoman && womenOnly && { womenOnly: true }),
      ...(isRemote && workHours.length > 0 && { workHours, timeZone }),
      ...(sports.length > 0 && { sports }),
      ...(into.length > 0 && { interests: into }),
      seenCount: total,
      notify: prev?.notify ?? { email: true, push: false },
      // Its end: the latest wanted month, at most SEARCH_MAX_DAYS from when it was first saved.
      expiresAt: searchExpiry(months ?? [], prev?.createdAt ?? at, SEARCH_MAX_DAYS),
      autoStart: opts?.autoStart ?? prev?.autoStart ?? autoStart,
    };
    const live = saveFindSearch(next);
    // The event "a search was saved" (CLAUDE.md "Find people – Auto-Start"): with auto-start on and enough compatible searches that have it
    // on too, a "Forming" House is made – private, the earliest search hosts. Never by polling; later a Cloud Function on the new document.
    if (live && next.autoStart !== false && me && today) {
      const hits = autoStartMatches(next, seekers, me);
      if (hits.length) {
        const { stay, memberIds } = formingHouseOf(next, hits, me, today);
        store.autoStartHouse(stay, memberIds);
      }
    }
  };
  useEffect(() => {
    if (step !== "result" || now === null || dupOf) return;
    if (overLimit) return;
    saveSearch();
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The limit sheet: pause one live search, then this one goes live. Closing it keeps this one, paused. */
  const pauseAndSave = (other: FindSearch) => {
    saveFindSearch({ ...other, status: "paused" });
    setLimitDismissed(true);
    saveSearch();
  };
  const dismissLimit = () => {
    setLimitDismissed(true);
    saveSearch();
  };


  // Find people's result: "What are you into?" once (CLAUDE.md "Interessen, Skills, Crew-Art") – after the search animation.
  useEffect(() => {
    if (step !== "result" || phase !== null) return;
    const id = window.setTimeout(askIntoOnce, 1200);
    return () => window.clearTimeout(id);
  }, [step, phase]);

  /** A saved search back into the answers – straight to its result (or, `edit`, to step 1 with everything filled in). */
  const openSearch = (s: FindSearch, edit = false) => {
    setPlaces(s.location.placeIds.map((id, i) => ({ placeId: id, label: s.location.labels[i] ?? id, type: id.includes(":") ? "region" : "city" })));
    if (s.location.placeIds.length === 0) setPlaces([]);
    setMonths(s.months);
    setDuration(GO_DURATIONS.find((d) => d.step === s.durationStep)?.key ?? null);
    {
      const tx = taxonomyOf(s);
      setPeopleSel(tx.people);
      setActs(tx.activities);
    }
    setCreator(s.creator ?? null);
    setFilming(s.filming ?? null);
    setHouseVibe(s.vibe);
    setCrewMix(s.crewMix ?? null);
    setBudget(s.budget ?? null);
    setLanguages(s.languages ?? ["English"]);
    setWomenOnly(Boolean(s.womenOnly));
    setWorkHours(s.workHours ?? []);
    setSports(s.sports ?? []);
    setInto(s.interests ?? []);
    setSearchId(s.id);
    go(edit ? "people" : "result");
  };
  // From Needs you ("2 new Houses for Bali · Feb"): /go?search=<id> opens that search's result – once, after the mount.
  const openedParam = useRef(false);
  useEffect(() => {
    const id = params.get("search");
    if (openedParam.current || !id) return;
    const s = saved.find((x) => x.id === id);
    if (!s) return;
    const frame = requestAnimationFrame(() => {
      openedParam.current = true;
      openSearch(s, params.get("edit") === "1");
    });
    return () => cancelAnimationFrame(frame);
  });
  /** "Not for me": the House leaves this search (Undo in the toast). */
  const notForMe = (stay: { id: string }) => {
    const s = saved.find((x) => x.id === searchId);
    if (!s) return;
    const before = s.hiddenHouseIds ?? [];
    saveFindSearch({ ...s, hiddenHouseIds: [...before, stay.id] });
    showToast(tf("hidden"), "done", undefined, { placement: "bottom", ms: 5000, action: { label: tf("undo"), onClick: () => saveFindSearch({ ...s, hiddenHouseIds: before }) } });
  };
  /** "+ Another search": Find people again from step 1, this search's answers as the start (changeable) – it ends as a search of its own
   *  (a new id; the duplicate check still applies). */
  const anotherSearch = () => {
    setSearchId(newFindSearchId());
    go("people");
  };
  // What a step needs before Next (the single choices have no Next – it keeps its room).
  // budget and details are optional – Next always (details says "Skip" until something is set).
  const valid = step === "where" ? (places?.length ?? 0) > 0 : step === "when" ? months !== null : step === "long" ? duration !== null : step === "people" ? peopleSel.length > 0 : step === "creatorFilming" ? filming !== null : step === "vibe" ? true : step === "crewMix" ? crewMix !== null : true;
  // The vibe is optional (CLAUDE.md "Karten radikal vereinfacht"): Next stays, "Skip" without a pick.
  const autoStep = step === "long" || (step === "vibe" && houseVibe !== null) || step === "crewMix" || step === "creatorFilming" || step === "start" || step === "result";
  const next = () => {
    if (!valid || step === "result" || step === "start") return;
    go(order[index + 1]);
  };
  // Enter = Next (not from a field or a link).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey) return;
      const target = e.target as HTMLElement;
      // The place search: Enter goes on once its field is empty (typing, it's for the search).
      const field = target.closest?.("input") as HTMLInputElement | null;
      if (field && !(field.type === "search" && !field.value.trim())) return;
      if (target.closest?.("[role=dialog], textarea, a")) return;
      if (target.closest?.("button") && !target.closest("button[aria-pressed], button[role=radio]")) return;
      e.preventDefault();
      next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const createHref = (() => {
    const q = new URLSearchParams();
    if (places?.[0]) q.set("place", places[0].placeId);
    if (months?.length) q.set("month", [...months].sort()[0]);
    if (peopleSel.length) q.set("people", peopleSel.join(","));
    if (acts.length) q.set("acts", acts.join(","));
    if (dur) q.set("dur", dur.step);
    if (houseVibe) q.set("hv", houseVibe);
    if (crewMix) q.set("mix", crewMix);
    if (shownPeople.length && result === "b") q.set("invite", shownPeople.map((k) => k.userId).join(","));
    q.set("entry", "findPeople");
    return `/create?${q.toString()}`;
  })();

  // The heading and its line as one compact block right over the choices (CLAUDE.md "Find people – Flow überarbeitet": less white).
  const head = step === "result" ? null : (
    <div key={step} data-find-head className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
      <h1 className="text-h1 text-ink">{tf(`steps.${step}.title`)}</h1>
      {tf(`steps.${step}.sub`) && <p className="mx-auto mt-2 max-w-[60ch] text-body text-muted">{tf(`steps.${step}.sub`)}</p>}
    </div>
  );

  // Never a total of everyone searching (CLAUDE.md "Explore-Kopf aufgeräumt ohne Kapseln"): a number only once an answer narrows it.
  const narrowed = (places?.length ?? 0) > 0 || (months?.length ?? 0) > 0 || themes.length > 0 || peopleSel.length > 0 || acts.length > 0 || dur !== undefined;
  const counter =
    // Only from 10 matches, centred over Next; below that nothing – its room stays, nothing jumps.
    step === "result" || step === "start" ? null : match === null || match.count < FIND_COUNTER_MIN || !narrowed ? (
      <span aria-hidden className="block h-6" />
    ) : (
      <MatchFaces count={match.count} userIds={match.userIds} ring="var(--bg)" label={(n) => t("matches", { count: n })} className="min-w-0 text-body font-semibold text-ink" />
    );
  const barSteps: Step[] = order.filter((s) => s !== "start");
  const fill = step === "result" ? 1 : Math.max(0, barSteps.indexOf(step)) / Math.max(1, barSteps.length - 1);

  // The where step's list (CLAUDE.md "Find my people – Ort-Schritt"): typing filters; without text "Anywhere" first, then Popular.
  const placeList = query.trim() ? placeHits : popularPlaces;
  const placeRows = query.trim() ? placeList.length : placeList.length + 1;
  const pickPlaceRow = (i: number) => {
    if (query.trim()) {
      if (placeList[i]) togglePlace(placeList[i]);
    } else if (i === 0) pickAnywhere();
    else if (placeList[i - 1]) togglePlace(placeList[i - 1]);
  };
  const anywhereOn = places !== null && places.length === 0;

  // "When are you free?": the next 12 months grouped by year – the year big over its months.
  const years = [...new Set(monthsList.map((m) => m.slice(0, 4)))];
  const flexibleOn = months !== null && months.length === 0;
  const whereWord = places?.length ? places.map((p) => p.label).join(", ") : tf("anywhereTitle");
  const monthWord = months?.length ? monthName([...months].sort()[0]) : tf("anyMonth");

  // The search animation's lines, from the answers (only what has a number behind it).
  const animLinesRaw: string[] = [];
  animLinesRaw.push(places?.length ? tf("anim.lookingIn", { place: whereWord }) : tf("anim.lookingAnywhere"));
  if (months?.length && match && match.count > 0) animLinesRaw.push(tf("anim.free", { count: match.count, month: monthWord }));
  const sameVibe = houseVibe ? people.filter((k) => k.houseVibe === houseVibe).length : 0;
  if (sameVibe > 0) animLinesRaw.push(tf("anim.vibe", { count: sameVibe }));
  const otherLanguage = languages.find((l) => l !== "English");
  const speakers = otherLanguage && match ? match.userIds.filter((id) => store.users.find((u) => u.id === id)?.languages.includes(otherLanguage)).length : 0;
  if (otherLanguage && speakers > 0) animLinesRaw.push(tf("anim.speak", { count: speakers, language: otherLanguage }));
  if (houses.length > 0) animLinesRaw.push(tf("anim.houses", { count: houses.length }));
  else animLinesRaw.push(people.length > 0 ? tf("anim.noHouseYet", { count: people.length }) : tf("anim.first"));
  const linesKey = animLinesRaw.join("|");
  const animLines = useMemo(() => (linesKey ? linesKey.split("|") : []), [linesKey]);
  const meUser = store.users.find((u) => u.id === me);

  // The group suggestion (CLAUDE.md "Find people – Ergebnis und Budget"): a card like a House card, the first in the row – only when the place
  // OR the month is concrete ("Anywhere" + any month suggests nothing). "Start together" opens Start a House with everyone invited: who says
  // yes first hosts, nothing goes public without it. No reason line under it – that was the first seeker's own reason ("Both founders").
  const showGroup = shownPeople.length > 0 && ((places?.length ?? 0) > 0 || (months?.length ?? 0) > 0);
  const groupCard = showGroup && (
    <div data-looking-too className="explore-slide relative shrink-0">
      <div className="ground-dark flex aspect-4/5 flex-col justify-between rounded-(--card-radius) p-[clamp(16px,6cqw,24px)] text-on-image [container-type:inline-size]">
        <span aria-hidden className="flex -space-x-3">
          {shownPeople.slice(0, 5).map((k) => {
            const u = store.users.find((x) => x.id === k.userId);
            return <PersonPhoto key={k.id} src={u?.photos[0]} alt="" name={u?.name} size={52} className="size-13 rounded-full ring-2 ring-(--ground-dark-bg)" />;
          })}
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-h2 text-on-image">{tf("groupCardTitle", { count: shownPeople.length })}</p>
          <p className="text-body text-on-image/70">
            {whereWord} · {monthWord}
          </p>
          <p className="mt-1 text-small text-on-image/60">{tf("groupSub")}</p>
          <Link href={createHref} data-start-together className="press mt-3 inline-flex h-11 w-fit items-center rounded-full bg-plate px-5 text-body font-semibold text-(--plate-ink)">
            {tf("groupCardCta")}
          </Link>
        </div>
      </div>
    </div>
  );

  // The no-match screen's words: a search in one line ("Canggu · Feb · 1 month · €600–€900 pp"), a near miss's difference.
  // Budgets are kept in EUR – shown in the viewer's one currency (CLAUDE.md "Einheitliche Währung pro Nutzer").
  const eur = (n: number) => fm.money(n, "EUR");
  const summaryOf = (x: FindSearch) => {
    const parts = [x.location.labels.length ? x.location.labels.join(", ") : tf("anywhereTitle"), x.months.length ? [...x.months].sort().map((m) => monthName(m)).join(", ") : tf("anyMonth")];
    const d = GO_DURATIONS.find((g) => g.step === x.durationStep);
    if (d) parts.push(t(`durationTiles.${d.key}.title`));
    if (x.budget) parts.push(x.budget.max ? tf("budgetRange", { min: eur(x.budget.min), max: eur(x.budget.max) }) : tf("budgetFrom", { min: eur(x.budget.min) }));
    return parts.join(" · ");
  };
  const missText = (st: Stay, miss: AlmostMiss) =>
    miss === "month"
      ? tf("almost.month", { have: monthName(st.startDate.slice(0, 7)), want: monthWord })
      : miss === "place"
        ? tf("almost.place", { place: st.location.city })
        : miss === "length"
          ? tf("almost.length", { nights: stayNights(st) })
          : tf("almost.budget", { price: eur(monthlyEur(st) ?? 0) });

  // The result page (CLAUDE.md "Find people – Ergebnis-Seite vereinheitlicht"): ONE layout for both results, left-aligned in Explore's grid,
  // outside the fixed flow frame – a header row, an info bar of 3 equal tiles, then the rows (Fits you / Almost a fit, Ideas to start), each
  // running edge to edge to the window's right edge.
  const liveList = states.filter((x) => x.status === "searching");
  const shareCards = useShareCards();
  const doneHref = `/you?tab=searching&search=${encodeURIComponent(dupOf?.id ?? searchId)}`;
  if (step === "result" && phase === null) {
    const hasHouses = shownHouses.length > 0;
    const rowCards = hasHouses ? shownHouses.length : almost.length;
    const withGroup = Boolean(groupCard) && shownPeople.length >= GROUP_PROPOSAL_MIN_OTHERS;
    const tile = "flex min-h-[9.5rem] flex-col gap-2 rounded-(--card-radius) bg-(--group-bg) p-4";
    return (
      <ProfileOriginProvider origin={FIND_ORIGIN}>
        <div data-go data-find-result className="relative flex animate-[fade-in_200ms_ease-out] flex-col gap-(--section-gap) pb-(--tabbar-safe) pt-[clamp(16px,4dvh,48px)] motion-reduce:animate-none">
          {/* a) The header row: the title by result, a short line; Edit search and Done as normal buttons. */}
          <div className="page-grid flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-h2 text-ink">{hasHouses ? tf("fitTitle", { count: shownHouses.length }) : tf("noYetTitle")}</h1>
              <p className="text-body text-muted">{hasHouses ? tf("fitSub") : tf("noYetSub")}</p>
              {dupOf && (
                <p data-find-duplicate className="text-body text-muted">
                  {tf("duplicate")}{" "}
                  <Link href={doneHref} className="font-semibold text-ink underline underline-offset-4">
                    {tf("duplicateLink")}
                  </Link>
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Button variant="secondary" data-edit-search onClick={() => go("people")}>
                {tf("editSearch")}
              </Button>
              <Button href={doneHref}>{tf("done")}</Button>
            </div>
          </div>
          {current && !dupOf && (
            <div className="page-grid">
              <SharePrompt kind="going" id={current.id} spec={shareCards.going({ placeId: current.location.placeIds[0], place: current.location.labels[0] ?? "", month: [...current.months].sort()[0] })} />
            </div>
          )}
          {/* b) The info bar: 3 compact tiles of one height. */}
          <div className="page-grid grid items-stretch gap-(--card-gap) md:grid-cols-3">
            <div data-live-tile className={tile}>
              <button type="button" onClick={() => setLivePanel(true)} className="flex items-baseline justify-between gap-2 text-left">
                <span className="text-nav font-semibold text-muted">{tf("liveTitle")}</span>
                <span className="text-h3 tabular-nums text-ink">{tf("liveCount", { count: liveList.length, max: MAX_ACTIVE_SEARCHES })}</span>
              </button>
              {current && (
                <p className="flex min-w-0 items-center gap-2 text-small text-muted">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", isLiveSearch(current) ? "bg-success" : "bg-ink/30")} />
                  <span className="truncate">{summaryOf(current)}</span>
                </p>
              )}
              <div data-find-notify className="mt-auto flex items-center justify-between gap-3">
                <span className="text-small text-ink">{tf("autoStart")}</span>
                <Switch
                  on={current ? current.autoStart !== false : autoStart}
                  label={tf("autoStart")}
                  onChange={(on) => {
                    setAutoStart(on);
                    if (current) saveFindSearch({ ...current, autoStart: on });
                  }}
                />
              </div>
              <button type="button" onClick={() => setLivePanel(true)} className="w-fit text-small font-semibold text-ink underline-offset-4 hover:underline">
                {tf("liveOpen")}
              </button>
            </div>
            <NotifyTile search={current} email={meUser?.email} className={tile} />
            <div data-invite-friends className={tile}>
              <span className="text-nav font-semibold text-muted">{tf("inviteFriends")}</span>
              <p className="text-body text-ink">{tf("inviteFriendsSub")}</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-auto w-fit"
                onClick={async () => {
                  await copyText(`${window.location.origin}/go${me ? `?ref=${me}&src=friend` : ""}`);
                  showToast(tf("linkCopied"));
                }}
              >
                <Link2 aria-hidden className="size-4" />
                {tf("copyLink")}
              </Button>
            </div>
          </div>
          {/* c) Row 1: "Fits you" (or "Almost a fit") – the Start-together card first, the size of a House card. Empty: no row. */}
          {(withGroup || rowCards > 0) && (
            <section data-find-row aria-labelledby="row-fit" className="page-grid">
              <h2 id="row-fit" className="text-row text-ink">
                {hasHouses ? tf("fitsYou") : tf("almostTitle")}
              </h2>
              <Shelf variant="flat" top="mt-4">
                {withGroup && groupCard}
                {hasHouses
                  ? shownHouses.map((stay) => {
                      const host = store.users.find((u) => u.id === stay.hostId);
                      return (
                        <div key={stay.id} data-fit-house={stay.id} className="explore-slide relative shrink-0">
                          {host && <HouseCard variant="shelf" stay={stay} host={host} crew={getCrew(store, stay)} noSave />}
                          <MatchReasons reasons={reasonsOf.get(stay.id) ?? []} />
                          <button type="button" data-not-for-me onClick={() => notForMe(stay)} aria-label={tf("notForMe")} data-tooltip={tf("notForMe")} className="absolute right-3 top-3 z-20 grid size-9 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-md">
                            <X aria-hidden className="size-4" />
                          </button>
                        </div>
                      );
                    })
                  : almost.map(({ item: stay, miss }) => {
                      const host = store.users.find((u) => u.id === stay.hostId);
                      return (
                        <div key={stay.id} data-almost={miss} className="explore-slide relative shrink-0">
                          {host && <HouseCard variant="shelf" stay={stay} host={host} crew={getCrew(store, stay)} noSave />}
                          <p className="mt-2 truncate text-small text-muted">{missText(stay, miss)}</p>
                        </div>
                      );
                    })}
              </Shelf>
            </section>
          )}
          {/* d) Row 2: ideas to start, its heading left-aligned like every row. */}
          {ideasToStart.length > 0 && <IdeasRow ideas={ideasToStart} title={tf("ideasTitle")} className="page-grid" />}
        </div>
        {/* "Live searches": up to 3 small cards, the current one marked; + Another search. */}
        <Sheet open={livePanel} onClose={() => setLivePanel(false)} title={tf("liveTitle")} narrow>
          <div className="flex flex-col gap-2">
            {[...liveList.map((x) => x.search), ...(current && !isLiveSearch(current) ? [current] : [])].map((x) => (
              <LiveSearchCard key={x.id} search={x} label={summaryOf(x)} current={x.id === searchId} onEdit={() => (setLivePanel(false), x.id === searchId ? go("people") : openSearch(x, true))} />
            ))}
            <button type="button" data-another-search onClick={() => (setLivePanel(false), anotherSearch())} className="mt-2 w-fit text-body font-semibold text-ink underline-offset-4 hover:underline">
              {tf("anotherSearch")}
            </button>
          </div>
        </Sheet>
        {/* A 4th search: before it's saved, pause one of the live ones. */}
        <Sheet open={overLimit && !limitDismissed} onClose={dismissLimit} title={tf("limitTitle", { count: MAX_ACTIVE_SEARCHES })} narrow>
          <div data-search-limit className="flex flex-col gap-2">
            <p className="mb-1 text-body text-muted">{tf("limitSub")}</p>
            {liveOthers.map((x) => (
              <button key={x.search.id} type="button" onClick={() => pauseAndSave(x.search)} className="press flex items-center gap-3 rounded-2xl bg-(--fill) p-4 text-left">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-success" />
                <span className="min-w-0 flex-1 truncate text-body text-ink">{summaryOf(x.search)}</span>
                <span className="shrink-0 text-small font-semibold text-ink">{tf("limitPause")}</span>
              </button>
            ))}
          </div>
        </Sheet>
      </ProfileOriginProvider>
    );
  }

  return (
    <>
      {/* Your people (CLAUDE.md "Your people im Find-people-Tab"): above the first question only – not inside an opened search. */}
      {step === "people" && me && today && !params.get("search") && <YourPeopleRow me={me} today={today} />}
      <FlowShell
        data-go
        variant="steps"
        steps={barSteps.length}
        current={Math.max(0, barSteps.indexOf(step))}
        progressFill={fill}
        progressLabel={t("progress", { step: Math.max(1, barSteps.indexOf(step) + 1), total: barSteps.length })}
        onBack={canBack ? goBack : null}
        backLabel={t("back")}
        above={counter}
        noBack={step === "result"}
        hideProgress={step === "result"}
        stepHead={head}
        className="relative z-[1] animate-[fade-in_150ms_ease-out] motion-reduce:animate-none [--create-option-hover:color-mix(in_srgb,var(--surface)_96%,var(--text))] [--create-option:var(--surface)]"
        actions={
          step === "result" ? (
            <span className="invisible" />
          ) : (
            <Button onClick={next} aria-hidden={autoStep || undefined} tabIndex={autoStep ? -1 : undefined} aria-disabled={!valid || undefined} className={cn("shrink-0 aria-disabled:cursor-not-allowed aria-disabled:bg-(--action-disabled-bg) aria-disabled:text-(--action-disabled-text) aria-disabled:opacity-(--action-disabled-opacity) aria-disabled:hover:bg-(--action-disabled-bg)", autoStep && "invisible")}>
              {(step === "into" && into.length === 0) || (step === "vibe" && houseVibe === null) || (step === "details" && !womenOnly && workHours.length === 0 && languages.length === 1 && languages[0] === "English") ? tf("skip") : t("next")}
            </Button>
          )
        }
      >
        {/* The step's choice – the shared step layout (FlowShell) places the block; no own width or spacing here. */}
        <div key={step} className="w-full animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
          {step === "where" && (
            // "Any place in mind?": the field with autofocus, the list open at once – "Anywhere" first, then "Popular" (5), each a row with a
            // picture (or pin), the name and the country; typing filters live (↑ ↓ Enter). Up to 3; picked ones as chips in the field.
            <div className="mx-auto flex w-full max-w-[36rem] flex-col gap-2">
              <label className="find-pick flex min-h-12 w-full flex-wrap items-center gap-1.5 rounded-3xl px-3 py-1.5">
                <Search aria-hidden className="ml-1 size-4 shrink-0 text-muted" />
                {(places ?? []).map((p) => (
                  <span key={p.placeId} data-place-chip className="inline-flex h-8 items-center gap-1 rounded-full bg-(--find-pick-bg) pl-3 pr-1.5 text-nav font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--text)]">
                    {p.label}
                    <button type="button" onClick={() => setPlaces((places ?? []).filter((x) => x.placeId !== p.placeId))} aria-label={tf("removePlace", { place: p.label })} className="grid size-6 place-items-center rounded-full hover:bg-ink/8">
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </span>
                ))}
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPlaceActive(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setPlaceActive((i) => Math.min(placeRows - 1, i + 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setPlaceActive((i) => Math.max(0, i - 1));
                    } else if (e.key === "Enter" && (query.trim() || !places?.length)) {
                      e.preventDefault();
                      pickPlaceRow(placeActive);
                    } else if (e.key === "Backspace" && !query && places?.length) {
                      setPlaces(places.slice(0, -1));
                    }
                  }}
                  placeholder={tf("searchPlace")}
                  aria-label={tf("searchPlace")}
                  role="combobox"
                  aria-expanded
                  aria-controls="find-place-list"
                  className="h-9 min-w-[8rem] flex-1 bg-transparent px-1 text-body text-ink outline-none placeholder:text-muted"
                />
              </label>
              <ul id="find-place-list" role="listbox" aria-label={tf("steps.where.title")} className="flex flex-col gap-1.5">
                {!query.trim() && (
                  <li>
                    <button type="button" role="option" aria-selected={anywhereOn} data-anywhere onMouseEnter={() => setPlaceActive(0)} onClick={pickAnywhere} className={cn("find-pick relative flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left text-body text-ink", placeActive === 0 && "outline-2 outline-offset-1 outline-ink/10")}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-(--fill) text-ink">
                        <Globe aria-hidden className="size-4" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1 font-medium">{tf("anywhereRow")}</span>
                      {anywhereOn && <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} />}
                    </button>
                  </li>
                )}
                {!query.trim() && placeList.length > 0 && <li className="px-1 pt-1 text-small font-semibold text-muted">{tf("popular")}</li>}
                {query.trim() && placeList.length === 0 && <li className="px-3 py-2.5 text-small text-muted">{tf("noPlace", { query: query.trim() })}</li>}
                {placeList.map((p, i) => {
                  const row = query.trim() ? i : i + 1;
                  const on = (places ?? []).some((x) => x.placeId === p.id);
                  const full = !on && (places?.length ?? 0) >= GO_MAX_PLACES;
                  const image = getPlaceImage(p.id, store.stays);
                  return (
                    <li key={p.id}>
                      <button type="button" role="option" aria-selected={on} disabled={full} onMouseEnter={() => setPlaceActive(row)} onClick={() => togglePlace(p)} className={cn("find-pick relative flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left text-body text-ink disabled:opacity-40", placeActive === row && "outline-2 outline-offset-1 outline-ink/10")}>
                        <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-(--fill) text-ink">
                          {image ? <Img src={image} alt="" fill sizes="40px" className="object-cover" /> : <MapPin aria-hidden className="size-4" strokeWidth={2} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{p.name.split(",")[0]}</span>
                          {p.name.includes(",") && <span className="block truncate text-small text-muted">{p.name.split(",").slice(1).join(",").trim()}</span>}
                        </span>
                        {on && <Check aria-hidden className="size-4 shrink-0 text-ink" strokeWidth={2.5} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {step === "when" && (
            // "When are you free?": the year big over its months, the months as tiles in the one pick style (several); "I'm flexible" a small
            // switch on top – no big tile.
            <div className="mx-auto flex w-full flex-col gap-4">
              <div className="flex items-center justify-center gap-3">
                <span className="text-body text-ink">{tf("flexibleSwitch")}</span>
                <Switch on={flexibleOn} label={tf("flexibleSwitch")} noTooltip onChange={(on) => setMonths(on ? [] : null)} />
              </div>
              {years.map((y) => (
                <div key={y} className="flex flex-col gap-2">
                  <h2 className="text-center text-h2 tabular-nums text-ink">{y}</h2>
                  <div role="group" aria-label={`${tf("steps.when.title")} ${y}`} className="flex flex-wrap justify-center gap-2">
                    {monthsList
                      .filter((m) => m.startsWith(y))
                      .map((m) => {
                        const on = months?.includes(m) ?? false;
                        return (
                          <button key={m} type="button" aria-pressed={on} data-month={m} onClick={() => setMonths(on ? (months ?? []).filter((x) => x !== m) : [...(months ?? []), m])} className="find-pick relative flex min-h-12 basis-[calc((100%-1rem)/3)] items-center justify-center rounded-2xl px-3 text-body md:basis-[calc((100%-2.5rem)/6)]">
                            {monthName(m, "bare")}
                            {on && <Check aria-hidden className="absolute right-1.5 top-1.5 size-3 text-ink" strokeWidth={3} />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === "long" && (
            <div role="radiogroup" aria-label={tf("steps.long.title")} className="mx-auto flex w-full flex-wrap justify-center gap-2">
              {GO_DURATIONS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  role="radio"
                  aria-checked={duration === d.key}
                  data-duration={d.key}
                  onClick={() => {
                    setDuration(d.key);
                    autoNext("long");
                  }}
                  className="find-pick press relative flex min-h-[clamp(72px,11dvh,96px)] basis-[calc((100%-0.5rem)/2)] flex-col md:basis-[calc((100%-1rem)/3)] items-start justify-center gap-0.5 rounded-2xl px-4 text-left"
                >
                  <span className="text-body-lg font-semibold text-ink">{t(`durationTiles.${d.key}.title`)}</span>
                  <span className="text-small text-muted">{t(`durationTiles.${d.key}.sub`)}</span>
                  {duration === d.key && (
                    <span aria-hidden className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-ink text-inverse">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Who · what (CLAUDE.md "Themes in drei Ebenen") – the same tiles as Start a House. */}
          {step === "people" && <PeopleStep value={peopleSel} onChange={pickPeople} />}
          {step === "into" && <InterestsStep value={into} onChange={setInto} people={peopleSel} />}
          {step === "budget" && (
            <div className="mx-auto w-full max-w-[32rem]">
              <BudgetField value={budget} onChange={setBudget} shortStay={dur !== undefined && dur.weeks.max < SHORT_STAY_WEEKS} prices={budgetPrices} histogramMin={HISTOGRAM_MIN_POINTS} stay={dur && (dur.months >= 2 || dur.months < 1) ? { months: dur.months, length: t(`lengthFor.${dur.key}`) } : undefined} />
            </div>
          )}
          {step === "details" && (
            <div className="mx-auto flex w-full max-w-[36rem] flex-col gap-6">
              <LanguagesField value={languages} onChange={setLanguages} />
              {isWoman && <WomenOnlyField value={womenOnly} onChange={setWomenOnly} />}
              {isRemote && <WorkHoursField value={workHours} onChange={setWorkHours} timeZone={timeZone} />}
            </div>
          )}

          {step === "creatorFilming" && (
            <CreatorFilmingStep
              value={filming}
              onPick={(f) => {
                setFilming(f);
                autoNext("creatorFilming");
              }}
            />
          )}

          {step === "vibe" && (
            <div role="radiogroup" aria-label={tf("steps.vibe.title")} className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {(["own", "balanced", "together"] as const).map((v) => (
                <ChoiceCard
                  key={v}
                  find
                  on={houseVibe === v}
                  title={tHouseVibe(`vibes.${v}.name`)}
                  text={tHouseVibe(`vibes.${v}.example`)}
                  onClick={() => {
                    setHouseVibe(v);
                    autoNext("vibe");
                  }}
                />
              ))}
            </div>
          )}

          {step === "crewMix" && (
            <div role="radiogroup" aria-label={tf("steps.crewMix.title")} className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {CREW_MIX.map((m) => (
                <ChoiceCard
                  key={m}
                  find
                  on={crewMix === m}
                  title={tCrew(`${m}.name`)}
                  text={tCrew(`${m}.line`)}
                  onClick={() => {
                    setCrewMix(m);
                    autoNext("crewMix");
                  }}
                />
              ))}
            </div>
          )}

          {step === "result" &&
            (phase === "search" ? (
              <SearchingPulse
                me={meUser}
                people={searchFaces}
                lines={animLines}
                ms={MATCHING_ANIMATION_MS}
                onSkip={() => {
                  window.clearTimeout(gatherRef.current);
                  setPhase(null);
                }}
              />
            ) : phase === "found" ? (
              <FoundTogether people={searchFaces} stay={foundStay} host={store.users.find((u) => u.id === foundStay?.hostId)} crew={foundStay ? getCrew(store, foundStay) : []} place={places?.[0]?.label ?? t("anywhere")} />
            ) : null)}
        </div>
      </FlowShell>
    </>
  );
}

/** A House's all-in price a person a month in EUR (priceForMember, a stay's total brought to 30 nights) – null without a price. */
function monthlyEur(st: Stay): number | null {
  const total = priceForMember(st, null).total;
  return total ? Math.round((convert(total, st.currency, "EUR") * 30) / Math.max(1, stayNights(st))) : null;
}

/**
 * "Notify me" (mock – nothing is sent): the account's email with "Change" and a neutral switch (graphite, never green); signed out "Sign in to
 * get notified". Instant alerts come from the app (no web push): an App Store button; the QR code to the phone only in a popover on hover or
 * focus (desktop), aligned to the button.
 */
function NotifyTile({ search, email, className }: { search?: FindSearch; email?: string; className: string }) {
  const tf = useTranslations("explore.go.find");
  const requireAuth = useRequireAuth();
  const appHref = NATIVE_APP_URLS.ios || "/app";
  const hasApp = useHasApp();
  return (
    <div data-find-notify className={className}>
      <span className="text-nav font-semibold text-muted">{tf("notifyTitle")}</span>
      {search ? (
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-small text-ink">
            <Mail aria-hidden className="size-4 shrink-0 text-muted" />
            <span className="min-w-0 truncate">{email ?? tf("notifyEmail")}</span>
            <Link href="/settings/signin" className="shrink-0 font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
              {tf("change")}
            </Link>
          </span>
          <Switch on={search.notify.email} label={tf("notifyEmail")} onChange={(on) => saveFindSearch({ ...search, notify: { ...search.notify, email: on } })} />
        </div>
      ) : (
        <button type="button" onClick={() => requireAuth(undefined, { reason: "save" })} className="flex items-center gap-2 text-left text-small font-semibold text-ink underline-offset-4 hover:underline">
          <Mail aria-hidden className="size-4 text-muted" />
          {tf("signInToNotify")}
        </button>
      )}
      {!hasApp && (
      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-small text-ink">
          <Bell aria-hidden className="size-4 shrink-0 text-muted" />
          <span className="truncate">{tf("getAppAlerts")}</span>
        </span>
        <span className="group relative flex shrink-0 items-center gap-2">
          <a href={appHref} data-app-store className="press inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-small font-semibold text-inverse">
            <Smartphone aria-hidden className="size-4" />
            {tf("appStore")}
          </a>
          <button type="button" aria-label={tf("qrLabel")} className="hidden size-9 place-items-center rounded-full bg-(--fill) text-ink split:grid">
            <QrCode aria-hidden className="size-4" />
          </button>
          <span className="pointer-events-none absolute bottom-[calc(100%+8px)] right-0 z-20 hidden rounded-2xl bg-(--surface) p-3 opacity-0 shadow-(--shadow-md) transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 split:block">
            <SimpuloQR url={appQrLink()} size={112} refParam="find" />
          </span>
        </span>
      </div>
      )}
    </div>
  );
}

/** A live search in the panel: status dot, its line, the current one marked; ⋯ Edit · Pause/Resume · Delete. */
function LiveSearchCard({ search, label, current, onEdit }: { search: FindSearch; label: string; current: boolean; onEdit: () => void }) {
  const tf = useTranslations("explore.go.find");
  const showToast = useToast();
  const live = isLiveSearch(search);
  return (
    <div data-live-search={search.id} className={cn("flex items-center gap-3 rounded-2xl bg-(--fill) p-4", current && "ring-2 ring-ink")}>
      <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", live ? "bg-success" : "bg-ink/30")} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body text-ink">{label}</span>
        {current && <span className="text-small text-muted">{tf("liveCurrent")}</span>}
      </span>
      <MoreMenu
        label={tf("searchMenu")}
        items={[
          { label: tf("menu.edit"), onSelect: onEdit },
          live
            ? { label: tf("menu.pause"), onSelect: () => saveFindSearch({ ...search, status: "paused" }) }
            : { label: tf("menu.resume"), onSelect: () => { if (!saveFindSearch({ ...search, status: "searching" })) showToast(tf("liveFull", { count: MAX_ACTIVE_SEARCHES })); } },
          { label: tf("menu.delete"), danger: true, onSelect: () => deleteFindSearch(search.id) },
        ]}
      />
    </div>
  );
}

/** 1–2 short reasons under a suggestion ("Both in Canggu in Feb · Both founders"). */
function MatchReasons({ reasons }: { reasons: readonly string[] }) {
  if (reasons.length === 0) return null;
  return (
    <p data-match-reasons className="mt-2 truncate text-small text-muted">
      {reasons.join(" · ")}
    </p>
  );
}
