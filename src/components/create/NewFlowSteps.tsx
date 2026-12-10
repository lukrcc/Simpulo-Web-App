"use client";

// Open a House – the new flow's own steps (CLAUDE.md "Open-a-House-Flow neu"): "Where & when?" (place, month, duration → the dates, changeable),
// "The place" (your places · a Simpulo Place · a link · the crew decides – each with what it needs, "Where to look" under a link and the
// crew's way), "Crew & rooms" (people incl. the host; the rooms the same or each its size and bath; the rent per room live, what each pays
// incl. the guests' fee; manual rents under Advanced; the host's room) and "Cover & title". Every question once.
import { Check, ClipboardPaste, Home, ImagePlus, Link2, Minus, Plus, Sparkles, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { shortMonth, upcomingMonths, yearLabelOf } from "@/components/form/MonthChips";
import { formInput } from "@/components/form/FormLayout";
import { useMonthName } from "@/components/explore/SearchFields";
import { MoreIn } from "@/components/places/WhereToLook";
import { PlacePhoto } from "@/components/places/PlacePhoto";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Img } from "@/components/ui/Img";
import { PEOPLE_MAX, PEOPLE_MIN } from "@/config/open-house-steps";
import { HOST_PAYS_FEE_ON_OWN_ROOM } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { maxCrewOf } from "@/lib/ownPlaces";
import { splitRent } from "@/lib/roomSplit";
import type { Currency, Place } from "@/lib/types";
import { addDays, cn } from "@/lib/utils";
import { AmountInput, CapsuleChoice, ErrorLine, ExactDates, fileToPhoto, useTitleSuggestions, WhereStep, type StepProps } from "./HouseSteps";
import { SimpuloPlacesStep } from "./SimpuloPlacesStep";
import { fieldId, isLink, MAX_COVER_PHOTOS, placeRent, roomsInputOf, TITLE_MAX_NEW, type FormState } from "./model";

/* ───────────────────────── 3 · Where & when ───────────────────────── */

export const DURATIONS = ["short", "2w", "1m", "2m", "3m"] as const;
/** Nights each duration suggests (a short trip: 5 of its 2–7). */
const NIGHTS: Record<(typeof DURATIONS)[number], number> = { short: 5, "2w": 14, "1m": 30, "2m": 61, "3m": 91 };

/** The dates a month and a duration suggest: the 1st of the month (tomorrow at the earliest), then the duration's nights. */
export function suggestDates(month: string, duration: FormState["duration"], today: string): Pick<FormState, "startDate" | "endDate"> {
  if (!month || !duration) return { startDate: "", endDate: "" };
  const first = `${month}-01`;
  const tomorrow = today ? addDays(today, 1) : first;
  const start = first < tomorrow ? tomorrow : first;
  return { startDate: start, endDate: addDays(start, NIGHTS[duration]) };
}

export function WhereWhenStep(props: StepProps & { today: string; allowedMonths?: readonly string[] }) {
  const { form, patch, today, allowedMonths } = props;
  const t = useTranslations("create.newFlow");
  const format = useFormatter();
  const monthLong = useMonthName();
  const months = today ? upcomingMonths(new Date(`${today}T00:00:00Z`)) : [];
  const pick = (changes: Partial<FormState>) => {
    const next = { ...form, ...changes };
    patch({ ...changes, datesMode: "exact", monthEnd: "", ...suggestDates(next.month, next.duration, today) });
  };
  return (
    <div className="space-y-6">
      <WhereStep {...props} editing={false} part="where" />
      {form.region.trim() && (
        <>
          <div role="group" aria-label={t("month")}>
            <p className="mb-2 text-small text-muted">{t("month")}</p>
            <div className="tab-scroll flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" id={fieldId("month")}>
              {months.map((month, i) => (
                <div key={month} className="flex shrink-0 flex-col">
                  <span aria-hidden className="block h-4 text-eyebrow text-muted">
                    {yearLabelOf(months, i)}
                  </span>
                  <PanelCapsule on={form.month === month} aria-pressed={form.month === month} aria-label={monthLong(month)} disabled={Boolean(allowedMonths) && !allowedMonths!.includes(month)} onClick={() => pick({ month })} className="mt-1 disabled:opacity-35">
                    {shortMonth(format, month, false)}
                  </PanelCapsule>
                </div>
              ))}
            </div>
          </div>
          <div role="group" aria-label={t("duration")}>
            <p className="mb-2 text-small text-muted">{t("duration")}</p>
            <CapsuleChoice label={t("duration")} value={form.duration} onChange={(duration) => pick({ duration })} options={DURATIONS.map((d) => ({ value: d, label: t(`durations.${d}`) }))} />
          </div>
          {form.month && (
            <div>
              <p className="mb-2 text-small text-muted">{t("dates")}</p>
              <ExactDates {...props} />
              <p className="mt-2 text-small text-muted">{t("datesHint")}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── 4 · The place ───────────────────────── */

type Source = Exclude<FormState["placeSource"], "">;

export function PlaceSourceStep(props: StepProps & { today: string; currency: Currency; myPlaces: readonly Place[] }) {
  const { form, patch, errorOf, touch, today, currency, myPlaces } = props;
  const t = useTranslations("create.newFlow.place");
  const place = form.city.trim() || form.region.split(",")[0].trim();
  const q = { city: place, month: form.startDate.slice(0, 7), people: form.spotsTotal };
  const cards: { value: Source; icon: typeof Home; title: string; text: string }[] = [
    ...(myPlaces.length > 0 ? [{ value: "own" as const, icon: Home, title: t("own"), text: t("ownText") }] : []),
    { value: "simpulo", icon: Sparkles, title: t("simpulo"), text: t("simpuloText") },
    { value: "link", icon: Link2, title: t("link"), text: t("linkText") },
    { value: "crew", icon: Users, title: t("crew"), text: t("crewText") },
  ];
  // Switching the way lets the other ways' answers go.
  const choose = (value: Source) => {
    if (value === form.placeSource) return;
    const reset: Partial<FormState> = { placeSource: value, placeId: "", simpuloPlaceId: "", totalPrice: "", autoTotal: "", roomSplit: [], roomsSame: true };
    if (value === "link") return patch({ ...reset, placeMode: "set" });
    if (value === "crew") return patch({ ...reset, placeMode: "together", listingUrl: "" });
    patch({ ...reset, placeMode: value === "own" ? "set" : "" });
  };
  const paste = async () => {
    try {
      const text = (await navigator.clipboard?.readText())?.trim();
      if (text) patch({ listingUrl: text });
    } catch {
      // No clipboard access: the field is there to type into.
    }
    touch("listingUrl");
  };
  return (
    <div className="space-y-5" id={fieldId("placeMode")}>
      <div role="radiogroup" aria-label={t("label")} className="grid gap-3 sm:grid-cols-2">
        {cards.map(({ value, icon: Icon, title, text }) => {
          const on = form.placeSource === value;
          return (
            <button key={value} type="button" role="radio" aria-checked={on} onClick={() => choose(value)} className={cn("press flex flex-col items-start gap-2 rounded-3xl p-5 text-left transition-colors duration-150", on ? "bg-ink text-inverse" : "bg-(--create-option) text-ink hover:bg-(--create-option-hover)")}>
              <Icon aria-hidden className={cn("size-5", on ? "text-inverse" : "text-muted")} />
              <span className="text-h3">{title}</span>
              <span className={cn("text-small", on ? "text-inverse/75" : "text-muted")}>{text}</span>
            </button>
          );
        })}
      </div>
      <ErrorLine text={errorOf("placeMode")} />

      {form.placeSource === "own" && (
        <ul className="flex flex-col gap-2">
          {myPlaces.map((p) => {
            const on = form.placeId === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next: FormState = { ...form, placeSource: "own", placeId: p.id, placeMode: "set", currency: p.currency, spotsTotal: maxCrewOf(p), photos: form.photos.length ? form.photos : p.photos.slice(0, MAX_COVER_PHOTOS), totalPrice: "", autoTotal: "" };
                    patch({ ...next, ...placeRent(next, today, p) });
                  }}
                  className={cn("flex w-full items-center gap-4 rounded-(--card-radius) bg-(--create-option) p-3 text-left ring-2", on ? "ring-(--text)" : "ring-transparent")}
                >
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-(--surface-page)">
                    <PlacePhoto src={p.photos[0]} sizes="56px" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-semibold text-ink">{p.name}</span>
                    <span className="block truncate text-small text-muted">{p.address.city}</span>
                  </span>
                  {on && <Check aria-hidden className="size-5 text-ink" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {form.placeSource === "simpulo" && <SimpuloPlacesStep {...props} only />}

      {form.placeSource === "link" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={paste} className="press inline-flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-body font-semibold text-inverse">
              <ClipboardPaste aria-hidden className="size-4" />
              {t("paste")}
            </button>
            <input id={fieldId("listingUrl")} type="url" inputMode="url" value={form.listingUrl} onChange={(e) => patch({ listingUrl: e.target.value })} onBlur={() => touch("listingUrl")} placeholder="https://" aria-label={t("linkLabel")} aria-invalid={Boolean(errorOf("listingUrl")) || undefined} className={cn(formInput, "min-w-0 flex-1")} />
          </div>
          <ErrorLine text={errorOf("listingUrl")} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5" id={fieldId("totalPrice")}>
              <span className="block text-small font-semibold text-ink">{t("total")}</span>
              <AmountInput value={form.totalPrice} onChange={(v) => patch({ totalPrice: v })} currency={currency} label={t("total")} invalid={Boolean(errorOf("totalPrice"))} onBlur={() => touch("totalPrice")} />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-small font-semibold text-ink">{t("rooms")}</span>
              <input
                inputMode="numeric"
                value={form.linkRooms}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                  const n = Number(v);
                  patch({ linkRooms: v, ...(n >= PEOPLE_MIN && n <= PEOPLE_MAX && { spotsTotal: n }) });
                }}
                placeholder="4"
                aria-label={t("rooms")}
                className={formInput}
              />
            </label>
          </div>
          <ErrorLine text={errorOf("totalPrice")} />
          {isLink(form.listingUrl.trim()) && <p className="text-small text-muted">{t("linkNote")}</p>}
          <MoreIn place={place} q={q} />
        </div>
      )}

      {form.placeSource === "crew" && (
        <div className="space-y-4">
          <BudgetRange {...props} currency={currency} />
          <p className="text-small text-muted">{t("crewNote")}</p>
          <MoreIn place={place} q={q} />
        </div>
      )}
    </div>
  );
}

/** Budget per person, from–to (the crew decides the place). */
function BudgetRange({ form, patch, errorOf, touch, currency }: StepProps & { currency: Currency }) {
  const t = useTranslations("create.newFlow.place");
  return (
    <div id={fieldId("budget")} className="space-y-1.5">
      <span className="block text-small font-semibold text-ink">{t("budget")}</span>
      <div className="grid max-w-md grid-cols-2 gap-3">
        <AmountInput value={form.budgetMin} onChange={(v) => patch({ budgetMin: v, budgetTbd: false })} currency={currency} label={t("budgetFrom")} invalid={Boolean(errorOf("budget"))} onBlur={() => touch("budget")} />
        <AmountInput value={form.budgetMax} onChange={(v) => patch({ budgetMax: v, budgetTbd: false })} currency={currency} label={t("budgetTo")} invalid={Boolean(errorOf("budget"))} onBlur={() => touch("budget")} />
      </div>
      <ErrorLine text={errorOf("budget")} />
    </div>
  );
}

/* ───────────────────────── 5 · Crew & rooms ───────────────────────── */

export function CrewRoomsStep(props: StepProps & { currency: Currency; minSpots: number; maxSpots?: number }) {
  const { form, patch, errorOf, currency, minSpots, maxSpots } = props;
  const t = useTranslations("create.newFlow.rooms");
  const format = useFormat();
  const min = Math.max(PEOPLE_MIN, minSpots);
  const max = Math.min(PEOPLE_MAX, maxSpots ?? PEOPLE_MAX);
  const rooms = roomsInputOf(form);
  const total = Math.round(Number(form.totalPrice));
  const shares = form.placeMode === "set" ? splitRent(total, rooms, { same: form.roomsSame, manual: form.roomsManual, hostRoom: form.hostRoom }) : [];
  const setRoom = (i: number, change: Partial<(typeof rooms)[number]>) => patch({ roomSplit: rooms.map((r, j) => (j === i ? { ...r, ...change } : r)) });
  const setPeople = (n: number) => patch({ spotsTotal: n, hostRoom: Math.min(form.hostRoom, n - 1) });
  return (
    <div className="space-y-6">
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

      {form.placeMode === "together" ? (
        <>
          <BudgetRange {...props} currency={currency} />
          <p className="text-small text-muted">{t("crewDecidesNote")}</p>
        </>
      ) : (
        <>
          <div>
            <p className="mb-2 text-small text-muted">{t("same")}</p>
            <CapsuleChoice label={t("same")} value={form.roomsSame ? "yes" : "no"} onChange={(v) => patch({ roomsSame: v === "yes" })} options={[{ value: "yes", label: t("yes") }, { value: "no", label: t("no") }]} />
          </div>
          {!form.roomsSame && (
            <ul className="flex flex-col gap-2">
              {rooms.map((r, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className="w-16 shrink-0 text-small font-semibold text-ink">{t("room", { n: i + 1 })}</span>
                  <CapsuleChoice label={t("room", { n: i + 1 })} value={r.tier} onChange={(tier) => setRoom(i, { tier })} options={(["small", "standard", "large"] as const).map((x) => ({ value: x, label: t(`tiers.${x}`) }))} />
                  <label className="inline-flex items-center gap-2 text-small text-ink">
                    <input type="checkbox" checked={r.ownBath} onChange={(e) => setRoom(i, { ownBath: e.target.checked })} className="size-4 accent-(--text)" />
                    {t("ownBath")}
                  </label>
                  {form.roomsManual && <AmountInput value={r.manual} onChange={(v) => setRoom(i, { manual: v })} currency={currency} label={t("manualRent", { n: i + 1 })} />}
                </li>
              ))}
            </ul>
          )}
          {shares.length > 0 && (
            <table className="w-full max-w-xl text-left text-body" id={fieldId("totalPrice")}>
              <thead className="text-small text-muted">
                <tr className="border-b border-ink/8">
                  <th className="py-2 pr-4 font-medium">{t("roomCol")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("rentCol")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("paysCol")}</th>
                  <th className="py-2 font-medium">{t("yours")}</th>
                </tr>
              </thead>
              <tbody>
                {shares.map((s, i) => (
                  <tr key={i} className="border-b border-ink/8">
                    <td className="py-2 pr-4 text-ink">
                      {t("room", { n: i + 1 })} <span className="text-small text-muted">· {t(`tiers.${s.tier}`)}{s.ownBath ? ` · ${t("ownBath")}` : ""}</span>
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums text-ink">{format.price(s.rent, currency)}</td>
                    <td className="py-2 pr-4 text-right font-semibold tabular-nums text-ink">{format.price(s.pays, currency)}</td>
                    <td className="py-2">
                      <input type="radio" name="host-room" checked={form.hostRoom === i} onChange={() => patch({ hostRoom: i })} aria-label={t("yoursLabel", { n: i + 1 })} className="size-4 accent-(--text)" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {shares.length > 0 && <p className="text-small text-muted">{HOST_PAYS_FEE_ON_OWN_ROOM ? t("feeAll") : t("feeNote")}</p>}
          {total <= 0 && <p className="text-small text-muted">{t("noTotal")}</p>}
          <ErrorLine text={errorOf("totalPrice")} />
          {!form.roomsSame && (
            <button type="button" onClick={() => patch({ roomsManual: !form.roomsManual })} className="text-small font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
              {form.roomsManual ? t("advancedOff") : t("advanced")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── 6 · Cover & title ───────────────────────── */

export function CoverTitleStep({ form, patch, errorOf, touch, suggestions }: StepProps & { suggestions: string[] }) {
  const t = useTranslations("create.newFlow.cover");
  const titles = useTitleSuggestions(form, TITLE_MAX_NEW);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // Automatically: the place's photos (a Simpulo Place, your place – already on the form), else the theme's picture; the title suggested.
  const fill = useEffectEvent(() => {
    const changes: Partial<FormState> = {};
    if (form.photos.length === 0 && suggestions[0]) {
      changes.photos = [suggestions[0]];
      changes.photoSources = { ...form.photoSources, [suggestions[0]]: { source: "area_library" } };
    }
    if (!form.title && titles[0]) changes.title = titles[0];
    if (Object.keys(changes).length) patch(changes);
  });
  useEffect(() => fill(), []);
  async function own(files: FileList | null) {
    const images = [...(files ?? [])].filter((f) => f.type.startsWith("image/")).slice(0, MAX_COVER_PHOTOS);
    if (images.length === 0) return;
    setBusy(true);
    const results = await Promise.allSettled(images.map(fileToPhoto));
    setBusy(false);
    const photos = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (photos.length) patch({ photos, photoSources: Object.fromEntries(photos.map((src) => [src, { source: "own" as const }])) });
    touch("photos");
  }
  return (
    <div className="space-y-5">
      <div id={fieldId("photos")} className="space-y-3">
        {form.photos[0] && (
          <div className="relative aspect-video w-full max-w-md overflow-hidden rounded-(--card-radius) bg-ink/5">
            <Img src={form.photos[0]} alt="" fill sizes="448px" className="object-cover" />
          </div>
        )}
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="inline-flex items-center gap-2 text-body font-semibold text-ink underline-offset-4 hover:underline">
          <ImagePlus aria-hidden className="size-4" />
          {t("own")}
        </button>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void own(e.target.files); e.target.value = ""; }} />
        <ErrorLine text={errorOf("photos")} />
      </div>
      <label className="block space-y-1.5" id={fieldId("title")}>
        <span className="block text-small font-semibold text-ink">{t("title")}</span>
        <input value={form.title} maxLength={TITLE_MAX_NEW} onChange={(e) => patch({ title: e.target.value })} onBlur={() => touch("title")} placeholder={titles[0]} className={formInput} aria-invalid={Boolean(errorOf("title")) || undefined} />
      </label>
      <ErrorLine text={errorOf("title")} />
      <label className="block space-y-1.5">
        <span className="block text-small font-semibold text-ink">{t("why")}</span>
        <input value={form.whyText} maxLength={160} onChange={(e) => patch({ whyText: e.target.value })} placeholder={t("whyPlaceholder")} className={formInput} />
      </label>
    </div>
  );
}
