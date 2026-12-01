"use client";

// The checkout's calls (CLAUDE.md "Bezahlen im Stripe-Testmodus"): Stripe in TEST MODE when both test keys are set (the publishable one here,
// the secret one on the server – /api/pay/status says), else the mock with the same screens. No key ever reaches a log or the page.
import { useEffect, useState } from "react";
import { NON_REUSABLE_METHODS, TEST_CARDS } from "@/config/checkout";
import { payments } from "./index";

export type CheckoutMode = "stripe" | "mock";

/** The publishable key – only a test key (pk_test_…). */
export function publishableKey(): string | null {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
  return key.startsWith("pk_test_") ? key : null;
}

let modePromise: Promise<CheckoutMode> | null = null;
export function checkoutMode(): Promise<CheckoutMode> {
  if (!publishableKey()) return Promise.resolve("mock");
  modePromise ??= fetch("/api/pay/status")
    .then((r) => (r.ok ? r.json() : { stripe: false }))
    .then((d: { stripe: boolean }) => (d.stripe ? "stripe" : "mock"))
    .catch(() => "mock" as const);
  return modePromise;
}

/** null while it's being found out. */
export function useCheckoutMode(): CheckoutMode | null {
  const [mode, setMode] = useState<CheckoutMode | null>(null);
  useEffect(() => {
    let live = true;
    void checkoutMode().then((m) => live && setMode(m));
    return () => {
      live = false;
    };
  }, []);
  return mode;
}

const post = async <T,>(url: string, body: unknown): Promise<T> => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json()) as T;
};
const wait = (ms = 700 + Math.round(Math.random() * 600)) => new Promise((resolve) => setTimeout(resolve, ms));
const mockId = (prefix: string) => `${prefix}_mock_${Math.random().toString(36).slice(2, 12)}`;
const digits = (s: string) => s.replace(/\s/g, "");
const cardOf = (number: string) => TEST_CARDS.find((c) => digits(c.number) === digits(number));

export const isReusable = (kind: string) => !(NON_REUSABLE_METHODS as readonly string[]).includes(kind);

// ── Stripe: the intent for the Payment Element ──
export interface StripeIntent {
  clientSecret: string;
  intentId: string;
  customerId: string;
  amount: number;
}
export async function createIntent(input: { stayId: string; userId: string; amount: number; currency: string; kind: "deposit" | "rest"; email?: string; metadata: Record<string, string> }): Promise<StripeIntent | { error: string }> {
  try {
    const r = await post<StripeIntent & { error?: string }>("/api/pay/intent", input);
    return r.error ? { error: r.error } : r;
  } catch {
    return { error: "network" };
  }
}

export interface IntentInfo {
  status: string;
  amount: number;
  customerId: string | null;
  methodId: string | null;
  method: { kind: string; brand?: string; last4?: string };
  reusable: boolean;
}
export async function readIntent(id: string): Promise<IntentInfo | null> {
  try {
    const r = await fetch(`/api/pay/intent?id=${encodeURIComponent(id)}`);
    return r.ok ? ((await r.json()) as IntentInfo) : null;
  } catch {
    return null;
  }
}

// ── The mock: Stripe's test numbers behave as on Stripe ──
export type MockMethod = { kind: "card"; number: string } | { kind: "apple_pay" } | { kind: "google_pay" } | { kind: "sepa_debit"; iban: string } | { kind: "klarna" };
export type MockResult = { status: "succeeded"; intentId: string; method: { kind: string; brand?: string; last4?: string }; reusable: boolean; failsLater: boolean } | { status: "declined"; code: string };

export async function mockConfirm(method: MockMethod): Promise<MockResult> {
  await wait();
  const intentId = mockId("pi");
  if (method.kind === "card") {
    const card = cardOf(method.number);
    if (!card || card.id === "declined") return { status: "declined", code: "card_declined" };
    if (card.id === "insufficient") return { status: "declined", code: "insufficient_funds" };
    return { status: "succeeded", intentId, method: { kind: "card", brand: "Visa", last4: digits(method.number).slice(-4) }, reusable: true, failsLater: card.id === "failsLater" };
  }
  if (method.kind === "sepa_debit") return { status: "succeeded", intentId, method: { kind: "sepa_debit", brand: "SEPA", last4: digits(method.iban).slice(-4) }, reusable: true, failsLater: false };
  if (method.kind === "klarna") return { status: "succeeded", intentId, method: { kind: "klarna", brand: "Klarna" }, reusable: false, failsLater: false };
  return { status: "succeeded", intentId, method: { kind: method.kind, brand: method.kind === "apple_pay" ? "Apple Pay" : "Google Pay", last4: "4242" }, reusable: true, failsLater: false };
}

// ── The start check's rest, off-session ──
export async function chargeRest(input: { mode: CheckoutMode; customerId?: string; methodId?: string; amount: number; currency: string; failsLater?: boolean; reusable: boolean; metadata: Record<string, string> }): Promise<{ status: "paid" | "failed" | "link"; intentId?: string; code?: string }> {
  if (!input.reusable) return { status: "link" };
  if (input.mode === "mock") {
    await wait(500);
    return input.failsLater ? { status: "failed", code: "card_declined" } : { status: "paid", intentId: mockId("pi") };
  }
  try {
    const r = await post<{ status: "paid" | "failed"; intentId?: string; error?: string }>("/api/pay/rest", input);
    return { status: r.status === "paid" ? "paid" : "failed", intentId: r.intentId ?? undefined, code: r.error };
  } catch {
    return { status: "failed", code: "network" };
  }
}

// ── Refunds ──
export async function refundPayment(input: { mode: CheckoutMode; intentId: string; amount: number; currency: string; rule: string }): Promise<{ id: string } | { error: string }> {
  if (input.mode === "mock" || !input.intentId.startsWith("pi_") || input.intentId.includes("_mock_")) {
    await wait(400);
    return { id: mockId("re") };
  }
  try {
    const r = await post<{ id?: string; error?: string }>("/api/pay/refund", input);
    return r.id ? { id: r.id } : { error: r.error ?? "refund_failed" };
  } catch {
    return { error: "network" };
  }
}

// ── Host payouts: Connect Express (test mode) or the mock's onboarding ──
const ACCOUNTS_KEY = "simpulo:stripe-test:accounts";
function readAccounts(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
export const connectAccountOf = (userId: string): string | null => readAccounts()[userId] ?? null;

export async function connectOnboarding(input: { mode: CheckoutMode; userId: string; returnUrl: string; email?: string }): Promise<{ url: string } | { error: string }> {
  if (input.mode === "mock") {
    await payments.createPayoutAccount(input.userId);
    return { url: await payments.getOnboardingLink(input.userId, input.returnUrl) };
  }
  try {
    const r = await post<{ accountId?: string; url?: string; error?: string }>("/api/connect/account", { ...input, accountId: connectAccountOf(input.userId) });
    if (!r.accountId || !r.url) return { error: r.error ?? "connect_failed" };
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify({ ...readAccounts(), [input.userId]: r.accountId }));
    } catch {
      // not kept – the next onboarding makes a new test account
    }
    return { url: r.url };
  } catch {
    return { error: "network" };
  }
}

export async function connectStatus(mode: CheckoutMode, userId: string): Promise<{ status: string; last4?: string }> {
  if (mode === "mock") return payments.getPayoutAccountStatus(userId);
  const id = connectAccountOf(userId);
  if (!id) return { status: "none" };
  try {
    const r = await fetch(`/api/connect/account?id=${encodeURIComponent(id)}`);
    return r.ok ? ((await r.json()) as { status: string; last4?: string }) : { status: "none" };
  } catch {
    return { status: "none" };
  }
}

export async function transferToHost(input: { mode: CheckoutMode; hostId: string; intentId: string; amount: number; currency: string; metadata: Record<string, string> }): Promise<{ id: string } | { error: string }> {
  if (input.mode === "mock" || input.intentId.includes("_mock_")) {
    await wait(400);
    return { id: mockId("tr") };
  }
  const accountId = connectAccountOf(input.hostId);
  if (!accountId) return { error: "no_account" };
  try {
    const r = await post<{ id?: string; error?: string }>("/api/connect/transfer", { accountId, intentId: input.intentId, amount: input.amount, currency: input.currency, metadata: input.metadata });
    return r.id ? { id: r.id } : { error: r.error ?? "transfer_failed" };
  } catch {
    return { error: "network" };
  }
}
