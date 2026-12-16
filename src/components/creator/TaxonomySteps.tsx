"use client";

// The first two layers as steps (CLAUDE.md "Themes in drei Ebenen"), ONE set for Find my people and Start a House: "Who are your people?"
// (at most 2) and "What do you love doing?" (at most 3, optional). Icon tiles in the flows' option tone; full: the rest is greyed out.
import { useTranslations } from "next-intl";
import { ACTIVITIES, ACTIVITIES_MAX, PEOPLE, PEOPLE_MAX, TAXON_ICON, type ActivityKey, type PeopleKey, type TaxonKey } from "@/lib/data/taxonomy";
import { cn } from "@/lib/utils";

const CARD = "press flex min-h-[clamp(88px,14dvh,128px)] flex-col items-start justify-between gap-2 rounded-3xl p-5 text-left transition-colors duration-150 disabled:opacity-40";
const OFF = "bg-(--create-option) text-ink hover:bg-(--create-option-hover)";
const ON = "bg-ink text-(--text-inverse)";

function Tiles<K extends TaxonKey>({ keys, value, max, onChange, label, word, data }: { keys: readonly K[]; value: readonly K[]; max: number; onChange: (next: K[]) => void; label: string; word: (k: K) => string; data: string }) {
  const t = useTranslations("taxonomy");
  return (
    <div className="flex w-full flex-col gap-3">
      <div role="group" aria-label={label} className="grid w-full grid-cols-2 gap-3 md:grid-cols-4">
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
      <p className="text-small text-muted">{t(data === "people" ? "upToPeople" : "upToActivities", { count: max })}</p>
    </div>
  );
}

export function PeopleStep({ value, onChange }: { value: readonly PeopleKey[]; onChange: (next: PeopleKey[]) => void }) {
  const t = useTranslations("taxonomy");
  return <Tiles keys={PEOPLE} value={value} max={PEOPLE_MAX} onChange={onChange} label={t("peopleLabel")} word={(k) => t(`people.${k}`)} data="people" />;
}

export function ActivitiesStep({ value, onChange }: { value: readonly ActivityKey[]; onChange: (next: ActivityKey[]) => void }) {
  const t = useTranslations("taxonomy");
  return <Tiles keys={ACTIVITIES} value={value} max={ACTIVITIES_MAX} onChange={onChange} label={t("activitiesLabel")} word={(k) => t(`activities.${k}`)} data="activity" />;
}

/** A taxon's word (people or activity). */
export function useTaxonName() {
  const t = useTranslations("taxonomy");
  return (k: TaxonKey) => ((PEOPLE as readonly string[]).includes(k) ? t(`people.${k as PeopleKey}`) : t(`activities.${k as ActivityKey}`));
}
