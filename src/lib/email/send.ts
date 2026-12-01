// Sending an email (CLAUDE.md "E-Mail als eigener Kanal"): every email goes through sendEmailNow – it checks the template is on (Admin ›
// Marketing › E-Mail), the person's consent for lifecycle and news, and how often (one lifecycle email a day, new messages at most every
// 3 h, news once a month), then hands it to the provider. The app tells it who consents and what's switched off (EmailBridge registers
// that); without it everything transactional still goes, nothing optional does.
import { tEn } from "@/lib/i18n/translate";
import { EMAIL_FROM_NAME, LIFECYCLE_PER_DAY, MESSAGES_EVERY_HOURS, MOCK_RATES, NEWS_EVERY_DAYS, UNOPENED_LIMIT, UNOPENED_PAUSE_DAYS, WINBACK_EVERY_DAYS, templateOf, type EmailKind, type EmailTemplateId } from "@/config/email";
import type { CatalogId } from "@/config/notifications";
import { outbox, type OutboxEmail } from "./outbox";
import { emailProvider } from "./provider";

export interface EmailContext {
  /** null: no say (an address without an account and not on the waitlist) – optional emails then don't go */
  consents(to: string): { lifecycle: boolean; news: boolean; people?: boolean } | null;
  /** Admin › Marketing › E-Mail: a template switched off sends nothing */
  isActive(id: EmailTemplateId): boolean;
}
let context: EmailContext | null = null;
export function setEmailContext(next: EmailContext | null) {
  context = next;
}

const HOUR = 3_600_000;
const sameDay = (a: string, b: Date) => a.slice(0, 10) === b.toISOString().slice(0, 10);

/** Why an email doesn't go – null: it may. Pure apart from the outbox read (the mock's memory of what went). */
export function blockedReason(to: string, kind: EmailKind, templateId: EmailTemplateId | undefined, now: Date, sent: readonly OutboxEmail[] = outbox(), ref?: string, subject?: string): string | null {
  // The same email to the same person within a day is no reason to send it again (the mock replays its events on every load).
  if (subject && sent.some((e) => e.to === to && e.subject === subject && Math.abs(now.getTime() - Date.parse(e.at)) < 24 * HOUR)) return "duplicate";
  if (templateId && context && !context.isActive(templateId)) return "off";
  if (ref && sent.some((e) => e.to === to && e.templateId === templateId && e.ref === ref)) return "once";
  const template = templateId ? templateOf(templateId) : undefined;
  if (kind === "lifecycle" || kind === "news" || kind === "launch") {
    const consents = context?.consents(to) ?? null;
    if (!consents) return "noConsent";
    if (template?.consent === "people") {
      if (consents.people === false) return "noConsent";
    } else if (kind === "lifecycle" && !consents.lifecycle) return "noConsent";
    if ((kind === "news" || kind === "launch") && !consents.news) return "noConsent";
  }
  const mine = sent.filter((e) => e.to === to);
  const ago = (e: OutboxEmail) => now.getTime() - Date.parse(e.at);
  if (kind === "lifecycle" && mine.filter((e) => e.kind === "lifecycle" && sameDay(e.at, now)).length >= LIFECYCLE_PER_DAY) return "perDay";
  // Win-back: at most one a week.
  if (template?.winback && mine.some((e) => e.winback && ago(e) < WINBACK_EVERY_DAYS * 24 * HOUR)) return "throttled";
  // Two optional emails in a row unopened: a pause for this person (transactional ones still go).
  if (kind !== "transactional") {
    const optional = mine.filter((e) => e.kind !== "transactional");
    const last = optional.slice(0, UNOPENED_LIMIT);
    if (last.length === UNOPENED_LIMIT && last.every((e) => e.opened === false) && ago(last[0]) < UNOPENED_PAUSE_DAYS * 24 * HOUR) return "paused";
  }
  if (templateId === "newMessages" && mine.some((e) => e.templateId === "newMessages" && ago(e) < MESSAGES_EVERY_HOURS * HOUR)) return "throttled";
  if (kind === "news" && mine.some((e) => e.kind === "news" && ago(e) < NEWS_EVERY_DAYS * 24 * HOUR)) return "throttled";
  if (kind === "launch" && mine.some((e) => e.kind === "launch")) return "once";
  return null;
}

/** Lifecycle and news carry the unsubscribe link (an account: Settings; the waitlist: its own link). */
export function unsubscribeLinkOf(kind: EmailKind, to: string, templateId?: EmailTemplateId): string | undefined {
  if (kind === "transactional") return undefined;
  const which = templateId && templateOf(templateId).consent === "people" ? "people" : kind === "lifecycle" ? "lifecycle" : "news";
  return to.includes("@") ? undefined : `/unsubscribe?kind=${which}`;
}

export interface SendInput {
  to: string;
  kind: EmailKind;
  templateId?: EmailTemplateId;
  catalogId?: CatalogId;
  subject: string;
  text: string;
  url?: string;
  /** The waitlist's own unsubscribe link (its token) */
  unsubscribeHref?: string;
  bundled?: number;
  ref?: string;
}

/** Hand one email to the provider – unless a rule says no. Returns whether it went. */
export function sendEmailNow(input: SendInput, now = new Date()): boolean {
  if (blockedReason(input.to, input.kind, input.templateId, now, outbox(), input.ref, input.subject)) return false;
  // Every button carries ?src=email (Admin › Marketing › Motoren counts guests and hosts from email clicks).
  const url = input.url && !input.url.includes("src=") ? `${input.url}${input.url.includes("?") ? "&" : "?"}src=email` : input.url;
  const id = `mail-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
  const template = input.templateId ? templateOf(input.templateId) : undefined;
  emailProvider.send({
    id,
    ...(template?.winback && { winback: true }),
    // Mock: opened or not by the template's mock rate (the provider reports it later); drives the unopened pause.
    ...(input.templateId && input.kind !== "transactional" && { opened: mockOpened(id, MOCK_RATES[input.templateId].open) }),
    at: now.toISOString(),
    from: EMAIL_FROM_NAME,
    ...input,
    url,
    unsubscribeHref: input.unsubscribeHref ?? unsubscribeLinkOf(input.kind, input.to, input.templateId),
  });
  return true;
}

/** A template with its own words (en.ts emailTemplates.<id>) – the clock's emails and the launch email. */
export function sendTemplate(to: string, templateId: EmailTemplateId, values: Record<string, string | number> = {}, extra: Partial<SendInput> = {}, now = new Date()): boolean {
  const template = templateOf(templateId);
  return sendEmailNow(
    {
      to,
      kind: template.kind,
      templateId,
      subject: tEn(`emailTemplates.${templateId}.subject`, values),
      text: tEn(`emailTemplates.${templateId}.text`, values),
      url: template.path,
      ...extra,
    },
    now,
  );
}

/** Mock: whether an email was opened – stable per email id, at the template's rate. */
function mockOpened(id: string, rate: number): boolean {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000 < rate;
}
