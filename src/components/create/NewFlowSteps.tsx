"use client";

// Start a House – the new flow's own steps (CLAUDE.md "Start a House – vier Schritte"): Start (from scratch), "Where & when?" (place, month,
// how long → the dates), "Crew & place" (people; a link or the crew decides) and the Review (title made by itself, join, "Offer something?").
import { ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, ImagePlus, Minus, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { houseTemplates } from "@/lib/data/houseTemplates";
import { Img } from "@/components/ui/Img";
import { houseImagesFor, NEUTRAL_HOUSE_IMAGE } from "@/lib/data/houseImages";
import { HouseCard } from "@/components/HouseCard";
import { upcomingMonths } from "@/components/form/MonthChips";
import { MonthCapsules } from "@/components/form/MonthCapsules";
import { Switch } from "@/components/ui/Switch";
import { formInput } from "@/components/form/FormLayout";
import { PEOPLE_MAX, PEOPLE_MIN } from "@/config/open-house-steps";
import { useFormat } from "@/i18n/format";
import type { Currency, Stay } from "@/lib/types";
import { addDays, cn } from "@/lib/utils";
import { CapsuleChoice, ErrorLine, OfferFields, WhereStep, type StepProps } from "./HouseSteps";
import { fieldId, monthBounds, simpuloPick, simpuloRent, TITLE_MAX_NEW, type FormState } from "./model";
import { freeFor } from "./SimpuloPlacesStep";
import { PlacePhoto } from "@/components/places/PlacePhoto";
import { usePlacePrice } from "@/components/places/PlaceCard";
import { cheapestRoom, publicPlaces, roomsOf } from "@/lib/simpuloPlaces";
import { countryOfPlace, sourceHref, sourcesForCountry } from "@/lib/data/placeSearchSources";
import { useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import type { Place } from "@/lib/types";

/* ───────────────────────── Where & when: how long ───────────────────────── */

/** "How long?" (CLAUDE.md "Start a House – Dauer und Datum"): Weekend, 1 week, 2 weeks, 1, 2, 3 months – or Custom (a stepper in days or weeks). */
export const DURATIONS = ["weekend", "1w", "2w", "1m", "2m", "3m", "custom"] as const;
/** Nights each duration means (3w · short from older drafts and templates). */
const NIGHTS: Record<Exclude<FormState["duration"], "" | "custom">, number> = { weekend: 2, "1w": 7, short: 5, "2w": 14, "3w": 21, "1m": 30, "2m": 61, "3m": 91 };
/** From this many days on a month is enough ("dates set with crew"); shorter Houses need their exact dates. */
export const EXACT_UNDER_DAYS = 21;
/** Custom's bounds (days). */
const CUSTOM_MIN = 2;
const CUSTOM_MAX = 120;

/* ───────────────────────── 0 · Start ───────────────────────── */

/**
 * Step 0 (CLAUDE.md "Start a House – Templates"): one row of cards exactly Explore's size (`.explore-slide`, 4:5). "From scratch" stands still
 * on the left – graphite with white words (dark mode the other way round, `--action-*`), a round arrow bottom right; the whole card goes to
 * step 1. Next to it the templates (lib/data/houseTemplates.ts, in its order) scroll sideways, the last one cut by the page's edge; Explore's
 * round arrows on hover. A template fills everything and jumps to the Review (the caller). No "Suggested" tab here.
 */
/** Step 0 shows at most this many templates (the first of lib/data/houseTemplates.ts). */
const START_TEMPLATES = 10;

export function StartStep({ onScratch, onTemplate }: { onScratch: () => void; onTemplate: (template: Stay) => void }) {
  const t = useTranslations("create.newFlow.start");
  const tShelf = useTranslations("explore.collections");
  // At most START_TEMPLATES, in the list's order.
  const templates = useMemo(() => houseTemplates().slice(0, START_TEMPLATES), []);
  const rowRef = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ prev: false, next: true });
  const measure = () => {
    const row = rowRef.current;
    if (!row) return;
    setEnds({ prev: row.scrollLeft > 4, next: row.scrollLeft + row.clientWidth < row.scrollWidth - 4 });
  };
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const page = (dir: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    const card = row.querySelector<HTMLElement>("[data-template]");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: dir * ((card?.offsetWidth ?? 300) + 12), behavior: reduce ? "auto" : "smooth" });
  };
  const arrow = "absolute top-1/2 z-20 hidden -translate-y-1/2 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-focus-within/row:opacity-100 md:flex pointer-coarse:hidden";
  return (
    <div className="flex items-start gap-3">
      <button type="button" onClick={onScratch} className="explore-slide press relative flex aspect-4/5 shrink-0 flex-col justify-end gap-2 rounded-(--card-radius) bg-(--action-bg) p-6 pr-20 text-left text-(--action-text) transition-[filter] duration-150 hover:brightness-110">
        <span className="text-h3">{t("scratch")}</span>
        <span className="text-small opacity-75">{t("scratchText")}</span>
        <span aria-hidden className="absolute bottom-6 right-6 grid size-11 place-items-center rounded-full bg-(--action-text) text-(--action-bg)">
          <ArrowRight className="size-5" />
        </span>
      </button>
      {/* The templates: sideways, the last one cut by the page's edge (the row reaches into the page's margin). */}
      {/* Its own frame (not .shelf-frame – that one reaches to the window's edges and slid the row under "From scratch"): it starts one card gap
          right of "From scratch", clips there (overflow hidden), and reaches into the page's right margin. The arrows show on hover. */}
      <div className="group/row relative -mr-(--page-gutter) min-w-0 flex-1 overflow-hidden">
        <div ref={rowRef} onScroll={measure} className="flex snap-x snap-mandatory gap-3 overflow-x-auto pr-(--page-gutter) [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {templates.map((template) => (
            <button key={template.id} data-template type="button" onClick={() => onTemplate(template)} aria-label={t("useTemplate", { title: template.title })} className="explore-slide press block shrink-0 snap-start text-left">
              <HouseCard stay={template} preview variant="shelf" notch="none" />
            </button>
          ))}
        </div>
        <IconButton variant="onImage" size="lg" tabIndex={ends.prev ? undefined : -1} aria-hidden={!ends.prev} aria-label={tShelf("scrollBack")} onClick={() => page(-1)} className={cn(arrow, "left-4", !ends.prev && "pointer-events-none invisible")}>
          <ChevronLeft className="size-5" aria-hidden />
        </IconButton>
        <IconButton variant="onImage" size="lg" tabIndex={ends.next ? undefined : -1} aria-hidden={!ends.next} aria-label={tShelf("scrollOn")} onClick={() => page(1)} className={cn(arrow, "right-4", !ends.next && "pointer-events-none invisible")}>
          <ChevronRight className="size-5" aria-hidden />
        </IconButton>
      </div>
    </div>
  );
}

/* ───────────────────────── 1 · Where & when ───────────────────────── */

/**
 * Step 1 (CLAUDE.md "Start a House – Dauer und Datum"): the place → "How long?" → when. Under 3 weeks the exact dates (a calm calendar: the
 * first day, the end follows from how long, changeable); from 3 weeks the month (capsules) – "I know the exact dates" opens the same calendar.
 * Without exact dates the House says "dates set with crew".
 */
export function WhereWhenStep(props: StepProps & { today: string; allowedMonths?: readonly string[] }) {
  const { form, patch, errorOf, today, allowedMonths } = props;
  const t = useTranslations("create.newFlow");
  const months = today ? upcomingMonths(new Date(`${today}T00:00:00Z`)) : [];
  const days = form.durationDays > 0 ? form.durationDays : 30;
  const exactOnly = days < EXACT_UNDER_DAYS;
  // A new length: the end follows the start (if there is one); under 3 weeks the dates are exact, crossing back over 3 weeks the month again.
  const setLength = (duration: FormState["duration"], durationDays: number) => {
    const exact = durationDays < EXACT_UNDER_DAYS || (form.datesMode === "exact" && days >= EXACT_UNDER_DAYS);
    patch({ duration, durationDays, datesMode: exact ? "exact" : "month", monthEnd: "", ...(form.startDate && { endDate: addDays(form.startDate, durationDays) }) });
  };
  const pickDuration = (d: (typeof DURATIONS)[number]) => setLength(d, d === "custom" ? days : NIGHTS[d]);
  const custom = form.duration === "custom";
  const unitWeeks = custom && days % 7 === 0 && days >= 14;
  return (
    <div className="space-y-(--flow-gap-s)">
      <WhereStep {...props} editing={false} part="where" />
      {form.region.trim() && (
        <>
          <div role="group" aria-label={t("duration")}>
            <p className="mb-2 text-small text-muted">{t("duration")}</p>
            <CapsuleChoice label={t("duration")} value={(DURATIONS as readonly string[]).includes(form.duration) ? (form.duration as (typeof DURATIONS)[number]) : "custom"} onChange={pickDuration} options={DURATIONS.map((d) => ({ value: d, label: t(`durations.${d}`) }))} />
            {custom && (
              // Custom: a stepper in days or weeks.
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3">
                  <button type="button" aria-label={t("fewer")} disabled={days <= CUSTOM_MIN} onClick={() => setLength("custom", Math.max(CUSTOM_MIN, days - (unitWeeks ? 7 : 1)))} className="grid size-10 place-items-center rounded-full bg-(--fill) text-ink disabled:opacity-35">
                    <Minus aria-hidden className="size-4" />
                  </button>
                  <span className="min-w-24 text-center text-h3 tabular-nums text-ink">{unitWeeks ? t("weeksCount", { count: days / 7 }) : t("daysCount", { count: days })}</span>
                  <button type="button" aria-label={t("more")} disabled={days >= CUSTOM_MAX} onClick={() => setLength("custom", Math.min(CUSTOM_MAX, days + (unitWeeks ? 7 : 1)))} className="grid size-10 place-items-center rounded-full bg-(--fill) text-ink disabled:opacity-35">
                    <Plus aria-hidden className="size-4" />
                  </button>
                </div>
                <CapsuleChoice label={t("unit")} value={unitWeeks ? "weeks" : "days"} onChange={(u) => setLength("custom", u === "weeks" ? Math.max(14, Math.round(days / 7) * 7) : days === 14 ? 13 : days)} options={[{ value: "days", label: t("unitDays") }, { value: "weeks", label: t("unitWeeks") }]} />
              </div>
            )}
          </div>
          <div>
            <p className="mb-2 text-small text-muted">{exactOnly || form.datesMode === "exact" ? t("dates") : t("month")}</p>
            {form.datesMode === "exact" ? (
              <>
                <DayCalendar
                  start={form.startDate}
                  end={form.endDate}
                  min={today ? addDays(today, 1) : ""}
                  startMonth={form.startDate.slice(0, 7) || form.month || months[0] || ""}
                  onPick={(startDate, endDate) => patch({ startDate, endDate, month: startDate.slice(0, 7) })}
                  days={days}
                />
                <ErrorLine text={errorOf("startDate") ?? errorOf("endDate")} />
                {!exactOnly && (
                  <button type="button" onClick={() => patch({ datesMode: "month", month: form.month || form.startDate.slice(0, 7) })} className="mt-2 text-small text-muted underline-offset-4 hover:text-ink hover:underline">
                    {t("monthLink")}
                  </button>
                )}
              </>
            ) : (
              <>
                {/* The same month capsules as Find my people (one month here). */}
                <MonthCapsules id={fieldId("month")} months={months} label={t("month")} isOn={(m) => form.month === m} onPick={(month) => patch({ month, datesMode: "month" })} isDisabled={allowedMonths ? (m) => !allowedMonths.includes(m) : undefined} />
                <ErrorLine text={errorOf("month")} />
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-small text-muted">
                  <span>{t("datesWithCrewNote")}</span>
                  <button type="button" onClick={() => patch({ datesMode: "exact", ...(form.month && !form.startDate.startsWith(form.month) && { startDate: "", endDate: "" }) })} className="underline-offset-4 hover:text-ink hover:underline">
                    {t("exactLink")}
                  </button>
                </p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * A calm calendar (one month, ‹ ›), its cells growing with the window's height: the first tap the start – the end follows from how long; a
 * later day moves the end, an earlier one the start.
 */
function DayCalendar({ start, end, min, startMonth, onPick, days }: { start: string; end: string; min: string; startMonth: string; onPick: (start: string, end: string) => void; days: number }) {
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
  const pick = (day: string) => {
    if (start && day > start) return onPick(start, day);
    onPick(day, addDays(day, days));
  };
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
              className={cn("h-[clamp(26px,4dvh,40px)] text-small tabular-nums transition-colors disabled:opacity-30", isEdge ? "rounded-full bg-(--chip-on-bg) font-semibold text-(--chip-on-text)" : inside ? "bg-(--search-chip) text-ink" : "rounded-full text-ink hover:bg-(--fill)")}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-small text-muted">{t("calendarHint")}</p>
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

/**
 * Step 3: how many (a stepper, 4 by default) and the place – "I have a link" (its address) or "Crew decides" (the default). A place that came
 * with the start (a Simpulo Place, the host's own) shows as a third, picked capsule.
 */
export function CrewPlaceStep(props: StepProps & { minSpots: number; maxSpots?: number; placeName?: string }) {
  const { form, patch, errorOf, touch, placeName } = props;
  const t = useTranslations("create.newFlow.crewPlace");
  const store = useStore();
  const now = useNow();
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const price = usePlacePrice();
  // The host's own place (Host from your place) stays as it came – it isn't swapped here.
  const own = form.placeSource === "own" && placeName;
  const has = own || form.placeSource === "link" || form.placeSource === "simpulo";
  const location = form.city.trim() || form.region.split(",")[0].trim();
  // Simpulo Places in this place that fit the crew and are free in the months (the picked one always stays in the list).
  const places = useMemo(() => {
    const where = [form.city, form.region.split(",")[0]].map((x) => x.trim().toLowerCase()).filter(Boolean);
    const inPlace = (p: Place) => {
      const l = p.listing?.location;
      const names = [l?.city, l?.area, l?.region, p.address.city, p.address.region].filter(Boolean).map((x) => x!.toLowerCase());
      return where.some((w) => names.some((n) => n === w || n.includes(w) || w.includes(n)));
    };
    const fits = publicPlaces(store.places).filter((p) => inPlace(p) && roomsOf(p).length >= form.spotsTotal && (!form.month || freeFor(p, form)));
    const picked = store.places.find((p) => p.id === form.simpuloPlaceId);
    return [...(picked && !fits.includes(picked) ? [picked] : []), ...fits].slice(0, 3);
  }, [store.places, form.city, form.region, form.spotsTotal, form.month, form.monthEnd, form.simpuloPlaceId]); // eslint-disable-line react-hooks/exhaustive-deps
  // The outside sites, prefiltered: place, period (exact dates, else the month's start + the length), guests – as far as each site takes it.
  const sources = sourcesForCountry(countryOfPlace(form.city, form.region));
  const checkin = form.datesMode === "exact" ? form.startDate : form.month && today ? monthBounds(form.month, today).start : "";
  const checkout = form.datesMode === "exact" ? form.endDate : checkin ? addDays(checkin, form.durationDays) : "";
  const query = { location, checkin, checkout, guests: form.spotsTotal };
  const clearSimpulo = { simpuloPlaceId: "", placeMode: "together" as const, totalPrice: "", autoTotal: "", budgetTbd: true, ...(form.simpuloPlaceId && !form.photoPicked && { photos: [] }) };
  const choose = (value: string) => {
    if (value === "have" && !has) patch({ placeSource: "link", placeId: "", ...clearSimpulo });
    if (value === "crew") patch({ placeSource: "crew", placeId: "", listingUrl: "", ...clearSimpulo });
  };
  const pick = (place: Place) => {
    if (form.simpuloPlaceId === place.id) return patch({ placeSource: "link", ...clearSimpulo });
    patch({ ...simpuloPick(place, { photos: [] }), photoPicked: false, listingUrl: "", spotsTotal: form.spotsTotal, totalPrice: simpuloRent(place, form, today), autoTotal: "" });
  };
  return (
    <div className="space-y-(--flow-gap)">
      <PeopleStepper {...props} />
      <div id={fieldId("placeMode")}>
        <p className="mb-2 text-small text-muted">{t("label")}</p>
        <CapsuleChoice label={t("label")} value={has ? "have" : "crew"} onChange={choose} options={[{ value: "have", label: t("have") }, { value: "crew", label: t("crew") }]} />
        <p className="mt-2 text-small text-muted">{own ? t("fixedNote") : has ? t("haveNote") : t("crewNote")}</p>
      </div>
      {has && !own && (
        <div className="space-y-(--flow-gap-s)">
          {places.length > 0 && (
            <section>
              <p className="mb-2 text-small text-muted">{t("simpuloTitle", { place: location })}</p>
              <div className="grid max-w-4xl grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-2">
                {places.map((p) => {
                  const on = form.simpuloPlaceId === p.id;
                  return (
                    <button key={p.id} type="button" aria-pressed={on} onClick={() => pick(p)} className={cn("flex min-w-0 items-center gap-3 rounded-2xl p-2 text-left transition-colors duration-150", on ? "bg-(--chip-on-bg) text-(--chip-on-text)" : "bg-(--search-chip) hover:bg-(--search-chip-hover)")}>
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                        <PlacePhoto src={p.photos[0]} sizes="48px" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-body font-semibold">{p.name}</span>
                        <span className={cn("block truncate text-small", on ? "opacity-75" : "text-muted")}>{t("simpuloLine", { rooms: roomsOf(p).length, price: price(cheapestRoom(p), p.currency) })}</span>
                      </span>
                      {on && <Check aria-hidden className="ml-auto size-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {!form.simpuloPlaceId && (
            <>
              {sources.length > 0 && location && (
                <section>
                  <p className="mb-2 text-small text-muted">{t("findOn")}</p>
                  <div className="flex flex-wrap gap-2">
                    {sources.map((source) => (
                      <a key={source.id} href={sourceHref(source, query)} target="_blank" rel="noopener noreferrer" className="panel-cap gap-1.5">
                        {source.name}
                        <ArrowUpRight aria-hidden className="size-4" />
                        <span className="sr-only">{t("newTab")}</span>
                      </a>
                    ))}
                  </div>
                </section>
              )}
              <section>
                <label htmlFor={fieldId("listingUrl")} className="mb-2 block text-small text-muted">{t("pasteTitle")}</label>
                <div className="max-w-xl">
                  <input id={fieldId("listingUrl")} type="url" inputMode="url" value={form.listingUrl} onChange={(e) => patch({ listingUrl: e.target.value })} onBlur={() => touch("listingUrl")} placeholder={t("linkPlaceholder")} aria-invalid={Boolean(errorOf("listingUrl")) || undefined} className={formInput} />
                  <ErrorLine text={errorOf("listingUrl")} />
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── 4 · Review ───────────────────────── */

/** The title a House gets by itself: theme + place + how long ("Social month in Chiang Mai"); shorter when it doesn't fit. */
export function useAutoTitle(form: FormState): string {
  const t = useTranslations("create.newFlow.autoTitle");
  const format = useFormat();
  const theme = form.customVibe?.trim() || (form.vibe ? format.vibe(form.vibe) : "");
  const place = form.city.trim() || form.region.split(",")[0].trim();
  if (!theme || !place) return "";
  const length = form.duration === "weekend" ? "weekend" : form.duration === "1w" ? "w1" : form.duration === "2w" ? "w2" : form.duration === "3w" ? "w3" : form.duration === "1m" ? "m1" : form.duration === "2m" ? "m2" : form.duration === "3m" ? "m3" : "other";
  const full = t(length, { theme, place });
  return full.length <= TITLE_MAX_NEW ? full : t("other", { theme, place }).slice(0, TITLE_MAX_NEW);
}

/** The review: the title (made by itself, editable in place), who may join, "Offer something?", the photo (later), Start over (the caller). */
export function ReviewStep(props: StepProps & { autoTitle: string; currency: Currency; /** The picture the card shows now */ photo?: string; /** Under Join: Start over and the profile hints (the caller's) */ after?: ReactNode }) {
  const { form, patch, errorOf, touch, autoTitle, currency, photo, after } = props;
  const t = useTranslations("create.newFlow.review");
  const hosted = form.houseType === "hosted";
  // Two columns from 1100px (CLAUDE.md "Start a House – vier Schritte" › Review): left the title, Join and Start over; right "Offer something?"
  // and "Change photo" – so everything fits above the bar, the offer's fields and the picture row open too.
  return (
    <div className="grid gap-(--flow-gap) split:grid-cols-2 split:gap-x-10">
      <div className="min-w-0 space-y-(--flow-gap)">
        <label className="block space-y-1.5" id={fieldId("title")}>
          <span className="block text-small text-muted">{t("title")}</span>
          {/* Suggested from theme + place + length while it's untouched (form.title empty); typed, it's checked (lib/moderation.ts). */}
          <input value={form.title || autoTitle} maxLength={TITLE_MAX_NEW} onChange={(e) => patch({ title: e.target.value })} onBlur={() => touch("title")} aria-label={t("title")} aria-invalid={Boolean(errorOf("title")) || undefined} className="w-full border-0 bg-transparent p-0 text-h2 text-ink outline-none focus-visible:underline focus-visible:decoration-ink/30 focus-visible:underline-offset-8" />
        </label>
        <ErrorLine text={errorOf("title")} />
        <div role="group" aria-label={t("join")}>
          <p className="mb-2 text-small text-muted">{t("join")}</p>
          <CapsuleChoice label={t("join")} value={form.joinMode} onChange={(joinMode) => patch({ joinMode })} options={[{ value: "instant", label: t("anyone") }, { value: "request", label: t("request") }]} />
          {/* One line that changes with the pick – no hover, no tooltip. */}
          <p className="mt-2 text-small text-muted">{form.joinMode === "instant" ? t("anyoneNote") : t("requestNote")}</p>
        </div>
        {after}
      </div>
      <div className="min-w-0 space-y-(--flow-gap)">
        <div className="space-y-(--flow-gap-s)">
          <div className="flex items-center justify-between gap-4">
            <span>
              <span className="block text-body text-ink">{t("offer")}</span>
              <span className="block text-small text-muted">{t("offerHint")}</span>
            </span>
            <Switch on={hosted} label={t("offer")} noTooltip onChange={(on) => patch({ houseType: on ? "hosted" : "crew", hostExperience: on ? "program" : "rent", ...(!on && { hostFee: "" }) })} />
          </div>
          {hosted && (
            <>
              <OfferFields {...props} currency={currency} />
              <label className="block max-w-md space-y-1.5">
                <span className="block text-small font-semibold text-ink">{t("workLink")}</span>
                <input id={fieldId("offerLink")} type="url" inputMode="url" value={form.offerLink} onChange={(e) => patch({ offerLink: e.target.value })} onBlur={() => touch("offerLink")} placeholder={t("workLinkPlaceholder")} aria-invalid={Boolean(errorOf("offerLink")) || undefined} className={formInput} />
              </label>
              <ErrorLine text={errorOf("offerLink")} />
              <p className="text-small text-muted">{t("verifyNote")}</p>
            </>
          )}
        </div>
        <ChangePhoto form={form} patch={patch} photo={photo} />
      </div>
    </div>
  );
}

/**
 * "Change photo" (CLAUDE.md "Start a House – Bild automatisch"): a calm row of the place's pictures (3–5, from the House picture collection –
 * never a listing's), side by side, no page scrolling. A pick stays, whatever the theme or place does afterwards.
 */
function ChangePhoto({ form, patch, photo }: Pick<StepProps, "form" | "patch"> & { photo?: string }) {
  const t = useTranslations("create.newFlow.review");
  const [open, setOpen] = useState(false);
  const images = houseImagesFor(form.city || form.region, 5);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex items-center gap-2 text-small font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
        <ImagePlus aria-hidden className="size-4" />
        {t("changePhoto")}
      </button>
      {open && (
        <div role="radiogroup" aria-label={t("changePhoto")} className="mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {(images.length ? images : [NEUTRAL_HOUSE_IMAGE]).map((image) => {
            const on = image.src === photo;
            return (
              <button
                key={image.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={image.alt}
                onClick={() => patch({ photos: [image.src], photoPicked: true, cover: null, photoSources: {} })}
                className={cn("relative aspect-4/5 w-[clamp(64px,9dvh,96px)] shrink-0 overflow-hidden rounded-xl bg-(--fill) outline-offset-2", on && "outline-2 outline-(--text)")}
              >
                <Img src={image.src} alt="" fill sizes="96px" className="object-cover" />
                {on && (
                  <span aria-hidden className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-(--text) text-(--text-inverse)">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
