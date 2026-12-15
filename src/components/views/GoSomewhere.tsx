"use client";

// /go – "Where to next?" (CLAUDE.md "Such-Kapsel als Einstieg", "Korrektur Einstieg", "Abläufe – ein Step-Gerüst"): one question per step
// in the shared frame (FlowShell: segmented progress on top, Back · counter · Next at the bottom, from 744px exactly one window – no
// scrolling), full width on the page grid. Steps: Where to? (six picture tiles filling the height – one row from 1100px, 3 × 2 on tablets, two
// a row on phones; under them the pill "Open to anywhere"; a tap picks and moves on after 300ms) · When? (the next 12 months, several + "I'm
// flexible") · How long? · What's your vibe? (several) – on the steps with several answers "Next" waits for one. The counter with three
// faces ("214 people match", it shrinks, the number rolls) beside Next. Then the intent is saved (lib/intents; without an account too – then
// without a user) and /network opens with the search set (place, month, length, vibe). Prefilled from the URL. Works without logging in.
import { Check, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setFlowBack, useStepHistory } from "@/lib/flowSteps";
import { useMonthName } from "@/components/explore/SearchFields";
import { MatchFaces } from "@/components/explore/MatchFaces";
import { FlowShell } from "@/components/flow/FlowShell";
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

  return (
    <FlowShell
      data-go
      steps={GO_STEPS.length}
      current={step}
      progressLabel={t("progress", { step: step + 1, total: GO_STEPS.length })}
      onBack={step > 0 ? goBack : null}
      backLabel={t("back")}
      className="animate-[fade-in_150ms_ease-out] motion-reduce:animate-none [--ring-bg:var(--bg)]"
      side={
        // Before the mount the count is unknown: a placeholder of the line's height (no wrong number, no 0).
        match === null ? (
          <span aria-hidden className="block h-6 min-w-0" />
        ) : (
          <MatchFaces
            count={match.count}
            userIds={match.userIds}
            ring="var(--ring-bg)"
            label={(n) => (last && guest ? t("guestResult", { count: n, where: anywhere || !where ? t("guestAnywhere") : where.where.label, month: months?.length ? monthName([...months].sort()[0]) : t("guestAnyMonth") }) : t("matches", { count: n }))}
            className="min-w-0 text-small font-semibold text-ink"
          />
        )
      }
      actions={
        <Button onClick={next} disabled={needsAnswer} className="shrink-0">
          {last ? (guest ? t("joinToSave") : t("find")) : t("next")}
        </Button>
      }
    >
      {/* The flow's name on top (CLAUDE.md "Einstieg in den Abläufen" – the bar's buttons are icons only): the first step introduces it with a
          big heading and one sentence, the question under it a step smaller; from the second only the small grey line with the step. */}
      {step === 0 ? (
        // Compact (the tiles need the height): the name small, the title and its sentence a step smaller, the question under them.
        <div className="mb-(--flow-gap-s) shrink-0">
          <p className="text-small text-muted">{t("flowName")}</p>
          <h1 className="mt-0.5 text-h2 text-ink">{t("introTitle")}</h1>
          <p className="mt-1 max-w-[60ch] text-body text-muted">{t("introText")}</p>
          <h2 className="mt-(--flow-gap-s) text-h3 text-ink">{t(`steps.${key}`)}</h2>
        </div>
      ) : (
        <div className="mb-(--flow-gap) shrink-0">
          <p className="text-small text-muted">{t("flowStep", { current: step + 1, total: GO_STEPS.length })}</p>
          <h1 className="mt-1 text-h1 text-ink">{t(`steps.${key}`)}</h1>
        </div>
      )}

      {key === "where" && (
        // The tiles fill the height that's left: six in one row from 1100px, 3 × 2 on tablets – never more than 4:5 tall (container width).
        <div className="@container flex min-h-0 flex-1 flex-col items-start gap-(--flow-gap-s)">
          <ul className="grid w-full grid-cols-2 gap-3 md:min-h-0 md:flex-1 md:grid-cols-3 md:grid-rows-2 md:max-h-[calc((100cqw-24px)/3*1.25*2+12px)] split:grid-cols-6 split:grid-rows-1 split:max-h-[calc((100cqw-60px)/6*1.25)]">
            {GO_DESTINATIONS.map((d) => {
              const on = where?.placeId === d.placeId;
              const image = (d.image as string | null) ?? getPlaceImage(d.placeId, store.stays);
              return (
                <li key={d.placeId} className="md:min-h-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickWhere(on ? null : { where: { type: d.type, label: d.label }, placeId: d.placeId })}
                    className={cn(TILE, "aspect-4/5 w-full bg-(--fill) md:aspect-auto md:h-full", on && "ring-[3px] ring-ink ring-offset-2 ring-offset-(--bg)")}
                  >
                    {image && <Img src={image} alt="" fill sizes="(min-width: 1100px) 16vw, (min-width: 744px) 30vw, 45vw" className="object-cover" />}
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
            className={cn("flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-body font-semibold transition-colors duration-150", anywhere ? ON : OFF)}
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

    </FlowShell>
  );
}
