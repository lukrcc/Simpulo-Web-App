"use client";

// "List your place" (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): Start a House's FlowShell, one question a screen, no scrolling, a progress
// bar – Type → Location → Bedrooms, bathrooms, max guests → Photos (at least 5, drag to order) → Price a month + minimum stay → Calendar
// (periods, an iCal import link, the place's own Simpulo iCal link – mock) → Payouts (the embedded Connect onboarding's slot, mock) → Review
// & send → "In review" (Simpulo checks every place). Earlier (CLAUDE.md "Simpulo Places"): an owner lists a place – booked only ever as a House (Crew or Hosted), never alone, no
// night calendar, no single guests. Calm steps on one page, the progress on top (Open a House's look, .create-flow): Place type → Location →
// Photos (at least 5) → Rooms & beds → Work setup → Availability (periods) → Price (a month for the whole place or per room; 0 % for owners,
// "Crews pay …" live, the Airbnb tip) → Do you live there? (→ a Hosted House) → "I'm allowed to rent this place for stays of 2+ weeks" (required) →
// Review (the payout slot, prepared). Sent: status "in review", the card in Owner view › Places (the flow switches to the Owner view – CLAUDE.md "Besitzer-Ansicht"). Mock – no real payments.
import { Check, ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { PayoutOnboardingSlot } from "@/components/payments/Slots";
import { Button } from "@/components/ui/ActionButton";
import { FlowShell } from "@/components/flow/FlowShell";
import { copyText } from "@/lib/clipboard";
import { simpuloIcalUrl } from "@/lib/data/ownerMock";
import { Img } from "@/components/ui/Img";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { MIN_PLACE_PHOTOS, MIN_STAY_WEEKS, placeById, placeFromListing } from "@/lib/ownPlaces";
import { useStore } from "@/lib/store";
import type { Currency, PlaceExtra, PlaceListing, PlaceType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSetViewMode } from "@/lib/viewMode";
import { feeForMonth, FIRST_MONTH_FEE_PERCENT, FOUNDING_OWNER_MONTHS, OWNER_FEE } from "@/lib/fees";

const STEPS = ["type", "location", "rooms", "photos", "price", "calendar", "payouts", "review"] as const;
type Step = (typeof STEPS)[number];
/** Whole house · Villa · Large apartment (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"); older listings may carry loft or coliving. */
const TYPES: readonly PlaceType[] = ["house", "villa", "apartment"];
/** The kind of place in config/accommodation.ts for each listing type. */
const ACCOMMODATION_OF: Record<PlaceType, string> = { villa: "villa", apartment: "large-apartment", coliving: "coliving", house: "house", loft: "large-apartment" };
const DAY_MS = 86_400_000;

interface Draft {
  title: string;
  type: PlaceType | null;
  city: string;
  area: string;
  country: string;
  photos: string[];
  roomKinds: ("private" | "shared")[];
  beds: number;
  wifi: string;
  desks: number;
  extras: string[];
  minStayWeeks: number;
  availability: { from: string; to: string }[];
  priceMode: "month" | "room";
  amount: string;
  currency: Currency;
  ownerHosts: boolean | null;
  license: boolean;
  // Crew-ready (CLAUDE.md "Crew-ready-Standard")
  entireUnit: boolean | null;
  bedroomsWithDoor: number;
  bathrooms: number;
  commonArea: boolean;
  kitchen: boolean;
  photosPerBedroom: boolean;
  crewExtras: PlaceExtra[];
  icalImport: string;
  payoutStatus: "none" | "pending" | "ready";
}

const EMPTY: Draft = { title: "", type: null, city: "", area: "", country: "", photos: [], roomKinds: ["private", "private", "private"], beds: 3, wifi: "", desks: 2, extras: [], minStayWeeks: 4, availability: [{ from: "", to: "" }], priceMode: "month", amount: "", currency: "EUR", ownerHosts: false, license: false, entireUnit: true, bedroomsWithDoor: 3, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: false, crewExtras: [], icalImport: "", payoutStatus: "none" };

/** A period is long enough: at least the minimum stay. */
const periodOk = (p: { from: string; to: string }, weeks: number) => Boolean(p.from && p.to) && (Date.parse(p.to) - Date.parse(p.from)) / DAY_MS >= weeks * 7;

export function ListPlace() {
  const t = useTranslations("listPlace");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const f = useFormat();
  // Listing a place (also straight after signing in on /list-your-place): you're in the Owner view from here on.
  const setViewMode = useSetViewMode();
  useEffect(() => setViewMode("owner"), [setViewMode]);
  // ?edit=<place> (Edit on the place's page): the steps filled from the listing, saving keeps its status.
  const editId = useSearchParams().get("edit");
  const editing = useMemo(() => {
    const place = placeById(store, editId);
    return place?.listing && place.ownerId === store.currentUserId ? place : undefined;
  }, [store, editId]);
  const [d, setD] = useState<Draft>(() => {
    const l = editing?.listing;
    if (!editing || !l) return EMPTY;
    return { title: editing.name, type: l.type, city: l.location.city, area: l.location.area, country: l.location.country, photos: editing.photos, roomKinds: l.roomKinds, beds: l.beds, wifi: l.workspace.wifiMbps ? String(l.workspace.wifiMbps) : "", desks: l.workspace.desks, extras: l.extras, minStayWeeks: l.minStayWeeks, availability: l.availability, priceMode: l.price.mode, amount: String(l.price.mode === "room" ? l.price.amount * l.roomKinds.length : l.price.amount), currency: editing.currency, ownerHosts: l.ownerHosts, license: l.licenseConfirmed, entireUnit: l.crew?.entireUnit ?? null, bedroomsWithDoor: l.crew?.bedroomsWithDoor ?? l.roomKinds.length, bathrooms: l.bathrooms ?? l.crew?.bathrooms ?? 1, commonArea: l.crew?.commonArea ?? false, kitchen: l.crew?.kitchen ?? false, photosPerBedroom: l.crew?.photosPerBedroom ?? false, crewExtras: l.crew?.extras ?? [], icalImport: l.icalImportUrl ?? "", payoutStatus: l.payoutStatus ?? "none" };
  });
  const [stepIndex, setStepIndex] = useState(0);
  const step: Step = STEPS[stepIndex];
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const amount = Number(d.amount.replace(/[^\d]/g, "")) || 0;

  const ok: Record<Step, boolean> = {
    type: d.type !== null && d.title.trim().length > 0,
    location: d.city.trim().length > 0 && d.country.trim().length > 0,
    rooms: d.roomKinds.length > 0 && d.beds >= d.roomKinds.length,
    photos: d.photos.length >= MIN_PLACE_PHOTOS,
    price: amount > 0,
    calendar: d.availability.length > 0 && d.availability.every((p) => periodOk(p, d.minStayWeeks)) && (!d.icalImport || /^https?:\/\//.test(d.icalImport)),
    // Payouts can come later – the place goes to review either way.
    payouts: true,
    review: d.license,
  };

  const listing = (draft = false): PlaceListing => ({
    type: d.type ?? "house",
    location: { city: d.city.trim(), area: d.area.trim(), country: d.country.trim() },
    roomKinds: d.roomKinds,
    beds: d.beds,
    workspace: { wifiMbps: Number(d.wifi) || null, desks: d.desks },
    extras: d.extras,
    minStayWeeks: d.minStayWeeks,
    availability: d.availability.toSorted((a, b) => a.from.localeCompare(b.from)),
    price: { mode: "month", amount },
    ownerHosts: Boolean(d.ownerHosts),
    // Sent again after "Needs changes": back in review.
    // A draft while filling in; sent: "In review" (also after "Needs changes" and from a draft); an edit keeps live / paused.
    status: draft ? "draft" : editing?.listing && !["needs_changes", "draft"].includes(editing.listing.status) ? editing.listing.status : "in_review",
    licenseConfirmed: d.license,
    crew: { entireUnit: Boolean(d.entireUnit), bedroomsWithDoor: d.bedroomsWithDoor, bathrooms: d.bathrooms, commonArea: d.commonArea, kitchen: d.kitchen, photosPerBedroom: d.photosPerBedroom, extras: d.crewExtras },
    maxGuests: d.beds,
    bathrooms: d.bathrooms,
    ...(d.icalImport && { icalImportUrl: d.icalImport }),
    payoutStatus: d.payoutStatus,
    ...(editing?.listing?.review && { review: editing.listing.review }),
    ...(editing?.listing?.createdByAdmin && { createdByAdmin: true }),
  });

  // The draft (CLAUDE.md "Einstieg für Besitzer"): saved from the first step on – the view switch appears with it, and it's in Owner › Places.
  const [draftId, setDraftId] = useState<string | null>(null);
  const placeOf = (l: PlaceListing, id: string) =>
    placeFromListing({ id, ownerId: store.currentUserId ?? "", name: d.title.trim(), accommodationType: ACCOMMODATION_OF[l.type], photos: d.photos, currency: d.currency, createdAt: editing?.createdAt ?? new Date().toISOString() }, l);
  const saveDraft = () => {
    // A live or paused listing being edited isn't a draft – it's saved on "Save".
    if (editing && editing.listing?.status !== "draft") return;
    const l = listing(true);
    const id = editing?.id ?? draftId;
    if (id) return store.updatePlace(id, { ...placeOf(l, id), id, ownerId: store.currentUserId ?? "" });
    const { id: _id, ownerId: _owner, createdAt: _at, ...draft } = placeOf(l, "");
    void _id;
    void _owner;
    void _at;
    const added = store.addPlace(draft);
    if (added) setDraftId(added);
  };

  const submit = () => {
    const l = listing();
    if (draftId) {
      store.updatePlace(draftId, { ...placeOf(l, draftId), id: draftId, ownerId: store.currentUserId ?? "" });
      showToast(t("sent"));
      router.push("/owner/places");
      return;
    }
    const base = { id: editing?.id ?? "", ownerId: store.currentUserId ?? "", name: d.title.trim(), accommodationType: ACCOMMODATION_OF[l.type], photos: d.photos, currency: d.currency, createdAt: editing?.createdAt ?? new Date().toISOString() };
    const place = placeFromListing(base, l);
    if (editing) {
      store.updatePlace(editing.id, { ...place, id: editing.id, ownerId: editing.ownerId });
      showToast(t("saved"));
      router.push(`/places/${editing.id}`);
      return;
    }
    const { id: _id, ownerId: _owner, createdAt: _at, ...draft } = place;
    void _id;
    void _owner;
    void _at;
    const id = store.addPlace(draft);
    if (!id) return;
    showToast(t("sent"));
    router.push("/owner/places");
  };

  const next = () => {
    if (stepIndex === STEPS.length - 1) return submit();
    saveDraft();
    setStepIndex((i) => i + 1);
  };
  const back = () => (stepIndex === 0 ? router.back() : setStepIndex((i) => i - 1));

  const onPhotos = (files: FileList | null) => {
    if (!files) return;
    // Mock: the photos only live in this browser (object URLs); TODO(storage) upload.
    const urls = [...files].filter((file) => file.type.startsWith("image/")).map((file) => URL.createObjectURL(file));
    set({ photos: [...d.photos, ...urls].slice(0, 20) });
  };

  // What crews pay: the owner's price plus the guests' service fee (the owner pays nothing – CLAUDE.md "List your place").
  const crewsPay = Math.round(amount + feeForMonth(1, amount));

  // Drag to reorder the photos (the first is the cover) – HTML5 drag and drop, plus ← → buttons for touch and keyboards.
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const movePhoto = (from: number, to: number) => {
    if (from === to || to < 0 || to >= d.photos.length) return;
    const list = [...d.photos];
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    set({ photos: list });
  };
  const ical = simpuloIcalUrl(editing?.id ?? draftId ?? "new-place");
  const [copied, setCopied] = useState(false);

  const stepHead = (
    <div key={step} className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
      <h1 className="text-h1 text-ink">{t(`questions.${step}`)}</h1>
      {t.has(`subtitles.${step}` as "subtitles.type") && <p className="mt-2 max-w-[60ch] text-body text-muted">{t(`subtitles.${step}` as "subtitles.type")}</p>}
    </div>
  );
  const actions = (
    <Button onClick={next} disabled={!ok[step]}>
      {step === "review" ? (
        <>
          <Check aria-hidden />
          {editing ? t("save") : t("submit")}
        </>
      ) : (
        t("next")
      )}
    </Button>
  );

  return (
    <FlowShell
      variant="steps"
      steps={STEPS.length}
      current={stepIndex}
      progressFill={stepIndex / STEPS.length}
      progressLabel={t("step", { n: stepIndex + 1, total: STEPS.length })}
      onBack={stepIndex > 0 ? back : null}
      backLabel={t("back")}
      actions={actions}
      stepHead={stepHead}
      className="create-flow animate-[fade-in_150ms_ease-out] motion-reduce:animate-none"
    >
        <div key={step} className="flex w-full flex-col gap-5 animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
          {step === "type" && (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                {TYPES.map((type) => (
                  <button key={type} type="button" onClick={() => set({ type })} aria-pressed={d.type === type} className={cn("flex h-20 items-center justify-center rounded-(--card-radius) px-4 text-body font-semibold transition-colors", d.type === type ? "bg-ink text-(--text-inverse)" : "bg-(--create-option) text-ink hover:bg-ink/6")}>
                    {t(`types.${type}`)}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-2">
                <span className="text-small text-muted">{t("titleLabel")}</span>
                <Input value={d.title} onChange={(e) => set({ title: e.target.value.slice(0, 60) })} placeholder={t("titlePlaceholder")} />
              </label>
            </>
          )}
          {step === "location" && (
            <>
              <Field label={t("city")} value={d.city} onChange={(city) => set({ city })} placeholder="Canggu" />
              <Field label={t("area")} value={d.area} onChange={(area) => set({ area })} placeholder="Berawa" />
              <Field label={t("country")} value={d.country} onChange={(country) => set({ country })} placeholder="Indonesia" />
            </>
          )}
          {step === "rooms" && (
            <>
              <Stepper label={t("bedrooms")} value={d.roomKinds.length} min={1} max={20} onChange={(n) => set({ roomKinds: Array.from({ length: n }, (_, i) => d.roomKinds[i] ?? ("private" as const)), bedroomsWithDoor: n, beds: Math.max(d.beds, n) })} />
              <Stepper label={t("crew.bathrooms")} value={d.bathrooms} min={1} max={20} onChange={(bathrooms) => set({ bathrooms })} />
              <Stepper label={t("maxGuests")} value={d.beds} min={d.roomKinds.length} max={40} onChange={(beds) => set({ beds })} />
              <div className="flex flex-wrap gap-2 pt-2">
                <PanelCapsule on={d.commonArea} onClick={() => set({ commonArea: !d.commonArea })}>{t("crew.commonArea")}</PanelCapsule>
                <PanelCapsule on={d.kitchen} onClick={() => set({ kitchen: !d.kitchen })}>{t("crew.kitchen")}</PanelCapsule>
              </div>
            </>
          )}
          {step === "photos" && (
            <>
              <p className="text-body text-muted">{t("photosHint", { min: MIN_PLACE_PHOTOS, count: d.photos.length })}</p>
              <ul className="grid grid-cols-4 gap-2">
                {d.photos.map((src, i) => (
                  <li
                    key={src}
                    draggable
                    onDragStart={() => setDragFrom(i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragFrom !== null) movePhoto(dragFrom, i);
                      setDragFrom(null);
                    }}
                    className={cn("relative aspect-square cursor-grab overflow-hidden rounded-2xl bg-ink/5", dragFrom === i && "opacity-50")}
                  >
                    <Img src={src} alt="" fill sizes="160px" className="pointer-events-none object-cover" unoptimized={src.startsWith("blob:")} />
                    {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-(--image-badge) px-2 py-0.5 text-small font-semibold text-on-image backdrop-blur-[12px]">{t("cover")}</span>}
                    <button type="button" onClick={() => set({ photos: d.photos.filter((_, j) => j !== i) })} aria-label={t("removePhoto")} className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-[12px]">
                      <X aria-hidden className="size-3.5" />
                    </button>
                    <div className="absolute inset-x-2 bottom-2 flex justify-between">
                      <button type="button" onClick={() => movePhoto(i, i - 1)} disabled={i === 0} aria-label={t("moveEarlier")} className="grid size-7 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-[12px] disabled:opacity-0">
                        <ChevronLeft aria-hidden className="size-3.5" />
                      </button>
                      <button type="button" onClick={() => movePhoto(i, i + 1)} disabled={i === d.photos.length - 1} aria-label={t("moveLater")} className="grid size-7 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-[12px] disabled:opacity-0">
                        <ChevronRight aria-hidden className="size-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
                <li>
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-ink/25 text-small text-muted transition-colors hover:border-ink/50 hover:text-ink">
                    <Plus aria-hidden className="size-5" />
                    {t("addPhotos")}
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onPhotos(e.target.files)} />
                  </label>
                </li>
              </ul>
              <p className="text-small text-muted">{t("dragHint")}</p>
            </>
          )}
          {step === "price" && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Input value={d.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d]/g, "").slice(0, 10) })} inputMode="numeric" placeholder="3000" aria-label={t("pricePerMonth")} className="max-w-[220px]" />
                <div className="flex gap-1.5">
                  {(["EUR", "USD", "THB", "IDR"] as const).map((c) => (
                    <PanelCapsule key={c} on={d.currency === c} onClick={() => set({ currency: c })}>
                      {c}
                    </PanelCapsule>
                  ))}
                </div>
              </div>
              {amount > 0 && <p className="text-body text-ink">{t("crewsPay", { price: f.price(crewsPay, d.currency), you: f.price(amount, d.currency) })}</p>}
              <Stepper label={t("minStay")} value={d.minStayWeeks} min={MIN_STAY_WEEKS} max={52} onChange={(minStayWeeks) => set({ minStayWeeks })} suffix={t("weeks")} />
              <p className="text-small text-muted">{t("feeHint", { months: FOUNDING_OWNER_MONTHS, later: Math.round(OWNER_FEE * 100), guest: FIRST_MONTH_FEE_PERCENT })}</p>
            </>
          )}
          {step === "calendar" && (
            <>
              <ul className="flex flex-col gap-3">
                {d.availability.map((p, i) => (
                  <li key={i} className="flex flex-wrap items-end gap-2">
                    <label className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-small text-muted">{t("from")}</span>
                      <Input type="date" value={p.from} onChange={(e) => set({ availability: d.availability.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)) })} />
                    </label>
                    <label className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-small text-muted">{t("to")}</span>
                      <Input type="date" value={p.to} min={p.from || undefined} onChange={(e) => set({ availability: d.availability.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)) })} />
                    </label>
                    {d.availability.length > 1 && (
                      <button type="button" onClick={() => set({ availability: d.availability.filter((_, j) => j !== i) })} aria-label={t("removePeriod")} className="grid size-10 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink">
                        <X aria-hidden className="size-4" />
                      </button>
                    )}
                    {p.from && p.to && !periodOk(p, d.minStayWeeks) && <p className="w-full text-small text-danger">{t("periodTooShort", { weeks: d.minStayWeeks })}</p>}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => set({ availability: [...d.availability, { from: "", to: "" }] })} className="inline-flex items-center gap-1 self-start text-body font-medium text-ink hover:underline">
                <Plus aria-hidden className="size-4" />
                {t("addPeriod")}
              </button>
              <Field label={t("icalImport")} value={d.icalImport} onChange={(icalImport) => set({ icalImport: icalImport.trim().slice(0, 300) })} placeholder="https://www.airbnb.com/calendar/ical/…" />
              <div className="flex flex-col gap-2">
                <span className="text-small text-muted">{t("icalExport")}</span>
                <div className="flex items-center gap-2">
                  <Input value={ical} readOnly aria-label={t("icalExport")} className="min-w-0 flex-1" />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await copyText(ical);
                      setCopied(true);
                    }}
                  >
                    {copied ? t("copied") : t("copy")}
                  </Button>
                </div>
                <p className="text-small text-muted">{t("icalNote")}</p>
              </div>
            </>
          )}
          {step === "payouts" && (
            <>
              <p className="text-body text-muted">{t("payoutsText")}</p>
              {d.payoutStatus === "ready" ? (
                <p className="flex items-center gap-2 text-h3 text-ink">
                  <Check aria-hidden className="size-5" />
                  {t("payoutsReady")}
                </p>
              ) : (
                <PayoutOnboardingSlot onDone={async () => set({ payoutStatus: "ready" })} only="bank" />
              )}
              <p className="text-small text-muted">{t("payoutsLater")}</p>
            </>
          )}
          {step === "review" && (
            <>
              <ul className="flex flex-col divide-y divide-ink/8">
                <Row label={t("review.place")} value={`${d.title} · ${d.type ? t(`types.${d.type}`) : ""}`} onEdit={() => setStepIndex(STEPS.indexOf("type"))} />
                <Row label={t("review.location")} value={[d.area, d.city, d.country].filter(Boolean).join(", ")} onEdit={() => setStepIndex(STEPS.indexOf("location"))} />
                <Row label={t("review.rooms")} value={t("roomsLine2", { rooms: d.roomKinds.length, baths: d.bathrooms, guests: d.beds })} onEdit={() => setStepIndex(STEPS.indexOf("rooms"))} />
                <Row label={t("review.photos")} value={t("photosCount", { count: d.photos.length })} onEdit={() => setStepIndex(STEPS.indexOf("photos"))} />
                <Row label={t("review.price")} value={`${f.price(amount, d.currency)} ${t("priceSuffix.month")} · ${t("minStayShort", { weeks: d.minStayWeeks })}`} onEdit={() => setStepIndex(STEPS.indexOf("price"))} />
                <Row label={t("review.availability")} value={d.availability.map((p) => f.longRange(p.from, p.to) ?? "").join(" · ")} onEdit={() => setStepIndex(STEPS.indexOf("calendar"))} />
                <Row label={t("review.payouts")} value={d.payoutStatus === "ready" ? t("payoutsReady") : t("payoutsMissing")} onEdit={() => setStepIndex(STEPS.indexOf("payouts"))} />
              </ul>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-small text-muted">{t("questions.live")}</span>
                <PanelCapsule on={d.ownerHosts === true} onClick={() => set({ ownerHosts: true })}>{t("liveYes")}</PanelCapsule>
                <PanelCapsule on={d.ownerHosts !== true} onClick={() => set({ ownerHosts: false })}>{t("liveNo")}</PanelCapsule>
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-body text-ink">
                <input type="checkbox" checked={d.license} onChange={(e) => set({ license: e.target.checked })} className="mt-1 size-5 shrink-0 accent-(--text)" />
                <span>{t("license")}</span>
              </label>
              <p className="text-small text-muted">{t("reviewNote")}</p>
            </>
          )}
        </div>
    </FlowShell>
  );
}

function Field({ label, value, onChange, placeholder, inputMode }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: "numeric" }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-small text-muted">{label}</span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} />
    </label>
  );
}

function Stepper({ label, value, min, max, onChange, suffix }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; suffix?: string }) {
  const round = "grid size-10 place-items-center rounded-full bg-(--create-field) text-ink transition-colors hover:bg-ink/8 disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-body text-ink">{label}</span>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label} −`} className={round}>
          <Minus aria-hidden className="size-4" />
        </button>
        <span className="min-w-12 text-center text-body font-semibold tabular-nums text-ink">
          {value}
          {suffix ? ` ${suffix}` : ""}
        </span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} +`} className={round}>
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

function Row({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  const t = useTranslations("listPlace");
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <span className="min-w-0">
        <span className="block text-small text-muted">{label}</span>
        <span className={cn("block text-body text-ink")}>{value}</span>
      </span>
      <button type="button" onClick={onEdit} className="shrink-0 text-small font-semibold text-ink hover:underline">
        {t("edit")}
      </button>
    </li>
  );
}
