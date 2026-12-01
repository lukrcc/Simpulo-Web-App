// The emails that come from a clock, not from an action (config/email.ts): finish your profile (2 days after signing up), a request not sent
// (24 h), the start check (7 days before), the stay ends (7 days before), keep the House going (4 weeks before, the host). Pure: what is due
// for one person now; lib/email/send.ts decides whether it may go (consent, one lifecycle email a day) and the outbox remembers what went.
// In the mock the browser runs it for the signed-in person (EmailBridge); later a Cloud Function, hourly, for everyone.
import { FORMER_GUEST_WEEKS, INACTIVE_DAYS, SEASON_MIN_HOUSES, SEASON_WEEKS, type EmailTemplateId } from "@/config/email";
import type { GrowthEvent } from "@/lib/growth";
import { lifestyleOf } from "@/lib/houseModel";
import { tEn } from "@/lib/i18n/translate";
import { profileProgress } from "@/lib/onboarding";
import type { JoinRequest, Payment, Stay, User, WaitlistEntry } from "@/lib/types";
import { openSpots } from "@/lib/utils";
import type { StartedRequest } from "./requestStarted";

const DAY = 86_400_000;

export interface DueEmail {
  templateId: EmailTemplateId;
  /** Once per person and this key (the House, "profile") */
  ref: string;
  values: Record<string, string>;
  /** The button's page, if not the template's */
  url?: string;
}

interface Inputs {
  me: User;
  stays: readonly Stay[];
  requests: readonly JoinRequest[];
  payments: readonly Payment[];
  started: StartedRequest | null;
  /** When the account began (its first Terms) – null: unknown */
  signedUpAt: string | null;
}

const dayStart = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const daysUntil = (date: string, now: number) => Math.ceil((dayStart(date) - now) / DAY);

export function dueEmails({ me, stays, requests, payments, started, signedUpAt }: Inputs, now: number): DueEmail[] {
  const due: DueEmail[] = [];
  const today = new Date(now).toISOString().slice(0, 10);
  const name = (s: Stay) => s.shortName ?? s.title;

  // Finish your profile: two days after signing up, while something is missing.
  if (signedUpAt && now - Date.parse(signedUpAt) >= 2 * DAY) {
    const progress = profileProgress(me, today);
    if (progress.done < progress.total) due.push({ templateId: "finishProfile", ref: "profile", values: {} });
  }

  // A request sheet closed without sending, 24 hours ago – unless a request went since.
  if (started && started.userId === me.id && now - Date.parse(started.at) >= DAY) {
    const stay = stays.find((s) => s.id === started.stayId);
    const asked = requests.some((r) => r.userId === me.id && r.stayId === started.stayId);
    if (stay && !asked) due.push({ templateId: "requestUnfinished", ref: `${stay.id}:${started.at}`, values: { house: name(stay) }, url: `/house/${stay.slug}` });
  }

  for (const stay of stays) {
    if (stay.cancelledAt || stay.status === "closed" || stay.status === "draft" || stay.status === "draft_unclaimed" || !stay.startDate || !stay.endDate) continue;
    const host = stay.hostId === me.id;
    const paid = payments.some((p) => p.stayId === stay.id && p.userId === me.id && p.status === "paid");
    const inIt = host || requests.some((r) => r.stayId === stay.id && r.userId === me.id && r.status === "accepted");
    const toStart = daysUntil(stay.startDate, now);
    const toEnd = daysUntil(stay.endDate, now);
    // The start check: 7 days before, for the host and everyone who paid.
    if ((host || paid) && toStart > 0 && toStart <= 7) due.push({ templateId: "startCheck", ref: stay.id, values: { house: name(stay) }, url: `/houses/${stay.id}?tab=plan` });
    // The stay ends in 7 days: open the next one, the crew invited.
    if (inIt && toStart <= 0 && toEnd > 0 && toEnd <= 7) due.push({ templateId: "stayEnding", ref: stay.id, values: { house: name(stay) }, url: `/create?again=${stay.id}` });
    // Keep the House going: the host, four weeks before the end (the hand-over's question, CLAUDE.md "Pass the keys").
    if (host && toEnd > 7 && toEnd <= 28) due.push({ templateId: "keepGoing", ref: stay.id, values: { house: name(stay) }, url: `/houses/${stay.id}` });
  }
  return due;
}

// ── Win-back ("Rückholen", lifecycle consent; network news its own): lib/email/send.ts keeps them to one a week and pauses after two
// unopened. Each goes once per its key.

interface WinbackInputs extends Inputs {
  events: readonly GrowthEvent[];
  /** Lived with and friends (lib/yourPeople.ts) */
  people: readonly User[];
  /** Everyone (the host's first name) */
  users: readonly User[];
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const mondayOf = (ms: number) => {
  const d = new Date(ms);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return iso(d.getTime());
};
const monthName = (ym: string) => new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
const lifestyleName = (s: Stay) => tEn(`house.model.lifestyles.${lifestyleOf(s)}.name`);
const isOpen = (s: Stay, today: string) => s.status === "published" && !s.cancelledAt && !s.takenDownAt && s.startDate > today && openSpots(s) > 0;

export function dueWinback({ me, stays, requests, events, people, users, signedUpAt }: WinbackInputs, now: number): DueEmail[] {
  const due: DueEmail[] = [];
  const today = iso(now);
  const name = (s: Stay) => s.shortName ?? s.title;
  const asked = new Set(requests.filter((r) => r.userId === me.id).map((r) => r.stayId));
  const mine = events.filter((e) => e.userId === me.id);

  // Looked, didn't ask: 3 days after viewing a House that still has room (the newest such view, within 10 days).
  const view = mine
    .filter((e) => e.name === "house_viewed" && e.houseId && now - Date.parse(e.at) >= 3 * DAY && now - Date.parse(e.at) <= 10 * DAY && !asked.has(e.houseId))
    .toSorted((a, b) => b.at.localeCompare(a.at))
    .map((e) => stays.find((s) => s.id === e.houseId))
    .find((s): s is Stay => Boolean(s && isOpen(s, today) && s.hostId !== me.id));
  if (view) due.push({ templateId: "viewedNotAsked", ref: view.id, values: { house: name(view), host: users.find((u) => u.id === view.hostId)?.name.split(" ")[0] ?? tEn("emailTemplates.hostFallback") }, url: `/house/${view.slug}` });

  for (const stay of stays) {
    if (!stay.endDate || stay.cancelledAt) continue;
    const ended = now - dayStart(stay.endDate);
    // Former guests: 4–8 weeks after moving out – Houses of the same lifestyle, in places they haven't lived.
    const guest = stay.hostId !== me.id && requests.some((r) => r.stayId === stay.id && r.userId === me.id && r.status === "accepted");
    if (guest && ended >= FORMER_GUEST_WEEKS.from * 7 * DAY && ended <= FORMER_GUEST_WEEKS.to * 7 * DAY) {
      const lived = new Set(stays.filter((s) => s.endDate < today && (s.hostId === me.id || requests.some((r) => r.stayId === s.id && r.userId === me.id && r.status === "accepted"))).map((s) => s.city));
      const fits = stays.some((s) => isOpen(s, today) && lifestyleOf(s) === lifestyleOf(stay) && !lived.has(s.city));
      if (fits) due.push({ templateId: "formerGuests", ref: stay.id, values: { house: name(stay), lifestyle: lifestyleName(stay) }, url: `/explore?life=${lifestyleOf(stay)}` });
    }
    // Former hosts: the round ended, 14 days and no new House – with how fast the last one filled.
    if (stay.hostId === me.id && ended >= 14 * DAY && ended <= 60 * DAY && !stays.some((s) => s.hostId === me.id && s.id !== stay.id && s.createdAt > stay.endDate)) {
      const filled = Math.max(1, Math.round((Date.parse(stay.allPaidAt ?? stay.startDate) - Date.parse(stay.createdAt)) / DAY));
      due.push({ templateId: "formerHosts", ref: stay.id, values: { days: String(filled) }, url: `/create?again=${stay.id}` });
    }
  }

  // Network news: your people opened Houses this week – one email for the week.
  const peopleIds = new Set(people.map((p) => p.id));
  const opened = stays.filter((s) => peopleIds.has(s.hostId) && isOpen(s, today) && now - Date.parse(s.createdAt) <= 7 * DAY);
  if (opened.length) {
    const names = [...new Set(opened.map((s) => people.find((p) => p.id === s.hostId)!.name.split(" ")[0]))];
    due.push({ templateId: "networkNews", ref: mondayOf(now), values: { count: String(opened.length), names: new Intl.ListFormat("en", { type: "conjunction" }).format(names) } });
  }

  // Season: a place with many Houses starting in a month 6–8 weeks away (the biggest one).
  const counts = new Map<string, { place: string; month: string; n: number }>();
  for (const s of stays) {
    if (!isOpen(s, today) || !s.city) continue;
    const begins = Date.parse(`${s.startDate.slice(0, 7)}-01T00:00:00Z`) - now;
    if (begins < SEASON_WEEKS.from * 7 * DAY || begins > SEASON_WEEKS.to * 7 * DAY) continue;
    const key = `${s.city}:${s.startDate.slice(0, 7)}`;
    counts.set(key, { place: s.city, month: s.startDate.slice(0, 7), n: (counts.get(key)?.n ?? 0) + 1 });
  }
  const season = [...counts.entries()].filter(([, c]) => c.n >= SEASON_MIN_HOUSES).toSorted((a, b) => b[1].n - a[1].n)[0];
  if (season) due.push({ templateId: "season", ref: season[0], values: { place: season[1].place, month: monthName(season[1].month) }, url: `/explore?month=${season[1].month}` });

  // Inactive for 90 days (nothing tracked for them since): once ever. Without anything tracked at all, unknown – nothing.
  const last = mine.map((e) => e.at).toSorted().at(-1);
  if (last && signedUpAt && now - Date.parse(last) >= INACTIVE_DAYS * DAY && now - Date.parse(signedUpAt) >= INACTIVE_DAYS * DAY) due.push({ templateId: "inactive90", ref: "inactive", values: {} });

  return due;
}

/** The waitlist without an account, 14 days after the launch: one email each. */
export function dueWaitlistWinback(entries: readonly WaitlistEntry[], users: readonly User[], launchDate: string, now: number): { to: string; token?: string }[] {
  if (now - dayStart(launchDate) < 14 * DAY) return [];
  const withAccount = new Set(users.map((u) => u.email?.toLowerCase()).filter(Boolean));
  return entries.filter((e) => e.confirmedAt !== null && !e.unsubscribedAt && !e.userId && !withAccount.has(e.email.toLowerCase())).map((e) => ({ to: e.email, token: e.token }));
}
