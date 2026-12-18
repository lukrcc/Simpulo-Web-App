"use client";

// The Owner view (CLAUDE.md "Besitzer-Ansicht"): one account, two views. In the Owner view the tab bar is Places · Calendar · Requests ·
// Messages · Earnings (BottomTabBar), the pages live under /owner. Mock only – no real payments, no real calendar sync.
//  · Places: every place of one's own as a card with its status (Draft · In review · Needs changes · Live · Paused) + "Add a place".
//  · Calendar: a row per listed place, the next 12 months across; available · requested · booked; periods added and removed here.
//  · Requests: crews asking for a place – confirm or decline within PLACE_REQUEST_HOURS; the crew's profiles in a panel.
//  · Earnings: "You keep 100 %", paid out · pending · next payout, a line per House; the payout slot while the account is missing.
import { ArrowLeftRight, CalendarSync, MapPinPlus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PayoutOnboardingSlot } from "@/components/payments/Slots";
import { PlaceTile } from "@/components/places/YourPlaces";
import { OwnerSwitchHintInline } from "./OwnerSwitchHint";
import { ContactSimpuloButton } from "@/components/help/ContactSimpulo";
import { ownerPartsAny } from "@/lib/ownerParts";
import { NextStepCard } from "@/components/yourhouses/NextStepCard";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import { AvatarStack } from "@/components/ui/Avatar";
import { Img } from "@/components/ui/Img";
import { Input } from "@/components/ui/Input";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { livingOf } from "@/config/living";
import { FEE_MODEL, PLACE_REQUEST_HOURS, PLACE_REQUEST_URGENT_HOURS, PAYOUT_CURRENCY } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { convert } from "@/lib/currency";
import { placesOf, windowsOf } from "@/lib/ownPlaces";
import { windowRent } from "@/lib/price";
import { canSee, viewContextOf } from "@/lib/privacy";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import type { Place, PlaceRequest, User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn, firstName } from "@/lib/utils";
import { verificationOf } from "@/lib/verification";
import { useSetViewMode, useSwitchView } from "@/lib/viewMode";
import { FOUNDING_OWNER_MONTHS, OWNER_FEE } from "@/lib/fees";
import { importedBlocksOf, ownerPayoutsOf } from "@/lib/data/ownerMock";

const DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Today as YYYY-MM-DD – "" until the browser knows the time (never `new Date()` while rendering on the server). */
function useToday(): string {
  const now = useNow();
  return now === null ? "" : isoDay(now);
}

/** The frame of every owner page: the title, a line under it, on phones the switch back (the capsule is from 744px). Opening an owner page
 *  directly puts you in the Owner view. */
function OwnerFrame({ title, sub, children, aside }: { title: string; sub?: string; children: ReactNode; aside?: ReactNode }) {
  const t = useTranslations("owner");
  const router = useRouter();
  const switchView = useSwitchView(router.push);
  const setViewMode = useSetViewMode();
  useEffect(() => setViewMode("owner"), [setViewMode]);
  return (
    <div data-owner-page className="page-grid pb-16 pt-(--section-gap)">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-h1 text-ink">{title}</h1>
          {sub && <p className="text-body text-muted">{sub}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <OwnerSwitchHintInline />
          {aside}
          <button type="button" onClick={() => switchView("travel")} className={cn(buttonStyles("secondary", "sm"), "md:hidden")}>
            <ArrowLeftRight aria-hidden className="size-4" />
            {t("toTravel")}
          </button>
        </div>
      </div>
      <div className="mt-(--section-gap)">{children}</div>
    </div>
  );
}

/** The current user's places, and the listed ones among them. */
function useOwnPlaces(): { all: Place[]; listed: Place[] } {
  const store = useStore();
  const all = placesOf(store, store.currentUserId);
  return { all, listed: all.filter((p) => p.listing) };
}

/** The requests for one's own places, open ones first, then the newest. */
function useOwnRequests(): PlaceRequest[] {
  const store = useStore();
  const own = new Set(placesOf(store, store.currentUserId).map((p) => p.id));
  return store.placeRequests
    .filter((r) => own.has(r.placeId))
    .toSorted((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || b.createdAt.localeCompare(a.createdAt));
}

// ── Places ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function OwnerPlaces() {
  const t = useTranslations("owner");
  const today = useToday();
  const { all } = useOwnPlaces();
  return (
    <OwnerFrame title={t("places.title")} sub={t("places.sub", { count: all.length })}>
      <ul className="grid grid-cols-2 gap-(--card-gap) md:grid-cols-3 split:grid-cols-4">
        {all.map((place) => (
          <li key={place.id}>
            <PlaceTile place={place} today={today} />
          </li>
        ))}
        <li>
          <NextStepCard row="ownerPlaces" href="/list-your-place" icon={MapPinPlus} title={t("places.add")} line={t("places.addLine")} />
        </li>
      </ul>
    </OwnerFrame>
  );
}

// ── Calendar ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type Span = { from: string; to: string; kind: "available" | "requested" | "booked" | "imported"; label?: string };

const SPAN_STYLE: Record<Span["kind"], string> = {
  available: "bg-(--card-icon-green)/25",
  requested: "bg-(--card-icon-orange)/60",
  booked: "bg-ink/75",
  // Blocked by a booking elsewhere (the iCal import): its own colour, never mistaken for a Simpulo booking.
  imported: "bg-(--card-icon-indigo)/55",
};

export function OwnerCalendar() {
  const t = useTranslations("owner");
  const f = useFormat();
  const store = useStore();
  const today = useToday();
  const { listed } = useOwnPlaces();
  // The next 12 months, from the first of this month.
  const months = useMemo(() => {
    if (!today) return [];
    const [y, m] = today.split("-").map(Number);
    return Array.from({ length: 12 }, (_, i) => isoDay(Date.UTC(y, m - 1 + i, 1)));
  }, [today]);
  const start = months[0] ? dayMs(months[0]) : 0;
  const end = months[0] ? dayMs(isoDay(Date.UTC(Number(months[11].slice(0, 4)), Number(months[11].slice(5, 7)), 1))) : 1;
  const pos = (iso: string) => Math.min(100, Math.max(0, ((dayMs(iso) - start) / (end - start)) * 100));
  const monthName = (iso: string) => new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

  const spansOf = (place: Place): Span[] => {
    const l = place.listing!;
    const requests = store.placeRequests.filter((r) => r.placeId === place.id && r.status !== "declined");
    const windows = windowsOf(store, place.id).filter((s) => !s.cancelledAt && s.status !== "draft" && s.startDate && s.endDate);
    return [
      ...l.availability.map((a) => ({ ...a, kind: "available" as const })),
      ...requests.map((r) => ({ from: r.from, to: r.to, kind: r.status === "confirmed" ? ("booked" as const) : ("requested" as const), label: r.houseTitle })),
      ...windows.map((s) => ({ from: s.startDate, to: s.endDate, kind: "booked" as const, label: s.title })),
      ...importedBlocksOf(place.id).map((b) => ({ from: b.from, to: b.to, kind: "imported" as const, label: b.source === "airbnb" ? "Airbnb" : "Booking.com" })),
    ];
  };

  return (
    <OwnerFrame title={t("calendar.title")} sub={t("calendar.sub")}>
      <ul aria-label={t("calendar.legend")} className="mb-6 flex flex-wrap gap-4 text-small text-muted">
        {(["available", "requested", "booked", "imported"] as const).map((kind) => (
          <li key={kind} className="inline-flex items-center gap-2">
            <span aria-hidden className={cn("h-3 w-6 rounded-full", SPAN_STYLE[kind])} />
            {t(`calendar.${kind}`)}
          </li>
        ))}
      </ul>
      {listed.length === 0 ? (
        <p className="text-body text-muted">{t("calendar.empty")}</p>
      ) : (
        <div className="flex flex-col gap-8">
          {listed.map((place) => (
            <CalendarRow key={place.id} place={place} spans={spansOf(place)} months={months} pos={pos} monthName={monthName} format={f} />
          ))}
        </div>
      )}
      <div className="mt-10 flex items-center gap-3 rounded-(--card-radius) bg-(--fill) p-5 text-body text-muted">
        <CalendarSync aria-hidden className="size-5 shrink-0" />
        <span>{t("calendar.icalMock")}</span>
      </div>
    </OwnerFrame>
  );
}

function CalendarRow({ place, spans, months, pos, monthName, format: f }: { place: Place; spans: Span[]; months: string[]; pos: (iso: string) => number; monthName: (iso: string) => string; format: ReturnType<typeof useFormat> }) {
  const t = useTranslations("owner.calendar");
  const store = useStore();
  const l = place.listing!;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const minDays = l.minStayWeeks * 7;
  const long = from && to ? (dayMs(to) - dayMs(from)) / DAY_MS : 0;
  const problem = !from || !to ? null : long <= 0 ? t("problemOrder") : long < minDays ? t("problemShort", { weeks: l.minStayWeeks }) : null;
  const add = () => {
    if (!from || !to || problem) return;
    store.updatePlace(place.id, {}, { availability: [...l.availability, { from, to }].toSorted((a, b) => a.from.localeCompare(b.from)) });
    setFrom("");
    setTo("");
  };
  const remove = (i: number) => store.updatePlace(place.id, {}, { availability: l.availability.filter((_, j) => j !== i) });
  return (
    <section aria-label={place.name} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-ink/5">{place.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="40px" className="object-cover" />}</span>
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold text-ink">{place.name}</span>
          <span className="block text-small text-muted">{t("minStay", { weeks: l.minStayWeeks })}</span>
        </span>
      </div>
      {/* The months across – a strip that scrolls on narrow screens. */}
      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-12 text-small text-muted">
            {months.map((m) => (
              <span key={m} className="border-l border-line pl-1.5">
                {monthName(m)}
              </span>
            ))}
          </div>
          <div className="relative mt-1.5 h-10 rounded-xl bg-ink/4">
            {spans.map((s, i) => {
              const left = pos(s.from);
              const width = pos(s.to) - left;
              if (width <= 0) return null;
              return (
                <span
                  key={`${s.kind}-${i}`}
                  data-tooltip={`${s.label ? `${s.label} · ` : ""}${t(s.kind)} · ${f.shortRange(s.from, s.to) ?? ""}`}
                  className={cn("absolute rounded-lg", s.kind === "available" ? "inset-y-0" : "inset-y-1.5", SPAN_STYLE[s.kind])}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <ul className="flex flex-wrap gap-2">
        {l.availability.map((a, i) => (
          <li key={`${a.from}-${a.to}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-(--fill) pl-3.5 pr-1.5 text-small text-ink">
            {f.shortRange(a.from, a.to)}
            <button type="button" onClick={() => remove(i)} aria-label={t("remove")} className="grid size-6 place-items-center rounded-full text-muted hover:bg-ink/8 hover:text-ink">
              <X aria-hidden className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-small text-muted">{t("from")}</span>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-small text-muted">{t("to")}</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
        </label>
        <Button variant="secondary" size="sm" onClick={add} disabled={!from || !to || Boolean(problem)}>
          <Plus aria-hidden className="size-4" />
          {t("add")}
        </Button>
        {problem && <p className="w-full text-small text-(--danger)">{problem}</p>}
      </div>
    </section>
  );
}

// ── Requests ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function OwnerRequests() {
  const t = useTranslations("owner.requests");
  const f = useFormat();
  const store = useStore();
  const now = useNow();
  const requests = useOwnRequests();
  const [open, setOpen] = useState<PlaceRequest | null>(null);
  const crewOf = (r: PlaceRequest) => r.crewIds.flatMap((id) => findUser(store, id) ?? []);
  // The deadline (CLAUDE.md "Owner view – Messages" › Requests): run out → "Expired", no buttons, at the list's end; under 2 h orange.
  const hoursLeftExact = (r: PlaceRequest) => (now === null ? PLACE_REQUEST_HOURS : (Date.parse(r.createdAt) + PLACE_REQUEST_HOURS * 3_600_000 - now) / 3_600_000);
  const hoursLeft = (r: PlaceRequest) => Math.max(1, Math.ceil(hoursLeftExact(r)));
  const expired = (r: PlaceRequest) => r.status === "pending" && hoursLeftExact(r) <= 0;
  const open_ = (r: PlaceRequest) => r.status === "pending" && !expired(r);
  const placeOf = (r: PlaceRequest) => store.places.find((p) => p.id === r.placeId);
  const pending = requests.filter(open_).length;
  const ordered = requests.toSorted((a, b) => Number(expired(a)) - Number(expired(b)));
  const shown = open ? (requests.find((r) => r.id === open.id) ?? open) : null;
  const answer = (r: PlaceRequest, a: "confirmed" | "declined") => store.answerPlaceRequest(r.id, a);

  return (
    <OwnerFrame title={t("title")} sub={t("sub", { count: pending })}>
      {requests.length === 0 ? (
        <p className="text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex max-w-[880px] flex-col gap-3">
          {ordered.map((r) => {
            const crew = crewOf(r);
            const late = open_(r) && hoursLeftExact(r) < PLACE_REQUEST_URGENT_HOURS;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-(--card-radius) bg-(--surface) p-4 md:flex-nowrap md:p-5">
                <button type="button" onClick={() => setOpen(r)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                  <AvatarStack users={crew} max={4} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-body font-semibold text-ink">{r.houseTitle}</span>
                    <span className="block truncate text-small text-muted">
                      {[placeOf(r)?.name, f.shortRange(r.from, r.to), t("people", { count: crew.length })].filter(Boolean).join(" · ")}
                    </span>
                    <span className="block text-small font-semibold text-ink tabular-nums">
                      {(() => {
                        const p = placeOf(r);
                        return p ? f.price(windowRent(p, r.from, r.to), p.currency) : null;
                      })()}
                    </span>
                    <span className={cn("block text-small", late ? "font-semibold text-(--brand-action-fill)" : open_(r) ? "text-ink" : "text-muted")}>
                      {open_(r) ? t("respondWithin", { hours: hoursLeft(r) }) : expired(r) ? t("status.expired") : t(`status.${r.status as "confirmed"}`)}
                    </span>
                  </span>
                </button>
                {open_(r) && (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => answer(r, "declined")}>
                      {t("decline")}
                    </Button>
                    <Button size="sm" onClick={() => answer(r, "confirmed")}>
                      {t("confirm")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Sheet variant="panel" open={shown !== null} onClose={() => setOpen(null)} title={shown?.houseTitle ?? ""}>
        {shown && (
          <div className="flex flex-col gap-5">
            <p className="text-body text-muted">{[placeOf(shown)?.name, f.shortRange(shown.from, shown.to)].filter(Boolean).join(" · ")}</p>
            <ul className="flex flex-col gap-3">
              {crewOf(shown).map((u, i) => (
                <CrewCard key={u.id} user={u} host={i === 0} />
              ))}
            </ul>
            {open_(shown) ? (
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => answer(shown, "declined")}>
                  {t("decline")}
                </Button>
                <Button onClick={() => answer(shown, "confirmed")}>{t("confirm")}</Button>
              </div>
            ) : (
              <p className="text-body text-ink">{expired(shown) ? t("status.expired") : t(`status.${shown.status as "confirmed"}`)}</p>
            )}
          </div>
        )}
      </Sheet>
    </OwnerFrame>
  );
}

/** One person of the crew: photo, first name, country and their Good to know (as far as they let you see it). */
function CrewCard({ user, host }: { user: User; host: boolean }) {
  const t = useTranslations("owner.requests");
  const tl = useTranslations("profile.living");
  const store = useStore();
  const me = store.currentUserId;
  const living = canSee(store, user, "living", viewContextOf(store, user.id, me)) ? livingOf(user) : {};
  const chips = [living.rhythm && tl(`rhythm.${living.rhythm}`), living.order && tl(`order.${living.order}`), living.social && tl(`social.${living.social}`)].filter((c): c is string => Boolean(c));
  return (
    <li className="flex flex-col gap-3 rounded-(--card-radius) bg-(--fill) p-4">
      <div className="flex items-center gap-3">
        <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={48} className="size-12 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold text-ink">{firstName(user)}</span>
          <span className="block truncate text-small text-muted">{[user.country, host && t("host")].filter(Boolean).join(" · ")}</span>
        </span>
      </div>
      {chips.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <li key={c} className="inline-flex h-8 items-center rounded-full bg-(--surface) px-3 text-small text-ink">
              {c}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">{t("noGoodToKnow")}</p>
      )}
    </li>
  );
}

// ── Earnings ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type EarningRow = { key: string; title: string; place: string; from: string; to: string; amount: number; currency: string; status: "paid" | "pending" };

export function OwnerEarnings() {
  const t = useTranslations("owner.earnings");
  const f = useFormat();
  const store = useStore();
  const me = getCurrentUser(store);
  const today = useToday();
  const { listed } = useOwnPlaces();
  const [accountSet, setAccountSet] = useState(false);
  // A line per House in one's listed places: confirmed crews and the Houses already opened there. Paid out the day after move-in.
  const rows: EarningRow[] = listed
    .flatMap((place) => [
      ...store.placeRequests.filter((r) => r.placeId === place.id && r.status === "confirmed").map((r) => ({ key: r.id, title: r.houseTitle, from: r.from, to: r.to })),
      ...windowsOf(store, place.id).filter((s) => !s.cancelledAt && s.status !== "draft" && s.startDate && s.endDate).map((s) => ({ key: s.id, title: s.title, from: s.startDate, to: s.endDate })),
    ].map((w) => ({ ...w, place: place.name, amount: windowRent(place, w.from, w.to), currency: place.currency, status: today && w.from < today ? ("paid" as const) : ("pending" as const) })))
    .toSorted((a, b) => b.from.localeCompare(a.from));
  // Everything in the owner's payout currency (mock EUR), the original small under it (CLAUDE.md "Owner view – Messages" › Earnings).
  const toPayout = (r: EarningRow) => Math.round(convert(r.amount, r.currency as never, PAYOUT_CURRENCY));
  const sum = (list: EarningRow[]) => list.reduce((n, r) => n + toPayout(r), 0);
  const compact = (r: EarningRow) => `≈ ${r.currency} ${new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(r.amount)}`;
  const paid = rows.filter((r) => r.status === "paid");
  const pending = rows.filter((r) => r.status === "pending");
  const next = pending.toSorted((a, b) => a.from.localeCompare(b.from))[0];
  const nextDay = next ? isoDay(dayMs(next.from) + DAY_MS) : null;
  const needsAccount = verificationOf(me).level !== "payouts_ready" && !accountSet;
  return (
    <OwnerFrame title={t("title")} aside={ownerPartsAny(listed) ? <ContactSimpuloButton role="owner" placeId={listed[0]?.id} className="text-small" /> : undefined}>
      <div className="flex flex-col gap-1">
        <p className="text-display text-ink">{t("keep")}</p>
        <p className="text-body text-muted">{t("keepLine", { percent: FEE_MODEL.serviceFeePercent })}</p>
      </div>
      <dl className="mt-8 grid gap-(--card-gap) md:grid-cols-3">
        <Stat label={t("paid")} value={f.price(sum(paid), PAYOUT_CURRENCY)} line={t("houses", { count: paid.length })} />
        <Stat label={t("pending")} value={f.price(sum(pending), PAYOUT_CURRENCY)} line={t("houses", { count: pending.length })} />
        <Stat label={t("next")} value={next ? f.price(toPayout(next), PAYOUT_CURRENCY) : "–"} line={nextDay ? t("nextOn", { date: f.day(nextDay) }) : t("nextNone")} />
      </dl>
      {needsAccount && (
        <section className="mt-8 flex max-w-[560px] flex-col gap-3 rounded-(--card-radius) bg-(--surface) p-6">
          <h2 className="text-h3 text-ink">{t("accountTitle")}</h2>
          <p className="text-body text-muted">{t("accountText")}</p>
          <PayoutOnboardingSlot onDone={async () => setAccountSet(true)} prefill={{ name: me?.name ?? "", country: me?.country ?? "" }} />
        </section>
      )}
      <h2 className="mt-10 text-row text-ink">{t("perHouse")}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="mt-4 flex max-w-[880px] flex-col divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0">
                <span className="block truncate text-body font-semibold text-ink">{r.title}</span>
                <span className="block truncate text-small text-muted">{[r.place, f.shortRange(r.from, r.to)].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-body font-semibold text-ink tabular-nums">{f.price(toPayout(r), PAYOUT_CURRENCY)}</span>
                {r.currency !== PAYOUT_CURRENCY && <span className="block text-small text-muted tabular-nums">{compact(r)}</span>}
                <span className="block text-small text-muted">{t(`status.${r.status}`)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </OwnerFrame>
  );
}

function Stat({ label, value, line }: { label: string; value: string; line: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-(--card-radius) bg-(--surface) p-5">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="text-h1 text-ink tabular-nums">{value}</dd>
      <dd className="text-small text-muted">{line}</dd>
    </div>
  );
}

// ── Today (CLAUDE.md "Eigentümer-Bereich – Grundgerüst") ──────────────────────────────────────────────────────────────────────────────
// Three compact tiles side by side – open requests, next arrivals, payouts – no scrolling from 1100px.

export function OwnerToday() {
  const t = useTranslations("owner.today");
  const f = useFormat();
  const store = useStore();
  const today = useToday();
  const { all, listed } = useOwnPlaces();
  const requests = useOwnRequests();
  const pending = requests.filter((r) => r.status === "pending").slice(0, 3);
  const arrivals = requests.filter((r) => r.status === "confirmed" && today && r.from >= today).toSorted((a, b) => a.from.localeCompare(b.from)).slice(0, 3);
  const payouts = today ? ownerPayoutsOf(listed, store.placeRequests, today) : [];
  const next = payouts.filter((p) => p.status === "scheduled").toSorted((a, b) => a.date.localeCompare(b.date))[0];
  const inReview = all.filter((p) => p.listing?.status === "in_review").length;
  const placeOf = (r: PlaceRequest) => store.places.find((p) => p.id === r.placeId);
  const crewOf = (r: PlaceRequest) => r.crewIds.flatMap((id) => findUser(store, id) ?? []);
  if (all.length === 0)
    return (
      <OwnerFrame title={t("title")}>
        <div className="flex flex-col items-start gap-4">
          <p className="text-body text-muted">{t("empty")}</p>
          <Link href="/places/new" className={buttonStyles("primary")}>
            {t("list")}
          </Link>
        </div>
      </OwnerFrame>
    );
  return (
    <OwnerFrame title={t("title")} sub={t("sub")}>
      {inReview > 0 && <p className="mb-5 text-body text-muted">{t("inReview", { count: inReview })}</p>}
      <div className="grid gap-(--card-gap) split:grid-cols-3">
        <TodayTile title={t("requests")} more={pending.length > 0 ? { href: "/owner/requests", label: t("seeRequests") } : undefined}>
          {pending.length === 0 ? (
            <p className="text-body text-muted">{t("requestsNone")}</p>
          ) : (
            pending.map((r) => (
              <Link key={r.id} href="/owner/requests" className="flex items-center gap-3 rounded-xl p-1 hover:bg-ink/4">
                <AvatarStack users={crewOf(r)} max={3} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink">{r.houseTitle}</span>
                  <span className="block truncate text-small text-muted">{[placeOf(r)?.name, f.shortRange(r.from, r.to)].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            ))
          )}
        </TodayTile>
        <TodayTile title={t("arrivals")}>
          {arrivals.length === 0 ? (
            <p className="text-body text-muted">{t("arrivalsNone")}</p>
          ) : (
            arrivals.map((r) => (
              <div key={r.id} className="flex items-center gap-3 p-1">
                <AvatarStack users={crewOf(r)} max={3} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink">{f.day(r.from)}</span>
                  <span className="block truncate text-small text-muted">{[r.houseTitle, placeOf(r)?.name].filter(Boolean).join(" · ")}</span>
                </span>
              </div>
            ))
          )}
        </TodayTile>
        <TodayTile title={t("payouts")} more={payouts.length > 0 ? { href: "/owner/payouts", label: t("seePayouts") } : undefined}>
          {next ? (
            <>
              <p className="text-h1 text-ink tabular-nums">{f.price(next.amount - next.fee, next.currency as never)}</p>
              <p className="text-small text-muted">{t("payoutsNext", { house: next.title, date: f.day(next.date) })}</p>
            </>
          ) : (
            <p className="text-body text-muted">{t("payoutsNone")}</p>
          )}
        </TodayTile>
      </div>
    </OwnerFrame>
  );
}

function TodayTile({ title, children, more }: { title: string; children: ReactNode; more?: { href: string; label: string } }) {
  return (
    <section className="flex min-h-56 flex-col gap-3 rounded-(--card-radius) bg-(--surface) p-5 shadow-(--shadow-card)">
      <h2 className="text-h3 text-ink">{title}</h2>
      <div className="flex flex-1 flex-col gap-2">{children}</div>
      {more && (
        <Link href={more.href} className="text-small font-semibold text-ink hover:underline">
          {more.label} →
        </Link>
      )}
    </section>
  );
}

// ── Payouts (CLAUDE.md "Eigentümer-Bereich – Grundgerüst") ────────────────────────────────────────────────────────────────────────────
// A mock list: amount, fee, date, status – no real Stripe.

export function OwnerPayouts() {
  const t = useTranslations("owner.payouts");
  const f = useFormat();
  const store = useStore();
  const today = useToday();
  const { listed } = useOwnPlaces();
  const rows = today ? ownerPayoutsOf(listed, store.placeRequests, today) : [];
  return (
    <OwnerFrame title={t("title")} sub={t("sub")} aside={ownerPartsAny(listed) ? <ContactSimpuloButton role="owner" placeId={listed[0]?.id} className="text-small" /> : undefined}>
      <p className="mb-6 max-w-[680px] text-body text-muted">{t("founding", { months: FOUNDING_OWNER_MONTHS, later: Math.round(OWNER_FEE * 100), guest: FEE_MODEL.serviceFeePercent })}</p>
      {rows.length === 0 ? (
        <p className="text-body text-muted">{t("empty")}</p>
      ) : (
        <div className="max-w-[960px] overflow-x-auto rounded-(--card-radius) bg-(--surface) shadow-(--shadow-card)">
          <table className="w-full min-w-[640px] text-left text-body">
            <thead className="text-small text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">{t("colHouse")}</th>
                <th className="px-5 py-3 text-right font-medium">{t("colAmount")}</th>
                <th className="px-5 py-3 text-right font-medium">{t("colFee")}</th>
                <th className="px-5 py-3 font-medium">{t("colDate")}</th>
                <th className="px-5 py-3 font-medium">{t("colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-line">
                  <td className="px-5 py-3">
                    <span className="block font-semibold text-ink">{r.title}</span>
                    <span className="block text-small text-muted">{[r.placeName, f.shortRange(r.from, r.to)].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-ink">{f.price(r.amount, r.currency as never)}</td>
                  <td className="px-5 py-3 text-right tabular-nums text-muted">{f.price(r.fee, r.currency as never)}</td>
                  <td className="px-5 py-3 text-muted">{f.day(r.date)}</td>
                  <td className="px-5 py-3 text-muted">{t(`status.${r.status}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </OwnerFrame>
  );
}
