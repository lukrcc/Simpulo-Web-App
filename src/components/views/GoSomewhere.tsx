"use client";

// /go – "Where to next?" (CLAUDE.md "Such-Kapsel als Einstieg", "Korrektur Einstieg"): one question per step, mobile first; about 880px wide
// on bigger screens; no modal, no blur, the tab bar stays. On top – scrolling with the page, never fixed over pictures: the round 44px glass
// back button, four progress dots, "Skip". Steps: Where to? (six picture tiles 4:5, four a row from 744px, two on phones; under them the
// pill "Open to anywhere" (Open a House is the capsule's second door); a tap picks and moves on after 300ms) · When? (the next 12 months, several + "I'm
// flexible") · How long? · What's your vibe? (several) – on the steps with several answers "Next" waits for one. The counter with three
// faces ("214 people match", it shrinks, the number rolls) and "Next": from 744px in the flow under the content with a thin line above,
// on phones floating 12px over the tab bar in the tab bar's own surface (the page keeps room). Then the intent is
// saved (lib/intents; without an account too – then without a user) and /houses opens with the search set (place, month, length, vibe).
// Prefilled from the URL (the capsule's summary opens it with the answers). Works without logging in.
import { ArrowLeft, Check, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setFlowBack, useStepHistory } from "@/lib/flowSteps";
import { useMonthName } from "@/components/explore/SearchFields";
import { MatchFaces } from "@/components/explore/MatchFaces";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { GO_DESTINATIONS, GO_DURATIONS, GO_STEPS, type GoDurationKey } from "@/config/go";
import { VIBES } from "@/lib/catalog";
import { getPlaceImage } from "@/lib/data/placeImage";
import { placeById } from "@/lib/data/places";
import { useMatching, type GoAnswers } from "@/lib/intents/crowd";
import { saveIntent, useIntentState } from "@/lib/intents/store";
import type { Intent, IntentWhere } from "@/lib/intents/types";
import type { Vibe } from "@/lib/mock";
import { useStore } from "@/lib/store";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";

const TILE = "relative flex items-end overflow-hidden rounded-(--card-radius) text-left transition-transform duration-150 hover:scale-[0.98] focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
const CHOICE = "flex min-h-12 items-center justify-center rounded-2xl px-3 text-body transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
const ON = "bg-(--chip-on-bg) text-(--chip-on-text) font-semibold";
const OFF = "bg-(--search-chip) text-ink hover:bg-(--search-chip-hover)";

export function GoSomewhere() {
  const t = useTranslations("explore.go");
  const tVibe = useTranslations("common.vibes");
  const router = useRouter();
  const store = useStore();
  const now = useNow();
  const monthName = useMonthName();
  const requireAuth = useRequireAuth();
  const { intents } = useIntentState();
  const params = useSearchParams();
  const [step, setStep] = useState(0);
  // Prefilled from the URL (the capsule's summary opens /go with the answers); null = not answered (yet); [] for months = flexible.
  const [where, setWhere] = useState<{ where: IntentWhere; placeId: string | null } | null>(() => {
    const place = placeById(params.get("place"));
    return place ? { where: { type: place.id.includes(":") ? "region" : "city", label: place.name.split(",")[0] }, placeId: place.id } : null;
  });
  const [months, setMonths] = useState<string[] | null>(() => {
    const m = params.get("month");
    return m && /^\d{4}-\d{2}$/.test(m) ? [m] : null;
  });
  const [duration, setDuration] = useState<GoDurationKey | null>(() => GO_DURATIONS.find((x) => x.length === params.get("len"))?.key ?? null);
  const [vibes, setVibes] = useState<Vibe[] | null>(() => {
    const v = params.get("vibe")?.split(",").filter((x): x is Vibe => VIBES.some((y) => y.key === x));
    return v?.length ? v : null;
  });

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
  const answers: GoAnswers = { where: where?.where ?? null, months, weeks: duration ? GO_DURATIONS.find((d) => d.key === duration)!.weeks : null, vibes };
  const match = useMatching(answers, intents, store.currentUserId);
  const key = GO_STEPS[step];
  const last = step === GO_STEPS.length - 1;

  const finish = (uid: string | null = store.currentUserId) => {
    const d = GO_DURATIONS.find((x) => x.key === duration);
    // The intent (signed out too: without a user) – where, months, length, vibes.
    if (now !== null) {
      const intent: Intent = {
        id: `int-go-${uid ?? "anon"}-${now.toString(36)}`,
        userId: uid ?? "",
        source: "go",
        where: where?.where ?? { type: "open", label: t("anywhere") },
        months: months?.length ? months : monthsList.slice(0, 6),
        durationWeeks: d ? { ...d.weeks } : { min: 1, max: 13 },
        vibes: vibes ?? [],
        budget: { min: 0, max: 1_000_000, currency: "EUR" },
        visible: Boolean(uid),
        createdAt: new Date(now).toISOString(),
        status: "active",
      };
      saveIntent(intent);
    }
    const q = new URLSearchParams();
    if (where?.placeId) q.set("place", where.placeId);
    if (months?.length) q.set("month", [...months].sort()[0]);
    if (d) q.set("len", d.length);
    if (vibes?.length) q.set("vibe", vibes.join(","));
    router.push(`/network${q.size ? `?${q.toString()}` : ""}`);
  };
  // Guests (CLAUDE.md "Gäste"): the whole flow, then at the end the result and "Join to save your plan" – after signing in (mock) the plan is
  // saved and sent on, as for anyone signed in.
  const guest = !store.currentUserId;
  const next = () => (last ? (guest ? requireAuth((uid) => finish(uid), { reason: "save" }) : finish()) : setStep(step + 1));
  // One step back lives top left in the bar (CLAUDE.md "Obere Leiste Feinschliff" › Zurück-Logik): ← from the second step, ✕ at the first;
  // every step its own address (?at=), so the browser's back goes step by step too.
  const stepBack = useStepHistory(String(step + 1), (raw) => {
    const n = Number(raw) - 1;
    if (Number.isInteger(n) && n >= 0 && n < GO_STEPS.length) setStep(n);
  });
  const backRef = useRef<() => void>(() => {});
  useEffect(() => {
    backRef.current = () => stepBack(String(step));
  });
  const goBack = useCallback(() => backRef.current(), []);
  useEffect(() => setFlowBack(step > 0 ? goBack : null), [step, goBack]);
  useEffect(() => () => setFlowBack(null), []);
  // Step 1 is a single choice: a tap picks and moves on after 300ms. The steps with several answers wait for one before "Next".
  const advance = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(advance.current), []);
  const pickWhere = (value: { where: IntentWhere; placeId: string | null } | null) => {
    setWhere(value);
    window.clearTimeout(advance.current);
    if (value) advance.current = window.setTimeout(() => setStep((s) => (s === 0 ? 1 : s)), 300);
  };
  const needsAnswer = (key === "when" && months === null) || (key === "vibe" && !vibes?.length);
  const anywhere = where?.where.type === "open";

  const bar = (
    <>
      {/* Before the mount the count is unknown: a placeholder of the line's height (no wrong number, no 0). */}
      {match === null ? <span aria-hidden className="block h-6 min-w-0 flex-1" /> : <MatchFaces
        count={match.count}
        userIds={match.userIds}
        ring="var(--ring-bg)"
        label={(n) => (last && guest ? t("guestResult", { count: n, where: anywhere || !where ? t("guestAnywhere") : where.where.label, month: months?.length ? monthName([...months].sort()[0]) : t("guestAnyMonth") }) : t("matches", { count: n }))}
        className="min-w-0 text-small font-semibold text-ink"
      />}
      <Button onClick={next} disabled={needsAnswer} className="shrink-0">
        {last ? (guest ? t("joinToSave") : t("find")) : t("next")}
      </Button>
    </>
  );

  return (
    <div data-go className="animate-[fade-in_150ms_ease-out] motion-reduce:animate-none mx-auto flex w-full max-w-[880px] flex-col px-(--page-margin) pb-[calc(var(--tabbar-clear)+(var(--bar-h,44px)+32px))] pt-[calc(var(--safe-top)+12px)] md:pb-16 md:pt-8">
      {/* Top: four dots · Skip – in the flow, it scrolls with the page. */}
      <div className="grid grid-cols-[44px_1fr_44px] items-center">
        {/* From 744px no ← here: one step back is the bar's button top left (its place kept, so the dots stay centred). Phones keep it. */}
        <button type="button" onClick={() => (step > 0 ? goBack() : router.back())} aria-label={t("back")} className="material grid size-11 place-items-center rounded-full text-ink transition-transform hover:scale-[0.97] md:invisible">
          <ArrowLeft aria-hidden className="size-5" />
        </button>
        <ol aria-label={t("progress", { step: step + 1, total: GO_STEPS.length })} className="flex items-center justify-center gap-2">
          {GO_STEPS.map((st, i) => (
            <li key={st} aria-current={i === step ? "step" : undefined} className={cn("size-2 rounded-full transition-colors duration-150", i <= step ? "bg-ink" : "bg-ink/20")} />
          ))}
        </ol>
        <button type="button" onClick={next} className="justify-self-end text-body font-semibold text-muted hover:text-ink">
          {t("skip")}
        </button>
      </div>

      {/* The flow's name on top (CLAUDE.md "Einstieg in den Abläufen" – the bar's buttons are icons only): the first step introduces it with a
          big heading and one sentence, the question under it a step smaller; from the second only the small grey line with the step. */}
      {step === 0 ? (
        <div className="mb-5 mt-5">
          <p className="text-small text-muted">{t("flowName")}</p>
          <h1 className="mt-1 text-h1 text-ink">{t("introTitle")}</h1>
          <p className="mt-2 max-w-[60ch] text-body-lg text-muted">{t("introText")}</p>
          <h2 className="mt-5 text-h2 text-ink">{t(`steps.${key}`)}</h2>
        </div>
      ) : (
        <div className="mb-6 mt-6">
          <p className="text-small text-muted">{t("flowStep", { current: step + 1, total: GO_STEPS.length })}</p>
          <h1 className="mt-1 text-h1 text-ink">{t(`steps.${key}`)}</h1>
        </div>
      )}

      {key === "where" && (
        <div className="flex flex-col items-start gap-5">
          <ul className="grid w-full grid-cols-2 gap-3 md:grid-cols-4">
            {GO_DESTINATIONS.map((d) => {
              const on = where?.placeId === d.placeId;
              const image = (d.image as string | null) ?? getPlaceImage(d.placeId, store.stays);
              return (
                <li key={d.placeId}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickWhere(on ? null : { where: { type: d.type, label: d.label }, placeId: d.placeId })}
                    className={cn(TILE, "aspect-4/5 w-full bg-(--fill)", on && "ring-[3px] ring-ink ring-offset-2 ring-offset-(--bg)")}
                  >
                    {image && <Img src={image} alt="" fill sizes="(min-width: 744px) 200px, 45vw" className="object-cover" />}
                    <span aria-hidden className="absolute inset-0 bg-linear-to-t from-black/55 via-black/10 to-transparent" />
                    {on && (
                      <span aria-hidden className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-(--plate) text-(--plate-ink)">
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                    )}
                    <span className="relative p-3 text-body font-semibold text-on-image">{d.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {/* Open to anywhere: a slim pill under the grid, picked like the tiles. */}
          <button
            type="button"
            aria-pressed={anywhere}
            onClick={() => pickWhere(anywhere ? null : { where: { type: "open", label: t("anywhere") }, placeId: null })}
            className={cn("flex h-10 items-center gap-2 rounded-full px-4 text-body font-semibold transition-colors duration-150", anywhere ? ON : OFF)}
          >
            <Globe aria-hidden className="size-4" strokeWidth={1.75} />
            {t("anywhere")}
            {anywhere && <Check aria-hidden className="size-4" strokeWidth={2.5} />}
          </button>
        </div>
      )}

      {key === "when" && (
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {monthsList.map((m) => {
            const on = months?.includes(m) ?? false;
            return (
              <button key={m} type="button" aria-pressed={on} onClick={() => setMonths(on ? (months ?? []).filter((x) => x !== m) : [...(months ?? []), m])} className={cn(CHOICE, on ? ON : OFF)}>
                {monthName(m, true)}
              </button>
            );
          })}
          <button type="button" aria-pressed={months !== null && months.length === 0} onClick={() => setMonths(months !== null && months.length === 0 ? null : [])} className={cn(CHOICE, "col-span-3 md:col-span-6", months !== null && months.length === 0 ? ON : OFF)}>
            {t("flexible")}
          </button>
        </div>
      )}

      {key === "long" && (
        <div className="flex max-w-[560px] flex-col gap-2">
          {GO_DURATIONS.map((d) => (
            <button key={d.key} type="button" aria-pressed={duration === d.key} onClick={() => setDuration(duration === d.key ? null : d.key)} className={cn(CHOICE, "justify-start px-4", duration === d.key ? ON : OFF)}>
              {t(`durations.${d.key}`)}
            </button>
          ))}
        </div>
      )}

      {key === "vibe" && (
        <div className="flex flex-wrap gap-2">
          {VIBES.map(({ key: v }) => {
            const on = vibes?.includes(v) ?? false;
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => setVibes(on ? (vibes ?? []).filter((x) => x !== v) : [...(vibes ?? []), v])} className={cn("h-10 rounded-full px-4 text-nav font-medium transition-colors duration-150", on ? ON : OFF)}>
                {tVibe(v)}
              </button>
            );
          })}
        </div>
      )}

      {/* From 744px: the counter and Next in the flow, a thin line above – no box. */}
      <div data-go-bar className="mt-10 hidden items-center justify-between gap-3 border-t border-(--line) pt-5 [--ring-bg:var(--bg)] md:flex">
        {bar}
      </div>
      {/* Phones: floating 12px over the tab bar, in the tab bar's own surface (the dark ground's tokens inside). */}
      <div data-go-bar-phone className="fixed inset-x-0 bottom-[calc(var(--tabbar-clear)+12px)] z-30 px-(--page-margin) md:hidden">
        <div className="ground-dark flex items-center justify-between gap-3 rounded-full py-2 pl-4 pr-2 shadow-(--shadow-float) [--ring-bg:var(--header-surface-mobile)]" style={{ background: "var(--header-surface-mobile)" }}>
          {bar}
        </div>
      </div>
    </div>
  );
}
