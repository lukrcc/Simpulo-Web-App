"use client";

// The first two layers as steps, ONE set for Find people and Start a House (CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt"):
// "Who do you want to live with?" – 8 categories as landscape cards in their own colour (2 × 4, phones 1 column), "Anyone" exclusive – and
// "What are you into?" (the tags, optional; the picked categories' tags first).
import { Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { ACTIVITIES_MAX, INTERESTS_MAX, INTERESTS_SHOWN, OFFERED_ACTIVITIES, PEOPLE, PEOPLE_MAX, TAXON_ICON, interestOf, isInterestKey, orderedInterests, type ActivityKey, type PeopleKey, type TaxonKey } from "@/lib/data/taxonomy";
import { validateUserText } from "@/lib/moderation";
import { cn } from "@/lib/utils";

const CARD = "press flex min-h-[clamp(88px,14dvh,128px)] flex-col items-start justify-between gap-2 rounded-3xl p-5 text-left transition-colors duration-150 disabled:opacity-40";
const OFF = "bg-(--create-option) text-ink hover:bg-(--create-option-hover)";
const ON = "bg-ink text-(--text-inverse)";

/** The category cards (CLAUDE.md "Find people – Schritt 1 quer"): landscape – the icon in a neutral circle (44px) left, the title (18px semibold,
 *  never wrapping) and its line right; neutral – white with a fine edge, dark #1C1C1E (tokens.css .category-card), the icon graphite in a
 *  light-grey circle. Picked: an orange edge 2px and a ✓ top right, the ground stays neutral. With 3 picked the others fade to ~55 % – still readable. */
const CARD_Q = "press relative flex min-h-[clamp(64px,10.5dvh,92px)] items-center gap-4 rounded-3xl border-2 px-5 py-3 text-left transition-[opacity,border-color,box-shadow] duration-150 disabled:opacity-55";

/** Picking (CLAUDE.md "Find my people – 8 Kategorien"): "Open to all" alone clears every other; any other clears "open" – 1 to 3. */
export function pickCategory(value: readonly PeopleKey[], k: PeopleKey): PeopleKey[] {
  if (k === "open") return value.includes("open") ? [] : ["open"];
  const rest = value.filter((x) => x !== "open");
  return rest.includes(k) ? rest.filter((x) => x !== k) : rest.length >= PEOPLE_MAX ? rest : [...rest, k];
}

export function PeopleStep({ value, onChange }: { value: readonly PeopleKey[]; onChange: (next: PeopleKey[]) => void }) {
  const t = useTranslations("taxonomy");
  const full = value.filter((x) => x !== "open").length >= PEOPLE_MAX;
  return (
    <div role="group" aria-label={t("peopleLabel")} className="mx-auto grid w-full max-w-[min(100%,900px)] grid-cols-1 gap-3 md:grid-cols-2">
      {PEOPLE.map((k) => {
        const on = value.includes(k);
        const Icon = TAXON_ICON[k];
        const sub = t(`peopleSub.${k}`);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            disabled={!on && k !== "open" && full}
            data-people={k}
            onClick={() => onChange(pickCategory(value, k))}
            className={cn("category-card", CARD_Q, on ? "border-(--brand-action)" : "border-transparent hover:shadow-(--shadow-md)")}
          >
            {on && (
              <span aria-hidden className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-(--brand-action) text-on-signal">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            )}
            <span aria-hidden className="category-icon grid size-11 shrink-0 place-items-center rounded-full">
              <Icon className="size-[22px]" strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5 pr-6">
              <span className="whitespace-nowrap text-category text-ink">{t(`people.${k}`)}</span>
              {sub && <span className="truncate text-nav font-normal text-muted">{sub}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A tag's word: a key's word, or what was typed. */
export function useInterestName() {
  const t = useTranslations("taxonomy");
  return (k: string) => (isInterestKey(k) ? t(`interests.${k}`) : k);
}

/**
 * "What are you into?" / "What's the House into?" (CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt"), the same component in
 * both flows: tags as capsules, several, at most 10; the picked categories' tags first, 20 shown, "Show more" for the rest; "Add something"
 * adds an own tag (checked like every typed text).
 */
export function InterestsStep({ value, onChange, people }: { value: readonly string[]; onChange: (next: string[]) => void; people: readonly PeopleKey[] }) {
  const t = useTranslations("taxonomy");
  const name = useInterestName();
  const [more, setMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const order = orderedInterests(people);
  const shown = more ? order : order.slice(0, INTERESTS_SHOWN);
  // Picked ones outside the first 20 (and own tags) stay in view.
  const own = value.filter((v) => !shown.includes(v as (typeof order)[number]));
  const full = value.length >= INTERESTS_MAX;
  const toggle = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : full ? [...value] : [...value, k]);
  const add = () => {
    const text = draft.trim();
    if (!text) return;
    const check = validateUserText(text, "theme");
    if (!check.ok) return setError(check.message);
    const k = interestOf(text);
    if (!value.includes(k) && !full) onChange([...value, k]);
    setDraft("");
    setError(null);
  };
  return (
    <div className="flex w-full flex-col">
      <div role="group" data-interests aria-label={t("interestsLabel")} className="flex flex-wrap justify-center gap-2">
        {[...shown, ...own].map((k) => {
          const on = value.includes(k);
          return (
            <PanelCapsule key={k} on={on} aria-pressed={on} disabled={!on && full} data-interest={k} onClick={() => toggle(k)} className="disabled:opacity-55">
              {name(k)}
            </PanelCapsule>
          );
        })}
      </div>
      {/* "Show more" and "Add something" right under the choice (CLAUDE.md "Schritt-Layout im Typeform-Stil"). */}
      {!more && order.length > INTERESTS_SHOWN && (
        <button type="button" data-choice-extra onClick={() => setMore(true)} className="mx-auto h-10 rounded-full px-3 text-nav font-medium text-muted hover:text-ink">
          {t("interestsMore")}
        </button>
      )}
      <form
        data-choice-extra
        className="mx-auto flex w-full max-w-[22rem] items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          placeholder={t("interestsAdd")}
          aria-label={t("interestsAdd")}
          aria-invalid={error ? true : undefined}
          disabled={full}
          className="h-10 min-w-0 flex-1 rounded-full bg-[var(--create-field,var(--surface))] px-4 text-body text-ink outline-none placeholder:text-muted focus-visible:ring-[1.5px] focus-visible:ring-ink aria-invalid:ring-[1.5px] aria-invalid:ring-danger"
        />
        <button type="submit" aria-label={t("interestsAddButton")} disabled={!draft.trim() || full} className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-(--text-inverse) disabled:opacity-40">
          <Plus className="size-4" aria-hidden />
        </button>
      </form>
      <p data-choice-extra className={cn("text-center text-small", error ? "text-danger" : "text-muted")} role={error ? "alert" : undefined}>
        {error ?? t("interestsCount", { count: value.length, max: INTERESTS_MAX })}
      </p>
    </div>
  );
}

function Tiles<K extends TaxonKey>({ keys, value, max, onChange, label, word, data }: { keys: readonly K[]; value: readonly K[]; max: number; onChange: (next: K[]) => void; label: string; word: (k: K) => string; data: string }) {
  return (
    <div role="group" aria-label={label} className="grid w-full grid-cols-2 gap-3 md:grid-cols-3">
      {keys.map((k) => {
        const on = value.includes(k);
        const Icon = TAXON_ICON[k as TaxonKey];
        return (
          <button key={k} type="button" data-light-pick aria-pressed={on} disabled={!on && value.length >= max} {...{ [`data-${data}`]: k }} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} className={cn(CARD, on ? ON : OFF)}>
            <Icon aria-hidden className="size-6" strokeWidth={1.75} />
            <span className="text-body-lg font-semibold">{word(k)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ActivitiesStep({ value, onChange }: { value: readonly ActivityKey[]; onChange: (next: ActivityKey[]) => void }) {
  const t = useTranslations("taxonomy");
  return <Tiles keys={OFFERED_ACTIVITIES as readonly ActivityKey[]} value={value.filter((k) => (OFFERED_ACTIVITIES as readonly string[]).includes(k))} max={ACTIVITIES_MAX} onChange={(next) => onChange(next)} label={t("activitiesLabel")} word={(k) => t(`activities.${k}`)} data="activity" />;
}

/** A taxon's word (people or activity). */
export function useTaxonName() {
  const t = useTranslations("taxonomy");
  return (k: TaxonKey) => ((PEOPLE as readonly string[]).includes(k) ? t(`people.${k as PeopleKey}`) : t(`activities.${k as ActivityKey}`));
}
