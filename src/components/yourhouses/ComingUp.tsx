"use client";

// "Coming up" (CLAUDE.md "Your houses: Overview", "House-Bereich als Übersicht"): one card for Your houses (every House) and the House
// area (only this House) – the same lines: date · coloured square · "{action} · {House}" · an optional capsule.
import { CalendarDays, ChevronRight, CreditCard, Scale, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CARD } from "@/components/profile/ProfileCards";
import { CardIcon } from "@/components/ui/CardIcon";
import { Sheet } from "@/components/ui/Sheet";
import { useFormat } from "@/i18n/format";
import { useFormatLocale } from "@/i18n/formatLocale";
import { cn } from "@/lib/utils";
import type { TodoKind } from "@/config/todo";

const dayOf = (date: string) => date.slice(0, 10);

/** The action word of each task kind (config/todo.ts TodoKind). */
export const ACTION_OF: Record<TodoKind, "pay" | "review" | "reply" | "pick" | "verify" | "upload" | "setUp" | "invite" | "vote" | "decide" | "add"> = {
  pay: "pay",
  offer: "pay",
  requests: "review",
  invite: "reply",
  overlap: "pick",
  choosePlace: "pick",
  verify: "verify",
  book: "upload",
  payouts: "setUp",
  profile: "add",
  fill: "invite",
  poll: "vote",
  startCheck: "decide",
  handover: "reply",
  nextHost: "reply",
};

/**
 * One line of "Coming up" (CLAUDE.md "Your houses: Coming up + This month"): a task (with its small action capsule) or a date of a House
 * (check-in, move out, start check, payout – no button).
 */
export interface UpLine {
  key: string;
  /** YYYY-MM-DD or ISO; none: a task without a deadline (last, "Anytime") */
  date?: string;
  text: string;
  house: string;
  /** A task's action ("Pay", "Review", "Reply", "Pick", "Verify" …); none for a date */
  action?: string;
  /** The kind's square (CLAUDE.md "Your houses: Overview"): money green · decision blue · set-up grey · date orange */
  kind: UpKind;
  href?: string;
  onClick?: () => void;
}
export type UpKind = "money" | "decide" | "setup" | "date";
export const UP_KIND: Record<UpKind, { icon: LucideIcon; tone: "green" | "blue" | "gray" | "orange" }> = {
  money: { icon: CreditCard, tone: "green" },
  decide: { icon: Scale, tone: "blue" },
  setup: { icon: Wrench, tone: "gray" },
  date: { icon: CalendarDays, tone: "orange" },
};


/**
 * "Coming up" (CLAUDE.md "Your houses: eine Liste"): columns 2–4 of the top row, free on the page's tone – its heading the same as "Going"
 * (text-row), its top flush with the hero card. One line each, 56px: the date (secondary, normal case, 120px) · "{action} · {House}"
 * (primary) · right an optional capsule (all the same: graphite with white text). No accent colours, no fill behind a line – a hover only
 * the cursor and a slight darkening. At most 7, then "See all". Below one grey line: "€x still to pay this month" (only above 0) and for
 * hosts "· Earnings →".
 */
const COMING_SHOWN = 6;
const ROW_H = 56;
export function ComingUp({ lines, now }: { lines: UpLine[]; now: string }) {
  const td = useTranslations("houses.home.dash.coming");
  const [all, setAll] = useState(false);
  // As many lines as the card holds (at most 7), the rest behind "See all" – the card keeps the hero's height.
  const listRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(COMING_SHOWN);
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const measure = () => {
      const room = el.clientHeight;
      const rows = Math.floor(room / ROW_H);
      setFit(Math.max(1, Math.min(COMING_SHOWN, lines.length > rows ? rows - 1 : rows)));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [lines.length]);
  const shown = lines.slice(0, fit);
  return (
    <section aria-labelledby="coming-title" data-coming-up className={cn(CARD, "flex h-full min-h-0 min-w-0 flex-col gap-1 pb-2")}>
      <h3 id="coming-title" className="text-body font-semibold text-ink">
        {td("title")}
      </h3>
      {lines.length === 0 ? (
        <p data-coming-empty className="flex h-14 items-center text-body text-muted">
          {td("empty")}{" "}
          <Link href="/explore" className="ml-1 font-semibold text-ink underline-offset-4 hover:underline">
            {td("explore")} →
          </Link>
        </p>
      ) : (
        <div ref={listRef} className="min-h-0 flex-1 overflow-hidden">
          <ul className="flex flex-col">
            {shown.map((line) => (
              <li key={line.key}>
                <ComingRow line={line} now={now} />
              </li>
            ))}
            {lines.length > shown.length && (
              <li>
                <button type="button" onClick={() => setAll(true)} className="flex h-14 items-center gap-1 text-body font-semibold text-ink transition-[filter] duration-150 hover:brightness-75">
                  {td("seeAll")}
                  <ChevronRight aria-hidden className="size-4" />
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
      <Sheet open={all} onClose={() => setAll(false)} title={td("title")}>
        <ul>
          {lines.map((line) => (
            <li key={line.key} onClickCapture={() => setAll(false)}>
              <ComingRow line={line} now={now} />
            </li>
          ))}
        </ul>
      </Sheet>
    </section>
  );
}


/** A line, one row 56px: date · "{action} · {House}" · (capsule). Hover: the cursor and a slight darkening – no fill. */
function ComingRow({ line, now }: { line: UpLine; now: string }) {
  const td = useTranslations("houses.home.dash.coming");
  const f = useFormat();
  const locale = useFormatLocale();
  const today = dayOf(now);
  const day = line.date ? dayOf(line.date) : null;
  const diff = day ? Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
  const label = diff === null ? td("anytime") : diff <= 0 ? td("today") : diff === 1 ? td("tomorrow") : diff < 7 ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)) : f.day(day!);
  const body = (
    <>
      <span className="w-[120px] shrink-0 truncate text-body text-muted tabular-nums">{label}</span>
      <CardIcon icon={UP_KIND[line.kind].icon} tone={UP_KIND[line.kind].tone} />
      <span className="min-w-0 flex-1 truncate text-body text-ink">
        {line.text} · {line.house}
      </span>
      {/* The capsule: neutral (grey fill, dark text – all the same, Pay too); while the line is hovered or focused it turns graphite with white
          text and shows "{action} →" (CLAUDE.md "Your houses Overview: dunkler Streifen"). */}
      {line.action && (
        <span className="shrink-0 rounded-full bg-(--fill) px-3.5 py-1 text-small font-semibold text-ink transition-colors duration-150 group-hover:bg-ink group-hover:text-inverse group-focus-visible:bg-ink group-focus-visible:text-inverse">
          {line.action}
          <span aria-hidden className="hidden group-hover:inline group-focus-visible:inline">
            {" →"}
          </span>
        </span>
      )}
    </>
  );
  const cls = "flex h-14 items-center gap-3";
  // The whole line is the target (the payment, the requests, the House) – no fill behind it, only the cursor and the capsule.
  const act = "group w-full cursor-pointer text-left";
  if (line.href) {
    return (
      <Link href={line.href} className={cn(cls, act)}>
        {body}
      </Link>
    );
  }
  if (line.onClick) {
    return (
      <button type="button" onClick={line.onClick} className={cn(cls, act)}>
        {body}
      </button>
    );
  }
  return <div className={cls}>{body}</div>;
}

