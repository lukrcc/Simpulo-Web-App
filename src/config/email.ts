// Email as its own channel (CLAUDE.md "E-Mail als eigener Kanal"): the templates, their kind, the rules on how often. The words of each
// template are in en.ts (emailTemplates.<id>), the admin's trigger lines in admin.de.ts (admin.marketing.email.triggers.<id>).
// Sending: lib/email (a provider behind one interface – the mock's outbox today, Resend later); every email of lib/notify goes through it.
import type { CatalogId } from "@/config/notifications";

/**
 * transactional – always (money, requests, the start check, the crew's messages); no unsubscribe link.
 * lifecycle – on by default, switchable in Settings; at most LIFECYCLE_PER_DAY a day.
 * news – only after an opt-in (Settings, the waitlist's "Send me updates"); at most once in NEWS_EVERY_DAYS per place.
 * launch – the one email to the waitlist when Houses go live, sent once from Admin › Marketing › E-Mail.
 */
export type EmailKind = "transactional" | "lifecycle" | "news" | "launch";

/** Who an email says it's from (the address comes with the provider, never in the code). */
export const EMAIL_FROM_NAME = "Lukas from Simpulo";

/** The provider: "mock" (the Dev menu's outbox) in dev and demo, "resend" once the backend sends – lib/email/provider.ts. */
export type EmailProviderId = "mock" | "resend";

/** At most this many lifecycle emails a person a day (Regel „Keine Mail ohne Anlass“). */
export const LIFECYCLE_PER_DAY = 1;
/** Win-back ("Rückholen"): at most one a week a person. */
export const WINBACK_EVERY_DAYS = 7;
/** After this many unopened emails in a row (lifecycle, win-back, news), a pause for that person … */
export const UNOPENED_LIMIT = 2;
/** … of this many days (transactional ones still go). */
export const UNOPENED_PAUSE_DAYS = 60;
/** "Returned": a request or a new House within this many days after a win-back email (Admin › Marketing › E-Mail › Rückholen). */
export const RETURN_WINDOW_DAYS = 14;
/** New messages: collected, at most one email in this many hours (and only while still unread). */
export const MESSAGES_EVERY_HOURS = 3;
/** "New Houses in {place}": at most once in this many days a person. */
export const NEWS_EVERY_DAYS = 30;

export interface EmailTemplate {
  id: string;
  kind: EmailKind;
  /** The notification(s) of the catalogue this template sends (config/notifications.ts) – none: sent by its own clock (lib/email/schedule.ts) */
  catalog?: readonly CatalogId[];
  /** Days relative to its moment (finish your profile: 2 days after signing up; the start check: 7 days before) – shown in the admin */
  offsetDays?: number;
  /** Hours (an unfinished request: 24 h) */
  offsetHours?: number;
  /** The button's page */
  path: string;
  /** A win-back email (CLAUDE.md "E-Mail als eigener Kanal" › Rückholen): lifecycle, at most one a week */
  winback?: true;
  /** Its own consent instead of the kind's (network news: "Your people") */
  consent?: "people";
}

export const EMAIL_TEMPLATES = [
  // ── Transactional ──
  { id: "requestReceived", kind: "transactional", catalog: ["requestReceived"], path: "/your-houses" },
  { id: "acceptedPay", kind: "transactional", catalog: ["requestAccepted", "paymentDue"], offsetHours: 48, path: "/your-houses" },
  { id: "paymentConfirmed", kind: "transactional", catalog: ["paid"], path: "/your-houses" },
  { id: "startCheck", kind: "transactional", offsetDays: -7, path: "/your-houses" },
  { id: "newMessages", kind: "transactional", catalog: ["chatMessage"], offsetHours: MESSAGES_EVERY_HOURS, path: "/messages" },
  // ── Lifecycle ──
  { id: "welcome", kind: "lifecycle", catalog: ["welcome"], path: "/explore" },
  { id: "finishProfile", kind: "lifecycle", offsetDays: 2, path: "/settings/profile" },
  { id: "requestUnfinished", kind: "lifecycle", offsetHours: 24, path: "/explore" },
  { id: "stayEnding", kind: "lifecycle", offsetDays: -7, path: "/create" },
  { id: "keepGoing", kind: "lifecycle", offsetDays: -28, path: "/your-houses" },
  // ── Win-back (lifecycle consent; network news its own "Your people") ──
  { id: "viewedNotAsked", kind: "lifecycle", winback: true, offsetDays: 3, path: "/explore" },
  { id: "waitlistNoAccount", kind: "lifecycle", winback: true, offsetDays: 14, path: "/explore" },
  { id: "formerGuests", kind: "lifecycle", winback: true, offsetDays: 28, path: "/explore" },
  { id: "formerHosts", kind: "lifecycle", winback: true, offsetDays: 14, path: "/create" },
  { id: "networkNews", kind: "lifecycle", winback: true, consent: "people", offsetDays: 7, path: "/people" },
  { id: "season", kind: "lifecycle", winback: true, offsetDays: -42, path: "/explore" },
  { id: "inactive90", kind: "lifecycle", winback: true, offsetDays: 90, path: "/explore" },
  // ── News ──
  { id: "newHouses", kind: "news", catalog: ["newHouse"], offsetDays: NEWS_EVERY_DAYS, path: "/explore" },
  // ── Launch ──
  { id: "housesLive", kind: "launch", catalog: ["waitlistOpen"], path: "/explore" },
] as const satisfies readonly EmailTemplate[];

export type EmailTemplateId = (typeof EMAIL_TEMPLATES)[number]["id"];
export const EMAIL_TEMPLATE_IDS = EMAIL_TEMPLATES.map((t) => t.id) as EmailTemplateId[];
export const templateOf = (id: EmailTemplateId): EmailTemplate => EMAIL_TEMPLATES.find((t) => t.id === id)!;
/** The template a catalogue email goes out as (none: it keeps the catalogue's own words, e.g. the waitlist's confirmation) */
export const templateOfCatalog = (id: CatalogId): EmailTemplateId | undefined => EMAIL_TEMPLATES.find((t) => (t as EmailTemplate).catalog?.includes(id))?.id;

/** A person's email consents: transactional always; lifecycle on by default; news only after an opt-in. */
export interface EmailConsent {
  lifecycle: boolean;
  news: boolean;
  /** Network news ("Ana opened a House") – on by default, its own switch */
  people?: boolean;
  /** When news was switched on (the opt-in) */
  newsAt?: string;
}
export const DEFAULT_EMAIL_CONSENT: EmailConsent = { lifecycle: true, news: false, people: true };

/**
 * Mock rates per template (Admin › Marketing › E-Mail): opened and clicked shares, fixed per template until the provider reports them
 * (Resend webhooks: email.opened, email.clicked). Not measured – the admin says so.
 */
export const MOCK_RATES: Record<EmailTemplateId, { open: number; click: number }> = {
  requestReceived: { open: 0.82, click: 0.61 },
  acceptedPay: { open: 0.88, click: 0.67 },
  paymentConfirmed: { open: 0.74, click: 0.22 },
  startCheck: { open: 0.79, click: 0.41 },
  newMessages: { open: 0.63, click: 0.48 },
  welcome: { open: 0.58, click: 0.24 },
  finishProfile: { open: 0.46, click: 0.19 },
  requestUnfinished: { open: 0.41, click: 0.16 },
  stayEnding: { open: 0.52, click: 0.21 },
  keepGoing: { open: 0.69, click: 0.33 },
  newHouses: { open: 0.37, click: 0.12 },
  viewedNotAsked: { open: 0.44, click: 0.18 },
  waitlistNoAccount: { open: 0.39, click: 0.15 },
  formerGuests: { open: 0.47, click: 0.17 },
  formerHosts: { open: 0.58, click: 0.26 },
  networkNews: { open: 0.61, click: 0.29 },
  season: { open: 0.36, click: 0.11 },
  inactive90: { open: 0.28, click: 0.08 },
  housesLive: { open: 0.55, click: 0.27 },
};

/** Mock: sends a day per template before this browser's outbox (Admin › Marketing › E-Mail counts these plus the outbox). Dev and demo only. */
export const MOCK_DAILY_SENDS: Record<EmailTemplateId, number> = {
  requestReceived: 9,
  acceptedPay: 6,
  paymentConfirmed: 4,
  startCheck: 2,
  newMessages: 21,
  welcome: 7,
  finishProfile: 3,
  requestUnfinished: 2,
  stayEnding: 1,
  keepGoing: 0.4,
  newHouses: 5,
  viewedNotAsked: 6,
  waitlistNoAccount: 0,
  formerGuests: 2,
  formerHosts: 0.5,
  networkNews: 3,
  season: 2,
  inactive90: 1,
  housesLive: 0,
};

/** Mock: share of a win-back email's recipients who came back (a request or a new House within RETURN_WINDOW_DAYS). Until measured. */
export const MOCK_RETURN_RATES: Partial<Record<EmailTemplateId, number>> = {
  viewedNotAsked: 0.09,
  waitlistNoAccount: 0.12,
  formerGuests: 0.07,
  formerHosts: 0.14,
  networkNews: 0.11,
  season: 0.05,
  inactive90: 0.03,
};
export type WinbackId = "viewedNotAsked" | "waitlistNoAccount" | "formerGuests" | "formerHosts" | "networkNews" | "season" | "inactive90";
export const WINBACK_IDS = EMAIL_TEMPLATES.filter((t) => (t as EmailTemplate).winback).map((t) => t.id) as WinbackId[];

/** Season (win-back): a place with at least this many Houses starting in one month … */
export const SEASON_MIN_HOUSES = 3;
/** … gets its email this many weeks before that month begins (from–to). */
export const SEASON_WEEKS = { from: 6, to: 8 } as const;
/** Former guests: this many weeks after moving out (from–to). */
export const FORMER_GUEST_WEEKS = { from: 4, to: 8 } as const;
/** Inactive: this many days without anything done – once ever. */
export const INACTIVE_DAYS = 90;
