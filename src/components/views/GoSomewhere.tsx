"use client";

// /go – "Find people to go with" (CLAUDE.md "Go somewhere"; DECISIONS.md "Zwei Türen": the search is the intent). One short page: Where (a
// city or region, or open to anywhere) · When (one month) · How long · Vibe (up to 3) · Budget per person and month – "Save" stores the
// intent (lib/intents) and goes back to /houses with that search set. Signed out: the sign-in sheet on "Save", then on.
import { MapPin, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { PlaceCombobox } from "@/components/explore/PlaceCombobox";
import { useMonthName } from "@/components/explore/SearchFields";
import { Button } from "@/components/ui/ActionButton";
import { BackText } from "@/components/ui/BackButton";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { VIBES } from "@/lib/catalog";
import { matchingCount } from "@/lib/intents/match";
import { saveIntent, useIntentState } from "@/lib/intents/store";
import type { Intent } from "@/lib/intents/types";
import type { Vibe } from "@/lib/mock";
import type { SearchPlace } from "@/lib/savedSearches";
import { getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";

/** How long → weeks (lib/intents durationWeeks). */
const LENGTHS = { short: { min: 1, max: 2 }, few: { min: 2, max: 4 }, month: { min: 4, max: 5 }, long: { min: 8, max: 13 } } as const;
type LengthKey = keyof typeof LENGTHS;
const MAX_VIBES = 3;
const H = "text-small font-semibold text-ink";

/** The next 12 months ("YYYY-MM") from `now`. */
const nextMonths = (now: number) =>
  Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1)).toISOString().slice(0, 7);
  });

export function GoSomewhere() {
  const t = useTranslations("explore.go");
  const tVibe = useTranslations("common.vibes");
  const id = useId();
  const store = useStore();
  const requireAuth = useRequireAuth();
  const now = useNow();
  const currency = usePreferredCurrency();
  const monthName = useMonthName();

  const [place, setPlace] = useState<SearchPlace | null>(null);
  const [anywhere, setAnywhere] = useState(false);
  const [month, setMonth] = useState<string | null>(null);
  const [length, setLength] = useState<LengthKey>("month");
  const [vibes, setVibes] = useState<Vibe[]>([]);
  const [budget, setBudget] = useState({ min: "", max: "" });
  // After "Save": the inline confirmation (CLAUDE.md "Benachrichtigungen bei Intent-Treffern") – no redirect.
  const [saved, setSaved] = useState<{ href: string; count: number; where: string; month: string } | null>(null);
  const { intents } = useIntentState();
  // The months only once the browser's clock is there (the first render: none – CLAUDE.md "Hydration").
  const months = useMemo(() => (now === null ? [] : nextMonths(now)), [now]);

  const ready = (place !== null || anywhere) && month !== null;
  const toggleVibe = (v: Vibe) => setVibes((list) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < MAX_VIBES ? [...list, v] : list));

  const save = () => {
    if (!ready) return;
    requireAuth(
      () => {
        const user = getCurrentUser(store);
        if (!user || !month) return;
        const min = Number(budget.min) || 0;
        const max = Number(budget.max) || 1_000_000;
        const intent: Intent = {
          id: `int-${user.id}-${Date.now().toString(36)}`,
          userId: user.id,
          where: place ? { type: place.id.includes(":") ? "region" : "city", label: place.name.split(",")[0] } : { type: "open", label: t("anywhere") },
          months: [month],
          durationWeeks: { ...LENGTHS[length] },
          vibes,
          budget: { min: Math.min(min, max), max: Math.max(min, max), currency },
          visible: true,
          createdAt: new Date().toISOString(),
          status: "active",
        };
        saveIntent(intent);
        // The confirmation here, with how many match so far; "See who's going" leads to Houses with the search set.
        const q = new URLSearchParams();
        if (place) q.set("place", place.id);
        q.set("month", month);
        if (vibes.length) q.set("vibe", vibes.join(","));
        setSaved({ href: `/houses?${q.toString()}`, count: matchingCount(intent, intents, user.id), where: intent.where.label, month: monthName(month) });
      },
      { reason: "save" },
    );
  };

  return (
    <div data-go-somewhere className="page-grid flex flex-col gap-8 pb-16 pt-(--section-gap)">
      <BackText fallback="/houses" />
      <header className="flex max-w-[640px] flex-col gap-2">
        <h1 className="text-h1 text-ink">{t("title")}</h1>
        <p className="text-body-lg text-muted">{t("sub")}</p>
      </header>

      <div className="flex max-w-[640px] flex-col gap-8">
        {/* Where: a city or region – or open to anywhere. */}
        <section aria-labelledby={`${id}-where`} className="flex flex-col gap-3">
          <h2 id={`${id}-where`} className={H}>{t("where")}</h2>
          {place ? (
            <span className="flex w-fit items-center gap-2 rounded-full bg-(--chip-bg) py-1.5 pl-3 pr-1.5 text-body text-ink">
              <MapPin aria-hidden className="size-4" />
              {place.name.split(",")[0]}
              <button type="button" aria-label={t("change")} onClick={() => setPlace(null)} className="grid size-7 place-items-center rounded-full hover:bg-ink/8">
                <X aria-hidden className="size-4" />
              </button>
            </span>
          ) : (
            <>
              {!anywhere && <PlaceCombobox id={`${id}-place`} label={t("where")} placeholder={t("wherePlaceholder")} limit={5} onPick={(p) => setPlace(p)} />}
              <PanelCapsule on={anywhere} aria-pressed={anywhere} onClick={() => setAnywhere((a) => !a)} className="w-fit">
                {t("anywhere")}
              </PanelCapsule>
            </>
          )}
        </section>

        {/* When: one month of the next 12. */}
        <section aria-labelledby={`${id}-when`} className="flex flex-col gap-3">
          <h2 id={`${id}-when`} className={H}>{t("when")}</h2>
          <div className="flex flex-wrap gap-2">
            {months.map((m) => (
              <PanelCapsule key={m} on={month === m} aria-pressed={month === m} onClick={() => setMonth(month === m ? null : m)}>
                {monthName(m, true)}
              </PanelCapsule>
            ))}
          </div>
        </section>

        {/* How long. */}
        <section aria-labelledby={`${id}-long`} className="flex flex-col gap-3">
          <h2 id={`${id}-long`} className={H}>{t("howLong")}</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(LENGTHS) as LengthKey[]).map((k) => (
              <PanelCapsule key={k} on={length === k} aria-pressed={length === k} onClick={() => setLength(k)}>
                {t(`lengths.${k}`)}
              </PanelCapsule>
            ))}
          </div>
        </section>

        {/* Vibe: up to three. */}
        <section aria-labelledby={`${id}-vibe`} className="flex flex-col gap-3">
          <h2 id={`${id}-vibe`} className={H}>
            {t("vibe")} <span className="font-normal text-muted">· {t("vibeHint")}</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {VIBES.map(({ key }) => (
              <PanelCapsule key={key} on={vibes.includes(key)} aria-pressed={vibes.includes(key)} onClick={() => toggleVibe(key)}>
                {tVibe(key)}
              </PanelCapsule>
            ))}
          </div>
        </section>

        {/* Budget per person and month, in the viewer's currency. */}
        <section aria-labelledby={`${id}-budget`} className="flex flex-col gap-3">
          <h2 id={`${id}-budget`} className={H}>
            {t("budget")} <span className="font-normal text-muted">· {currency}</span>
          </h2>
          <div className="grid max-w-[360px] grid-cols-2 gap-3">
            <Input inputMode="numeric" aria-label={t("budgetFrom")} placeholder={t("budgetFrom")} value={budget.min} onChange={(e) => setBudget((b) => ({ ...b, min: e.target.value.replace(/\D/g, "") }))} />
            <Input inputMode="numeric" aria-label={t("budgetTo")} placeholder={t("budgetTo")} value={budget.max} onChange={(e) => setBudget((b) => ({ ...b, max: e.target.value.replace(/\D/g, "") }))} />
          </div>
        </section>

        {saved ? (
          <div role="status" className="flex flex-col gap-2">
            <p className="text-body font-semibold text-ink">{t("saved")}</p>
            {saved.count > 0 && <p className="text-body text-muted">{t("soFar", { count: saved.count, where: saved.where, month: saved.month })}</p>}
            <Button href={saved.href} variant="secondary" className="mt-2 w-fit">
              {t("seeMatches")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <Button onClick={save} disabled={!ready}>{t("save")}</Button>
            {!ready && <p className="text-small text-muted">{t("needWhereWhen")}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
