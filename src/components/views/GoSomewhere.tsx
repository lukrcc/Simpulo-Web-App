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
import { useMonthName } from "@/components/explore/SearchFields";
import { MatchFaces } from "@/components/explore/MatchFaces";
import { FlowShell } from "@/components/flow/FlowShell";
import { CHOICE, CHOICE_OFF, CHOICE_ON, MonthCapsules } from "@/components/form/MonthCapsules";
import { ChoiceCard } from "@/components/create/NewFlowSteps";
import { openGetApp } from "@/components/GetAppDialog";
import { FOUND_MS, FoundTogether, SEARCH_MS, SearchingPulse } from "@/components/find/FindAnimations";
import { HouseCard } from "@/components/HouseCard";
import { Button } from "@/components/ui/ActionButton";
import { Confetti } from "@/components/ui/Confetti";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { FIND_COUNTER_MIN, GO_CREATOR_STEPS, GO_DESTINATIONS, GO_DURATIONS, GO_MAX_PLACES, GO_STEPS, type GoDurationKey } from "@/config/go";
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
import { matchingHouses, matchingSeekers, resultOf, type FindResult } from "@/lib/findMatch";
import { useSearchStates } from "@/lib/searchLifecycle";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { Shelf } from "@/components/ui/Shelf";
import { deleteFindSearch, newFindSearchId, saveFindSearch, useFindSearches, type FindSearch } from "@/lib/findSearches";
import { countMatching } from "@/lib/intents/crowd";
import { useIntentState } from "@/lib/intents/store";
import type { IntentWhere } from "@/lib/intents/types";
import { getCrew, useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import { cn, openSpots } from "@/lib/utils";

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
  const store = useStore();
  const now = useNow();
  const hydrated = useHydrated();
  const platformPhase = usePlatformPhase();
  const monthName = useMonthName();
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
  // Only with the theme Creator (CLAUDE.md "Creator-Unterschritte"): what you make, your size, filming in the House.
  const [creator, setCreator] = useState<CreatorInfo | null>(null);
  const [filming, setFilming] = useState<Filming | null>(null);
  const isCreator = peopleSel.includes("creators");
  /** Your people picked – taking Creators off clears the creator answers. */
  const pickPeople = (next: PeopleKey[]) => {
    setPeopleSel(next);
    if (!next.includes("creators")) {
      setCreator(null);
      setFilming(null);
    }
  };
  // This run's search (its id from the start – a saved one opened takes its own).
  const [searchId, setSearchId] = useState<string>(() => newFindSearchId());
  /** B: "Put me on the list" pressed – the tell-me switches show */
  const [onList, setOnList] = useState(false);
  // null until the first move: with saved searches (after the mount – they live in this browser) the flow starts at them, else at Where.
  const [picked, setStep] = useState<Step | null>(null);
  // No search yet: straight to step 1 – no page in between.
  const step: Step = picked ?? (states.length > 0 && !params.get("place") && !params.get("month") ? "start" : "people");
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
  const part = { location: { placeIds: (places ?? []).map((p) => p.placeId), labels: (places ?? []).map((p) => p.label) }, months: months ?? [], themes, people: peopleSel, activities: acts, vibe: houseVibe ?? undefined, creator: isCreator ? (creator ?? undefined) : undefined, filming: isCreator ? (filming ?? undefined) : undefined };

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
  const houses = useMemo(() => (today ? matchingHouses(getVisibleHouses(store.stays, platformPhase), part, today) : []), [store.stays, platformPhase, today, places, months, peopleSel, acts, houseVibe, creator, filming]); // eslint-disable-line react-hooks/exhaustive-deps
  const people = useMemo(() => matchingSeekers(seekers, part, me), [seekers, places, months, peopleSel, acts, houseVibe, creator, filming, me]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Not for me": this search's hidden Houses (kept on the search).
  const current = saved.find((x) => x.id === searchId);
  const hidden = useMemo(() => new Set(current?.hiddenHouseIds ?? []), [current?.hiddenHouseIds]);
  const fitHouses = houses.filter((h) => !hidden.has(h.id));
  const result: FindResult = forced !== "auto" ? forced : resultOf(fitHouses.length, people.length);
  const shownHouses = result === "a" ? (fitHouses.length ? fitHouses : matchingHouses(getVisibleHouses(store.stays, platformPhase), { location: { placeIds: [], labels: [] }, months: [], themes: [], people: [], activities: [] }, today).slice(0, 3)) : [];
  const shownPeople = people.length ? people : result === "b" ? seekers.filter((k) => k.userId !== me).slice(0, 3) : [];

  // Steps: start only with saved searches; each its own address – the browser's back goes step by step.
  const order: Step[] = GO_STEPS.filter((s) => (s !== "start" || states.length > 0) && (isCreator || !(GO_CREATOR_STEPS as readonly string[]).includes(s)));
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
  const placeHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ALL_PLACES.filter((p) => !p.id.startsWith("world:") && p.name.toLowerCase().includes(q) && !(places ?? []).some((x) => x.placeId === p.id))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
      .slice(0, 6);
  }, [query, places]);

  // The search's numbers and faces: from everyone down to the matches; the matching people first.
  const everyone = useMemo(() => (hydrated ? countMatching({ where: null, months: null, weeks: null, vibes: null }, intents, me, launch).count + seekers.length : 0), [hydrated, intents, me, launch, seekers]);
  const searchFaces = useMemo(() => {
    const ids = [...people.map((k) => k.userId), ...(match?.userIds ?? [])];
    const found = [...new Set(ids)].flatMap((id) => store.users.find((u) => u.id === id && u.photos[0]) ?? []);
    return (found.length >= 4 ? found : [...found, ...store.users.filter((u) => u.photos[0] && u.id !== me)]).slice(0, 8);
  }, [people, match, store.users, me]);
  // The "found" moment's House (a demo for now): the first that fits, else the first open one.
  const foundStay = shownHouses[0] ?? (today ? getVisibleHouses(store.stays, platformPhase).find((st) => !st.isExample && st.status === "published" && st.startDate > today && openSpots(st) > 0) : undefined);
  /** Push outside the installed app: the "Get the app" window instead of the switch turning on. */
  const needsApp = () => openGetApp();
  useEffect(() => {
    if (step !== "result" || now === null) return;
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
      ...(isCreator && creator && { creator, filming: filming ?? "none" }),
      seenCount: total,
      notify: prev?.notify ?? { email: true, push: false },
    });
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps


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
      openSearch(s);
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
  const setPaused = (s: FindSearch, paused: boolean) => saveFindSearch({ ...s, status: paused ? "paused" : "searching" });
  const newSearch = () => {
    setPlaces(null);
    setMonths(null);
    setDuration(null);
    setPeopleSel([]);
    setActs([]);
    setCreator(null);
    setFilming(null);
    setHouseVibe(null);
    setSearchId(newFindSearchId());
    go("people");
  };
  const removeSearch = (s: FindSearch) => {
    const gone = deleteFindSearch(s.id);
    showToast(tf("deleted"), "done", undefined, { placement: "bottom", ms: 5000, action: gone ? { label: tf("undo"), onClick: () => saveFindSearch(gone) } : undefined });
  };

  const summaryOf = (s: Pick<FindSearch, "location" | "months" | "durationStep">) =>
    tf("searchLine", {
      where: s.location.labels.length ? s.location.labels.join(", ") : t("anywhere"),
      when: s.months.length ? [...s.months].sort().map((m) => monthName(m)).join(", ") : tf("anyMonth"),
      length: (() => {
        const d = GO_DURATIONS.find((x) => x.step === s.durationStep);
        return d ? t(`durations.${d.key}`) : tf("anyLength");
      })(),
    });

  // What a step needs before Next (the single choices have no Next – it keeps its room).
  const valid = step === "where" ? (places?.length ?? 0) > 0 : step === "when" ? months !== null : step === "long" ? duration !== null : step === "people" ? peopleSel.length > 0 : step === "creatorFormats" ? (creator?.formats.length ?? 0) > 0 : step === "creatorSize" ? Boolean(creator?.size) : step === "creatorFilming" ? filming !== null : step === "vibe" ? houseVibe !== null : true;
  const autoStep = step === "long" || step === "vibe" || step === "creatorSize" || step === "creatorFilming" || step === "start" || step === "result";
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
    if (shownPeople.length && result === "b") q.set("invite", shownPeople.map((k) => k.userId).join(","));
    q.set("entry", "findPeople");
    return `/create?${q.toString()}`;
  })();

  // The result has no heading top left – everything stands in the middle.
  const head = step === "result" ? null : (
    <>
      <h1 className="text-h1 text-ink">{tf(`steps.${step}.title`)}</h1>
      <p className="mt-2 max-w-[60ch] text-body text-muted">{tf(`steps.${step}.sub`)}</p>
    </>
  );

  const counter =
    step === "result" || step === "start" ? null : match === null ? (
      <span aria-hidden className="block h-6" />
    ) : match.count < FIND_COUNTER_MIN ? (
      // Few matches: no number – a promise (CLAUDE.md "Find my people – emotionaler Ablauf").
      <span className="text-small font-semibold text-ink">{tf("findThem")}</span>
    ) : (
      <MatchFaces count={match.count} userIds={match.userIds} ring="var(--bg)" label={(n) => t("matches", { count: n })} className="min-w-0 text-small font-semibold text-ink" />
    );
  const barSteps: Step[] = order.filter((s) => s !== "start");
  const fill = step === "result" ? 1 : Math.max(0, barSteps.indexOf(step)) / Math.max(1, barSteps.length - 1);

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
      side={counter}
      stepHead={head && <div key={step} className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">{head}</div>}
      noBack={step === "result"}
      hideProgress={step === "result"}
      wide={step === "result" || step === "start"}
      // The option cards' surfaces (ChoiceCard) as in Start a House – white, dark the raised grey.
      className="animate-[fade-in_150ms_ease-out] motion-reduce:animate-none [--create-option-hover:color-mix(in_srgb,var(--surface)_96%,var(--text))] [--create-option:var(--surface)]"
      actions={
        step === "result" ? (
          // The result: "Done" (→ You) and a small "Edit search" instead of Back – none while the search plays.
          <span className={cn("flex items-center gap-4", phase && "invisible")}>
            <Button href="/you" className="shrink-0">
              {tf("done")}
            </Button>
          </span>
        ) : (
        <Button onClick={next} aria-hidden={autoStep || undefined} tabIndex={autoStep ? -1 : undefined} aria-disabled={!valid || undefined} className={cn("shrink-0 aria-disabled:cursor-not-allowed aria-disabled:bg-ink/10 aria-disabled:text-muted aria-disabled:hover:bg-ink/10", autoStep && "invisible")}>
          {step === "activities" && acts.length === 0 ? tf("skip") : t("next")}
        </Button>
        )
      }
    >
      <div key={step} className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
        {step === "start" && (
          // Like Start a House's drafts: the saved searches on the left, "New search" beside them; ✕ removes (Undo in the toast).
          <div className="flex flex-wrap justify-start gap-(--card-gap)">
            {states.map(({ search: s, status, fresh }) => {
              const dest = GO_DESTINATIONS.find((d) => d.placeId === s.location.placeIds[0]);
              return (
                <div key={s.id} data-find-search={s.id} data-search-status={status} className="relative w-[clamp(180px,16vw,240px)]">
                  <button type="button" onClick={() => openSearch(s)} aria-label={tf("open", { summary: summaryOf(s) })} className={cn("press relative flex aspect-4/5 w-full items-end overflow-hidden rounded-(--card-radius) bg-(--fill) text-left", (status === "paused" || status === "expired") && "opacity-70")}>
                    {dest?.image ? <Img src={dest.image} alt="" fill sizes="240px" className="object-cover" /> : <Globe aria-hidden className="absolute inset-0 m-auto size-10 text-muted" />}
                    <span aria-hidden className="absolute inset-0 bg-linear-to-t from-black/60 via-black/10 to-transparent" />
                    {fresh.length > 0 && <span data-search-new className="absolute left-3 top-3 rounded-full bg-(--image-badge) px-2.5 py-1 text-small font-semibold text-white backdrop-blur-md">{tf("newCount", { count: fresh.length })}</span>}
                    <span className="relative flex flex-col gap-0.5 p-4 text-on-image">
                      <span className="text-small font-semibold uppercase tracking-[0.08em] opacity-80">{tf(`status.${status}`)}</span>
                      <span className="text-body font-semibold">{summaryOf(s)}</span>
                    </span>
                  </button>
                  <span className="absolute right-2 top-2 flex gap-1.5">
                    <MoreMenu
                      label={tf("searchMenu")}
                      buttonClassName="grid size-8 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-md"
                      items={[
                        { label: tf("menu.edit"), onSelect: () => openSearch(s, true) },
                        ...(status === "searching" ? [{ label: tf("menu.pause"), onSelect: () => setPaused(s, true) }] : status === "paused" ? [{ label: tf("menu.resume"), onSelect: () => setPaused(s, false) }] : []),
                      ]}
                    />
                    <button type="button" onClick={() => removeSearch(s)} aria-label={tf("remove")} className="grid size-8 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-md">
                      <X aria-hidden className="size-4" />
                    </button>
                  </span>
                </div>
              );
            })}
            <button type="button" data-new-search onClick={newSearch} className="press flex aspect-4/5 w-[clamp(180px,16vw,240px)] flex-col items-start justify-end gap-2 rounded-(--card-radius) bg-ink p-5 text-left text-inverse">
              <Search aria-hidden className="mb-auto size-6" />
              <span className="text-h3">{tf("newSearch")}</span>
              <span className="text-small opacity-75">{tf("newSearchText")}</span>
            </button>
          </div>
        )}

        {step === "where" && (
          // "Any place in mind?" – optional: the search with its suggestions, the places picked as capsules, "Skip – anywhere". No counts.
          <div className="mx-auto flex w-full max-w-[36rem] flex-col gap-(--flow-gap-s)">
            <label className="relative block">
              <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tf("searchPlace")} aria-label={tf("searchPlace")} className="h-11 w-full rounded-full border-0 bg-(--surface) pl-11 pr-4 text-body text-ink outline-none focus-visible:ring-[1.5px] focus-visible:ring-(--text)" />
            </label>
            {(places?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-2">
                {(places ?? []).map((p) => (
                  <button key={p.placeId} type="button" onClick={() => setPlaces((places ?? []).filter((x) => x.placeId !== p.placeId))} className={cn(CHOICE, "gap-1.5 px-4", CHOICE_ON)}>
                    {p.label}
                    <X aria-hidden className="size-4" />
                  </button>
                ))}
              </div>
            )}
            {query.trim() && (
              <ul className="flex flex-col rounded-2xl bg-(--surface) p-1.5">
                {placeHits.length === 0 ? (
                  <li className="px-3 py-2.5 text-small text-muted">{tf("noPlace", { query: query.trim() })}</li>
                ) : (
                  placeHits.map((p) => {
                    const full = (places?.length ?? 0) >= GO_MAX_PLACES;
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          disabled={full}
                          onClick={() => {
                            setPlaces([...(places ?? []), { placeId: p.id, label: p.name.split(",")[0], type: p.id.includes(":") ? "region" : "city" }]);
                            setQuery("");
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-body text-ink hover:bg-ink/5 disabled:opacity-40"
                        >
                          <MapPin aria-hidden className="size-4 text-muted" />
                          <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            )}
            <button
              type="button"
              data-skip-anywhere
              onClick={() => {
                setPlaces([]);
                autoNext("where");
              }}
              className={cn(CHOICE, "self-center px-5", CHOICE_OFF)}
            >
              <Globe aria-hidden className="size-4" strokeWidth={1.75} />
              {tf("skipAnywhere")}
            </button>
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

        {step === "result" &&
          (phase === "search" ? (
            <SearchingPulse people={searchFaces} from={everyone} to={total} />
          ) : phase === "found" ? (
            <FoundTogether people={searchFaces} stay={foundStay} host={store.users.find((u) => u.id === foundStay?.hostId)} crew={foundStay ? getCrew(store, foundStay) : []} place={places?.[0]?.label ?? t("anywhere")} />
          ) : phase === "fade" ? null : result !== "c" ? (
            // The result (CLAUDE.md "Find my people – Suche als Zustand"), the same for a new and a saved search: "N Houses fit you" + "Edit
            // search", a row of Explore cards (✕ "Not for me" each), then the people looking too with "Start it together".
            <div data-find-result className="relative space-y-(--flow-gap)">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h1 className="text-h1 text-ink">{tf("fitTitle", { count: shownHouses.length })}</h1>
                <button type="button" data-edit-search onClick={() => go("people")} className="text-body font-semibold text-ink underline-offset-4 hover:underline">
                  {tf("editSearch")}
                </button>
              </div>
              {shownHouses.length > 0 && (
                <Shelf variant="flat" top="mt-0">
                  {shownHouses.map((stay) => {
                    const host = store.users.find((u) => u.id === stay.hostId);
                    return (
                      <div key={stay.id} data-fit-house={stay.id} className="explore-slide relative shrink-0">
                        {host && <HouseCard variant="shelf" stay={stay} host={host} crew={getCrew(store, stay)} noSave />}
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
                    <p className="text-h3 text-ink">{tf("lookingToo", { count: shownPeople.length })}</p>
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
