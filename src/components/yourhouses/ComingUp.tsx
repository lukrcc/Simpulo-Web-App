"use client";

// "Coming up" (CLAUDE.md "Your houses: Overview", "House-Bereich als Übersicht"): one card for Your houses (every House) and the House
// area (only this House) – the same lines: date · coloured square · "{action} · {House}" · an optional capsule.
import { CalendarDays, ChevronDown, ChevronRight, Compass, CreditCard, Scale, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CARD } from "@/components/profile/ProfileCards";
import { Sheet } from "@/components/ui/Sheet";
import { useFormat } from "@/i18n/format";
import { useFormatLocale } from "@/i18n/formatLocale";
import { cn } from "@/lib/utils";
import type { TodoKind } from "@/config/todo";
import { withinWindow } from "@/lib/upcoming";

const dayOf = (date: string) => date.slice(0, 10);

/** A line is a task (action, also the optional set-ups) or a date to be there for (check-in, move out, start check). */
const typeOf = (line: UpLine): "action" | "date" => (line.type === "date" || (!line.type && line.kind === "date") ? "date" : "action");

/**
 * The line's circle (CLAUDE.md "Overview-Liste: Aufgabe vs. Termin"): a task a circle in the accent colour with a white symbol; a date a grey
 * circle with a grey symbol; money green. One size everywhere (28px, the symbol 16px).
 */
export function UpCircle({ icon: Icon, tone }: { icon: LucideIcon; tone: "action" | "date" | "money" }) {
  return (
    <span
      aria-hidden
      data-up-circle={tone}
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full",
        tone === "date" ? "bg-ink/8 text-muted" : tone === "action" ? "bg-ink text-inverse" : "text-white",
      )}
      style={tone === "money" ? { backgroundColor: "var(--card-icon-green)" } : undefined}
    >
      <Icon className="size-4" strokeWidth={2} />
    </span>
  );
}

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
  /** lib/upcoming.ts: action · date · optional ("Anytime"), the real deadline, push prepared, its House */
  type?: "action" | "date" | "optional";
  dueAt?: string | null;
  push?: boolean;
  houseId?: string | null;
  /** Its own symbol instead of the kind's – from config/needIcons.ts (a join request a person with "+", choosing the place a pin) */
  icon?: LucideIcon;
  /** The task's kind (lib/upcoming.ts TodoKind) – Needs you takes the join requests from lib/houseNeeds.ts instead */
  need?: string;
}
export type UpKind = "money" | "decide" | "setup" | "date" | "explore";
export const UP_KIND: Record<UpKind, { icon: LucideIcon; tone: "green" | "blue" | "gray" | "orange" }> = {
  money: { icon: CreditCard, tone: "green" },
  decide: { icon: Scale, tone: "blue" },
  setup: { icon: Wrench, tone: "gray" },
  date: { icon: CalendarDays, tone: "orange" },
  explore: { icon: Compass, tone: "gray" },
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
export function ComingUp({ lines, now, bare = false, footer }: { lines: UpLine[]; now: string; /** A line at the foot, its bottom flush with the column (Your houses: the money line) */ footer?: ReactNode; /** Straight on the dark band (Your houses, CLAUDE.md "Your houses Overview ohne weiße Karten"): no card, a calendar symbol in the heading, the date 110px, the chevron right after the text, the light glass capsule on hover */ bare?: boolean }) {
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
      // At most 6 lines; with more, the last place is "+{n} more →".
      setFit(Math.max(1, Math.min(lines.length > COMING_SHOWN ? COMING_SHOWN - 1 : COMING_SHOWN, lines.length > rows ? rows - 1 : rows)));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [lines.length]);
  const shown = lines.slice(0, fit);
  return (
    <section aria-labelledby="coming-title" data-coming-up className={cn(!bare && CARD, "flex h-full min-h-0 min-w-0 flex-col", bare ? "gap-0" : "gap-1 pb-2")}>
      {/* On Your houses no heading – "Overview" is enough (the first line flush with the hero card's top). */}
      <h3 id="coming-title" className={bare ? "sr-only" : "text-body font-semibold text-ink"}>
        {td("title")}
      </h3>
      {lines.length === 0 ? (
        bare ? (
          // Empty, in the rows' style: a compass, the sentence, "›" → Explore.
          <div className="-mx-3 px-3">
            <ComingRow line={{ key: "empty", text: td("emptyLine"), house: "", kind: "explore", href: "/houses" }} now={now} bare noDate />
          </div>
        ) : (
          <p data-coming-empty className="flex h-14 items-center text-body text-muted">
            {td("empty")}{" "}
            <Link href="/houses" className="ml-1 font-semibold text-ink underline-offset-4 hover:underline">
              {td("explore")} →
            </Link>
          </p>
        )
      ) : (
        bare ? (
          <BareList lines={lines} now={now} footer={footer} />
        ) : (
        <div ref={listRef} className="min-h-0 flex-1 overflow-hidden">
          <ul className="flex flex-col">
            {shown.map((line, i) => (
              <li key={line.key}>
                <ComingRow line={line} now={now} noDate={repeats(shown, i, now)} />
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
        )
      )}
      {/* The money row: always the last row, at least 24px under the list, its bottom on the column's foot. */}
      {footer && !bare && <div className="mt-auto pt-6">{footer}</div>}
      {/* Empty on the band: the money row still at the foot. */}
      {footer && bare && lines.length === 0 && <div className="mt-auto">{footer}</div>}
      {/* Everything, grouped This week · Next week · Later (a task without a deadline counts as this week). */}
      <Sheet open={all} onClose={() => setAll(false)} title={td("title")}>
        <div className="flex flex-col gap-6">
          {groupsOf(lines, now).map((group) => (
            <section key={group.key} aria-label={td(`groups.${group.key}`)}>
              <h3 className="text-small font-semibold text-muted">{td(`groups.${group.key}`)}</h3>
              <ul>
                {group.lines.map((line, i) => (
                  <li key={line.key} onClickCapture={() => setAll(false)}>
                    <ComingRow line={line} now={now} noDate={repeats(group.lines, i, now)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Sheet>
    </section>
  );
}


/** The day a line shows in the date column ("" = Anytime; overdue counts as today) – to leave a repeated date out. */
function dayKey(line: UpLine, now: string): string {
  if (!line.date) return "";
  const day = dayOf(line.date);
  const today = dayOf(now);
  return day < today ? today : day;
}
/** The same date as the line before: its date column stays empty (CLAUDE.md "Your houses Overview – Feinschliff"). */
const repeats = (lines: UpLine[], i: number, now: string) => i > 0 && dayKey(lines[i - 1], now) === dayKey(lines[i], now);

/** A line, one row 56px: date · "{action} · {House}" · (capsule). Hover: the cursor and a slight darkening – no fill. */
/** Rows shown before "+{n} more". */
const BARE_SHOWN = 6;

/**
 * Your houses' list on the dark band (CLAUDE.md "Coming up: aufklappen an Ort und Stelle"): at most 6 rows; with more a row "+{n} more ⌄" in the
 * rows' style (no square) – it opens the rest right here: the height animates over 250ms, the rows fade in one after another; then "Show less
 * ⌃". No pop-up, no sheet, no blur. Reduced motion: at once.
 */
function BareList({ lines, now, footer }: { lines: UpLine[]; now: string; /** The money row – always the last row */ footer?: ReactNode }) {
  const td = useTranslations("houses.home.dash.coming");
  const [open, setOpen] = useState(false);
  const first = lines.slice(0, BARE_SHOWN);
  // Opened: only what's due in the next 30 days (and the optional ones) – CLAUDE.md "Logik der Overview-Liste".
  const rest = lines.slice(BARE_SHOWN).filter((l) => withinWindow({ dueAt: l.type === "optional" ? null : (l.dueAt ?? l.date ?? null) }, now));
  const toggle = "-mx-3 flex h-12 w-[calc(100%+24px)] cursor-pointer items-center gap-3 rounded-full px-3 text-left transition-colors duration-150 hover:bg-(--header-pill) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)";
  return (
    // One column as high as the hero card (CLAUDE.md "Overview kompakter"): the first row on its top edge, the money row on its bottom edge,
    // the rows between spread evenly (space-between); opened, it grows.
    <div className="-mx-3 flex h-full flex-col justify-between px-3" data-coming-list>
      {first.map((line, i) => (
        <div key={line.key} data-coming-row>
          <ComingRow line={line} now={now} bare noDate={repeats(first, i, now)} />
        </div>
      ))}
      {rest.length > 0 && (
        <div>
          {/* The rest: 0fr → 1fr rows animate the height; each row fades in a little after the one before. */}
          <div
            data-coming-rest={open ? "open" : "closed"}
            aria-hidden={!open}
            inert={!open}
            className={cn("-mx-3 grid px-3 transition-[grid-template-rows] duration-250 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
          >
            <ul className="flex min-h-0 flex-col overflow-hidden">
              {rest.map((line, i) => (
                <li key={line.key} style={{ transitionDelay: open ? `${80 + i * 40}ms` : "0ms" }} className={cn("transition-opacity duration-200 motion-reduce:transition-none", open ? "opacity-100" : "opacity-0")}>
                  <ComingRow line={line} now={now} bare noDate={repeats([...first, ...rest], first.length + i, now)} />
                </li>
              ))}
            </ul>
          </div>
          {/* Closed: "+{n} more ⌄" as the second-to-last row (Money stays last, no gap before it). */}
          {!open && (
            <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className={toggle} data-coming-toggle>
              <span className="w-[110px] shrink-0" />
              <span className="flex items-center gap-1.5 text-body font-semibold text-ink">
                {td("more", { count: rest.length })}
                <ChevronDown aria-hidden className="size-4" />
              </span>
            </button>
          )}
        </div>
      )}
      {footer}
      {/* Opened: "Show less" small and grey, the last row – under Money. */}
      {rest.length > 0 && open && (
        <button type="button" aria-expanded onClick={() => setOpen(false)} className="flex h-10 items-center gap-1 self-start pl-[122px] text-small text-muted transition-colors duration-150 hover:text-ink" data-coming-toggle>
          {td("less")}
          <ChevronDown aria-hidden className="size-3.5 rotate-180" />
        </button>
      )}
    </div>
  );
}

/** This week (to Sunday) · Next week · Later – a task without a deadline counts as this week. */
function groupsOf(lines: UpLine[], now: string): { key: "thisWeek" | "nextWeek" | "later"; lines: UpLine[] }[] {
  const today = dayOf(now);
  const d = new Date(`${today}T00:00:00Z`);
  const toSunday = (7 - d.getUTCDay()) % 7;
  const end = new Date(d.getTime() + toSunday * 86_400_000).toISOString().slice(0, 10);
  const endNext = new Date(d.getTime() + (toSunday + 7) * 86_400_000).toISOString().slice(0, 10);
  const groups = { thisWeek: [] as UpLine[], nextWeek: [] as UpLine[], later: [] as UpLine[] };
  for (const line of lines) {
    const day = line.date ? dayOf(line.date) : null;
    (day === null || day <= end ? groups.thisWeek : day <= endNext ? groups.nextWeek : groups.later).push(line);
  }
  return (["thisWeek", "nextWeek", "later"] as const).filter((k) => groups[k].length > 0).map((k) => ({ key: k, lines: groups[k] }));
}

export function ComingRow({ line, now, bare = false, noDate = false, dense = false }: { line: UpLine; now: string; bare?: boolean; /** The empty line, or the same date as the line before: no date column text */ noDate?: boolean; /** Manage's tiles: 40px rows, a narrower date column */ dense?: boolean }) {
  const td = useTranslations("houses.home.dash.coming");
  const f = useFormat();
  const locale = useFormatLocale();
  const today = dayOf(now);
  const day = line.date ? dayOf(line.date) : null;
  const diff = day ? Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
  const when = diff === null ? td("anytime") : diff <= 0 ? td("today") : diff === 1 ? td("tomorrow") : diff < 7 ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)) : f.day(day!);
  // A task reads "by {date}" (Today, Tomorrow and Anytime stay as they are); a date only its date.
  const label = typeOf(line) !== "date" && diff !== null && diff > 1 ? td("by", { date: when }) : when;
  const body = (
    <>
      <span className={cn("shrink-0 truncate text-body text-muted tabular-nums", dense ? "w-[84px]" : bare ? "w-[110px]" : "w-[120px]")}>{noDate ? "" : label}</span>
      <UpCircle icon={line.icon ?? UP_KIND[line.kind].icon} tone={line.kind === "explore" ? "date" : typeOf(line)} />
      <span className="min-w-0 flex-1 truncate text-body text-ink">
        {line.house ? `${line.text} · ${line.house}` : line.text}
      </span>
      {/* No capsules (CLAUDE.md "Geld an einem Ort"): a line with a target ends in one quiet chevron. */}
      {(line.href || line.onClick) && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />}
    </>
  );
  const cls = cn("flex items-center gap-3", dense ? "h-10" : bare ? "h-12" : "h-14");
  // The whole line is the target (the payment, the requests, the House): on hover a soft round fill over its full width (radius 14).
  // On the dark band: the chevron at the column's end, the light glass capsule (white 8 %) over the whole line up to it.
  const act = bare
    ? "-mx-3 w-[calc(100%+24px)] cursor-pointer rounded-full px-3 text-left transition-colors duration-150 hover:bg-(--header-pill) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
    : "-mx-2 w-[calc(100%+16px)] cursor-pointer rounded-[14px] px-2 text-left transition-colors duration-150 hover:bg-(--fill)";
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

