"use client";

// /go – Find my people (CLAUDE.md "Find my people – Ablauf und Ergebnis"): the same frame as Start a House (FlowShell "steps": the heading top
// left at a fixed place, the content in the middle, Back · Next bottom centre over the orange progress bar, nothing scrolls, Enter = Next).
// One question a screen: [your saved searches] · Where? (up to 3 places or "Open to anywhere") · When? (months or "I'm flexible") · How long? ·
// Themes (up to 3) · Vibe (own thing · balanced · together). A single choice moves on by itself after ~300ms. Bottom left the live count
// ("214 people match", narrowed only once a step has an answer; 0 → "Be the first"). Then the result on the same page – the faces fly together
// (~800ms): A Houses fit · B no House, but people want the same · C nobody (on the list). Every search reaching its result is saved by itself.
import { Bell, Check, Globe, Link2, Mail, MapPin, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setFlowBack, useStepHistory } from "@/lib/flowSteps";
import { MatchFaces } from "@/components/explore/MatchFaces";
import { FlowShell } from "@/components/flow/FlowShell";
import { CHOICE, CHOICE_OFF, CHOICE_ON, MonthCapsules } from "@/components/form/MonthCapsules";
import { ChoiceCard } from "@/components/create/NewFlowSteps";
import { openGetApp } from "@/components/GetAppDialog";
import { FOUND_MS, FoundTogether, SEARCH_MS, SearchingPulse } from "@/components/find/FindAnimations";
import { HouseCard } from "@/components/HouseCard";
import { Button } from "@/components/ui/ActionButton";
import { Confetti } from "@/components/ui/Confetti";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { askIntoOnce } from "@/lib/intoPrompt";
import { CREW_MIX, type CrewMix } from "@/lib/crewProfile";
import { FIND_COUNTER_MIN, GO_ACTIVE_STEPS, GO_CREATOR_STEPS, GO_DURATIONS, GO_HIDDEN_STEPS, GO_MAX_PLACES, GO_STEPS, type GoDurationKey } from "@/config/go";
import { ActivitiesStep, PeopleStep } from "@/components/creator/TaxonomySteps";
import { legacyVibesOf, migrateThemes, taxonomyOf, type ActivityKey, type PeopleKey } from "@/lib/data/taxonomy";
import { CreatorFilmingStep, CreatorFormatsStep, CreatorSizeStep } from "@/components/creator/CreatorSteps";
import type { CreatorInfo, Filming } from "@/lib/creator";
import { usePlatformPhase } from "@/config/platform";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { copyText } from "@/lib/clipboard";
import { MOCK_SEEKERS } from "@/lib/data/seekers";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { ALL_PLACES, placeById } from "@/lib/data/places";
import { useIsStandalone } from "@/lib/install";
import { useDevSetting } from "@/lib/devSettings";
import { matchedHouses, matchedSeekers, matchingHouses, matchingSeekers, resultOf, type FindResult } from "@/lib/findMatch";
import { useSearchStates } from "@/lib/searchLifecycle";
import { Shelf } from "@/components/ui/Shelf";
import { newFindSearchId, saveFindSearch, useFindSearches, type FindSearch } from "@/lib/findSearches";
import { countMatching } from "@/lib/intents/crowd";
import { useIntentState } from "@/lib/intents/store";
import type { IntentWhere } from "@/lib/intents/types";
import { getCrew, useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import { cn, openSpots } from "@/lib/utils";
import { BudgetField, LanguagesField, SportsField, WomenOnlyField, WorkHoursField } from "@/components/find/PreferenceFields";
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

export function GoSomewhere() {
  const t = useTranslations("explore.go");
  const tf = useTranslations("explore.go.find");
  const tHouseVibe = useTranslations("create.newFlow");
  const tCrew = useTranslations("crewMix");
  const store = useStore();
  const now = useNow();
  const hydrated = useHydrated();
  const platformPhase = usePlatformPhase();
  const showToast = useToast();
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
  const [sports, setSports] = useState<Sport[]>([]);
  const isActive = peopleSel.includes("active");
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
  /** B: "Put me on the list" pressed – the tell-me switches show */
  const [onList, setOnList] = useState(false);
  // null until the first move: with saved searches (after the mount – they live in this browser) the flow starts at them, else at Where.
  const [picked, setStep] = useState<Step | null>(null);
  // No search yet: straight to step 1 – no page in between.
  // Always step 1 (CLAUDE.md "Find my people – direkter Einstieg"): the searches live in the You tab (Searching), not here.
  const step: Step = picked ?? "people";
  // Before the result (CLAUDE.md "Find my people – Suche und Gefunden"): the search (~2s radar), then – Dev menu, for later – the "found"
  // moment; with "reduce motion" only a short fade.
  const [phase, setPhase] = useState<"search" | "found" | "fade" | null>(null);
  const foundDemo = useDevSetting("findFound");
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
  const part = { location: { placeIds: (places ?? []).map((p) => p.placeId), labels: (places ?? []).map((p) => p.label) }, months: months ?? [], themes, people: peopleSel, activities: acts, vibe: houseVibe ?? undefined, crewMix: crewMix ?? undefined, creator: isCreator ? (creator ?? undefined) : undefined, filming: isCreator ? (filming ?? undefined) : undefined, durationStep: dur?.step ?? null, budget: budget ?? undefined, languages, womenOnly, workHours, sports };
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
  const houseMatches = useMemo(() => (today ? matchedHouses(getVisibleHouses(store.stays, platformPhase), part, today, myGender) : []), [store.stays, platformPhase, today, places, months, peopleSel, acts, houseVibe, crewMix, creator, filming, duration, budget, languages, womenOnly, workHours, sports, myGender]);
  const houses = houseMatches.map((m) => m.item);
  // The reasons under each suggestion (CLAUDE.md "Matching-Logik zentral"): 1–2 short lines from the one matching function.
  const reasonsOf = new Map(houseMatches.map((m) => [m.item.id, m.match.reasons.slice(0, 2)])); // eslint-disable-line react-hooks/exhaustive-deps
  const peopleMatches = useMemo(() => matchedSeekers(seekers, part, me, genderOf, myGender), [seekers, places, months, peopleSel, acts, houseVibe, crewMix, creator, filming, duration, budget, languages, womenOnly, workHours, sports, me, myGender]);
  const people = peopleMatches.map((m) => m.item);
  const peopleReasons = peopleMatches[0]?.match.reasons.slice(0, 2) ?? []; // eslint-disable-line react-hooks/exhaustive-deps
  // "Not for me": this search's hidden Houses (kept on the search).
  const current = saved.find((x) => x.id === searchId);
  const hidden = useMemo(() => new Set(current?.hiddenHouseIds ?? []), [current?.hiddenHouseIds]);
  const fitHouses = houses.filter((h) => !hidden.has(h.id));
  const result: FindResult = forced !== "auto" ? forced : resultOf(fitHouses.length, people.length);
  const shownHouses = result === "a" ? (fitHouses.length ? fitHouses : matchingHouses(getVisibleHouses(store.stays, platformPhase), { location: { placeIds: [], labels: [] }, months: [], themes: [], people: [], activities: [] }, today).slice(0, 3)) : [];
  const shownPeople = people.length ? people : result === "b" ? seekers.filter((k) => k.userId !== me).slice(0, 3) : [];

  // Steps: start only with saved searches; each its own address – the browser's back goes step by step.
  const order: Step[] = GO_STEPS.filter((s) => s !== "start" && !GO_HIDDEN_STEPS.includes(s) && (isCreator || !(GO_CREATOR_STEPS as readonly string[]).includes(s)) && (isActive || !(GO_ACTIVE_STEPS as readonly string[]).includes(s)));
  const index = order.indexOf(step);
  const stepBack = useStepHistory(step, (raw) => {
    if ((GO_STEPS as readonly string[]).includes(raw)) setStep(raw as Step);
  });
  const go = (next: Step) => {
    window.clearTimeout(autoRef.current);
    setOnList(false);
    setStep(next);
    window.clearTimeout(gatherRef.current);
    if (next !== "result") return setPhase(null);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase(reduce ? "fade" : "search");
    gatherRef.current = window.setTimeout(
      () => {
        if (reduce || !foundDemo) return setPhase(null);
        setPhase("found");
        gatherRef.current = window.setTimeout(() => setPhase(null), FOUND_MS);
      },
      reduce ? 250 : SEARCH_MS,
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
  // Without typing (CLAUDE.md "Find my people – Ort-Schritt"): the 5 cities with the most Houses.
  const popularPlaces = useMemo(() => {
    const counts = new Map<string, number>();
    for (const st of getVisibleHouses(store.stays, platformPhase)) counts.set(st.location.city, (counts.get(st.location.city) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([city]) => ALL_PLACES.find((p) => p.name.split(",")[0].trim().toLowerCase() === city.toLowerCase()) ?? [])
      .slice(0, 5);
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
  /** Push outside the installed app: the "Get the app" window instead of the switch turning on. */
  const needsApp = () => openGetApp();
  // Duplicates (CLAUDE.md "Find my people – direkter Einstieg"): an active search (searching or paused) with the same answers is not saved
  // again – the result says "You're already looking for this" with a link to it in the You tab.
  const sameAnswers = (x: FindSearch) =>
    JSON.stringify([[...x.location.placeIds].sort(), [...x.months].sort(), x.durationStep, [...(x.people ?? [])].sort(), [...(x.activities ?? [])].sort(), x.vibe]) ===
    JSON.stringify([[...part.location.placeIds].sort(), [...(months ?? [])].sort(), dur?.step ?? null, [...peopleSel].sort(), [...acts].sort(), houseVibe ?? "balanced"]);
  const dupOf = step === "result" ? (states.find((x) => x.search.id !== searchId && (x.status === "searching" || x.status === "paused") && sameAnswers(x.search))?.search ?? null) : null;
  useEffect(() => {
    if (step !== "result" || now === null || dupOf) return;
    const id = searchId;
    const at = new Date(now).toISOString();
    const prev = saved.find((s) => s.id === id);
    saveFindSearch({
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
      ...(isActive && sports.length > 0 && { sports }),
      seenCount: total,
      notify: prev?.notify ?? { email: true, push: false },
    });
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps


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
  const valid = step === "where" ? (places?.length ?? 0) > 0 : step === "when" ? months !== null : step === "long" ? duration !== null : step === "people" ? peopleSel.length > 0 : step === "creatorFormats" ? (creator?.formats.length ?? 0) > 0 : step === "creatorSize" ? Boolean(creator?.size) : step === "creatorFilming" ? filming !== null : step === "vibe" ? true : step === "crewMix" ? crewMix !== null : true;
  // The vibe is optional (CLAUDE.md "Karten radikal vereinfacht"): Next stays, "Skip" without a pick.
  const autoStep = step === "long" || (step === "vibe" && houseVibe !== null) || step === "crewMix" || step === "creatorSize" || step === "creatorFilming" || step === "start" || step === "result";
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

  // The result has no heading top left – everything stands in the middle.
  const head = step === "result" ? null : (
    <div data-find-head className="mb-(--flow-gap) text-center">
      <h1 className="text-h1 text-ink">{tf(`steps.${step}.title`)}</h1>
      {tf(`steps.${step}.sub`) && <p className={cn("mx-auto mt-2 max-w-[60ch] text-muted", step === "people" ? "text-small" : "text-body")}>{tf(`steps.${step}.sub`)}</p>}
    </div>
  );

  // Never a total of everyone searching (CLAUDE.md "Explore-Kopf aufgeräumt ohne Kapseln"): a number only once an answer narrows it.
  const narrowed = (places?.length ?? 0) > 0 || (months?.length ?? 0) > 0 || themes.length > 0 || peopleSel.length > 0 || acts.length > 0 || dur !== undefined;
  const counter =
    // Only from 10 matches, centred over Next; below that nothing (no "We'll find them for you" any more) – its room stays, nothing jumps.
    step === "result" || step === "start" ? null : match === null || match.count < FIND_COUNTER_MIN || !narrowed ? (
      <span aria-hidden className="block h-6" />
    ) : (
      <MatchFaces count={match.count} userIds={match.userIds} ring="var(--bg)" label={(n) => t("matches", { count: n })} className="min-w-0 text-small font-semibold text-ink" />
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

  return (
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
      // The heading centred right over the content (CLAUDE.md "Find my people – direkter Einstieg") – inside it, so it never jumps.
      noBack={step === "result"}
      hideProgress={step === "result"}
      wide={step === "result" || step === "start"}
      // The option cards' surfaces (ChoiceCard) as in Start a House – white, dark the raised grey.
      className="animate-[fade-in_150ms_ease-out] motion-reduce:animate-none [--create-option-hover:color-mix(in_srgb,var(--surface)_96%,var(--text))] [--create-option:var(--surface)]"
      actions={
        step === "result" ? (
          // The result: "Done" (→ You) and a small "Edit search" instead of Back – none while the search plays.
          <span className={cn("flex items-center gap-4", phase && "invisible")}>
            <Button href={`/you?tab=searching&search=${encodeURIComponent(dupOf?.id ?? searchId)}`} className="shrink-0">
              {tf("done")}
            </Button>
          </span>
        ) : (
        <Button onClick={next} aria-hidden={autoStep || undefined} tabIndex={autoStep ? -1 : undefined} aria-disabled={!valid || undefined} className={cn("shrink-0 aria-disabled:cursor-not-allowed aria-disabled:bg-ink/10 aria-disabled:text-muted aria-disabled:hover:bg-ink/10", autoStep && "invisible")}>
          {(step === "activities" && acts.length === 0) || (step === "vibe" && houseVibe === null) || (step === "sports" && sports.length === 0) || (step === "details" && !womenOnly && workHours.length === 0 && languages.length === 1 && languages[0] === "English") ? tf("skip") : t("next")}
        </Button>
        )
      }
    >
      <div key={step} className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
        {head}
        {step === "where" && (
          // "Any place in mind?" (CLAUDE.md "Find my people – Ort-Schritt"): the field with autofocus, the list open at once – "Anywhere" first,
          // then "Popular" (5); typing filters live (↑ ↓ Enter). Up to 3: the picked ones as chips in the field, checked in the list. "Anywhere"
          // takes the places off and moves on (~300ms).
              <div className="mx-auto flex w-full max-w-[36rem] flex-col gap-2">
                <label className="flex min-h-12 w-full flex-wrap items-center gap-1.5 rounded-3xl border border-(--line) bg-(--surface) px-3 py-1.5 focus-within:border-ink/40">
                  <Search aria-hidden className="ml-1 size-4 shrink-0 text-muted" />
                  {(places ?? []).map((p) => (
                    <span key={p.placeId} data-place-chip className="inline-flex h-8 items-center gap-1 rounded-full bg-ink pl-3 pr-1.5 text-nav font-medium text-(--text-inverse)">
                      {p.label}
                      <button type="button" onClick={() => setPlaces((places ?? []).filter((x) => x.placeId !== p.placeId))} aria-label={tf("removePlace", { place: p.label })} className="grid size-6 place-items-center rounded-full hover:bg-white/15">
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
                      } else if (e.key === "Enter" && (query.trim() || !(places?.length))) {
                        // Typing or nothing picked yet: Enter picks the marked row (an empty field with picks goes on – the page's Enter).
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
                <ul id="find-place-list" role="listbox" aria-label={tf("steps.where.title")} className="flex flex-col rounded-3xl bg-(--surface) p-1.5 shadow-(--shadow-card)">
                  {!query.trim() && (
                    <li>
                      <button type="button" role="option" aria-selected={anywhereOn} data-anywhere onMouseEnter={() => setPlaceActive(0)} onClick={pickAnywhere} className={cn("flex min-h-12 w-full items-center gap-3 rounded-2xl px-2.5 text-left text-body text-ink", placeActive === 0 && "bg-ink/5")}>
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/6 text-ink">
                          <Globe aria-hidden className="size-4" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1 font-medium">{tf("anywhereRow")}</span>
                        {anywhereOn && <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} />}
                      </button>
                    </li>
                  )}
                  {!query.trim() && placeList.length > 0 && <li className="px-3 pb-1 pt-2 text-small font-semibold text-muted">{tf("popular")}</li>}
                  {query.trim() && placeList.length === 0 && <li className="px-3 py-2.5 text-small text-muted">{tf("noPlace", { query: query.trim() })}</li>}
                  {placeList.map((p, i) => {
                    const row = query.trim() ? i : i + 1;
                    const on = (places ?? []).some((x) => x.placeId === p.id);
                    const full = !on && (places?.length ?? 0) >= GO_MAX_PLACES;
                    return (
                      <li key={p.id}>
                        <button type="button" role="option" aria-selected={on} disabled={full} onMouseEnter={() => setPlaceActive(row)} onClick={() => togglePlace(p)} className={cn("flex min-h-12 w-full items-center gap-3 rounded-2xl px-2.5 text-left text-body text-ink disabled:opacity-40", placeActive === row && "bg-ink/5")}>
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--accent)/10 text-(--accent)">
                            <MapPin aria-hidden className="size-4" strokeWidth={2} />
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
          <MonthCapsules
            months={monthsList}
            label={tf("steps.when.title")}
            isOn={(m) => months?.includes(m) ?? false}
            onPick={(m) => {
              window.clearTimeout(autoRef.current);
              setMonths(months?.includes(m) ? (months ?? []).filter((x) => x !== m) : [...(months ?? []), m]);
            }}
            after={
              <button
                type="button"
                aria-pressed={months !== null && months.length === 0}
                onClick={() => {
                  if (months !== null && months.length === 0) return setMonths(null);
                  setMonths([]);
                  autoNext("when");
                }}
                className={cn(CHOICE, "col-span-3 md:col-span-6", months !== null && months.length === 0 ? CHOICE_ON : CHOICE_OFF)}
              >
                {t("flexible")}
              </button>
            }
          />
        )}

        {step === "long" && (
          <div role="radiogroup" aria-label={tf("steps.long.title")} className="mx-auto flex max-w-[28rem] flex-col gap-2">
            {GO_DURATIONS.map((d) => (
              <button
                key={d.key}
                type="button"
                role="radio"
                aria-checked={duration === d.key}
                onClick={() => {
                  setDuration(d.key);
                  autoNext("long");
                }}
                className={cn(CHOICE, "justify-start px-4", duration === d.key ? CHOICE_ON : CHOICE_OFF)}
              >
                {t(`durations.${d.key}`)}
              </button>
            ))}
          </div>
        )}

        {/* Who · what (CLAUDE.md "Themes in drei Ebenen") – the same tiles as Start a House. */}
        {step === "people" && <PeopleStep value={peopleSel} onChange={pickPeople} />}
        {step === "activities" && <ActivitiesStep value={acts} onChange={setActs} />}
        {step === "sports" && <SportsField value={sports} onChange={setSports} />}
        {step === "budget" && (
          <div className="mx-auto w-full max-w-[32rem]">
            <BudgetField value={budget} onChange={setBudget} shortStay={dur !== undefined && dur.weeks.max < SHORT_STAY_WEEKS} />
          </div>
        )}
        {step === "details" && (
          <div className="mx-auto flex w-full max-w-[36rem] flex-col gap-6">
            <LanguagesField value={languages} onChange={setLanguages} />
            {isWoman && <WomenOnlyField value={womenOnly} onChange={setWomenOnly} />}
            {isRemote && <WorkHoursField value={workHours} onChange={setWorkHours} timeZone={timeZone} />}
          </div>
        )}

        {/* The creator steps – the same components as Start a House. */}
        {step === "creatorFormats" && <CreatorFormatsStep value={creator?.formats ?? []} onChange={(formats) => setCreator({ formats, size: creator?.size ?? null })} />}
        {step === "creatorSize" && (
          <CreatorSizeStep
            value={creator?.size ?? null}
            onPick={(size) => {
              setCreator({ formats: creator?.formats ?? [], size });
              autoNext("creatorSize");
            }}
          />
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
            <SearchingPulse people={searchFaces} from={total} to={total} />
          ) : phase === "found" ? (
            <FoundTogether people={searchFaces} stay={foundStay} host={store.users.find((u) => u.id === foundStay?.hostId)} crew={foundStay ? getCrew(store, foundStay) : []} place={places?.[0]?.label ?? t("anywhere")} />
          ) : phase === "fade" ? null : result !== "c" ? (
            // The result (CLAUDE.md "Find my people – Suche als Zustand"), the same for a new and a saved search: "N Houses fit you" + "Edit
            // search", a row of Explore cards (✕ "Not for me" each), then the people looking too with "Start it together".
            <div data-find-result className="relative space-y-(--flow-gap)">
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-h1 text-ink">{tf("fitTitle", { count: shownHouses.length })}</h1>
                {dupOf && (
                  <p data-find-duplicate className="text-body text-muted">
                    {tf("duplicate")}{" "}
                    <Link href={`/you?tab=searching&search=${encodeURIComponent(dupOf.id)}`} className="font-semibold text-ink underline underline-offset-4">
                      {tf("duplicateLink")}
                    </Link>
                  </p>
                )}
                <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
                  <button type="button" data-edit-search onClick={() => go("people")} className="text-body font-semibold text-ink underline-offset-4 hover:underline">
                    {tf("editSearch")}
                  </button>
                  <button type="button" data-another-search onClick={anotherSearch} className="text-body font-semibold text-ink underline-offset-4 hover:underline">
                    {tf("anotherSearch")}
                  </button>
                </span>
              </div>
              {shownHouses.length > 0 && (
                <Shelf variant="flat" top="mt-0">
                  {shownHouses.map((stay) => {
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
                  })}
                </Shelf>
              )}
              {shownPeople.length > 0 && (
                <div data-looking-too className="flex flex-wrap items-center justify-between gap-4 rounded-(--card-radius) bg-(--surface) p-5">
                  {shownHouses.length === 0 && shownPeople.length >= 2 && <Confetti />}
                  <div className="flex min-w-0 items-center gap-4">
                    <span aria-hidden className="flex shrink-0 -space-x-2">
                      {shownPeople.slice(0, 5).map((k) => {
                        const u = store.users.find((x) => x.id === k.userId);
                        return <PersonPhoto key={k.id} src={u?.photos[0]} alt="" name={u?.name} size={40} className="size-10 rounded-full ring-2 ring-(--surface)" />;
                      })}
                    </span>
                    <div className="min-w-0">
                      <p className="text-h3 text-ink">{tf("lookingToo", { count: shownPeople.length })}</p>
                      {people.length > 0 && <MatchReasons reasons={peopleReasons} />}
                    </div>
                  </div>
                  <Button href={createHref}>{tf("startTogether")}</Button>
                </div>
              )}
              {shownHouses.length === 0 && (
                <div className="text-center">
                  <Button variant="secondary" onClick={() => setOnList(true)}>
                    {tf("putOnList")}
                  </Button>
                  {onList && <ListNote search={saved.find((x) => x.id === searchId)} onNeedsApp={needsApp} />}
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-[32rem] text-center">
              <ResultTitle title={tf("steps.result.c")} sub={tf("resultSub.c")} />
              <span aria-hidden className="mx-auto grid size-16 animate-[check-in_500ms_cubic-bezier(0.32,0.72,0,1)] place-items-center rounded-full bg-ink text-inverse motion-reduce:animate-none">
                <Check className="size-8" strokeWidth={2.5} />
              </span>
              <p className="mt-(--flow-gap-s) text-h3 text-ink">{tf("listTitle")}</p>
              <ListNote search={saved.find((s) => s.id === searchId)} onNeedsApp={needsApp} />
              <div className="mt-(--flow-gap) flex flex-col items-center gap-3">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await copyText(`${window.location.origin}/go${me ? `?ref=${me}&src=friend` : ""}`);
                    showToast(tf("linkCopied"));
                  }}
                >
                  <Link2 aria-hidden />
                  {tf("inviteFriends")}
                </Button>
                <Link href={createHref} className="text-small font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
                  {tf("startYourself")}
                </Link>
              </div>
            </div>
          ))}
      </div>
    </FlowShell>
  );

}

/** A result's title and line, in the middle (the result has no heading top left). */
function ResultTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-(--flow-gap) text-center">
      <h1 className="text-h1 text-ink">{title}</h1>
      <p className="mt-2 text-body text-muted">{sub}</p>
    </div>
  );
}

/**
 * The search's "tell me" switches (mock – nothing is sent): email and push, saved with the search, orange (the accent) when on. Push only in
 * the installed app: in a browser tab the switch opens "Get the app" instead of turning on.
 */
function ListNote({ search, onNeedsApp }: { search?: FindSearch; onNeedsApp: () => void }) {
  const tf = useTranslations("explore.go.find");
  const installed = useIsStandalone();
  if (!search) return null;
  const set = (key: "email" | "push", on: boolean) => saveFindSearch({ ...search, notify: { ...search.notify, [key]: on } });
  return (
    <div className="mx-auto mt-(--flow-gap-s) w-full max-w-[20rem] space-y-1 text-left [--switch-on:var(--accent)]">
      <div className="flex h-11 items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-body text-ink">
          <Mail aria-hidden className="size-4 text-muted" />
          {tf("notifyEmail")}
        </span>
        <Switch on={search.notify.email} label={tf("notifyEmail")} onChange={(on) => set("email", on)} />
      </div>
      <div className="flex h-11 items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-body text-ink">
          <Bell aria-hidden className="size-4 text-muted" />
          {tf("notifyPush")}
        </span>
        <Switch on={installed && search.notify.push} label={tf("notifyPush")} onChange={(on) => (on && !installed ? onNeedsApp() : set("push", on))} />
      </div>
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
