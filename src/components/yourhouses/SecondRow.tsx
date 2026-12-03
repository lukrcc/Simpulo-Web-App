"use client";

// Your houses' second row (CLAUDE.md "Your houses neu geordnet"): only for hosts, two wide cards of one height (2 columns each) –
// "Hosting" (the year's earnings, the next payout, the hosted Houses with their fill bars, the host level; → Earnings) and "Do it again"
// ("{n} people joined you twice", their faces, "Open again"). Guests don't see this row.
import { House, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CardArrow, CardIcon, type CardTone } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { againHref } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { HOST_POLICY } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { convertApprox } from "@/lib/rates";
import type { Earnings } from "@/lib/earnings";
import type { HostStats } from "@/lib/hostStats";
import { shortNameOf } from "@/lib/shortName";
import { crewInOf, findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { cn, firstName, housePhotos } from "@/lib/utils";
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

/** The host row: "Hosting" and "Do it again", each two columns wide, one height. */
export function HostRow({ payOk, earnings, stats, hosting }: { payOk: boolean; earnings: Earnings; stats: HostStats; hosting: Stay[] }) {
  return (
    <div data-host-row className="grid items-stretch gap-(--card-gap) md:grid-cols-2">
      <HostingCard payOk={payOk} earnings={earnings} stats={stats} hosting={hosting} />
      <AgainCard stats={stats} hosting={hosting} />
    </div>
  );
}

/** Hosting: the year's earnings large, "Next payout €… · date", the hosted Houses with fill bars (3 at most), the host level's dots. → Earnings. */
function HostingCard({ payOk, earnings, stats, hosting }: { payOk: boolean; earnings: Earnings; stats: HostStats; hosting: Stay[] }) {
  const t = useTranslations("houses.home.dash.cards");
  const tTop = useTranslations("houses.earnings.topHost");
  const f = useFormat();
  const store = useStore();
  const viewer = usePreferredCurrency();
  const money = (eur: number) => f.price(Math.round(convertApprox(eur, "EUR", viewer)), viewer);
  const year = stats.type === "pro" ? stats.earningsThisYear : earnings.thisYear;
  const goal = HOST_POLICY.topHostFullHouses;
  const done = Math.min(goal, stats.fullThisYear);
  const shown = hosting.slice(0, 3);
  return (
    <Link href="/your-houses/payouts" data-hosting-card className={cn(SHELL, "card-link")}>
      <Head icon={House} tone="orange" title={t("hosting")} arrow />
      {/* Balanced (CLAUDE.md "To do als Spalten nach Art"): Earnings and Host level side by side on top, the hosted Houses as rows with a fill
          bar over the full width below – no big empty middle. */}
      <div className="mt-3 grid grid-cols-2 gap-6">
        <div className="flex min-w-0 flex-col">
          <span className="text-small text-muted">{t("earnings")}</span>
          {payOk ? (
            <>
              <span className="block truncate text-h1 tabular-nums text-ink">{money(year)}</span>
              <span className="block truncate text-small text-muted">{earnings.next ? t("nextPayout", { amount: money(earnings.next.amount), date: f.day(earnings.next.date) }) : t("thisYear")}</span>
            </>
          ) : (
            <span className="block text-small text-muted">{t("thisYear")}</span>
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="text-small text-muted">{t("level")}</span>
          <span className="mt-2 flex gap-1.5" role="img" aria-label={tTop("dots", { done, goal })}>
            {Array.from({ length: goal }, (_, i) => (
              <span key={i} className={cn("size-3 rounded-full", i >= done && "bg-ink/12")} style={i < done ? { backgroundColor: "var(--card-icon-orange)" } : undefined} />
            ))}
          </span>
          <span className="mt-2 block text-small text-ink">{stats.topHost ? tTop("reached") : done >= goal ? tTop("answerRate", { percent: Math.round(HOST_POLICY.topHostResponseRate * 100) }) : tTop("missing", { count: goal - done })}</span>
        </div>
      </div>
      <ul className="mt-4 flex min-w-0 flex-col gap-2.5">
        {shown.map((stay) => {
          const filled = crewInOf(store, stay);
          const photo = housePhotos(stay)[0];
          return (
            <li key={stay.id} className="flex items-center gap-3">
              <span className="relative size-8 shrink-0 overflow-hidden rounded-lg bg-ink/6">{photo && <Img src={photo} alt="" fill sizes="32px" className="object-cover" />}</span>
              <span className="w-32 shrink-0 truncate text-small font-medium text-ink">{shortNameOf(stay)}</span>
              <span aria-hidden className="block h-1.5 flex-1 overflow-hidden rounded-full bg-ink/8">
                <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (filled / Math.max(1, stay.spotsTotal)) * 100)}%`, backgroundColor: "var(--card-icon-orange)" }} />
              </span>
              <span className="shrink-0 text-small tabular-nums text-muted">{t("of", { in: filled, total: stay.spotsTotal })}</span>
            </li>
          );
        })}
        {shown.length === 0 && <li className="text-small text-muted">{t("hostingNone")}</li>}
        {hosting.length > 3 && <li className="text-small font-semibold text-muted">{t("more", { count: hosting.length - 3 })}</li>}
      </ul>
    </Link>
  );
}

/** Do it again: "{n} people joined you twice", their faces, the capsule "Open again" (Open a House with the crew preselected). */
function AgainCard({ stats, hosting }: { stats: HostStats; hosting: Stay[] }) {
  const t = useTranslations("houses.home.dash.cards");
  const store = useStore();
  const again = stats.againStay;
  // The faces: who joined two or more of the host's Houses (accepted in each).
  const mine = new Set([...hosting.map((s) => s.id), ...store.stays.filter((s) => s.hostId === hosting[0]?.hostId).map((s) => s.id)]);
  const counts = new Map<string, number>();
  for (const r of store.joinRequests) if (mine.has(r.stayId) && r.status === "accepted") counts.set(r.userId, (counts.get(r.userId) ?? 0) + 1);
  const faces = [...counts].filter(([, n]) => n >= 2).map(([id]) => findUser(store, id)).filter((u): u is NonNullable<typeof u> => Boolean(u)).slice(0, 6);
  return (
    <div data-again-card className={SHELL}>
      <Head icon={RotateCcw} tone="pink" title={t("again")} />
      <span className="mt-3 block text-h1 tabular-nums text-ink">{stats.repeatGuests}</span>
      <span className="block text-small text-muted">{t("twice", { count: stats.repeatGuests })}</span>
      {faces.length > 0 && (
        <span className="mt-3 mb-4 flex -space-x-2">
          {faces.map((u) => (
            <PersonPhoto key={u.id} src={u.photos[0]} alt={firstName(u)} size={32} className="size-8 ring-2 ring-surface" />
          ))}
        </span>
      )}
      {again && (
        <Link href={withEntry(againHref(again.id), "doItAgain")} className="mt-auto inline-flex h-9 w-fit items-center rounded-full bg-(--fill) px-4 text-small font-semibold text-ink transition-colors hover:bg-ink/10">
          {t("openAgain")}
        </Link>
      )}
    </div>
  );
}
