"use client";
import { CrewMixField } from "@/components/stay/CrewMixField";
import type { Gender } from "@/lib/crewMix";
import { CardCover } from "@/components/HouseCard";
import { coverChoicesOf } from "@/lib/covers/getHouseCover";
import { ThemeIcon } from "@/components/creator/ThemeIcon";

// Start a House – the new flow's own steps (CLAUDE.md "Start a House – vier Schritte"): Start (from scratch), "Where & when?" (place, month,
// how long → the dates), "Crew & place" (people; a link or the crew decides) and the Review (title made by itself, join, "Offer something?").
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Globe, ImagePlus, Link2, Lock, Minus, Plus, UserCheck, X, type LucideIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { houseTemplates } from "@/lib/data/houseTemplates";
import { Img } from "@/components/ui/Img";
import { autoHouseImage, houseImagesFor, photoChoicesFor } from "@/lib/data/houseImages";
import { Shelf } from "@/components/ui/Shelf";
import { BudgetField, LanguagesField } from "@/components/find/PreferenceFields";
import { HouseCard } from "@/components/HouseCard";
import { upcomingMonths } from "@/components/form/MonthChips";
import { MonthCapsules } from "@/components/form/MonthCapsules";
import { formInput } from "@/components/form/FormLayout";
import { NEW_CREW_MAX, PEOPLE_MAX, PEOPLE_MIN } from "@/config/open-house-steps";
import { DURATION_STEPS, nearestDurationStep } from "@/config/durations";

import { useFormat } from "@/i18n/format";
import { placeLinksFor } from "@/lib/placeLinks";
import { track } from "@/lib/analytics";
import { useFormatLocale } from "@/i18n/formatLocale";
import type { Currency, Stay } from "@/lib/types";
import { addDays, cn, housePhotos, VIBES } from "@/lib/utils";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { WHY_MAX } from "@/config/policies";
import { extraHue, HOUSE_EXTRA_KEYS, HOUSE_EXTRAS, HOUSE_EXTRAS_MAX, type HouseExtraKey } from "@/config/houseExtras";
import { PlaceSearch } from "./PlaceSearch";
import type { Vibe } from "@/lib/mock";
import { ErrorLine, OfferFields, WhereStep, type StepProps } from "./HouseSteps";
import { bedroomsNeededOf, CONTENT_HOUSE_RULES, CUSTOM_VIBE_MAX, customIsMain, fieldId, hasCoverPhoto, formPlaceOf, mainThemeOf, monthBounds, simpuloPick, simpuloRent, TITLE_MAX_NEW, type FormState } from "./model";
import { freeFor } from "./SimpuloPlacesStep";
import { PlaceCard } from "@/components/places/PlaceCard";
import { Switch } from "@/components/ui/Switch";
import { publicPlaces, roomsOf } from "@/lib/simpuloPlaces";
import { checkPlaceLink, countryOfPlace, sourceHref, sourcesForCountry } from "@/lib/data/placeSearchSources";
import { currencySymbol } from "@/lib/currency";
import { FIRST_MONTH_FEE_PERCENT, withGuestFee } from "@/lib/fees";
import { useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import type { Place } from "@/lib/types";

/* ───────────────────────── 0 · Start ───────────────────────── */

/**
 * Step 0 in two rows (CLAUDE.md "Start a House – Schritt 0 in zwei Reihen"):
 *   "Continue" – only with something in it: the person's drafts (compact flat cards: a small picture left, title, place, a progress bar, ✕)
 *   and "Host again" for Houses they hosted that are over (a click copies one as a new draft and opens the review). Houses they were only a
 *   guest in never stand here.
 *   "Start new" – "From scratch" first, then the ideas (templates), Explore's card size.
 * Both rows start flush on the page's left margin (with the heading) and run out to the window's right edge, sideways with round arrows.
 */
/** Step 0 shows at most this many templates (the first of lib/data/houseTemplates.ts). */
const START_TEMPLATES = 10;

/** A draft on step 0: its form (title and picture come from it), how far it got (0–1), open and delete. */
export interface StartDraft {
  id: string;
  form: FormState;
  progress: number;
  stepsLeft: number;
  open: () => void;
  remove: () => void;
}

/** A House the person hosted that is over – "Host again" copies it. */
export interface StartHostAgain {
  stay: Stay;
  open: () => void;
}

export function StartStep({ onScratch, onTemplate, drafts = [], hostAgain = [] }: { onScratch: () => void; onTemplate: (template: Stay) => void; drafts?: StartDraft[]; hostAgain?: StartHostAgain[] }) {
  const t = useTranslations("create.newFlow.start");
  // At most START_TEMPLATES, in the list's order.
  const templates = useMemo(() => houseTemplates().slice(0, START_TEMPLATES), []);
  // No cover twice in the row (CLAUDE.md "Start a House – Einstieg aufgeräumt"): a cover already shown takes the idea's next own photo,
  // else one of its place's pictures.
  const covers = useMemo(() => {
    const used = new Set<string>();
    const out = new Map<string, string[]>();
    for (const s of templates) {
      const own = housePhotos(s);
      const cover = [...coverChoicesOf(s).map((c) => c.src), ...own].find((p) => !used.has(p)) ?? houseImagesFor(`${s.location.city}, ${s.region}`, Infinity).map((i) => i.src).find((p) => !used.has(p)) ?? own[0];
      if (!cover) continue;
      used.add(cover);
      out.set(s.id, [cover, ...own.filter((p) => p !== cover)]);
    }
    return out;
  }, [templates]);
  // The drafts' and "Host again" pictures, none twice in their row either (CLAUDE.md "Start a House – Einstieg-Fixes").
  const continuePhotos = useMemo(() => {
    const used = new Set<string>();
    const pick = (wanted: string, place: string) => {
      const photo = [wanted, ...photoChoicesFor(place, 12).map((i) => i.src)].find((p) => p && !used.has(p)) ?? wanted;
      used.add(photo);
      return photo;
    };
    const out = new Map<string, string>();
    for (const d of drafts) out.set(d.id, pick(draftPhotoOf(d.form), d.form.city.trim() || d.form.region.trim()));
    for (const h of hostAgain) out.set(h.stay.id, pick(housePhotos(h.stay)[0] ?? "", h.stay.location?.city || h.stay.city || ""));
    return out;
  }, [drafts, hostAgain]);
  // At most ONE draft (CLAUDE.md "Start a House – Einstiegsseite wie Explore"): Host again first, then the draft.
  const draft = drafts[0];
  const hasContinue = Boolean(draft) || hostAgain.length > 0;
  // The ideas' cards are Explore's own: the same Shelf, the same .explore-slide width (4 a row from 1280px, "From scratch" counted, phones
  // Explore's phone width), the same HouseCard – nothing copied.
  const slideClass = "explore-slide shrink-0";
  return (
    // Explore's page layout (CLAUDE.md "Start a House – Einstiegsseite wie Explore"): the same container and margins, a normal page height
    // (it scrolls when it must) – no FlowShell, no centred height-limited frame. The heading centred, a small gap on top.
    <div data-start-page className="page-container explore-width flex flex-col pb-16 pt-[clamp(8px,2dvh,24px)]">
      <h1 className="text-center text-h1 text-ink">{t("heading")}</h1>
      {hasContinue && (
        <section aria-label={t("continueRow")} className="mt-4">
          <Shelf variant="flat" top="mt-2">
            {hostAgain.map((h) => (
              <HostAgainCard key={h.stay.id} item={h} photo={continuePhotos.get(h.stay.id)} />
            ))}
            {draft && <DraftStartCard key={draft.id} draft={draft} photo={continuePhotos.get(draft.id)} />}
          </Shelf>
        </section>
      )}
      <section aria-label={t("newRow")} className="mt-2">
      <Shelf variant="flat" top="mt-4">
        {/* From scratch: a card frame like the ideas' (4:5, the same proportional corner), its body starting under the tab's height – level
            with the ideas' bodies; light (white with a fine edge; dark #1C1C1E), the big orange ＋ in a soft circle, centred with its words. */}
        <div data-template-row-card className={cn("notch-frame relative aspect-4/5", slideClass)}>
          <button type="button" onClick={onScratch} data-scratch-card className="press absolute inset-x-0 bottom-0 top-(--card-tab-h) flex flex-col items-center justify-center gap-4 rounded-(--card-r) border border-(--category-tile-edge) bg-(--category-tile) p-6 text-center text-ink transition-shadow duration-150 hover:shadow-(--shadow-md)">
            <span aria-hidden className="grid size-20 place-items-center rounded-full bg-(--next-step-circle) text-ink">
              <Plus className="size-10" strokeWidth={2} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-h3">{t("scratch")}</span>
              <span className="text-small text-muted">{t("scratchText")}</span>
            </span>
          </button>
        </div>
        {templates.map((template) => (
          <div key={template.id} data-template data-template-row-card className={slideClass}>
            <HouseCard stay={template} variant="shelf" photos={covers.get(template.id)} onOpen={() => onTemplate(template)} plain />
          </div>
        ))}
      </Shelf>
      </section>
    </div>
  );
}

/** The compact card of the Continue row: a small picture left, the words right; about half the ideas' height. */
const CONTINUE_CARD = "relative flex h-[clamp(112px,16dvh,148px)] w-[80vw] shrink-0 md:w-[clamp(280px,30vw,380px)]";

/* ───────────────────────── 1 · Where & when ───────────────────────── */

/** A big choice card – one question a screen (CLAUDE.md "Start a House – eine Frage pro Bildschirm"): title + one line, picked graphite. */
export function ChoiceCard({ on, title, text, onClick, icon: Icon, find = false }: { on: boolean; title: string; text: string; onClick: () => void; icon?: LucideIcon; /** Find people's one pick style (CLAUDE.md "Find people – Flow überarbeitet"): white, picked an orange edge + ✓, no fill */ find?: boolean }) {
  if (find)
    return (
      <button type="button" role="radio" aria-checked={on} onClick={onClick} className="find-pick press relative flex min-h-[clamp(104px,18dvh,170px)] flex-col items-start gap-2 rounded-3xl p-6 text-left">
        {on && (
          <span aria-hidden className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-ink text-inverse">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        )}
        {Icon && <Icon aria-hidden className="size-6" strokeWidth={1.75} />}
        <span className="text-h3">{title}</span>
        <span className="text-body text-muted">{text}</span>
      </button>
    );
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("press flex min-h-[clamp(120px,22dvh,190px)] flex-col items-start gap-2 rounded-3xl p-6 text-left transition-colors duration-150", on ? "bg-ink text-inverse" : "bg-(--create-option) text-ink hover:bg-(--create-option-hover)")}>
      {Icon && <Icon aria-hidden className="size-6" strokeWidth={1.75} />}
      <span className="text-h3">{title}</span>
      <span className={cn("text-body", on ? "opacity-75" : "text-muted")}>{text}</span>
    </button>
  );
}

/**
 * 1.1 "Where?": always the search and its list (the popular places) – a click picks and moves on; back here, the place picked is marked in
 * the list and the field is empty. A window of the host's own place keeps its fixed place.
 */
export function WherePickStep(props: StepProps & { today: string; onPicked: () => void }) {
  const { form, patch, touch, errorOf, onPicked } = props;
  if (form.placeId) return <WhereStep {...props} editing={false} part="where" />;
  const picked = form.city.trim() || form.region.split(",")[0].trim();
  return (
    <div id={fieldId("region")}>
      <PlaceSearch
        id="create-place-search"
        selected={picked}
        onPick={(pick) => {
          patch(pick.kind === "place" ? formPlaceOf(pick.place) : { region: pick.text.slice(0, 80), city: "" });
          touch("region");
          onPicked();
        }}
      />
      <ErrorLine text={errorOf("region")} />
    </div>
  );
}

/** 1.2 "Flexible or exact dates?": two big cards; switching keeps what fits (month ↔ the start's month, the step ↔ the range). */
export function DateModeStep({ form, patch, today, onPicked }: StepProps & { today: string; onPicked: () => void }) {
  const t = useTranslations("create.newFlow");
  const exact = form.datesMode === "exact";
  const step = Math.min(Math.max(0, form.durationStep), DURATION_STEPS.length - 1);
  const nights = form.startDate && form.endDate ? Math.round((Date.parse(form.endDate) - Date.parse(form.startDate)) / 86_400_000) : 0;
  const toExact = () => {
    if (form.startDate && form.endDate) return patch({ datesMode: "exact" });
    const min = today ? addDays(today, 1) : "";
    const first = form.month ? `${form.month}-01` : "";
    const start = first && min && first < min ? min : first;
    patch({ datesMode: "exact", ...(start && { startDate: start, endDate: addDays(start, DURATION_STEPS[step].days) }) });
  };
  const toFlexible = () => {
    const i = nights > 0 ? nearestDurationStep(nights) : step;
    patch({ datesMode: "flexible", month: form.startDate ? form.startDate.slice(0, 7) : form.month, monthEnd: "", durationStep: i, durationDays: DURATION_STEPS[i].days });
  };
  return (
    <div>
      <div role="radiogroup" aria-label={t("timeMode")} className="grid max-w-3xl grid-cols-1 gap-3 md:grid-cols-2">
        <ChoiceCard on={!exact} title={t("flexible")} text={t("flexibleText")} onClick={() => { if (exact) toFlexible(); onPicked(); }} />
        <ChoiceCard on={exact} title={t("exactTitle")} text={t("exactText")} onClick={() => { if (!exact) toExact(); onPicked(); }} />
      </div>
      <p className="mt-3 text-small text-muted">{t("changeLater")}</p>
    </div>
  );
}

/** 1.3 Flexible: "How long?" – a big stepper over the fixed steps. Exact: the calendar picking a range, its nights small under it. */
export function LengthStep({ form, patch, errorOf, today }: StepProps & { today: string }) {
  const t = useTranslations("create.newFlow");
  const tSteps = useTranslations("common.durationSteps");
  const months = today ? upcomingMonths(new Date(`${today}T00:00:00Z`)) : [];
  const step = Math.min(Math.max(0, form.durationStep), DURATION_STEPS.length - 1);
  const setStep = (i: number) => patch({ durationStep: i, durationDays: DURATION_STEPS[i].days });
  const nights = form.datesMode === "exact" && form.startDate && form.endDate ? Math.round((Date.parse(form.endDate) - Date.parse(form.startDate)) / 86_400_000) : 0;
  if (form.datesMode === "exact") {
    return (
      <div>
        <DayCalendar start={form.startDate} end={form.endDate} min={today ? addDays(today, 1) : ""} startMonth={form.startDate.slice(0, 7) || form.month || months[0] || ""} onPick={(startDate, endDate) => patch({ startDate, endDate, month: startDate.slice(0, 7), ...(endDate && { durationDays: Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) }) })} />
        <p className="mt-1 text-small text-muted" aria-live="polite">{nights > 0 ? t("nightsCount", { count: nights }) : form.startDate ? t("pickEnd") : t("pickStart")}</p>
        <ErrorLine text={errorOf("startDate") ?? errorOf("endDate")} />
      </div>
    );
  }
  return <BigStepper label={t("duration")} value={tSteps(DURATION_STEPS[step].key)} canDown={step > 0} canUp={step < DURATION_STEPS.length - 1} onDown={() => setStep(step - 1)} onUp={() => setStep(step + 1)} downLabel={t("fewer")} upLabel={t("more")} />;
}

/** 1.4 (flexible only) "Which month?": the month capsules of the next 12 months. */
export function MonthStep({ form, patch, errorOf, today, allowedMonths }: StepProps & { today: string; allowedMonths?: readonly string[] }) {
  const t = useTranslations("create.newFlow");
  const months = today ? upcomingMonths(new Date(`${today}T00:00:00Z`)) : [];
  return (
    <div>
      <MonthCapsules id={fieldId("month")} months={months} label={t("month")} isOn={(m) => form.month === m} onPick={(month) => patch({ month, monthEnd: "" })} isDisabled={allowedMonths ? (m) => !allowedMonths.includes(m) : undefined} />
      <ErrorLine text={errorOf("month")} />
      <p className="mt-3 text-small text-muted">{t("datesWithCrewNote")}</p>
    </div>
  );
}

/** A big − value + stepper (how long, how many) – the value large in the middle. */
function BigStepper({ label, value, canDown, canUp, onDown, onUp, downLabel, upLabel, id }: { label: string; value: string | number; canDown: boolean; canUp: boolean; onDown: () => void; onUp: () => void; downLabel: string; upLabel: string; id?: string }) {
  const btn = "grid size-14 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-(--chip-bg-hover) disabled:opacity-35";
  return (
    <div role="group" aria-label={label} id={id} className="mx-auto flex w-fit items-center gap-6">
      <button type="button" aria-label={downLabel} disabled={!canDown} onClick={onDown} className={btn}>
        <Minus aria-hidden className="size-5" />
      </button>
      <span className="min-w-40 text-center text-h1 tabular-nums text-ink" aria-live="polite">{value}</span>
      <button type="button" aria-label={upLabel} disabled={!canUp} onClick={onUp} className={btn}>
        <Plus aria-hidden className="size-5" />
      </button>
    </div>
  );
}

/* ───────────────────────── 2 · About ───────────────────────── */

/** At most this many themes together (the first is the main one). */
const MAX_THEMES = 3;

/**
 * 2.1 "What's the House about?": theme capsules, up to 3 together, "+ Own theme" (the field and its one text check). The first picked is
 * the card's main theme.
 */
export function ThemesStep({ form, patch, errorOf }: StepProps) {
  const t = useTranslations("create.house");
  const format = useFormat();
  const custom = form.customVibe !== null;
  const count = (form.vibe ? 1 : 0) + form.moreVibes.length + (custom ? 1 : 0);
  const isOn = (v: Vibe) => form.vibe === v || form.moreVibes.includes(v);
  const toggle = (v: Vibe) => {
    if (form.vibe === v) return patch({ vibe: form.moreVibes[0] ?? "", moreVibes: form.moreVibes.slice(1), ownThemeFirst: custom && (form.ownThemeFirst || form.moreVibes.length === 0) });
    if (form.moreVibes.includes(v)) return patch({ moreVibes: form.moreVibes.filter((x) => x !== v) });
    if (count >= MAX_THEMES) return;
    if (!form.vibe) return patch({ vibe: v, ownThemeFirst: custom });
    patch({ moreVibes: [...form.moreVibes, v] });
  };
  const toggleOwn = () => {
    if (custom) return patch({ customVibe: null, ownThemeFirst: false });
    if (count >= MAX_THEMES) return;
    patch({ customVibe: "", ownThemeFirst: !form.vibe });
  };
  return (
    <div id={fieldId("vibe")} className="space-y-4">
      <div role="group" aria-label={t("vibe")} className="flex flex-wrap gap-1.5">
        {VIBES.map((v) => (
          <PanelCapsule key={v.key} on={isOn(v.key)} aria-pressed={isOn(v.key)} disabled={!isOn(v.key) && count >= MAX_THEMES} onClick={() => toggle(v.key)} className="inline-flex items-center gap-1.5 disabled:opacity-40">
            <ThemeIcon vibe={v.key} />
            {format.vibe(v.key)}
          </PanelCapsule>
        ))}
        <PanelCapsule on={custom} aria-pressed={custom} disabled={!custom && count >= MAX_THEMES} onClick={toggleOwn} className="disabled:opacity-40">
          {t("ownTheme")}
        </PanelCapsule>
      </div>
      {custom && (
        <div className="flex max-w-80 items-center gap-3">
          <input autoFocus value={form.customVibe ?? ""} maxLength={CUSTOM_VIBE_MAX} onChange={(e) => patch({ customVibe: e.target.value })} placeholder={t("customPlaceholder")} aria-label={t("customLabel")} aria-invalid={Boolean(errorOf("vibe")) || undefined} className={cn(formInput, "min-w-0 flex-1 rounded-full outline-none focus-visible:outline-none")} />
          {(form.customVibe ?? "").length >= 15 && (
            <span aria-live="polite" className="shrink-0 text-small tabular-nums text-muted">
              {t("customCount", { count: (form.customVibe ?? "").length, max: CUSTOM_VIBE_MAX })}
            </span>
          )}
        </div>
      )}
      <ErrorLine text={errorOf("vibe")} />
    </div>
  );
}

/** 2.2 "What's the vibe?": three big cards, each with one line of what it looks like (Balanced by default). */
export function HouseVibeStep({ form, patch }: StepProps) {
  const t = useTranslations("create.newFlow");
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div role="radiogroup" aria-label={t("vibeLabel")} className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(["own", "balanced", "together"] as const).map((v) => (
          <ChoiceCard key={v} on={form.houseVibe === v} title={t(`vibes.${v}.name`)} text={t(`vibes.${v}.example`)} onClick={() => patch({ houseVibe: v })} />
        ))}
      </div>
      {/* "What kind of crew?" is hidden (CLAUDE.md "Karten radikal vereinfacht"); `crewMix` stays in the data model. */}
    </div>
  );
}

/**
 * A calm calendar (one month, ‹ ›) picking a range: the first tap the start, the second the end (an earlier day starts again); its cells grow
 * with the window's height.
 */
function DayCalendar({ start, end, min, startMonth, onPick }: { start: string; end: string; min: string; startMonth: string; onPick: (start: string, end: string) => void }) {
  const t = useTranslations("create.newFlow");
  const format = useFormatter();
  const [month, setMonth] = useState(startMonth || (min ? min.slice(0, 7) : ""));
  if (!month) return null;
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  const shift = (n: number) => {
    const d = new Date(`${first}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
  };
  // A start without an end: a later day is the end. Otherwise (nothing yet, a full range, or an earlier day) a new start.
  const pick = (day: string) => (start && !end && day > start ? onPick(start, day) : onPick(day, ""));
  const weekdays = Array.from({ length: 7 }, (_, i) => format.dateTime(new Date(Date.UTC(2024, 0, 1 + i)), { weekday: "narrow", timeZone: "UTC" }));
  const canBack = !min || month > min.slice(0, 7);
  return (
    <div id={fieldId("startDate")} className="w-full max-w-sm">
      <div className="mb-1 flex items-center justify-between">
        <button type="button" aria-label={t("prevMonth")} disabled={!canBack} onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-full text-ink hover:bg-(--fill) disabled:opacity-30">
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <span className="text-small font-semibold text-ink">{format.dateTime(new Date(`${first}T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" })}</span>
        <button type="button" aria-label={t("nextMonth")} onClick={() => shift(1)} className="grid size-8 place-items-center rounded-full text-ink hover:bg-(--fill)">
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {weekdays.map((w, i) => (
          <span key={i} aria-hidden className="text-eyebrow text-muted">
            {w}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const before = Boolean(min) && day < min;
          const isEdge = day === start || day === end;
          const inside = Boolean(start && end) && day > start && day < end;
          return (
            <button
              key={day}
              type="button"
              disabled={before}
              aria-pressed={isEdge || inside}
              aria-label={format.dateTime(new Date(`${day}T00:00:00Z`), { day: "numeric", month: "long", timeZone: "UTC" })}
              onClick={() => pick(day)}
              className={cn("h-[clamp(24px,3.6dvh,40px)] text-small tabular-nums transition-colors disabled:opacity-30", isEdge ? "rounded-full bg-(--chip-on-bg) font-semibold text-(--chip-on-text) shadow-[inset_0_0_0_1.5px_var(--text)]" : inside ? "bg-(--search-chip) text-ink" : "rounded-full text-ink hover:bg-(--fill)")}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── 3 · Crew & place ───────────────────────── */

/** The people (the host included): − n + (min 2). */
export function PeopleStepper({ form, patch, errorOf, minSpots, maxSpots }: StepProps & { minSpots: number; maxSpots?: number }) {
  const t = useTranslations("create.newFlow.rooms");
  const min = Math.max(PEOPLE_MIN, minSpots);
  const max = Math.min(PEOPLE_MAX, maxSpots ?? PEOPLE_MAX);
  const setPeople = (n: number) => patch({ spotsTotal: n, hostRoom: Math.min(form.hostRoom, n - 1) });
  return (
    <div>
      <p className="mb-2 text-small text-muted">{t("people")}</p>
      <div className="flex items-center gap-4" id={fieldId("spotsTotal")}>
        <button type="button" aria-label={t("fewer")} disabled={form.spotsTotal <= min} onClick={() => setPeople(form.spotsTotal - 1)} className="grid size-11 place-items-center rounded-full bg-(--fill) text-ink disabled:opacity-35">
          <Minus aria-hidden className="size-4" />
        </button>
        <span className="w-10 text-center text-h1 tabular-nums text-ink">{form.spotsTotal}</span>
        <button type="button" aria-label={t("more")} disabled={form.spotsTotal >= max} onClick={() => setPeople(form.spotsTotal + 1)} className="grid size-11 place-items-center rounded-full bg-(--fill) text-ink disabled:opacity-35">
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
      <ErrorLine text={errorOf("spotsTotal")} />
    </div>
  );
}

/** 3.1 "How many people?" (including you): a big stepper, a fixed number, 2–12. */
export function YourCrewStep({ form, patch, errorOf, minSpots, maxSpots }: StepProps & { minSpots: number; maxSpots?: number }) {
  const t = useTranslations("create.newFlow.rooms");
  const min = Math.max(PEOPLE_MIN, minSpots);
  const max = Math.min(NEW_CREW_MAX, maxSpots ?? NEW_CREW_MAX);
  const setPeople = (n: number) => patch({ spotsTotal: n, hostRoom: Math.min(form.hostRoom, n - 1) });
  return (
    <div>
      <BigStepper id={fieldId("spotsTotal")} label={t("people")} value={form.spotsTotal} canDown={form.spotsTotal > min} canUp={form.spotsTotal < max} onDown={() => setPeople(form.spotsTotal - 1)} onUp={() => setPeople(form.spotsTotal + 1)} downLabel={t("fewer")} upLabel={t("more")} />
      <ErrorLine text={errorOf("spotsTotal")} />
    </div>
  );
}

/** "Anyone sharing a room?" (CLAUDE.md "Start a House – vorgefilterte Unterkunfts-Links"): bedrooms needed, one per person by default, at least 1. */
export function BedroomsStep({ form, patch }: StepProps) {
  const t = useTranslations("create.newFlow.rooms");
  const value = bedroomsNeededOf(form);
  const set = (n: number) => patch({ bedroomsNeeded: n });
  return <BigStepper id={fieldId("bedroomsNeeded")} label={t("bedrooms")} value={value} canDown={value > 1} canUp={value < form.spotsTotal} onDown={() => set(value - 1)} onUp={() => set(value + 1)} downLabel={t("fewerRooms")} upLabel={t("moreRooms")} />;
}

/**
 * "House preferences" (CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only"): optional – the crew's budget a person a month,
 * the House's languages, "Women only House" (only when the host's profile says woman). The same fields as Find people.
 */
export function HousePrefsStep({ form, patch, hostGender }: StepProps & { hostGender?: Gender }) {
  return (
    <div className="mx-auto flex w-full max-w-[36rem] flex-col gap-6">
      <BudgetField value={form.crewBudget} onChange={(crewBudget) => patch({ crewBudget })} />
      <LanguagesField value={form.languages.length ? form.languages : ["English"]} onChange={(languages) => patch({ languages })} />
      {/* The crew mix (CLAUDE.md "Crew-Mix als Host-Einstellung") – replaces the women-only switch. */}
      <CrewMixField value={form.genderMix} diverse={form.genderMixDiverse ?? false} hostGender={hostGender} onChange={(genderMix, genderMixDiverse) => patch({ genderMix, genderMixDiverse, who: genderMix === "women" ? "women" : "mixed" })} />
    </div>
  );
}

/**
 * "What does the House have?" (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): the fixed list as capsules, several, at most 6 –
 * each with its icon; optional (Next says "Skip" while none is picked, like the other optional steps).
 */
export function HouseExtrasStep({ form, patch }: StepProps) {
  const t = useTranslations("house.extras");
  const picked = form.houseExtras;
  const full = picked.length >= HOUSE_EXTRAS_MAX;
  const toggle = (k: HouseExtraKey) => patch({ houseExtras: picked.includes(k) ? picked.filter((x) => x !== k) : full ? picked : [...picked, k] });
  return (
    <div className="flex flex-col items-center gap-3">
      <div role="group" aria-label={t("pickLabel")} className="flex flex-wrap justify-center gap-3">
        {HOUSE_EXTRA_KEYS.map((k) => {
          const Icon = HOUSE_EXTRAS[k].icon;
          const on = picked.includes(k);
          return (
            <PanelCapsule key={k} on={on} disabled={!on && full} onClick={() => toggle(k)}>
              <Icon aria-hidden style={{ color: extraHue(k) }} className="size-4 shrink-0" strokeWidth={1.75} />
              {t(k)}
            </PanelCapsule>
          );
        })}
      </div>
      <p data-choice-extra className="text-small text-muted">{t("picked", { count: picked.length, max: HOUSE_EXTRAS_MAX })}</p>
    </div>
  );
}

/**
 * "Find a place" (CLAUDE.md "Start a House – vorgefilterte Unterkunfts-Links"): one card per platform (lib/placeLinks.ts) with its logo and
 * "Homes for 5 · ≥4 bedrooms · Feb", opening its prefiltered search in a new tab; each click logged (place_link_click, the platform only).
 * Under them "Already have a link? Paste it" – the existing paste step. Phones: the cards under each other, full width.
 */
export function FindPlaceLinks({ form, onPaste }: { form: FormState; onPaste: () => void }) {
  const t = useTranslations("create.newFlow.findPlace");
  const today = todayOf(useNow());
  const locale = useFormatLocale();
  const format = useFormat();
  const location = form.city.trim() || form.region.split(",")[0].trim();
  if (!location) return null;
  const flexible = form.datesMode !== "exact";
  // Flexible: the month's first to last day; exact: the dates.
  const bounds = flexible && form.month && today ? monthBounds(form.month, today) : null;
  const checkin = flexible ? (bounds?.start ?? "") : form.startDate;
  const checkout = flexible ? (bounds?.end ?? "") : form.endDate;
  const bedrooms = bedroomsNeededOf(form);
  const when = flexible ? (form.month ? new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${form.month}-15T00:00:00Z`)) : "") : (format.shortRange(checkin, checkout) ?? "");
  const links = placeLinksFor({ location, checkin, checkout, guests: form.spotsTotal, bedrooms });
  return (
    <section aria-label={t("title")} data-find-place className="space-y-3">
      <h2 className="text-small font-semibold text-muted">{t("title")}</h2>
      <ul className="grid gap-2 md:grid-cols-3">
        {links.map(({ platform, href }) => (
          <li key={platform.id}>
            <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => track("place_link_click", { platform: platform.id })} className="flex w-full items-center gap-3 rounded-2xl bg-(--create-option) px-4 py-3 transition-colors duration-150 hover:bg-(--fill)">
              <SourceLogo logo={platform.logo} />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{platform.name}</span>
                <span className="block truncate text-small text-muted">{platform.bedroomFilter ? t("line", { people: form.spotsTotal, bedrooms, when }) : t("lineNoBedrooms", { people: form.spotsTotal, when })}</span>
              </span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted" />
              <span className="sr-only">{t("newTab")}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-small text-muted">
        {t("haveLink")}{" "}
        <button type="button" onClick={onPaste} className="font-semibold text-ink underline-offset-4 hover:underline">{t("paste")}</button>
      </p>
    </section>
  );
}

/** Leaving a picked Simpulo Place: the price and – unless picked by hand – its photo go with it. */
const clearSimpuloOf = (form: FormState) => ({ simpuloPlaceId: "", placeMode: "together" as const, totalPrice: "", autoTotal: "", budgetTbd: true, ...(form.simpuloPlaceId && !form.photoPicked && { photos: [] }) });

/**
 * "The place" (CLAUDE.md "Start a House – Crew und Ort in Einzelschritten"): two big cards side by side, the same size – "I have a place" or
 * "Crew decides" (the default). A place that came with the start (the host's own) stands as the picked one with its note.
 */
export function PlaceChoiceStep(props: StepProps & { placeName?: string; onPicked?: () => void }) {
  const { form, patch, placeName, onPicked } = props;
  const t = useTranslations("create.newFlow.crewPlace");
  const own = form.placeSource === "own" && placeName;
  const has = form.placeSource === "link" || form.placeSource === "simpulo";
  if (own) return <p className="text-body text-muted">{t("fixedNote")} · {placeName}</p>;
  const options = [
    { value: "have", title: t("have"), text: t("haveText"), on: has, pick: () => !has && patch({ placeSource: "link", placeId: "", ...clearSimpuloOf(form) }) },
    { value: "crew", title: t("crew"), text: t("crewText"), on: !has, pick: () => patch({ placeSource: "crew", placeId: "", listingUrl: "", ...clearSimpuloOf(form) }) },
  ];
  return (
    <div role="radiogroup" aria-label={t("label")} id={fieldId("placeMode")} className="grid max-w-3xl grid-cols-1 gap-3 md:grid-cols-2">
      {options.map((o) => (
        <ChoiceCard key={o.value} on={o.on} title={o.title} text={o.text} onClick={() => { o.pick(); onPicked?.(); }} />
      ))}
    </div>
  );
}

/** A small round − / + stepper for a count ("" = not given yet: + starts at 1, − at 1 empties it when optional). */
function CountStepper({ label, value, onChange, optional = false, id }: { label: string; value: string; onChange: (v: string) => void; optional?: boolean; id?: string }) {
  const t = useTranslations("create.newFlow.crewPlace");
  const n = Math.max(0, Math.round(Number(value) || 0));
  const btn = "grid size-9 place-items-center rounded-full bg-(--fill) text-ink disabled:opacity-35";
  return (
    <div id={id}>
      <p className="mb-1.5 text-small text-muted">
        {label}
        {optional && <span className="text-muted"> · {t("optional")}</span>}
      </p>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`${t("fewer")} · ${label}`} disabled={n <= (optional ? 0 : 1)} onClick={() => onChange(n - 1 <= 0 ? "" : String(n - 1))} className={btn}>
          <Minus aria-hidden className="size-4" />
        </button>
        <span className="w-8 text-center text-h3 tabular-nums text-ink" aria-live="polite">{n > 0 ? n : "–"}</span>
        <button type="button" aria-label={`${t("more")} · ${label}`} disabled={n >= 20} onClick={() => onChange(String(n + 1))} className={btn}>
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** A site's small logo (public/brands, self-hosted) – or a neutral globe. */
export function SourceLogo({ logo }: { logo: string | null | undefined }) {
  return logo ? <Img src={logo} alt="" width={18} height={18} unoptimized className="size-[18px] shrink-0 rounded-[4px]" /> : <Globe aria-hidden className="size-[18px] shrink-0" />;
}

/** The Simpulo Places in exactly the chosen place (its city or area – a region picked: its region), that fit the crew and are free in the months. */
function usePlacesHere(form: FormState) {
  const store = useStore();
  return useMemo(() => {
    const norm = (x?: string) => (x ?? "").trim().toLowerCase();
    const city = norm(form.city);
    const region = norm(form.region.split(",")[0]);
    const inPlace = (p: Place) => {
      const l = p.listing?.location;
      if (city) return [l?.city, l?.area, p.address.city].some((n) => norm(n) === city);
      return Boolean(region) && [l?.region, p.address.region, l?.city, p.address.city].some((n) => norm(n) === region);
    };
    return publicPlaces(store.places)
      .filter((p) => inPlace(p) && roomsOf(p).length >= form.spotsTotal && (!form.month || freeFor(p, form)))
      .slice(0, 3);
  }, [store.places, form.city, form.region, form.spotsTotal, form.month, form.monthEnd]); // eslint-disable-line react-hooks/exhaustive-deps
}

const todayOf = (now: number | null) => (now === null ? "" : new Date(now).toISOString().slice(0, 10));

/**
 * 3.3 "Which place?" (only after "I have a place"; CLAUDE.md "Start a House – Place in Einzelschritten"): the Places on Simpulo in exactly the
 * chosen place – only real matches – as photo cards, and the card "Bring my own link". A pick moves on by itself (a Place to price & rooms,
 * the link to 3.4).
 */
export function PlacePickStep(props: StepProps & { onPicked: () => void }) {
  const { form, patch, onPicked } = props;
  const t = useTranslations("create.newFlow.crewPlace");
  const today = todayOf(useNow());
  const places = usePlacesHere(form);
  const location = form.city.trim() || form.region.split(",")[0].trim();
  const pick = (place: Place) => {
    const baths = place.listing?.crew?.bathrooms;
    patch({ ...simpuloPick(place, { photos: [] }), photoPicked: false, listingUrl: "", spotsTotal: form.spotsTotal, totalPrice: simpuloRent(place, form, today), autoTotal: "", linkRooms: String(roomsOf(place).length), linkBaths: baths ? String(baths) : "" });
    onPicked();
  };
  const ownLink = () => {
    patch({ placeSource: "link", ...clearSimpuloOf(form), ...(form.simpuloPlaceId && { linkRooms: "", linkBaths: "" }) });
    onPicked();
  };
  const linkOn = form.placeSource === "link";
  return (
    <div className="space-y-(--flow-gap-s)" id={fieldId("placeMode")}>
      {places.length === 0 && <p className="text-center text-small text-muted">{t("noSimpulo", { place: location })}</p>}
      <div role="radiogroup" aria-label={t("label")} className={cn("grid gap-3", places.length === 0 ? "mx-auto max-w-80 grid-cols-1" : places.length === 1 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]")}>
        {/* The same Place cards as Explore's "Places for a crew" (CLAUDE.md "Explore – Ideas for you") – a tap picks it. */}
        {places.map((p) => (
          <PlaceCard key={p.id} place={p} onSelect={() => pick(p)} selected={form.simpuloPlaceId === p.id} />
        ))}
        <button type="button" role="radio" aria-checked={linkOn} onClick={ownLink} className={cn("press flex min-h-[clamp(120px,22dvh,190px)] min-w-0 flex-col items-start justify-end gap-2 rounded-3xl p-5 text-left transition-colors duration-150", linkOn ? "bg-ink text-inverse" : "bg-(--create-option) text-ink hover:bg-(--create-option-hover)")}>
          <Link2 aria-hidden className="mb-auto size-6" />
          <span className="text-h3">{t("ownLink")}</span>
          <span className={cn("text-small", linkOn ? "opacity-75" : "text-muted")}>{t("ownLinkText")}</span>
        </button>
      </div>
    </div>
  );
}

/**
 * 3.4 "Paste the link" (after "Bring my own link"): three small numbered steps – 1 open a site (prefiltered, their logos), 2 copy the place's
 * link, 3 paste it here (Paste reads the clipboard where it may, else focuses the field). The link is judged from its address only. A problem
 * shows once something was typed or Next was tried – never on opening.
 */
export function PlaceLinkStep(props: StepProps) {
  const { form, patch, errorOf, touch } = props;
  const t = useTranslations("create.newFlow.crewPlace");
  const today = todayOf(useNow());
  const inputRef = useRef<HTMLInputElement>(null);
  const location = form.city.trim() || form.region.split(",")[0].trim();
  const sources = sourcesForCountry(countryOfPlace(form.city, form.region));
  const checkin = form.datesMode === "exact" ? form.startDate : form.month && today ? monthBounds(form.month, today).start : "";
  const checkout = form.datesMode === "exact" ? form.endDate : checkin ? addDays(checkin, form.durationDays) : "";
  const query = { location, checkin, checkout, guests: form.spotsTotal };
  // Paste: the clipboard where the browser lets us (secure context), else the field gets the focus for a normal paste.
  const paste = async () => {
    try {
      if (window.isSecureContext && navigator.clipboard?.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (text) {
          patch({ listingUrl: text, placeMode: "set" });
          touch("listingUrl");
          return;
        }
      }
    } catch {
      // not allowed – the field takes over
    }
    inputRef.current?.focus();
  };
  const link = form.listingUrl.trim();
  const check = link ? checkPlaceLink(link) : null;
  const steps = (n: number, title: string, body: ReactNode) => (
    <li className="flex gap-3">
      <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-(--fill) text-small font-semibold text-ink">{n}</span>
      <div className="min-w-0 flex-1">
        <p className="text-body text-ink">{title}</p>
        {body && <div className="mt-2">{body}</div>}
      </div>
    </li>
  );
  return (
    <ol className="space-y-(--flow-gap)">
      {steps(
        1,
        t("step1"),
        sources.length > 0 && location ? (
          <div className="flex flex-col gap-2">
          {/* A month or longer: the rooms decide who's happy – one short tip (CLAUDE.md "Preisaufteilung"). */}
          {form.durationDays >= 28 && <p data-rooms-tip className="text-small text-muted">{t("roomsTip")}</p>}
          <div className="flex flex-wrap gap-2">
            {sources.map((source) => (
              <a key={source.id} href={sourceHref(source, query)} target="_blank" rel="noopener noreferrer" className="panel-cap gap-2">
                <SourceLogo logo={source.logo} />
                {source.name}
                <ArrowUpRight aria-hidden className="size-4" />
                <span className="sr-only">{t("newTab")}</span>
              </a>
            ))}
          </div>
          </div>
        ) : null,
      )}
      {steps(2, t("step2"), null)}
      {steps(
        3,
        t("step3"),
        <div>
          <div className="flex items-center gap-2">
            {/* Left without typing, nothing is wrong yet: the problem waits for a link or for Next. */}
            <input ref={inputRef} id={fieldId("listingUrl")} type="url" inputMode="url" value={form.listingUrl} onChange={(e) => patch({ listingUrl: e.target.value, placeMode: "set" })} onBlur={() => form.listingUrl.trim() && touch("listingUrl")} placeholder={t("linkPlaceholder")} aria-label={t("step3")} aria-invalid={Boolean(errorOf("listingUrl")) || undefined} className={cn(formInput, "min-w-0 flex-1")} />
            <button type="button" onClick={paste} className="panel-cap shrink-0">{t("paste")}</button>
          </div>
          {/* What the link is – judged from its address only. */}
          {check?.kind === "place" && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-small text-ink">
              <SourceLogo logo={check.source.logo} />
              {t("placeFound", { site: check.source.name })}
              <a href={link} target="_blank" rel="noopener noreferrer" className="text-muted underline-offset-4 hover:text-ink hover:underline">{t("open")} ↗</a>
            </p>
          )}
          {check?.kind === "unknown" && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-small text-muted">
              <Globe aria-hidden className="size-[18px] shrink-0" />
              {t("unknownSite")}
              <a href={link} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-ink hover:underline">{t("open")} ↗</a>
            </p>
          )}
          <ErrorLine text={errorOf("listingUrl")} />
        </div>,
      )}
    </ol>
  );
}

/**
 * 3.4 "Price & rooms" (after "I have a place"): the total for the stay (€; a Simpulo Place in its currency, filled in), the bedrooms and – if
 * known – the bathrooms; under the price what each pays (÷ the crew + Simpulo's fee, lib/fees.ts).
 */
export function PriceRoomsStep({ form, patch }: StepProps) {
  const t = useTranslations("create.newFlow.crewPlace");
  const store = useStore();
  const format = useFormat();
  const currency = form.simpuloPlaceId ? currencyFor(form, store.places) : "EUR";
  const total = Math.round(Number(form.totalPrice));
  const months = Math.max(1, Math.round((form.durationDays || 30) / 30));
  // An outside place (a link): only the total and the spots – no rooms (CLAUDE.md "Preisaufteilung"). Every guest pays total ÷ spots, rounded
  // down; the rest of the rounding is the host's.
  const external = !form.simpuloPlaceId;
  const perPerson = total > 0 && form.spotsTotal > 0 ? withGuestFee(Math.floor(total / form.spotsTotal), currency, months) : 0;
  return (
    <div className="space-y-(--flow-gap)">
      <label className="block" htmlFor={fieldId("totalPrice")}>
        <span className="mb-1.5 block text-small text-muted">{t("priceTitle")}</span>
        <span className="flex max-w-sm items-center gap-2">
          <span className="text-h3 text-muted">{currencySymbol(currency)}</span>
          <input id={fieldId("totalPrice")} autoFocus type="number" inputMode="numeric" min={0} value={form.totalPrice} onChange={(e) => patch({ totalPrice: e.target.value.replace(/[^\d]/g, ""), placeMode: "set", ...(!form.simpuloPlaceId && { currency: "EUR" as const }) })} className={cn(formInput, "min-w-0 flex-1 tabular-nums")} />
        </span>
        {perPerson > 0 && <span className="mt-2 block text-small text-muted">{t("perPerson", { price: format.price(perPerson, currency), fee: FIRST_MONTH_FEE_PERCENT })}</span>}
      </label>
      {external ? (
        <div className="flex flex-col gap-2">
          <CountStepper label={t("spots")} value={String(form.spotsTotal)} onChange={(v) => patch({ spotsTotal: Math.max(2, Math.round(Number(v) || 2)) })} />
          {perPerson > 0 && <span data-price-at-crew className="text-small text-muted">{t("atCrew", { count: form.spotsTotal })}</span>}
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          <CountStepper label={t("bedrooms")} value={form.linkRooms} onChange={(linkRooms) => patch({ linkRooms })} />
          <CountStepper label={t("bathrooms")} value={form.linkBaths} onChange={(linkBaths) => patch({ linkBaths })} optional />
        </div>
      )}
    </div>
  );
}

/** The currency of the picked Simpulo Place (its prices are in it). */
function currencyFor(form: FormState, places: readonly Place[]) {
  return places.find((p) => p.id === form.simpuloPlaceId)?.currency ?? "EUR";
}

/* ───────────────────────── 4 · Review ───────────────────────── */

/** The title a House gets by itself: theme + place + how long ("Social month in Chiang Mai"); shorter when it doesn't fit. */
export function useAutoTitle(form: FormState): string {
  const t = useTranslations("create.newFlow.autoTitle");
  const format = useFormat();
  // The main theme – the first picked (CLAUDE.md "Start a House – eine Frage pro Bildschirm").
  const main = mainThemeOf(form);
  const theme = !main ? "" : "custom" in main ? main.custom : format.vibe(main.vibe);
  const place = form.city.trim() || form.region.split(",")[0].trim();
  if (!theme || !place) return "";
  const steps = DURATION_STEPS[form.datesMode === "exact" ? nearestDurationStep(form.durationDays) : Math.min(Math.max(0, form.durationStep), DURATION_STEPS.length - 1)].key;
  const length = (["weekend", "w1", "w2", "w3", "m1", "m2", "m3"] as const).find((k) => k === steps) ?? "other";
  const full = t(length, { theme, place });
  return full.length <= TITLE_MAX_NEW ? full : t("other", { theme, place }).slice(0, TITLE_MAX_NEW);
}

/** One answer in the review: what it is, its value, and the step it opens. */
export interface ReviewRow {
  key: "where" | "when" | "themes" | "creator" | "vibe" | "crew" | "place" | "price" | "title" | "photo" | "join" | "offer";
  value: string;
  onOpen: () => void;
}

/* 4 · Finish (CLAUDE.md "Start a House – Finish in Einzelschritten"): one question a screen – title · photo · join · offer · review. */

/** 4.1 "Name your House": the suggestion filled in (theme + place + length) – big and in the middle, editable; typed, it's checked. */
export function FinishTitleStep({ form, patch, errorOf, touch, autoTitle }: StepProps & { autoTitle: string }) {
  const t = useTranslations("create.newFlow.review");
  return (
    <div id={fieldId("title")} className="text-center">
      <input
        value={form.title || autoTitle}
        maxLength={TITLE_MAX_NEW}
        onChange={(e) => patch({ title: e.target.value, titleEdited: true })}
        onBlur={() => form.title.trim() && touch("title")}
        aria-label={t("title")}
        aria-invalid={Boolean(errorOf("title")) || undefined}
        className="w-full rounded-3xl border-0 bg-(--create-field) px-6 py-5 text-center text-h2 text-ink outline-none focus-visible:ring-[1.5px] focus-visible:ring-(--text)"
      />
      <p className="mt-2 text-small tabular-nums text-muted">{(form.title || autoTitle).length} / {TITLE_MAX_NEW}</p>
      <ErrorLine text={errorOf("title")} />
      <WhyField form={form} patch={patch} />
    </div>
  );
}

/**
 * "Why this House? (optional)" (CLAUDE.md "House-Seite: Karten schlichter + Tiefe"): one everyday sentence, at most WHY_MAX characters – the
 * House page shows it next to the host's face. Three example chips fill it with one tap; empty, the House page shows no line.
 */
function WhyField({ form, patch }: Pick<StepProps, "form" | "patch">) {
  const t = useTranslations("create.newFlow.review.why");
  const examples = [t("example1"), t("example2"), t("example3")];
  return (
    <div data-why-field className="mt-8 flex flex-col gap-3 text-left">
      <label htmlFor="house-why" className="text-body font-semibold text-ink">
        {t("label")} <span className="font-normal text-muted">{t("optional")}</span>
      </label>
      <textarea
        id="house-why"
        rows={2}
        value={form.whyText}
        maxLength={WHY_MAX}
        onChange={(e) => patch({ whyText: e.target.value.slice(0, WHY_MAX) })}
        placeholder={t("placeholder")}
        className="w-full resize-none rounded-2xl border-0 bg-(--create-field) px-5 py-4 text-body text-ink outline-none placeholder:text-muted focus-visible:ring-[1.5px] focus-visible:ring-(--text)"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {examples.map((ex, i) => (
            <PanelCapsule key={`why-${i}`} on={form.whyText === ex} aria-pressed={form.whyText === ex} onClick={() => patch({ whyText: ex.slice(0, WHY_MAX) })}>
              {ex}
            </PanelCapsule>
          ))}
        </div>
        <span className="text-small tabular-nums text-muted">{form.whyText.length} / {WHY_MAX}</span>
      </div>
    </div>
  );
}

/**
 * 4.2 "Add a photo" (CLAUDE.md "Start a House – eigenes Cover statt Stock"): the host's own photo – dropped or chosen – shown at once in the
 * card's format (the live preview card). No stock or API picks for hosts. Started from an idea: its picture is chosen and publishable; an
 * own photo replaces it. Optional for the draft; the House opens only with a cover (hasCoverPhoto).
 */
const COVER_MAX_MB = 8;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function FinishPhotoStep({ form, patch }: Pick<StepProps, "form" | "patch">) {
  const t = useTranslations("create.newFlow.review.addPhoto");
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const own = form.coverImage?.source === "upload" && form.photos[0] === form.coverImage.src;
  const fromIdea = !own && hasCoverPhoto(form);
  const take = (file: File | undefined) => {
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return setProblem(t("wrongType"));
    if (file.size > COVER_MAX_MB * 1024 * 1024) return setProblem(t("tooBig"));
    setProblem(null);
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      // The upload goes first; a place's own photos stay behind it (they're the House page's gallery). TODO(storage): upload to Storage.
      const rest = form.photos.filter((p) => !p.startsWith("data:") && p !== form.coverImage?.src);
      patch({ photos: [src, ...rest].slice(0, 8), photoPicked: true, cover: null, coverImage: { src, source: "upload" }, photoSources: {} });
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="mx-auto w-full max-w-[32rem]">
      {/* Only the upload here – the one preview is the big live card on the right (CLAUDE.md "Unterkunfts-Status auf Karten"). */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files?.[0]);
        }}
        data-cover-drop
        data-over={over || undefined}
        className="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-[1.5px] border-dashed border-line bg-(--create-field) p-6 text-center transition-colors data-over:border-(--text)"
      >
        <ImagePlus aria-hidden className="size-8 text-muted" strokeWidth={1.5} />
        <span className="text-body-lg font-semibold text-ink">{own || fromIdea ? t("replace") : t("drop")}</span>
        <span className="text-small text-muted">{t("or")}</span>
        <span className="panel-cap">{t("choose")}</span>
        <input type="file" accept={COVER_TYPES.join(",")} className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
        <span className="text-small text-muted">{t("formats")}</span>
        {(own || fromIdea) && <span className="text-small text-ink">{own ? t("yours") : t("fromIdea")}</span>}
        {problem && <span role="alert" className="text-small text-danger">{problem}</span>}
      </label>
    </div>
  );
}

/** 4.3 "Who can join?" (CLAUDE.md "Beitritts-Modus pro House"): three cards – Open · Request (the default) · Private –, each an icon and one
 *  sentence; a pick moves on. */
export function FinishJoinStep({ form, patch, onPicked }: StepProps & { onPicked: () => void }) {
  const t = useTranslations("create.newFlow.review");
  const cards = [
    { mode: "open", icon: Globe, title: t("anyone"), text: t("anyoneNote") },
    { mode: "request", icon: UserCheck, title: t("request"), text: t("requestNote") },
    { mode: "private", icon: Lock, title: t("private"), text: t("privateNote") },
  ] as const;
  return (
    <div role="radiogroup" aria-label={t("join")} className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {cards.map((c) => (
        <ChoiceCard key={c.mode} icon={c.icon} on={form.joinMode === c.mode} title={c.title} text={c.text} onClick={() => { patch({ joinMode: c.mode }); onPicked(); }} />
      ))}
    </div>
  );
}

/**
 * "This House films or streams" (CLAUDE.md "Content house"): on – the badge on card and page, joining needs "I'm OK being filmed in shared
 * spaces", and the House rules start with CONTENT_HOUSE_RULES (off again takes those lines out, the host's own rules stay).
 */
export function ContentHouseSwitch({ form, patch }: Pick<StepProps, "form" | "patch">) {
  const t = useTranslations("create.contentHouse");
  const lines = form.rulesText.split("\n").map((l) => l.trim()).filter(Boolean);
  const set = (on: boolean) => {
    const own = lines.filter((l) => !(CONTENT_HOUSE_RULES as readonly string[]).includes(l));
    patch({ contentHouse: on, rulesText: (on ? [...CONTENT_HOUSE_RULES, ...own] : own).join("\n") });
  };
  return (
    <div className="flex items-start justify-between gap-4 rounded-(--card-radius) bg-(--group-bg) p-4">
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{t("label")}</p>
        <p className="text-small text-muted">{form.contentHouse ? t("onNote") : t("offNote")}</p>
      </div>
      <Switch on={form.contentHouse} label={t("label")} onChange={set} noTooltip />
    </div>
  );
}

/** 4.4 "Offer something?": No (a Crew House) or Yes – then the short fields (what, its price per person, a link to one's work). */
export function FinishOfferStep(props: StepProps & { currency: Currency }) {
  const { form, patch, errorOf, touch, currency } = props;
  const t = useTranslations("create.newFlow.review");
  const hosted = form.houseType === "hosted";
  const set = (on: boolean) => patch({ houseType: on ? "hosted" : "crew", hostExperience: on ? "program" : "rent", ...(!on && { hostFee: "" }) });
  return (
    <div className="space-y-(--flow-gap)">
      <div role="radiogroup" aria-label={t("offer")} className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChoiceCard on={!hosted} title={t("offerNo")} text={t("offerNoText")} onClick={() => set(false)} />
        <ChoiceCard on={hosted} title={t("offerYes")} text={t("offerYesText")} onClick={() => set(true)} />
      </div>
      {hosted && (
        <div className="space-y-(--flow-gap-s)">
          <OfferFields {...props} currency={currency} />
          <label className="block space-y-1.5">
            <span className="block text-small font-semibold text-ink">{t("workLink")}</span>
            <input id={fieldId("offerLink")} type="url" inputMode="url" value={form.offerLink} onChange={(e) => patch({ offerLink: e.target.value })} onBlur={() => form.offerLink.trim() && touch("offerLink")} placeholder={t("workLinkPlaceholder")} aria-invalid={Boolean(errorOf("offerLink")) || undefined} className={formInput} />
          </label>
          <ErrorLine text={errorOf("offerLink")} />
          <p className="text-small text-muted">{t("verifyNote")}</p>
        </div>
      )}
      <ContentHouseSwitch form={form} patch={patch} />
    </div>
  );
}

/** 4.5 The review: only a compact summary – each row opens its step and comes straight back – and what the caller adds (hints, Start over). */
export function ReviewStep({ rows, after }: { /** Under the rows: the verify hint, profile hints, Start over (the caller's) */ after?: ReactNode; /** The answers, each opening its step (CLAUDE.md "Sprünge aus dem Review") */ rows?: ReviewRow[] }) {
  const tRows = useTranslations("create.newFlow.review.rows");
  return (
    <div className="space-y-(--flow-gap)">
      {rows && rows.length > 0 && (
        <ul aria-label={tRows("label")} className="grid gap-x-8 md:grid-cols-2">
          {rows.map((row) => (
            <li key={row.key}>
              <button type="button" data-review-row={row.key} onClick={row.onOpen} aria-label={tRows("edit", { what: tRows(row.key) })} className="-mx-2 flex h-10 w-[calc(100%+16px)] items-center gap-3 rounded-xl px-2 text-left transition-colors duration-150 hover:bg-(--fill)">
                <span className="w-16 shrink-0 text-small text-muted">{tRows(row.key)}</span>
                <span className="min-w-0 flex-1 truncate text-body text-ink">{row.value || "–"}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {after}
    </div>
  );
}

/** One draft in the Continue row: a small picture left, the title, the place, a progress bar; ✕ deletes ("Draft deleted · Undo"). */
/** A draft's own picture: picked by hand or a place's, else the place's own from the collection (no place: the calm neutral one). */
function draftPhotoOf(form: FormState): string {
  const place = form.city.trim() || form.region.trim();
  return (form.photoPicked || form.simpuloPlaceId || form.placeId) && form.photos[0] ? form.photos[0] : autoHouseImage(place, customIsMain(form) ? "" : form.vibe).src;
}

function DraftStartCard({ draft, photo: photoProp }: { draft: StartDraft; /** Unique in the row (StartStep) */ photo?: string }) {
  const t = useTranslations("create.newFlow.start");
  const { form } = draft;
  const auto = useAutoTitle(form);
  const format = useFormat();
  const place = form.city.trim() || form.region.trim();
  const main = mainThemeOf(form);
  const theme = !main ? "" : "custom" in main ? main.custom : format.vibe(main.vibe);
  // Its title: typed, else the one made from theme + place + length – with only one of them "House in Phuket" / "Surf House"; only with nothing
  // picked yet "Untitled House".
  const title = form.title.trim() || auto || (place ? t("houseIn", { place: place.split(",")[0] }) : theme ? t("themeHouse", { theme }) : t("untitled"));
  const photo = photoProp || draftPhotoOf(form);
  const percent = Math.round(Math.min(1, Math.max(0, draft.progress)) * 100);
  return (
    <div data-continue-card data-draft-card={draft.id} className={CONTINUE_CARD}>
      <button type="button" onClick={draft.open} aria-label={t("continueLabel", { title })} className="press flex size-full items-stretch gap-3 overflow-hidden rounded-(--card-radius) bg-(--surface) p-2 pr-10 text-left shadow-(--shadow-card)">
        <span className="relative aspect-square h-full shrink-0 overflow-hidden rounded-[calc(var(--card-radius)-8px)] bg-(--fill)">
          <Img src={photo} alt="" fill sizes="128px" className="object-cover" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <span className="truncate text-body font-semibold text-ink">{t("continuePrefix", { title })}</span>
          {place && <span className="truncate text-small text-muted">{place.split(",")[0]}</span>}
          <span role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={t("stepsLeft", { count: draft.stepsLeft })} className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full rounded-full bg-ink" style={{ width: `${percent}%` }} />
          </span>
        </span>
      </button>
      <button type="button" onClick={draft.remove} aria-label={t("deleteDraft", { title })} data-tooltip={t("deleteDraft", { title })} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-(--fill) hover:text-ink">
        <X aria-hidden className="size-4" strokeWidth={2.25} />
      </button>
    </div>
  );
}

/** "Host again": a House the person hosted that is over – a click copies it as a new draft (dates and crew empty) and opens the review. */
function HostAgainCard({ item }: { item: StartHostAgain; /** Unused – the card shows the crew mosaic (CLAUDE.md "House-Titelbilder als Mosaik der Crew") */ photo?: string }) {
  const t = useTranslations("create.newFlow.start");
  const format = useFormat();
  const { stay } = item;
  const place = stay.location?.city || stay.city;
  return (
    <div data-continue-card data-host-again={stay.id} className={CONTINUE_CARD}>
      <button type="button" onClick={item.open} aria-label={t("hostAgainLabel", { title: stay.title })} className="press flex size-full items-stretch gap-3 overflow-hidden rounded-(--card-radius) bg-(--surface) p-2 text-left shadow-(--shadow-card)">
        <span className="relative aspect-square h-full shrink-0 overflow-hidden rounded-[calc(var(--card-radius)-8px)] bg-(--fill)">
          <CardCover stay={stay} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <span className="text-small font-semibold text-muted">{t("hostAgain")}</span>
          <span className="truncate text-body font-semibold text-ink">{stay.title}</span>
          <span className="truncate text-small text-muted">{[place, format.stayDates(stay)].filter(Boolean).join(" · ")}</span>
        </span>
      </button>
    </div>
  );
}
