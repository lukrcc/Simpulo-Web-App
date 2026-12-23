"use client";

// The crew-mix choice (CLAUDE.md "Crew-Mix als Host-Einstellung") – Start a House › House preferences and Manage House › Settings: four
// capsules with one line of hint each, and for women/men the option to let diverse people ask too. A host can only pick "only women" /
// "only men" for their own side (a host is part of the crew).
import { useTranslations } from "next-intl";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Switch } from "@/components/ui/Switch";
import { CREW_MIXES, type CrewMix, type Gender } from "@/lib/crewMix";
import { CrewMixIcon } from "@/components/ui/CrewMixIcon";

export function CrewMixField({ value, diverse, hostGender, onChange }: { value: CrewMix; diverse: boolean; hostGender?: Gender; onChange: (mix: CrewMix, diverse: boolean | undefined) => void }) {
  const t = useTranslations("house.crewMix");
  const options = CREW_MIXES.filter((m) => (m === "women" ? hostGender === "woman" : m === "men" ? hostGender === "man" : true));
  return (
    <div data-crew-mix-field className="flex flex-col gap-2">
      <span className="text-small font-semibold text-ink">{t("title")}</span>
      <div role="radiogroup" aria-label={t("title")} className="flex flex-wrap gap-2">
        {options.map((m) => (
          <PanelCapsule key={m} role="radio" aria-checked={value === m} on={value === m} onClick={() => onChange(m, undefined)} className="gap-1.5">
            <CrewMixIcon mix={m} className="size-4" />
            {t(`label.${m}`)}
          </PanelCapsule>
        ))}
      </div>
      <p className="text-small text-muted">{t(`hint.${value}`)}</p>
      {(value === "women" || value === "men") && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-body text-ink">{t("diverse")}</span>
          <Switch on={diverse} label={t("diverse")} onChange={(on) => onChange(value, on)} noTooltip />
        </div>
      )}
    </div>
  );
}
