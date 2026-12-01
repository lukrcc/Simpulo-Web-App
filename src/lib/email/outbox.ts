"use client";

// The outbox (CLAUDE.md "E-Mail als eigener Kanal"): every email the mock provider "sends" – shown in the Dev menu under "Outbox", counted by
// Admin › Marketing › E-Mail. Mock only (dev, demo): kept in this browser (localStorage, try/catch); in production the provider sends and
// reports instead (Resend webhooks), nothing is kept here.
import { useSyncExternalStore } from "react";
import type { EmailKind, EmailTemplateId } from "@/config/email";
import type { CatalogId } from "@/config/notifications";

export interface OutboxEmail {
  id: string;
  at: string;
  /** An account id, or an email address (the waitlist) */
  to: string;
  from: string;
  kind: EmailKind;
  templateId?: EmailTemplateId;
  catalogId?: CatalogId;
  subject: string;
  text: string;
  /** The one button */
  url?: string;
  /** Lifecycle and news: the unsubscribe link (never on transactional ones) */
  unsubscribeHref?: string;
  /** A bundle (the daily one, the chat's) holds several */
  bundled?: number;
  /** A clock email's key (the House, "profile") – each goes once */
  ref?: string;
  /** A win-back email (one a week) */
  winback?: boolean;
  /** Opened (mock: by the template's rate; later the provider's webhook) */
  opened?: boolean;
}

const KEY = "simpulo:mock:outbox:v1";
const MAX = 300;
const listeners = new Set<() => void>();
let cache: OutboxEmail[] | null = null;

function load(): OutboxEmail[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "[]") as OutboxEmail[];
  } catch {
    cache = [];
  }
  return cache;
}

export function addToOutbox(email: OutboxEmail) {
  const next = [email, ...load()].slice(0, MAX);
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // full or blocked – kept for this tab
  }
  listeners.forEach((l) => l());
}

/** All sent emails, newest first (not in React's first render: the server has none). */
export function outbox(): readonly OutboxEmail[] {
  return typeof window === "undefined" ? EMPTY : load();
}

export function clearOutbox() {
  cache = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
  listeners.forEach((l) => l());
}

const EMPTY: OutboxEmail[] = [];
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function useOutbox(): readonly OutboxEmail[] {
  return useSyncExternalStore(subscribe, () => load(), () => EMPTY);
}
