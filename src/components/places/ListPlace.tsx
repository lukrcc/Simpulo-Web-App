"use client";

// "List your place" (CLAUDE.md "Simpulo Places"): an owner lists a place – booked only ever as a House (Crew or Hosted), never alone, no
// night calendar, no single guests. Calm steps on one page, the progress on top (Open a House's look, .create-flow): Place type → Location →
// Photos (at least 5) → Rooms & beds → Work setup → Availability (periods) → Price (a month for the whole place or per room; 0 % for owners,
// "Crews pay …" live, the Airbnb tip) → Do you live there? (→ a Hosted House) → "I'm allowed to rent this place for stays of 2+ weeks" (required) →
// Review (the payout slot, prepared). Sent: status "in review", the card in Owner view › Places (the flow switches to the Owner view – CLAUDE.md "Besitzer-Ansicht"). Mock – no real payments.
import { Check, Minus, Plus, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { PayoutOnboardingSlot } from "@/components/payments/Slots";
import { Button } from "@/components/ui/ActionButton";
import { BackText } from "@/components/ui/BackButton";
import { Img } from "@/components/ui/Img";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { MIN_PLACE_PHOTOS, MIN_STAY_WEEKS, placeById, placeFromListing } from "@/lib/ownPlaces";
import { useStore } from "@/lib/store";
import type { Currency, PlaceExtra, PlaceListing, PlaceType } from "@/lib/types";
import { CREW_CHECKS, crewChecksOf } from "@/lib/crewReady";
import { cn } from "@/lib/utils";
import { useSetViewMode } from "@/lib/viewMode";
import { feeForMonth } from "@/lib/fees";

const STEPS = ["type", "location", "photos", "rooms", "work", "availability", "price", "live", "license", "review"] as const;
type Step = (typeof STEPS)[number];
const TYPES: readonly PlaceType[] = ["villa", "house", "apartment", "loft", "coliving"];
/** The kind of place in config/accommodation.ts for each listing type. */
const ACCOMMODATION_OF: Record<PlaceType, string> = { villa: "villa", apartment: "large-apartment", coliving: "coliving", house: "house", loft: "large-apartment" };
/** The extras a crew looks for (CLAUDE.md "Crew-ready-Standard"). */
const CREW_EXTRAS: readonly PlaceExtra[] = ["pool", "garden", "rooftop", "design"];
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
}

const EMPTY: Draft = { title: "", type: null, city: "", area: "", country: "", photos: [], roomKinds: ["private", "private", "private"], beds: 3, wifi: "", desks: 2, extras: [], minStayWeeks: 4, availability: [{ from: "", to: "" }], priceMode: "month", amount: "", currency: "EUR", ownerHosts: null, license: false, entireUnit: null, bedroomsWithDoor: 3, bathrooms: 2, commonArea: true, kitchen: true, photosPerBedroom: false, crewExtras: [] };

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
    return { title: editing.name, type: l.type, city: l.location.city, area: l.location.area, country: l.location.country, photos: editing.photos, roomKinds: l.roomKinds, beds: l.beds, wifi: l.workspace.wifiMbps ? String(l.workspace.wifiMbps) : "", desks: l.workspace.desks, extras: l.extras, minStayWeeks: l.minStayWeeks, availability: l.availability, priceMode: l.price.mode, amount: String(l.price.amount), currency: editing.currency, ownerHosts: l.ownerHosts, license: l.licenseConfirmed, entireUnit: l.crew?.entireUnit ?? null, bedroomsWithDoor: l.crew?.bedroomsWithDoor ?? l.roomKinds.length, bathrooms: l.crew?.bathrooms ?? 1, commonArea: l.crew?.commonArea ?? false, kitchen: l.crew?.kitchen ?? false, photosPerBedroom: l.crew?.photosPerBedroom ?? false, crewExtras: l.crew?.extras ?? [] };
  });
  const [stepIndex, setStepIndex] = useState(0);
  const step: Step = STEPS[stepIndex];
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const amount = Number(d.amount.replace(/[^\d]/g, "")) || 0;

  const ok: Record<Step, boolean> = {
    type: d.type !== null && d.title.trim().length > 0,
    location: d.city.trim().length > 0 && d.country.trim().length > 0,
    photos: d.photos.length >= MIN_PLACE_PHOTOS,
    rooms: d.roomKinds.length > 0 && d.beds >= d.roomKinds.length && d.entireUnit !== null,
    work: true,
    availability: d.availability.length > 0 && d.availability.every((p) => periodOk(p, d.minStayWeeks)),
    price: amount > 0,
    live: d.ownerHosts !== null,
    license: d.license,
    review: true,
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
    price: { mode: d.priceMode, amount },
    ownerHosts: Boolean(d.ownerHosts),
    // Sent again after "Needs changes": back in review.
    // A draft while filling in; sent: "In review" (also after "Needs changes" and from a draft); an edit keeps live / paused.
    status: draft ? "draft" : editing?.listing && !["needs_changes", "draft"].includes(editing.listing.status) ? editing.listing.status : "in_review",
    licenseConfirmed: d.license,
    crew: { entireUnit: Boolean(d.entireUnit), bedroomsWithDoor: d.bedroomsWithDoor, bathrooms: d.bathrooms, commonArea: d.commonArea, kitchen: d.kitchen, photosPerBedroom: d.photosPerBedroom, extras: d.crewExtras },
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
  const monthly = d.priceMode === "month" ? amount : amount * d.roomKinds.length;

  return (
    <div className="create-flow min-h-dvh pb-(--create-bar-h)">
      <div className="mx-auto flex max-w-[640px] flex-col gap-6 px-(--page-gutter) pt-6 md:pt-10">
        {!editing && <BackText fallback="/manage" />}
        {/* The progress: a thin line and "Step n of m". */}
        <div>
          <p className="text-small text-muted">{t("step", { n: stepIndex + 1, total: STEPS.length })}</p>
          <div className="mt-2 h-0.5 w-full rounded-full bg-ink/8">
            <div className="h-full rounded-full bg-ink transition-[width] duration-200" style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
          </div>
        </div>
        <h1 className="text-h1 text-ink">{t(`questions.${step}`)}</h1>
        <div key={step} className="flex flex-col gap-5 animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
          {step === "type" && (
            <>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((type) => (
                  <PanelCapsule key={type} on={d.type === type} onClick={() => set({ type })}>
                    {t(`types.${type}`)}
                  </PanelCapsule>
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
          {step === "photos" && (
            <>
              <p className="text-body text-muted">{t("photosHint", { min: MIN_PLACE_PHOTOS, count: d.photos.length })}</p>
              <ul className="grid grid-cols-3 gap-2">
                {d.photos.map((src, i) => (
                  <li key={src} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-ink/5">
                    <Img src={src} alt="" fill sizes="200px" className="object-cover" unoptimized={src.startsWith("blob:")} />
                    <button type="button" onClick={() => set({ photos: d.photos.filter((_, j) => j !== i) })} aria-label={t("removePhoto")} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-[12px]">
                      <X aria-hidden className="size-4" />
                    </button>
                  </li>
                ))}
                <li>
                  <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-ink/25 text-small text-muted transition-colors hover:border-ink/50 hover:text-ink">
                    <Plus aria-hidden className="size-5" />
                    {t("addPhotos")}
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onPhotos(e.target.files)} />
                  </label>
                </li>
              </ul>
            </>
          )}
          {step === "rooms" && (
            <>
              <Stepper label={t("rooms")} value={d.roomKinds.length} min={1} max={20} onChange={(n) => set({ roomKinds: n > d.roomKinds.length ? [...d.roomKinds, ...Array.from({ length: n - d.roomKinds.length }, () => "private" as const)] : d.roomKinds.slice(0, n), beds: Math.max(d.beds, n) })} />
              <ul className="flex flex-col gap-2">
                {d.roomKinds.map((kind, i) => (
                  <li key={i} className="flex items-center justify-between gap-3">
                    <span className="text-body text-ink">{t("room", { n: i + 1 })}</span>
                    <div className="flex gap-1.5">
                      {(["private", "shared"] as const).map((k) => (
                        <PanelCapsule key={k} on={kind === k} onClick={() => set({ roomKinds: d.roomKinds.map((x, j) => (j === i ? k : x)) })}>
                          {t(`roomKinds.${k}`)}
                        </PanelCapsule>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
              <Stepper label={t("beds")} value={d.beds} min={d.roomKinds.length} max={40} onChange={(beds) => set({ beds })} />
              {/* Crew-ready facts (CLAUDE.md "Crew-ready-Standard"). */}
              <div className="flex flex-col gap-2">
                <span className="text-small text-muted">{t("crew.entireUnit")}</span>
                <div className="flex flex-wrap gap-2">
                  <PanelCapsule on={d.entireUnit === true} onClick={() => set({ entireUnit: true })}>{t("crew.entireYes")}</PanelCapsule>
                  <PanelCapsule on={d.entireUnit === false} onClick={() => set({ entireUnit: false })}>{t("crew.entireNo")}</PanelCapsule>
                </div>
              </div>
              <Stepper label={t("crew.bedroomsWithDoor")} value={d.bedroomsWithDoor} min={0} max={20} onChange={(bedroomsWithDoor) => set({ bedroomsWithDoor })} />
              <Stepper label={t("crew.bathrooms")} value={d.bathrooms} min={0} max={20} onChange={(bathrooms) => set({ bathrooms })} />
              <div className="flex flex-wrap gap-2">
                <PanelCapsule on={d.commonArea} onClick={() => set({ commonArea: !d.commonArea })}>{t("crew.commonArea")}</PanelCapsule>
                <PanelCapsule on={d.kitchen} onClick={() => set({ kitchen: !d.kitchen })}>{t("crew.kitchen")}</PanelCapsule>
                <PanelCapsule on={d.photosPerBedroom} onClick={() => set({ photosPerBedroom: !d.photosPerBedroom })}>{t("crew.photosPerBedroom")}</PanelCapsule>
              </div>
            </>
          )}
          {step === "work" && (
            <>
              <Field label={t("wifi")} value={d.wifi} onChange={(wifi) => set({ wifi: wifi.replace(/[^\d]/g, "").slice(0, 5) })} placeholder="200" inputMode="numeric" />
              <Stepper label={t("desks")} value={d.desks} min={0} max={40} onChange={(desks) => set({ desks })} />
              <div className="flex flex-col gap-2">
                <span className="text-small text-muted">{t("extras")}</span>
                <div className="flex flex-wrap gap-2">
                  {CREW_EXTRAS.map((x) => (
                    <PanelCapsule key={x} on={d.crewExtras.includes(x)} onClick={() => set({ crewExtras: d.crewExtras.includes(x) ? d.crewExtras.filter((y) => y !== x) : [...d.crewExtras, x] })}>
                      {t(`crew.extras.${x}`)}
                    </PanelCapsule>
                  ))}
                </div>
              </div>
            </>
          )}
          {step === "availability" && (
            <>
              <Stepper label={t("minStay")} value={d.minStayWeeks} min={MIN_STAY_WEEKS} max={52} onChange={(minStayWeeks) => set({ minStayWeeks })} suffix={t("weeks")} />
              <p className="text-small text-muted">{t("availabilityHint")}</p>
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
            </>
          )}
          {step === "price" && (
            <>
              <div className="flex gap-2">
                {(["month", "room"] as const).map((m) => (
                  <PanelCapsule key={m} on={d.priceMode === m} onClick={() => set({ priceMode: m })}>
                    {t(`priceModes.${m}`)}
                  </PanelCapsule>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Input value={d.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d]/g, "").slice(0, 10) })} inputMode="numeric" placeholder="3000" aria-label={t(`priceModes.${d.priceMode}`)} className="max-w-[220px]" />
                <div className="flex gap-1.5">
                  {(["EUR", "USD", "THB", "IDR"] as const).map((c) => (
                    <PanelCapsule key={c} on={d.currency === c} onClick={() => set({ currency: c })}>
                      {c}
                    </PanelCapsule>
                  ))}
                </div>
              </div>
              <p className="text-body text-ink">{t("zeroFee")}</p>
              {amount > 0 && <p className="text-body text-ink">{t("crewsPay", { price: f.price(crewsPay, d.currency), you: f.price(amount, d.currency) })}</p>}
              <p className="text-small text-muted">{t("airbnbTip")}</p>
              {amount > 0 && d.priceMode === "room" && <p className="text-small text-muted">{t("monthlyTotal", { total: f.price(monthly, d.currency), rooms: d.roomKinds.length })}</p>}
            </>
          )}
          {step === "live" && (
            <>
              <div className="flex gap-2">
                <PanelCapsule on={d.ownerHosts === true} onClick={() => set({ ownerHosts: true })}>
                  {t("liveYes")}
                </PanelCapsule>
                <PanelCapsule on={d.ownerHosts === false} onClick={() => set({ ownerHosts: false })}>
                  {t("liveNo")}
                </PanelCapsule>
              </div>
              <p className="text-small text-muted">{d.ownerHosts ? t("liveYesHint") : t("liveHint")}</p>
            </>
          )}
          {step === "license" && (
            <label className="flex cursor-pointer items-start gap-3 text-body text-ink">
              <input type="checkbox" checked={d.license} onChange={(e) => set({ license: e.target.checked })} className="mt-1 size-5 shrink-0 accent-(--text)" />
              <span>
                {t("license")}
                <span className="mt-1 block text-small text-muted">{t("licenseHint")}</span>
              </span>
            </label>
          )}
          {step === "review" && (
            <>
              <ul className="flex flex-col divide-y divide-ink/8">
                <Row label={t("review.place")} value={`${d.title} · ${d.type ? t(`types.${d.type}`) : ""}`} onEdit={() => setStepIndex(0)} />
                <Row label={t("review.location")} value={[d.area, d.city, d.country].filter(Boolean).join(", ")} onEdit={() => setStepIndex(1)} />
                <Row label={t("review.photos")} value={t("photosCount", { count: d.photos.length })} onEdit={() => setStepIndex(2)} />
                <Row label={t("review.rooms")} value={t("roomsLine", { rooms: d.roomKinds.length, beds: d.beds })} onEdit={() => setStepIndex(3)} />
                <Row label={t("review.work")} value={t("workLine", { wifi: d.wifi || "–", desks: d.desks })} onEdit={() => setStepIndex(4)} />
                <Row label={t("review.availability")} value={d.availability.map((p) => f.longRange(p.from, p.to) ?? "").join(" · ")} onEdit={() => setStepIndex(5)} />
                <Row label={t("review.price")} value={`${f.price(amount, d.currency)} ${t(`priceSuffix.${d.priceMode}`)}`} onEdit={() => setStepIndex(6)} />
                <Row label={t("review.live")} value={d.ownerHosts ? t("liveYes") : t("liveNo")} onEdit={() => setStepIndex(7)} />
              </ul>
              {/* The live check (CLAUDE.md "Crew-ready-Standard"): ✓ or the points still missing, each with what to do. */}
              <CrewReadyCheck listing={listing()} />
              {/* Payouts – prepared only (no real payments in the mock). */}
              <section className="flex flex-col gap-3">
                <h2 className="text-h3 text-ink">{t("payoutsTitle")}</h2>
                <p className="text-body text-muted">{t("payoutsText")}</p>
                <PayoutOnboardingSlot onDone={async () => undefined} only="bank" />
              </section>
            </>
          )}
        </div>
      </div>
      {/* Back and Next fixed at the bottom (Open a House's bar). */}
      <div data-create-bar className="fixed inset-x-0 bottom-0 z-30 bg-(--surface-page) pb-[calc(12px+var(--safe-bottom))] pt-3">
        <div className="mx-auto flex max-w-[640px] items-center justify-between px-(--page-gutter)">
          <Button variant="tertiary" onClick={back}>
            {t("back")}
          </Button>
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
        </div>
      </div>
    </div>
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

function CrewReadyCheck({ listing }: { listing: PlaceListing }) {
  const t = useTranslations("listPlace.crew");
  const checks = crewChecksOf(listing);
  const missing = CREW_CHECKS.filter((k) => !checks[k]);
  return (
    <section data-crew-check className="flex flex-col gap-2 rounded-(--card-radius) bg-(--create-option) p-5">
      {missing.length === 0 ? (
        <p className="flex items-center gap-2 text-h3 text-ink">
          <Check aria-hidden className="size-5" />
          {t("ready")}
        </p>
      ) : (
        <>
          <h2 className="text-h3 text-ink">{t("notYet")}</h2>
          <ul className="flex flex-col gap-1.5">
            {missing.map((k) => (
              <li key={k} className="text-body text-muted">
                · {t(`fix.${k}`)}
              </li>
            ))}
          </ul>
          <p className="text-small text-muted">{t("notYetNote")}</p>
        </>
      )}
    </section>
  );
}
