"use client";

// Your houses' second row (CLAUDE.md "Your houses – zweite Kartenreihe"): four cards in the card building block. A host: Earnings (green) ·
// Hosting (orange) · Host level (orange) · Do it again (pink). Without a hosted House: Next trip · Saved · Lived in · "Open your first House".
// "Your House {x} % full" and "Your people" are gone from here.
import { CalendarClock, History, House, Plane, Plus, RotateCcw, Trophy, Heart, Wallet } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CardArrow, CardIcon, type CardTone } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { againHref } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { HOST_POLICY } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { convertApprox } from "@/lib/rates";
import type { Earnings } from "@/lib/earnings";
import type { HostStats } from "@/lib/hostStats";
import { shortNameOf } from "@/lib/shortName";
import { crewInOf, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { cn, housePhotos } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

const SHELL = "relative flex min-w-0 flex-col rounded-(--card-radius) bg-surface px-6 py-5";

function Head({ icon, tone, title, arrow = false }: { icon: LucideIcon; tone: CardTone; title: string; arrow?: boolean }) {
  return (
    <>
      <span className="flex min-w-0 items-center gap-2.5 pr-5">
        <CardIcon icon={icon} tone={tone} />
        <span className="truncate text-body font-medium text-ink">{title}</span>
      </span>
      {arrow && <CardArrow />}
    </>
  );
}

/** A whole card that leads somewhere (the press, ↗). */
function LinkCard({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(SHELL, "card-link")}>
      {children}
    </Link>
  );
}

export function SecondRow(props: { host: boolean; payOk: boolean; earnings: Earnings; stats: HostStats | null; hosting: Stay[]; going: Stay[]; livedIn: Stay[]; saved: Stay[] }) {
  return (
    <div data-second-row className="grid grid-cols-2 gap-(--card-gap) md:grid-cols-4">
      {props.host && props.stats ? <HostCards {...props} stats={props.stats} /> : <GuestCards {...props} />}
    </div>
  );
}

function HostCards({ payOk, earnings, stats, hosting, going }: { payOk: boolean; earnings: Earnings; stats: HostStats; hosting: Stay[]; going: Stay[] }) {
  return (
    <>
      {payOk ? <EarningsCard earnings={earnings} stats={stats} /> : <NextTripCard going={going} />}
      <HostingCard hosting={hosting} />
      <HostLevelCard stats={stats} />
      <AgainCard stats={stats} />
    </>
  );
}

/** Earnings (green): the year large, "Next payout €… · date", small bars of the last 6 months in the card's colour. → Earnings. */
function EarningsCard({ earnings, stats }: { earnings: Earnings; stats: HostStats }) {
  const t = useTranslations("houses.home.dash.cards");
  const f = useFormat();
  const viewer = usePreferredCurrency();
  const money = (eur: number) => f.price(Math.round(convertApprox(eur, "EUR", viewer)), viewer);
  const year = stats.type === "pro" ? stats.earningsThisYear : earnings.thisYear;
  const months = earnings.months.slice(-6);
  const top = Math.max(1, ...months.map((m) => m.amount));
  return (
    <LinkCard href="/your-houses/payouts">
      <Head icon={Wallet} tone="green" title={t("earnings")} arrow />
      <span className="mt-3 block truncate text-h1 tabular-nums text-ink">{money(year)}</span>
      <span className="block truncate text-small text-muted">{earnings.next ? t("nextPayout", { amount: money(earnings.next.amount), date: f.day(earnings.next.date) }) : t("thisYear")}</span>
      <span aria-hidden className="mt-auto flex h-10 items-end gap-1.5 pt-3">
        {months.map((m) => (
          <span key={m.month} className="flex-1 rounded-t-[4px]" style={{ height: `${Math.max(6, (m.amount / top) * 100)}%`, backgroundColor: "var(--card-icon-green)", opacity: m.amount > 0 ? 1 : 0.25 }} />
        ))}
      </span>
    </LinkCard>
  );
}

/** Hosting (orange): up to 3 Houses as rows (photo 28px, name, fill bar, "x of y"), more "+n"; a row → its House area, the card → the list. */
function HostingCard({ hosting }: { hosting: Stay[] }) {
  const t = useTranslations("houses.home.dash.cards");
  const store = useStore();
  const shown = hosting.slice(0, 3);
  return (
    <section className={SHELL}>
      <Link href="/your-houses#row-hosting" className="card-link -mx-2 -mt-1 rounded-xl px-2 pt-1">
        <Head icon={House} tone="orange" title={t("hosting")} arrow />
      </Link>
      <ul className="mt-3 flex flex-col gap-2">
        {shown.map((stay) => {
          const filled = crewInOf(store, stay);
          const photo = housePhotos(stay)[0];
          return (
            <li key={stay.id}>
              <Link href={`/houses/${stay.id}`} className="-mx-2 flex items-center gap-2.5 rounded-xl px-2 py-1 transition-colors duration-150 hover:bg-ink/4">
                <span className="relative size-7 shrink-0 overflow-hidden rounded-lg bg-ink/6">{photo && <Img src={photo} alt="" fill sizes="28px" className="object-cover" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-medium text-ink">{shortNameOf(stay)}</span>
                  <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-ink/8">
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (filled / Math.max(1, stay.spotsTotal)) * 100)}%`, backgroundColor: "var(--card-icon-orange)" }} />
                  </span>
                </span>
                <span className="shrink-0 text-small tabular-nums text-muted">{t("of", { in: filled, total: stay.spotsTotal })}</span>
              </Link>
            </li>
          );
        })}
        {shown.length === 0 && <li className="text-small text-muted">{t("hostingNone")}</li>}
      </ul>
      {hosting.length > 3 && (
        <Link href="/your-houses#row-hosting" className="mt-2 text-small font-semibold text-muted hover:text-ink">
          {t("more", { count: hosting.length - 3 })}
        </Link>
      )}
    </section>
  );
}

/** Host level (orange): five dots, "{n} more full House to Top Host", "Houses fill in {d} days on average". */
function HostLevelCard({ stats }: { stats: HostStats }) {
  const t = useTranslations("houses.home.dash.cards");
  const tTop = useTranslations("houses.earnings.topHost");
  const goal = HOST_POLICY.topHostFullHouses;
  const done = Math.min(goal, stats.fullThisYear);
  return (
    <div className={SHELL}>
      <Head icon={Trophy} tone="orange" title={t("level")} />
      <span className="mt-4 flex gap-1.5" role="img" aria-label={tTop("dots", { done, goal })}>
        {Array.from({ length: goal }, (_, i) => (
          <span key={i} className={cn("size-3 rounded-full", i >= done && "bg-ink/12")} style={i < done ? { backgroundColor: "var(--card-icon-orange)" } : undefined} />
        ))}
      </span>
      <span className="mt-3 block text-body text-ink">{stats.topHost ? tTop("reached") : done >= goal ? tTop("answerRate", { percent: Math.round(HOST_POLICY.topHostResponseRate * 100) }) : tTop("missing", { count: goal - done })}</span>
      {stats.daysToFill !== null && (
        <span className="mt-auto flex items-center gap-1.5 pt-2 text-small text-muted">
          <CalendarClock aria-hidden className="size-3.5" />
          {t("fillDays", { days: stats.daysToFill })}
        </span>
      )}
    </div>
  );
}

/** Do it again (pink): "{n} people joined you twice", the capsule "Open again" → Open a House with the crew preselected. */
function AgainCard({ stats }: { stats: HostStats }) {
  const t = useTranslations("houses.home.dash.cards");
  const again = stats.againStay;
  return (
    <div className={SHELL}>
      <Head icon={RotateCcw} tone="pink" title={t("again")} />
      <span className="mt-3 block text-h1 tabular-nums text-ink">{stats.repeatGuests}</span>
      <span className="block text-small text-muted">{t("twice", { count: stats.repeatGuests })}</span>
      {again && (
        <Link href={withEntry(againHref(again.id), "doItAgain")} className="mt-auto inline-flex h-9 w-fit items-center rounded-full bg-(--fill) px-4 text-small font-semibold text-ink transition-colors hover:bg-ink/10">
          {t("openAgain")}
        </Link>
      )}
    </div>
  );
}

function GuestCards({ going, livedIn, saved }: { going: Stay[]; livedIn: Stay[]; saved: Stay[] }) {
  const t = useTranslations("houses.home.dash.cards");
  const countries = new Set(livedIn.map((s) => s.location.country).filter(Boolean)).size;
  return (
    <>
      <NextTripCard going={going} />
      <LinkCard href="/saved">
        <Head icon={Heart} tone="pink" title={t("saved")} arrow />
        <span className="mt-3 block text-h1 tabular-nums text-ink">{saved.length}</span>
        <span className="block truncate text-small text-muted">{saved[0] ? shortNameOf(saved[0]) : t("savedNone")}</span>
      </LinkCard>
      <LinkCard href="/your-houses#row-livedIn">
        <Head icon={History} tone="orange" title={t("livedIn")} arrow />
        <span className="mt-3 block text-h1 tabular-nums text-ink">{livedIn.length}</span>
        <span className="block truncate text-small text-muted">{t("countries", { count: countries })}</span>
      </LinkCard>
      <LinkCard href="/create">
        <Head icon={Plus} tone="gray" title={t("openFirst")} arrow />
        <span className="mt-3 block text-small text-muted">{t("openFirstText")}</span>
      </LinkCard>
    </>
  );
}

/** Next trip: the next House you're going to (or nothing planned → Explore). */
function NextTripCard({ going }: { going: Stay[] }) {
  const t = useTranslations("houses.home.dash.cards");
  const f = useFormat();
  const next = going.toSorted((a, b) => a.startDate.localeCompare(b.startDate))[0];
  return (
    <LinkCard href={next ? `/houses/${next.id}` : "/explore"}>
      <Head icon={Plane} tone="blue" title={t("nextTrip")} arrow />
      <span className="mt-3 block truncate text-h3 text-ink">{next ? shortNameOf(next) : t("nextNone")}</span>
      <span className="block truncate text-small text-muted">{next ? f.stayDates(next) : t("nextNoneText")}</span>
    </LinkCard>
  );
}
