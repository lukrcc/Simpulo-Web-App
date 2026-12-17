"use client";

// Interests & skills (CLAUDE.md "Interessen, Skills, Crew-Art"): what a person is into (chips with icons, tap instead of typing) and what they
// can share (free short chips + suggestions, ≤ 20 characters, checked by validateUserText "skill"). Used by the profile card (view + edit),
// the one-time "What are you into?" sheet, and the crew's summary on the House page.
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { INTO, INTO_ICON, INTO_MAX, SKILLS_MAX, SKILL_SUGGESTIONS, isInto, type IntoKey } from "@/lib/crewProfile";
import { isActivity } from "@/lib/data/taxonomy";
import { validateUserText } from "@/lib/moderation";
import { cn } from "@/lib/utils";

/** The name of an interest: an activity's own word, else crewProfile.into. */
export function useIntoName() {
  const taxonName = useTaxonName();
  const t = useTranslations("crewProfile.into");
  return (k: IntoKey) => (isActivity(k) ? taxonName(k) : t(k as "outdoor"));
}

/** Interests as chips with icons – several, a second tap takes one off. */
export function IntoChips({ value, onChange, className }: { value: readonly IntoKey[]; onChange: (next: IntoKey[]) => void; className?: string }) {
  const name = useIntoName();
  const t = useTranslations("crewProfile");
  const full = value.length >= INTO_MAX;
  return (
    <div role="group" aria-label={t("editInto")} className={cn("flex flex-wrap gap-2", className)}>
      {INTO.map((k) => {
        const on = value.includes(k);
        const Icon = INTO_ICON[k];
        return (
          <PanelCapsule key={k} aria-pressed={on} on={on} disabled={!on && full} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}>
            <Icon aria-hidden className="size-4" strokeWidth={1.75} />
            {name(k)}
          </PanelCapsule>
        );
      })}
    </div>
  );
}

/** Skills: the chosen ones with ✕, a field (Enter or "Add"), suggestions to tap. */
export function SkillsField({ value, onChange }: { value: readonly string[]; onChange: (next: string[]) => void }) {
  const t = useTranslations("crewProfile");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const full = value.length >= SKILLS_MAX;
  const has = (s: string) => value.some((v) => v.toLowerCase() === s.trim().toLowerCase());
  const add = (raw: string) => {
    const s = raw.trim().replace(/\s+/g, " ");
    if (!s || full || has(s)) return;
    const check = validateUserText(s, "skill");
    if (!check.ok) return setError(check.message);
    onChange([...value, s]);
    setText("");
    setError(null);
  };
  const suggestions = SKILL_SUGGESTIONS.map((k) => t(`skills.${k}`)).filter((s) => !has(s));
  return (
    <div className="flex flex-col gap-2.5">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((s) => (
            <li key={s} className="inline-flex h-9 items-center gap-1 rounded-full bg-(--fill) pl-3.5 pr-1 text-nav font-medium text-ink">
              {s}
              <button type="button" aria-label={t("removeSkill", { skill: s })} onClick={() => onChange(value.filter((v) => v !== s))} className="grid size-7 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink">
                <X aria-hidden className="size-3.5" strokeWidth={2.25} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="text-small text-muted">{t("maxSkills", { count: SKILLS_MAX })}</p>
      ) : (
        <>
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add(text))}
              maxLength={20}
              placeholder={t("addSkill")}
              aria-label={t("addSkill")}
              aria-invalid={Boolean(error) || undefined}
              className="h-11 min-w-0 flex-1 rounded-full bg-(--fill) px-4 text-body text-ink outline-none placeholder:text-muted focus-visible:ring-[1.5px] focus-visible:ring-ink"
            />
            <button type="button" onClick={() => add(text)} disabled={!text.trim()} className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-(--line) px-4 text-nav font-semibold text-ink disabled:opacity-40">
              <Plus aria-hidden className="size-4" strokeWidth={2} />
              {t("addSkillButton")}
            </button>
          </div>
          {error && <p className="text-small text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <PanelCapsule key={s} onClick={() => add(s)}>
                {s}
              </PanelCapsule>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The card's view: "Into" (icons + words) and "Can share" – only what is filled in. */
export function IntoSkillsView({ into, skills, eyebrow }: { into?: readonly string[]; skills?: readonly string[]; eyebrow: string }) {
  const t = useTranslations("crewProfile");
  const name = useIntoName();
  const keys = (into ?? []).filter(isInto);
  return (
    <>
      {keys.length > 0 && (
        <section aria-labelledby="profile-card-into">
          <h3 id="profile-card-into" className={eyebrow}>
            {t("editInto")}
          </h3>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {keys.map((k) => {
              const Icon = INTO_ICON[k];
              return (
                <li key={k} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-(--fill) px-3 text-small font-medium text-ink">
                  <Icon aria-hidden className="size-3.5 text-muted" strokeWidth={1.75} />
                  {name(k)}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {(skills?.length ?? 0) > 0 && (
        <section aria-labelledby="profile-card-skills">
          <h3 id="profile-card-skills" className={eyebrow}>
            {t("editSkills")}
          </h3>
          <p className="mt-2 text-body text-ink">{skills!.join(" · ")}</p>
        </section>
      )}
    </>
  );
}
