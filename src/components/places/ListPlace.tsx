"use client";

// "Rent out a place" – the owner onboarding in FOUR steps (CLAUDE.md "Settings › Your rentals"): the shared FlowShell step layout,
// one group of questions a screen. ① Type + location (+ an optional link to the place's listing elsewhere) ② Bedrooms, bathrooms,
// max guests, price a month, minimum stay (1 month by default) ③ Photos (at least 3) + the owner's promise + an optional registration
// number ④ Phone (prefilled from Profile & sign-in – then only confirm; otherwise SMS mock 123456) + identity (Stripe, mock) → "Send for review".
// "× Save & exit" (top left) keeps a draft and goes back to Settings › Your rentals. The title is suggested ("Villa in Canggu · 4 bedrooms"), changeable later.
// Calendar import, payouts, more photos, house rules and filming live in Today's "Finish your setup". Mock – no real payments.
import { Check, ChevronLeft, ChevronRight, Minus, Plus, ShieldCheck, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { FlowShell } from "@/components/flow/FlowShell";
import { Img } from "@/components/ui/Img";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { useToast } from "@/components/ui/Toast";
import { Sheet } from "@/components/ui/Sheet";
import { PayoutOnboardingSlot } from "@/components/payments/Slots";
import { useFormat } from "@/i18n/format";
import { MIN_LISTING_PHOTOS, placeById, placeFromListing } from "@/lib/ownPlaces";
import { useStore } from "@/lib/store";
import type { Currency, PlaceListing, PlaceType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSetViewMode } from "@/lib/viewMode";
import { getCurrentUser } from "@/lib/store";
import { isIdentityVerified, useSetOwnerIdentity } from "@/lib/ownerIdentity";
import { feeForMonth } from "@/lib/fees";

const STEPS = ["basics", "details", "rooms", "photos", "verify"] as const;
/** The mock SMS code (no real SMS). */
const MOCK_SMS_CODE = "123456";
type Step = (typeof STEPS)[number];
/** Country codes for the phone field (the most common for owners first). */
const DIAL_CODES = ["+49", "+43", "+41", "+44", "+33", "+34", "+351", "+39", "+31", "+1", "+66", "+62", "+84", "+60", "+52", "+57", "+61"] as const;
/** Splits a stored number ("+49 151 2345678") into its country code and the rest. */
function splitPhone(n: string | undefined): { dial: string; local: string } {
  const v = (n ?? "").trim();
  const dial = [...DIAL_CODES].sort((a, b) => b.length - a.length).find((c) => v.startsWith(c));
  return dial ? { dial, local: v.slice(dial.length).trim() } : { dial: "+49", local: v.replace(/^\+/, "") };
}
/** Whole house · Villa · Large apartment · Other; older listings may carry loft or coliving. */
const TYPES: readonly PlaceType[] = ["house", "villa", "apartment", "other"];
/** The kind of place in config/accommodation.ts for each listing type. */
const ACCOMMODATION_OF: Record<PlaceType, string> = { villa: "villa", apartment: "large-apartment", coliving: "coliving", house: "house", loft: "large-apartment", other: "house" };
/** A month on the minimum-stay stepper, in the listing's weeks. */
const WEEKS_A_MONTH = 4;

interface Draft {
  type: PlaceType | null;
  city: string;
  area: string;
  country: string;
  listedUrl: string;
  bedrooms: number;
  bathrooms: number;
  guests: number;
  amount: string;
  currency: Currency;
  minStayMonths: number;
  photos: string[];
  license: boolean;
  registration: string;
  /** The rooms one by one (CLAUDE.md "Preisaufteilung" › Places): name, fixed price a month, a photo – "" = not typed yet. */
  rooms: { id: string; name: string; price: string; photo: string | null }[];
}

const EMPTY: Draft = { type: null, city: "", area: "", country: "", listedUrl: "", bedrooms: 3, bathrooms: 2, guests: 4, amount: "", currency: "EUR", minStayMonths: 1, photos: [], license: false, registration: "", rooms: [] };
const isUrl = (s: string) => /^https?:\/\/\S+\.\S+/.test(s.trim());

/** The next twelve months from the first of next month – the onboarding has no calendar; the owner changes it in Calendar. */
function defaultAvailability(): { from: string; to: string }[] {
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const to = new Date(Date.UTC(now.getUTCFullYear() + 1, now.getUTCMonth() + 1, 0));
  return [{ from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) }];
}

export function ListPlace() {
  const t = useTranslations("listPlace");
  const ts = useTranslations("listPlace.short");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const f = useFormat();
  // Listing a place: you're in the Owner view from here on.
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
    return {
      type: l.type,
      city: l.location.city,
      area: l.location.area,
      country: l.location.country,
      listedUrl: l.listedUrl ?? "",
      bedrooms: l.roomKinds.length,
      bathrooms: l.bathrooms ?? l.crew?.bathrooms ?? 1,
      guests: l.maxGuests ?? l.beds,
      amount: String(l.price.mode === "room" ? l.price.amount * l.roomKinds.length : l.price.amount),
      currency: editing.currency,
      minStayMonths: Math.max(1, Math.round(l.minStayWeeks / WEEKS_A_MONTH)),
      photos: editing.photos,
      license: l.licenseConfirmed,
      registration: l.registrationNumber ?? "",
      rooms: (l.rooms ?? []).map((r) => ({ id: r.id, name: r.name, price: String(r.pricePerMonth), photo: r.photos?.[0] ?? null })),
    };
  });
  // ④ The phone (prefilled from Profile & sign-in – a confirmed number there only needs a tap; only the team sees it) + identity.
  const me = getCurrentUser(store);
  const known = me?.ownerPhone?.number ?? me?.phone;
  const [dial, setDial] = useState(() => splitPhone(known).dial);
  const [local, setLocal] = useState(() => splitPhone(known).local);
  const phone = `${dial} ${local.trim()}`;
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [phoneOk, setPhoneOk] = useState(Boolean(me?.ownerPhone));
  // A number from Profile & sign-in was confirmed there – "Confirm" is enough, no new SMS.
  const fromProfile = Boolean(me?.phone) && !me?.ownerPhone && phone.replace(/\s/g, "") === (me?.phone ?? "").replace(/\s/g, "");
  const phoneValid = /^[\d\s()-]{6,16}$/.test(local.trim());
  const setIdentity = useSetOwnerIdentity();
  const [verifying, setVerifying] = useState(false);
  const idOk = isIdentityVerified(me);
  const [stepIndex, setStepIndex] = useState(0);
  const step: Step = STEPS[stepIndex];
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const amount = Number(d.amount.replace(/[^\d]/g, "")) || 0;
  const linkBad = d.listedUrl.trim() !== "" && !isUrl(d.listedUrl);
  // One entry per bedroom: typed rooms kept, missing ones prefilled with an even share of the price.
  const roomList = Array.from({ length: d.bedrooms }, (_, i) => d.rooms[i] ?? { id: `r${i + 1}`, name: `Room ${i + 1}`, price: amount ? String(Math.round(amount / d.bedrooms)) : "", photo: null });
  const setRoom = (i: number, patch: Partial<Draft["rooms"][number]>) => set({ rooms: roomList.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const roomsTotal = roomList.reduce((a, r) => a + (Number(r.price) || 0), 0);

  const ok: Record<Step, boolean> = {
    verify: phoneOk && idOk,
    basics: d.type !== null && d.city.trim().length > 0 && d.country.trim().length > 0 && !linkBad,
    details: amount > 0 && d.guests >= 1,
    rooms: roomList.every((r) => r.name.trim() && Number(r.price) > 0),
    photos: d.photos.length >= MIN_LISTING_PHOTOS && d.license,
  };

  // The suggested title (changeable later on the place's page): "Villa in Canggu · 4 bedrooms".
  const title = d.type && d.city.trim() ? ts("autoTitle", { type: t(`types.${d.type}`), city: d.city.trim(), rooms: d.bedrooms }) : "";

  const listing = (draft = false): PlaceListing => {
    const l = editing?.listing;
    return {
      type: d.type ?? "house",
      location: { city: d.city.trim(), area: d.area.trim(), country: d.country.trim() },
      roomKinds: Array.from({ length: d.bedrooms }, (_, i) => l?.roomKinds[i] ?? ("private" as const)),
      beds: Math.max(d.guests, d.bedrooms),
      workspace: l?.workspace ?? { wifiMbps: null, desks: 0 },
      extras: l?.extras ?? [],
      minStayWeeks: d.minStayMonths * WEEKS_A_MONTH,
      availability: l?.availability?.length ? l.availability : defaultAvailability(),
      price: { mode: "month", amount },
      ownerHosts: l?.ownerHosts ?? false,
      // A draft while filling in; saved: "In review" once the owner's identity is checked, else a draft that waits for it (`submittedAt`);
      // an edit keeps live / paused.
      status: draft ? "draft" : l && !["needs_changes", "draft"].includes(l.status) ? l.status : isIdentityVerified(me) ? "in_review" : "draft",
      ...(!draft && { submittedAt: l?.submittedAt ?? new Date().toISOString() }),
      licenseConfirmed: d.license,
      crew: { entireUnit: true, bedroomsWithDoor: d.bedrooms, bathrooms: d.bathrooms, commonArea: l?.crew?.commonArea ?? true, kitchen: l?.crew?.kitchen ?? true, photosPerBedroom: l?.crew?.photosPerBedroom ?? false, extras: l?.crew?.extras ?? [] },
      maxGuests: d.guests,
      bathrooms: d.bathrooms,
      rooms: roomList.filter((r) => Number(r.price) > 0).map((r) => ({ id: r.id, name: r.name.trim() || r.id, sizeM2: 0, ensuite: false, pricePerMonth: Number(r.price), ...(r.photo && { photos: [r.photo] }) })),
      ...(d.listedUrl.trim() && isUrl(d.listedUrl) && { listedUrl: d.listedUrl.trim() }),
      ...(d.registration.trim() && { registrationNumber: d.registration.trim().slice(0, 60) }),
      ...(l?.icalImportUrl && { icalImportUrl: l.icalImportUrl }),
      payoutStatus: l?.payoutStatus ?? "none",
      ...(l?.houseRules && { houseRules: l.houseRules }),
      ...(l?.filmingAllowed !== undefined && { filmingAllowed: l.filmingAllowed }),
      ...(l?.proofFile && { proofFile: l.proofFile }),
      ...(l?.review && { review: l.review }),
      ...(l?.createdByAdmin && { createdByAdmin: true }),
    };
  };

  // The draft (CLAUDE.md "Einstieg für Besitzer"): saved from the first step on – "Your rentals" appears with it.
  const [draftId, setDraftId] = useState<string | null>(null);
  const placeOf = (l: PlaceListing, id: string) =>
    placeFromListing({ id, ownerId: store.currentUserId ?? "", name: editing?.name ?? title, accommodationType: ACCOMMODATION_OF[l.type], photos: d.photos, currency: d.currency, createdAt: editing?.createdAt ?? new Date().toISOString() }, l);
  const addNew = (l: PlaceListing) => {
    const { id: _id, ownerId: _owner, createdAt: _at, ...draft } = placeOf(l, "");
    void _id;
    void _owner;
    void _at;
    return store.addPlace(draft);
  };
  const saveDraft = () => {
    if (editing && editing.listing?.status !== "draft") return;
    const l = listing(true);
    const id = editing?.id ?? draftId;
    if (id) return store.updatePlace(id, { ...placeOf(l, id), id, ownerId: store.currentUserId ?? "" });
    const added = addNew(l);
    if (added) setDraftId(added);
  };

  const submit = () => {
    const l = listing();
    const id = editing?.id ?? draftId;
    if (id) {
      store.updatePlace(id, { ...placeOf(l, id), id, ownerId: editing?.ownerId ?? store.currentUserId ?? "" });
      showToast(editing && editing.listing?.status !== "draft" ? t("saved") : t("sent"));
      router.push(editing && editing.listing?.status !== "draft" ? `/places/${id}` : "/owner/today");
      return;
    }
    if (!addNew(l)) return;
    showToast(t("sent"));
    // Straight into the owner dashboard – "In review" with its setup checklist.
    router.push("/owner/today");
  };

  const next = () => {
    if (stepIndex === STEPS.length - 1) {
      if (!me?.ownerPhone || me.ownerPhone.number !== phone) store.updateCurrentUser({ ownerPhone: { number: phone, verifiedAt: new Date().toISOString() } });
      return submit();
    }
    saveDraft();
    setStepIndex((i) => i + 1);
  };
  const back = () => setStepIndex((i) => Math.max(0, i - 1));
  // "× Save & exit": the draft as it is (status Draft), back to Settings › Your rentals.
  const saveAndExit = () => {
    if (d.type || d.city.trim() || d.photos.length) saveDraft();
    router.push("/settings/rentals");
  };

  const onPhotos = (files: FileList | null) => {
    if (!files) return;
    // Mock: the photos only live in this browser (object URLs); TODO(storage) upload.
    const urls = [...files].filter((file) => file.type.startsWith("image/")).map((file) => URL.createObjectURL(file));
    set({ photos: [...d.photos, ...urls].slice(0, 20) });
  };
  const movePhoto = (from: number, to: number) => {
    if (from === to || to < 0 || to >= d.photos.length) return;
    const list = [...d.photos];
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    set({ photos: list });
  };

  // What crews pay: the owner's price plus the guests' service fee.
  const crewsPay = Math.round(amount + feeForMonth(1, amount));

  const stepHead = (
    <div key={step} className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
      <h1 className="text-h1 text-ink">{ts(`questions.${step}`)}</h1>
      <p className="mt-2 max-w-[60ch] text-body text-muted">{ts(`subtitles.${step}`)}</p>
    </div>
  );
  const actions = (
    <Button onClick={next} disabled={!ok[step]}>
      {step === "verify" ? (
        <>
          <Check aria-hidden />
          {editing && editing.listing?.status !== "draft" ? t("save") : ts("sendForReview")}
        </>
      ) : (
        t("next")
      )}
    </Button>
  );

  return (
    <>
    <button type="button" onClick={saveAndExit} data-save-exit className="fixed left-(--page-gutter) top-[calc(var(--header-total)+12px)] z-30 inline-flex h-9 items-center gap-1.5 rounded-full bg-(--chip-bg) px-3.5 text-nav font-medium text-ink transition-colors hover:bg-(--chip-bg-hover)">
      <X aria-hidden className="size-4" />
      {ts("saveExit")}
    </button>
    <FlowShell
      variant="steps"
      steps={STEPS.length}
      current={stepIndex}
      progressFill={stepIndex / STEPS.length}
      progressLabel={t("step", { n: stepIndex + 1, total: STEPS.length })}
      onBack={stepIndex > 0 ? back : () => router.push("/settings/rentals")}
      backLabel={t("back")}
      actions={actions}
      stepHead={stepHead}
      className="create-flow animate-[fade-in_150ms_ease-out] motion-reduce:animate-none"
    >
      <div key={step} className="flex w-full flex-col gap-4 animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
        {step === "verify" && (
          <>
            <label className="flex flex-col gap-2">
              <span className="text-small text-muted">{ts("phoneLabel")}</span>
              <div className="flex flex-wrap gap-2">
                <select
                  value={dial}
                  onChange={(e) => {
                    setDial(e.target.value);
                    setPhoneOk(false);
                    setCodeSent(false);
                    setCode("");
                  }}
                  aria-label={ts("dialCode")}
                  className="h-10 shrink-0 rounded-full bg-(--create-field) px-3 text-body text-ink"
                >
                  {DIAL_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <Input
                  value={local}
                  onChange={(e) => {
                    setLocal(e.target.value.replace(/[^\d\s()-]/g, "").slice(0, 16));
                    setPhoneOk(false);
                    setCodeSent(false);
                    setCode("");
                  }}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="151 2345678"
                  className="min-w-0 flex-1"
                />
                {fromProfile ? (
                  <Button variant="secondary" onClick={() => setPhoneOk(true)} disabled={phoneOk}>
                    {ts("confirmPhone")}
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setCodeSent(true)} disabled={!phoneValid || phoneOk}>
                    {codeSent ? ts("resend") : ts("sendCode")}
                  </Button>
                )}
              </div>
            </label>
            {codeSent && !phoneOk && (
              <label className="flex flex-col gap-2">
                <span className="text-small text-muted">{ts("codeLabel")}</span>
                <Input
                  value={code}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setCode(v);
                    if (v === MOCK_SMS_CODE) setPhoneOk(true);
                  }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  aria-invalid={code.length === 6 && code !== MOCK_SMS_CODE ? true : undefined}
                  className="max-w-[200px] tracking-widest"
                />
                <span className={cn("text-small", code.length === 6 && code !== MOCK_SMS_CODE ? "text-danger" : "text-muted")}>{code.length === 6 && code !== MOCK_SMS_CODE ? ts("codeWrong") : ts("codeMock", { code: MOCK_SMS_CODE })}</span>
              </label>
            )}
            {phoneOk && (
              <p className="flex items-center gap-2 text-body font-medium text-ink">
                <Check aria-hidden className="size-4" />
                {ts("phoneConfirmed")}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--card-radius) bg-(--group-bg) p-4">
              <span className="flex items-center gap-2 text-body text-ink">
                <ShieldCheck aria-hidden className="size-5 text-muted" />
                {idOk ? ts("idDone") : ts("idRow")}
              </span>
              {idOk ? <Check aria-hidden className="size-5 text-ink" /> : <Button variant="secondary" onClick={() => setVerifying(true)}>{ts("idButton")}</Button>}
            </div>
          </>
        )}
        {step === "basics" && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TYPES.map((type) => (
                <button key={type} type="button" onClick={() => set({ type })} aria-pressed={d.type === type} className={cn("flex h-16 items-center justify-center rounded-(--card-radius) px-3 text-body font-semibold transition-colors", d.type === type ? "bg-ink text-(--text-inverse)" : "bg-(--create-option) text-ink hover:bg-ink/6")}>
                  {t(`types.${type}`)}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t("city")} value={d.city} onChange={(city) => set({ city })} placeholder="Canggu" />
              <Field label={t("area")} value={d.area} onChange={(area) => set({ area })} placeholder="Berawa" />
              <Field label={t("country")} value={d.country} onChange={(country) => set({ country })} placeholder="Indonesia" />
            </div>
            <label className="flex flex-col gap-2">
              <span className="text-small text-muted">{ts("listedLabel")}</span>
              <Input value={d.listedUrl} onChange={(e) => set({ listedUrl: e.target.value.slice(0, 300) })} inputMode="url" placeholder="https://www.airbnb.com/rooms/…" aria-invalid={linkBad || undefined} />
              <span className={cn("text-small", linkBad ? "text-danger" : "text-muted")}>{linkBad ? ts("listedInvalid") : ts("listedHint")}</span>
            </label>
          </>
        )}
        {step === "details" && (
          <>
            <Stepper label={t("bedrooms")} value={d.bedrooms} min={1} max={20} onChange={(bedrooms) => set({ bedrooms, guests: Math.max(d.guests, bedrooms) })} />
            <Stepper label={t("crew.bathrooms")} value={d.bathrooms} min={1} max={20} onChange={(bathrooms) => set({ bathrooms })} />
            <Stepper label={t("maxGuests")} value={d.guests} min={1} max={40} onChange={(guests) => set({ guests })} />
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-small text-muted">{t("pricePerMonth")}</span>
              <div className="flex flex-wrap items-center gap-2">
                <Input value={d.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d]/g, "").slice(0, 10) })} inputMode="numeric" placeholder="3000" aria-label={t("pricePerMonth")} className="max-w-[200px]" />
                <div className="flex gap-1.5">
                  {(["EUR", "USD", "THB", "IDR"] as const).map((c) => (
                    <PanelCapsule key={c} on={d.currency === c} onClick={() => set({ currency: c })}>
                      {c}
                    </PanelCapsule>
                  ))}
                </div>
              </div>
              {amount > 0 && <p className="text-small text-ink">{t("crewsPay", { price: f.price(crewsPay, d.currency), you: f.price(amount, d.currency) })}</p>}
            </div>
            <Stepper label={t("minStay")} value={d.minStayMonths} min={1} max={12} onChange={(minStayMonths) => set({ minStayMonths })} display={ts("minStayMonths", { count: d.minStayMonths })} />
            <p className="text-small text-muted">{t("feeHint")}</p>
          </>
        )}
        {step === "rooms" && (
          <>
            <ul className="flex flex-col gap-3">
              {roomList.map((r, i) => (
                <li key={r.id} className="flex items-center gap-3">
                  <label className="relative grid size-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-ink/25 text-muted hover:border-ink/50">
                    {r.photo ? <Img src={r.photo} alt="" fill sizes="64px" className="object-cover" unoptimized={r.photo.startsWith("blob:")} /> : <Plus aria-hidden className="size-5" />}
                    <span className="sr-only">{ts("roomPhoto")}</span>
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) setRoom(i, { photo: URL.createObjectURL(file) }); }} />
                  </label>
                  <Input value={r.name} onChange={(e) => setRoom(i, { name: e.target.value.slice(0, 40) })} aria-label={ts("roomName", { n: i + 1 })} className="min-w-0 flex-1" />
                  <Input value={r.price} onChange={(e) => setRoom(i, { price: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })} inputMode="numeric" aria-label={ts("roomPrice")} placeholder={ts("roomPrice")} className="w-28 shrink-0" />
                </li>
              ))}
            </ul>
            {roomsTotal > 0 && <p className="text-small text-muted">{ts("roomsTotal", { total: f.price(roomsTotal, d.currency) })}</p>}
          </>
        )}
        {step === "photos" && (
          <>
            <p className="text-body text-muted">{ts("photosHint", { min: MIN_LISTING_PHOTOS, count: d.photos.length })}</p>
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {d.photos.map((src, i) => (
                <li key={src} className="relative aspect-square overflow-hidden rounded-2xl bg-ink/5">
                  <Img src={src} alt="" fill sizes="140px" className="pointer-events-none object-cover" unoptimized={src.startsWith("blob:")} />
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
            <label className="flex cursor-pointer items-start gap-3 text-body text-ink">
              <input type="checkbox" checked={d.license} onChange={(e) => set({ license: e.target.checked })} className="mt-1 size-5 shrink-0 accent-(--text)" />
              <span>{ts("license")}</span>
            </label>
            <Field label={ts("registration")} value={d.registration} onChange={(registration) => set({ registration: registration.slice(0, 60) })} />
            {title && !editing && <p className="text-small text-muted">{ts("titleNote", { title })}</p>}
          </>
        )}
      </div>
    </FlowShell>
    <Sheet variant="panel" open={verifying} onClose={() => setVerifying(false)} title={ts("idTitle")}>
      <div className="flex flex-col gap-4">
        <p className="text-body text-muted">{ts("idText")}</p>
        <PayoutOnboardingSlot
          skipId={false}
          prefill={{ name: me?.name ?? "", country: me?.country ?? "" }}
          onDone={async () => {
            setIdentity(true);
            setVerifying(false);
          }}
        />
      </div>
    </Sheet>
    </>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-small text-muted">{label}</span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

function Stepper({ label, value, min, max, onChange, display }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; display?: string }) {
  const round = "grid size-10 place-items-center rounded-full bg-(--create-field) text-ink transition-colors hover:bg-ink/8 disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-body text-ink">{label}</span>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label} −`} className={round}>
          <Minus aria-hidden className="size-4" />
        </button>
        <span className="min-w-16 text-center text-body font-semibold tabular-nums text-ink">{display ?? value}</span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} +`} className={round}>
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
