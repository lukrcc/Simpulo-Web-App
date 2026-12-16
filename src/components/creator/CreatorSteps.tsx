"use client";

// The three creator steps (CLAUDE.md "Creator-Unterschritte"), ONE set for Start a House and Find my people – only after "Creator" was picked
// as a theme: "What do you create?" (several, with icons, Next) · "Your size" (4 cards, moves on) · "Filming in the House?" (No · Some ·
// Stream House, each with a sentence, moves on). The cards in the flows' option tone (--create-option).
import { Camera, Mic, Radio, Smartphone, Video, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { CREATOR_FORMATS, CREATOR_SIZES, FILMING, sizeKey, type CreatorFormat, type CreatorSize, type Filming } from "@/lib/creator";
import { cn } from "@/lib/utils";

export const FORMAT_ICON: Record<CreatorFormat, LucideIcon> = { irl: Radio, video: Video, short: Smartphone, photo: Camera, podcast: Mic };

const CARD = "press flex flex-col items-start gap-2 rounded-3xl p-5 text-left transition-colors duration-150";
const OFF = "bg-(--create-option) text-ink hover:bg-(--create-option-hover)";
const ON = "bg-ink text-(--text-inverse)";

export function CreatorFormatsStep({ value, onChange }: { value: readonly CreatorFormat[]; onChange: (next: CreatorFormat[]) => void }) {
  const t = useTranslations("creator");
  return (
    <div role="group" aria-label={t("formatsLabel")} className="grid w-full grid-cols-2 gap-3 md:grid-cols-3">
      {CREATOR_FORMATS.map((f) => {
        const on = value.includes(f);
        const Icon = FORMAT_ICON[f];
        return (
          <button key={f} type="button" aria-pressed={on} data-creator-format={f} onClick={() => onChange(on ? value.filter((x) => x !== f) : [...value, f])} className={cn(CARD, "min-h-[clamp(96px,16dvh,140px)] justify-between", on ? ON : OFF)}>
            <Icon aria-hidden className="size-6" strokeWidth={1.75} />
            <span className="text-body-lg font-semibold">{t(`formats.${f}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CreatorSizeStep({ value, onPick }: { value: CreatorSize | null; onPick: (size: CreatorSize) => void }) {
  const t = useTranslations("creator");
  return (
    <div className="flex w-full flex-col gap-3">
      <div role="radiogroup" aria-label={t("sizeLabel")} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CREATOR_SIZES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={value === s} data-creator-size={s} onClick={() => onPick(s)} className={cn(CARD, "min-h-[clamp(96px,16dvh,140px)] justify-center", value === s ? ON : OFF)}>
            <span className="text-h3">{t(`sizes.${sizeKey(s)}`)}</span>
            <span className={cn("text-small", value === s ? "opacity-75" : "text-muted")}>{t("followers")}</span>
          </button>
        ))}
      </div>
      <p className="text-small text-muted">{t("selfReported")}</p>
    </div>
  );
}

export function CreatorFilmingStep({ value, onPick }: { value: Filming | null; onPick: (filming: Filming) => void }) {
  const t = useTranslations("creator");
  return (
    <div role="radiogroup" aria-label={t("filmingLabel")} className="grid w-full grid-cols-1 gap-3 md:grid-cols-3">
      {FILMING.map((f) => (
        <button key={f} type="button" role="radio" aria-checked={value === f} data-creator-filming={f} onClick={() => onPick(f)} className={cn(CARD, "min-h-[clamp(120px,22dvh,190px)]", value === f ? ON : OFF)}>
          <span className="text-h3">{t(`filming.${f}.name`)}</span>
          <span className={cn("text-body", value === f ? "opacity-75" : "text-muted")}>{t(`filming.${f}.text`)}</span>
        </button>
      ))}
    </div>
  );
}

/** The formats as small icons (House card, under the title). */
export function FormatIcons({ formats, className }: { formats: readonly CreatorFormat[]; className?: string }) {
  const t = useTranslations("creator");
  if (formats.length === 0) return null;
  return (
    <span data-format-icons className={cn("inline-flex items-center gap-1.5", className)} aria-label={formats.map((f) => t(`formats.${f}`)).join(", ")} role="img">
      {formats.map((f) => {
        const Icon = FORMAT_ICON[f];
        return <Icon key={f} aria-hidden className="size-3.5" strokeWidth={2} />;
      })}
    </span>
  );
}
