"use client";

// The first two layers as steps, ONE set for Find my people and Start a House (CLAUDE.md "Find my people – 8 Kategorien"): "Who do you
// want to live with?" – 8 categories as dark tiles (4 × 2, phones 2 × 4), "Open to all" first, orange and exclusive – and "What do you love
// doing?" (the activities that aren't categories, optional). Full: the rest is greyed out.
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { ACTIVITIES_MAX, OFFERED_ACTIVITIES, PEOPLE, PEOPLE_MAX, TAXON_ICON, type ActivityKey, type PeopleKey, type TaxonKey } from "@/lib/data/taxonomy";
import { cn } from "@/lib/utils";

const CARD = "press flex min-h-[clamp(88px,14dvh,128px)] flex-col items-start justify-between gap-2 rounded-3xl p-5 text-left transition-colors duration-150 disabled:opacity-40";
const OFF = "bg-(--create-option) text-ink hover:bg-(--create-option-hover)";
const ON = "bg-ink text-(--text-inverse)";

/** The category tiles (CLAUDE.md "Find my people – 8 Kategorien"): warm anthracite (`--category-tile`), white title, grey line, the icon
 *  orange; "Open to all" filled orange with white words and ✦. Picked: an orange edge (Open to all: white) + a check top right, a touch lighter. */
const TILE = "press relative flex h-full min-h-[clamp(96px,15dvh,136px)] flex-col items-start justify-between gap-3 rounded-3xl p-5 text-left ring-inset transition-[background-color,box-shadow] duration-150 disabled:opacity-40";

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
    <div role="group" aria-label={t("peopleLabel")} className="grid w-full auto-rows-fr grid-cols-2 gap-3 md:grid-cols-4">
      {PEOPLE.map((k) => {
        const on = value.includes(k);
        const open = k === "open";
        const Icon = TAXON_ICON[k];
        const sub = t(`peopleSub.${k}`);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            disabled={!on && !open && full}
            data-people={k}
            onClick={() => onChange(pickCategory(value, k))}
            className={cn(
              TILE,
              open ? "bg-(--brand-action-fill) text-on-signal hover:bg-(--brand-action-fill-hover)" : "bg-(--category-tile) text-(--category-tile-ink) hover:bg-(--category-tile-hover)",
              on && (open ? "ring-2 ring-on-signal" : "bg-(--category-tile-hover) ring-2 ring-(--brand-action)"),
            )}
          >
            {on && (
              <span aria-hidden className={cn("absolute right-3 top-3 grid size-6 place-items-center rounded-full", open ? "bg-on-signal text-(--brand-action-fill)" : "bg-(--brand-action) text-on-signal")}>
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            )}
            {open ? <span aria-hidden className="text-h3 leading-none">✦</span> : <Icon aria-hidden className="size-6 text-(--brand-action)" strokeWidth={1.75} />}
            <span className="flex flex-col">
              <span className="text-body-lg font-semibold">{t(`people.${k}`)}</span>
              {sub && <span className={cn("text-small", open ? "text-on-signal/85" : "text-(--category-tile-muted)")}>{sub}</span>}
            </span>
          </button>
        );
      })}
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
          <button key={k} type="button" aria-pressed={on} disabled={!on && value.length >= max} {...{ [`data-${data}`]: k }} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} className={cn(CARD, on ? ON : OFF)}>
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
