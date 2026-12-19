"use client";

import { setCoverReview } from "@/lib/covers/getHouseCover";
import { mockPlaceSources } from "../placeSources";
import { AUDIENCE_OF_TYPE, chainIndex, onboardingOf, type AcquisitionOnboarding, type AcquisitionType, type QuickHouseAnswers } from "@/lib/acquisition";
import { trackingLinkOf } from "@/lib/contentPlan";
import { hostCardPiece } from "@/lib/contentPlan";
import type { ChannelAccount } from "@/config/channels";
import { channelAccountsOf } from "@/lib/channels";

// The admin collections in the browser: the waitlist, the host applications and the admin log. They start from the data adapter
// (getAdminData – the mock now, Firestore later) and this browser keeps its changes (localStorage, try/catch; "Reset mock data" clears it).
// The waitlist and the host application write here (addWaitlistEntry, addHostApplication); admin actions only through lib/admin/actions.ts,
// which also writes the log.
import type { AcquisitionContact } from "@/lib/acquisition";
import type { PlatformPhase } from "@/lib/types";
import type { HouseAction } from "@/lib/houseHelp";
import { useSyncExternalStore } from "react";
import { mockPrelaunchBoard } from "@/lib/data/prelaunchBoard";
import { mockOwnerLeads, type OwnerLead } from "@/lib/data/ownerLeads";
import { getAdminData, type AdminData, type LaunchEvent, type LaunchExpense, type StairEdit, type OwnStay, type ContentPiece, type ContentPost, type CostEntry, type MarketingContact, type MarketingPartner, type TaxQuestion } from "@/lib/data";
import type { AdminAction, AdminLogEntry, ApplicationStatus, HostApplication, SupportTicket, WaitlistEntry, Withdrawal } from "@/lib/types";

/** Under the mock prefix, so "Reset mock data" (lib/store.tsx resetMockData) clears it too. */
const ADMIN_KEY = "simpulo:mock:admin:v1";

const seed: AdminData = getAdminData();
let current: AdminData | null = null;
const listeners = new Set<() => void>();

function read(): AdminData {
  if (current) return current;
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_KEY) ?? "null") as Partial<AdminData> | null;
    current = saved
      ? {
          waitlist: saved.waitlist ?? seed.waitlist,
          // Saved before followers were counted: they come from the seed.
          applications: (saved.applications ?? seed.applications).map((a) => ({ ...a, audienceSize: a.audienceSize ?? seed.applications.find((s) => s.id === a.id)?.audienceSize ?? 0 })), log: saved.log ?? seed.log, tickets: saved.tickets ? [...seed.tickets.filter((t) => t.inquiry && !saved.tickets!.some((x) => x.id === t.id)), ...saved.tickets] : seed.tickets, withdrawals: saved.withdrawals ?? seed.withdrawals, taskStates: saved.taskStates ?? seed.taskStates, receipts: saved.receipts ?? seed.receipts, taxQuestions: saved.taxQuestions ?? seed.taxQuestions, fundingDocs: saved.fundingDocs ?? seed.fundingDocs, backlog: saved.backlog ?? seed.backlog, location: saved.location ?? seed.location, marketingContacts: saved.marketingContacts ?? seed.marketingContacts, marketingSteps: saved.marketingSteps ?? seed.marketingSteps, marketingClips: saved.marketingClips ?? seed.marketingClips, marketingPartners: saved.marketingPartners ?? seed.marketingPartners, houseDone: saved.houseDone ?? seed.houseDone, contentHouses: saved.contentHouses ?? seed.contentHouses, hostTax: saved.hostTax ?? seed.hostTax, launchChecks: saved.launchChecks ?? seed.launchChecks, labStates: saved.labStates ?? seed.labStates, audiences: saved.audiences ?? seed.audiences, hostTypes: saved.hostTypes ?? seed.hostTypes, roomFactors: saved.roomFactors ?? seed.roomFactors, principles: saved.principles ?? seed.principles, paymentFlow: saved.paymentFlow ?? seed.paymentFlow, paymentFlowChecks: saved.paymentFlowChecks ?? seed.paymentFlowChecks, coverReview: saved.coverReview ?? seed.coverReview, depositPercent: saved.depositPercent ?? seed.depositPercent, acquisitionContacts: (saved.acquisitionContacts ?? seed.acquisitionContacts)?.map((c) => (c.audience ? c : { ...c, audience: AUDIENCE_OF_TYPE[(c as unknown as { type?: AcquisitionType }).type ?? "nomad"] ?? "fullTimeNomads" })), acquisitionTemplates: saved.acquisitionTemplates ?? seed.acquisitionTemplates, acquisitionDms: saved.acquisitionDms ?? seed.acquisitionDms, safetySubtypes: saved.safetySubtypes ?? seed.safetySubtypes, houseActions: saved.houseActions ?? seed.houseActions, nudged: saved.nudged ?? seed.nudged, roadmapTodos: saved.roadmapTodos ?? seed.roadmapTodos, roadmapReached: saved.roadmapReached ?? seed.roadmapReached, costEntries: saved.costEntries ?? seed.costEntries, launchTasks: saved.launchTasks ?? seed.launchTasks, launchCustomTasks: saved.launchCustomTasks ?? seed.launchCustomTasks, contentPosts: saved.contentPosts ?? seed.contentPosts, contentSprints: saved.contentSprints ?? seed.contentSprints, contentPieces: saved.contentPieces?.some((p) => p.series) ? saved.contentPieces : seed.contentPieces, postDrafts: saved.postDrafts ?? seed.postDrafts, channelAccounts: saved.channelAccounts ?? seed.channelAccounts, launchPhases: saved.launchPhases ?? seed.launchPhases, machineCondition: saved.machineCondition ?? seed.machineCondition, launchTargets: saved.launchTargets ?? seed.launchTargets, platformSignal: saved.platformSignal ?? seed.platformSignal, stairs: saved.stairs ?? seed.stairs, pyramid: saved.pyramid ?? seed.pyramid, imageLibrary: saved.imageLibrary ?? seed.imageLibrary, releases: saved.releases ?? seed.releases, emailTemplates: saved.emailTemplates ?? seed.emailTemplates, launchMailSentAt: saved.launchMailSentAt ?? seed.launchMailSentAt, motors: saved.motors ?? seed.motors, ownStays: saved.ownStays ?? seed.ownStays, launchEvents: saved.launchEvents ?? seed.launchEvents, launchExpenses: saved.launchExpenses ?? seed.launchExpenses, launchBudget: saved.launchBudget ?? seed.launchBudget, profileChecks: saved.profileChecks ?? seed.profileChecks, /* the 3 × 3 grid with content steps (Admin › Launch) replaced the 12 posts of the first content plan */ ugcCreators: saved.ugcCreators ?? seed.ugcCreators, brollStock: saved.brollStock ?? seed.brollStock, places: saved.places ?? seed.places, prelaunchBoard: saved.prelaunchBoard ?? seed.prelaunchBoard, ownerLeads: saved.ownerLeads ?? seed.ownerLeads, ownerTemplates: saved.ownerTemplates ?? seed.ownerTemplates }
      : seed;
  } catch {
    current = seed;
  }
  return current;
}

function write(next: AdminData) {
  current = next;
  try {
    localStorage.setItem(ADMIN_KEY, JSON.stringify(next));
  } catch {
    // not saved – it holds for this visit
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The admin collections; on the server and while hydrating the adapter's seed (never localStorage in the first render). */
export function useAdminData(): AdminData {
  return useSyncExternalStore(subscribe, read, () => seed);
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const sameEmail = (a?: string, b?: string) => Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());

/**
 * "Join the waitlist" – the one way in. One entry per email: signing up again updates the wishes (and, if they had unsubscribed, starts the
 * double opt-in again). New entries wait for the confirmation click (confirmedAt null).
 */
export function addWaitlistEntry(entry: Omit<WaitlistEntry, "id" | "createdAt" | "confirmedAt" | "token">): WaitlistEntry {
  const data = read();
  const existing = data.waitlist.find((e) => sameEmail(e.email, entry.email));
  if (existing) {
    const again = Boolean(existing.unsubscribedAt);
    const next: WaitlistEntry = { ...existing, ...entry, interests: entry.interests.length ? entry.interests : existing.interests, where: entry.where ?? existing.where, when: entry.when ?? existing.when, token: existing.token ?? newId("wlt"), ...(again && { unsubscribedAt: undefined, confirmedAt: null }) };
    write({ ...data, waitlist: data.waitlist.map((e) => (e.id === existing.id ? next : e)) });
    return next;
  }
  const added: WaitlistEntry = { ...entry, id: newId("wl"), createdAt: new Date().toISOString(), confirmedAt: null, token: newId("wlt") };
  write({ ...data, waitlist: [...data.waitlist, added] });
  return added;
}

/** The confirmation link (double opt-in): the entry with this token is confirmed. Returns it (null: no such link). */
export function confirmWaitlist(token: string): WaitlistEntry | null {
  const data = read();
  const entry = data.waitlist.find((e) => e.token === token);
  if (!entry) return null;
  if (entry.confirmedAt || entry.unsubscribedAt) return entry;
  const next = { ...entry, confirmedAt: new Date().toISOString() };
  write({ ...data, waitlist: data.waitlist.map((e) => (e.id === entry.id ? next : e)) });
  return next;
}

/** The unsubscribe link (in every waitlist email): no more emails, not counted. Returns it (null: no such link). */
export function unsubscribeWaitlist(token: string): WaitlistEntry | null {
  const data = read();
  const entry = data.waitlist.find((e) => e.token === token);
  if (!entry) return null;
  if (entry.unsubscribedAt) return entry;
  const next = { ...entry, unsubscribedAt: new Date().toISOString() };
  write({ ...data, waitlist: data.waitlist.map((e) => (e.id === entry.id ? next : e)) });
  return next;
}

/** A waitlist entry by its link token (the confirm and unsubscribe pages). */
export function waitlistByToken(token: string): WaitlistEntry | null {
  return read().waitlist.find((e) => e.token === token) ?? null;
}

/**
 * "Become a host" – the one way in; it starts as "new". The Marketing › Kontakte entry with the same email is linked (contactId) – the
 * contact's detail shows the application, and the application the contact.
 */
export function addHostApplication(application: Omit<HostApplication, "id" | "createdAt" | "status">): HostApplication {
  const data = read();
  const contact = application.email ? data.marketingContacts.find((c) => sameEmail(c.email, application.email)) : undefined;
  const added: HostApplication = { ...application, ...(contact && { contactId: contact.id }), id: newId("app"), status: "new", createdAt: new Date().toISOString() };
  write({ ...data, applications: [...data.applications, added] });
  return added;
}

/** "Help & feedback" (and the House's "Something went wrong") – the one way in. Safety comes in with high priority. */
export function addSupportTicket(ticket: Omit<SupportTicket, "id" | "createdAt" | "status" | "priority" | "tags" | "votes" | "adminNotes" | "replies">): SupportTicket {
  const added: SupportTicket = {
    ...ticket,
    id: newId("t"),
    status: "new",
    priority: ticket.category === "safety" ? "high" : "normal",
    tags: [],
    votes: 1,
    adminNotes: "",
    replies: [],
    createdAt: new Date().toISOString(),
  };
  write({ ...read(), tickets: [added, ...read().tickets] });
  return added;
}

/**
 * The person's own follow-up in Messages › Simpulo Support: added to the ticket's replies (from "user"); an answered ticket is open again.
 * TODO(backend): server side, with the team told.
 */
export function addTicketFollowUp(ticketId: string, text: string) {
  const at = new Date().toISOString();
  write({
    ...read(),
    tickets: read().tickets.map((t) =>
      t.id === ticketId
        ? { ...t, replies: [...t.replies, { id: newId("r"), from: "user" as const, text, createdAt: at }], status: t.status === "answered" || t.status === "closed" ? "open" : t.status }
        : t,
    ),
  });
}

/**
 * The public ideas board (config/platform.ts ideasBoard, off): one vote per idea and browser – the ids voted for stay in this browser.
 * TODO(backend): one vote per account, server side.
 */
const VOTED_KEY = "simpulo:idea-votes";
export function votedIdeas(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(VOTED_KEY) ?? "[]") as unknown;
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
export function voteIdea(id: string) {
  const voted = votedIdeas();
  if (voted.includes(id)) return;
  try {
    localStorage.setItem(VOTED_KEY, JSON.stringify([...voted, id]));
  } catch {
    // not saved – the vote still counts for this visit
  }
  write({ ...read(), tickets: read().tickets.map((t) => (t.id === id ? { ...t, votes: t.votes + 1 } : t)) });
}

/** Internal – lib/admin/actions.ts changes a ticket and logs it. */
export function patchTicket(id: string, patch: (ticket: SupportTicket) => Partial<SupportTicket>) {
  write({ ...read(), tickets: read().tickets.map((t) => (t.id === id ? { ...t, ...patch(t) } : t)) });
}

/** Internal – lib/admin/actions.ts adds it and logs it. */
export function pushWithdrawal(withdrawal: Omit<Withdrawal, "id">): Withdrawal {
  const added: Withdrawal = { ...withdrawal, id: newId("wd") };
  write({ ...read(), withdrawals: [...read().withdrawals, added] });
  return added;
}

/** Internal – lib/admin/actions.ts changes an application (its tier) and logs it. */
export function patchApplication(id: string, patch: Partial<HostApplication>) {
  write({ ...read(), applications: read().applications.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
}

/** Internal – lib/admin/actions.ts marks a task (Admin › Heute) done or puts it off, and logs it. */
export function setTaskState(id: string, state: { done?: boolean; snoozedUntil?: string }) {
  write({ ...read(), taskStates: { ...read().taskStates, [id]: state } });
}

/** Internal – lib/admin/actions.ts attaches a receipt (Geld › Steuern; the mock keeps only the file name) and logs it. */
export function setReceipt(receiptNo: string, fileName: string) {
  write({ ...read(), receipts: { ...read().receipts, [receiptNo]: fileName } });
}

/** Internal – lib/admin/actions.ts changes a question for the tax advisor (status, note) and logs it. */
export function patchTaxQuestion(id: string, patch: Partial<TaxQuestion>) {
  write({ ...read(), taxQuestions: read().taxQuestions.map((q) => (q.id === id ? { ...q, ...patch } : q)) });
}


/** Internal – lib/admin/actions.ts sets a data-room document's status (Finanzierung › Unterlagen) and logs it. */
export function setFundingDoc(key: string, status: AdminData["fundingDocs"][string]) {
  write({ ...read(), fundingDocs: { ...read().fundingDocs, [key]: status } });
}

/** Internal – lib/admin/actions.ts confirms a launch point by hand (System › Launch) or takes it back; logged there. */
/** Internal – lib/admin/actions.ts sets a safety case's kind by hand (Aufgaben › Sicherheit) and logs it. */
export function setSafetySubtype(taskId: string, kind: "harassment" | "payment" | "onsite") {
  write({ ...read(), safetySubtypes: { ...read().safetySubtypes, [taskId]: kind } });
}

/** Internal – lib/admin/actions.ts (Akquise): add, change or remove a Founding-Host contact; a status change lands in its history. */
export function addAcquisitionContact(contact: Omit<AcquisitionContact, "id">): AcquisitionContact {
  const added = { ...contact, id: newId("acq") };
  write({ ...read(), acquisitionContacts: [added, ...(read().acquisitionContacts ?? [])] });
  return added;
}
export function patchAcquisitionContact(id: string, patch: Partial<Omit<AcquisitionContact, "id" | "history">>, today: string) {
  write({
    ...read(),
    acquisitionContacts: (read().acquisitionContacts ?? []).map((c) =>
      c.id !== id ? c : { ...c, ...patch, history: patch.status && patch.status !== c.status ? [...c.history, { status: patch.status, at: today }] : c.history },
    ),
  });
}
/** Admin › Launch › Onboarding: a contact's onboarding changed (path, status, "Wo hing er?", tokens, the House built for them). */
export function patchOnboarding(id: string, patch: Partial<AcquisitionOnboarding>) {
  write({ ...read(), acquisitionContacts: (read().acquisitionContacts ?? []).map((c) => (c.id !== id ? c : { ...c, onboarding: { ...onboardingOf(c), ...patch } })) });
}

/** The contact a Founding-Link or Quick-form token belongs to (the public pages /founding/{token}, /quick/{token} read it). */
export function contactByToken(kind: "founding" | "quick", token: string): AcquisitionContact | null {
  return (read().acquisitionContacts ?? []).find((c) => (kind === "founding" ? c.onboarding?.foundingToken : c.onboarding?.quickToken) === token) ?? null;
}

/**
 * A contact turns „Bestätigt“ from outside the admin (TODO(backend): a Function – here the mock writes the admin data directly): a House
 * opened through their Founding-Link, or the House built for them claimed. The history gets the step, onboarding "confirmed", and the
 * content plan its "Host-Vorstellung" (once).
 */
export function confirmContact(id: string, today: string) {
  const contact = (read().acquisitionContacts ?? []).find((c) => c.id === id);
  if (!contact) return;
  if (chainIndex(contact.status) < chainIndex("confirmed")) patchAcquisitionContact(id, { status: "confirmed" }, today);
  patchOnboarding(id, { status: "confirmed" });
  ensureHostIntro({ ...contact, status: "confirmed" });
  appendAdminLog("acq_status", `${contact.name} · Bestätigt (selbst)`, "system", id);
}

/** Admin › Launch › Beiträge: a host card "Founding Host #{n}: {Name}" for a confirmed contact – an image (Canva) for Simpulo's account; once
 *  per contact, numbered in order. */
export function ensureHostIntro(contact: AcquisitionContact) {
  const pieces = read().contentPieces ?? [];
  if (pieces.some((p) => p.contactId === contact.id)) return;
  const no = pieces.filter((p) => p.contactId).length + 1;
  const id = newId("cpc");
  addContentPiece({ ...hostCardPiece(no, contact.name, contact.id, contact.audience), trackingLink: trackingLinkOf(id) }, id);
}

/** Path C: the Quick House form's answers land at the contact. */
export function saveQuickForm(token: string, answers: QuickHouseAnswers) {
  const contact = contactByToken("quick", token);
  if (!contact) return false;
  patchOnboarding(contact.id, { quickForm: answers });
  appendAdminLog("acq_contact", `${contact.name} · Quick House form`, "system", contact.id);
  return true;
}

export function removeAcquisitionContact(id: string) {
  write({ ...read(), acquisitionContacts: (read().acquisitionContacts ?? []).filter((c) => c.id !== id) });
}
/** Akquise › Vorlagen: an edited template (null = back to the start text). */
export function setAcquisitionTemplate(id: string, template: { subject: string | null; body: string } | null) {
  const rest = Object.fromEntries(Object.entries(read().acquisitionTemplates ?? {}).filter(([key]) => key !== id));
  write({ ...read(), acquisitionTemplates: template ? { ...rest, [id]: template } : rest });
}
/** Akquise › Heute: DMs sent that day, one more (or one less). */
export function bumpAcquisitionDms(day: string, by: number) {
  const all = read().acquisitionDms ?? {};
  write({ ...read(), acquisitionDms: { ...all, [day]: Math.max(0, (all[day] ?? 0) + by) } });
}

/** Internal – lib/admin/actions.ts sets the deposit rule (System › Einstellungen) and logs it. */
export function setDepositPercent(value: number) {
  write({ ...read(), depositPercent: value });
}

/** Internal – lib/admin/actions.ts saves a card of Geld › Zahlungsfluss / ticks an open question, and logs it. */
export function setPaymentFlowCard(id: import("@/config/admin/paymentFlow").FlowCardId, card: import("@/config/admin/paymentFlow").FlowCard) {
  const data = read();
  write({ ...data, paymentFlow: { ...data.paymentFlow, [id]: card } });
}
export function setPaymentFlowCheck(key: string, done: boolean) {
  const data = read();
  write({ ...data, paymentFlowChecks: { ...data.paymentFlowChecks, [key]: done } });
}

/** Internal – lib/admin/actions.ts saves a cover decision (System › Bilder): approved/rejected in a pool, or the focal point. */
export function setCoverDecision(id: string, decision: import("@/lib/covers/getHouseCover").CoverDecision) {
  const data = read();
  const before = data.coverReview?.[id] ?? {};
  const coverReview = { ...data.coverReview, [id]: { ...before, ...decision, pools: { ...before.pools, ...decision.pools } } };
  write({ ...data, coverReview });
  setCoverReview(coverReview);
}

/** Internal – lib/admin/actions.ts saves the principles (Vision › Grundsätze) and logs it. */
export function setPrinciples(list: import("@/config/admin/principles").Principle[]) {
  write({ ...read(), principles: list });
}

/** Internal – lib/admin/actions.ts sets one room tier's factor (System › Einstellungen) and logs it. */
export function setRoomFactor(tier: import("@/config/houses").RoomTier, value: number) {
  const now = read();
  write({ ...now, roomFactors: { ...now.roomFactors, [tier]: value } });
}

/** Internal – lib/admin/actions.ts edits Analyse › Hosts (profile texts, assumptions, pool ranks, reasons) and logs it. */
export function patchHostTypes(patch: Partial<NonNullable<AdminData["hostTypes"]>>) {
  const now = read();
  write({ ...now, hostTypes: { ...now.hostTypes, ...patch } });
}

/** Internal – lib/admin/actions.ts edits a target group's assumptions (Admin › Analyse › Zielgruppen) and logs it. */
export function patchAudience(id: string, patch: NonNullable<AdminData["audiences"]>[string]) {
  const all = read().audiences ?? {};
  write({ ...read(), audiences: { ...all, [id]: { ...all[id], ...patch } } });
}

/** Internal – lib/admin/actions.ts sets a lab's status or one test answer (Admin › Labore) and logs it. */
export function patchLabState(id: string, patch: NonNullable<AdminData["labStates"]>[string]) {
  const all = read().labStates ?? {};
  const was = all[id] ?? {};
  write({ ...read(), labStates: { ...all, [id]: { ...was, ...patch, test: { ...was.test, ...patch.test } } } });
}

export function setLaunchCheck(id: string, at: string | null) {
  const rest = Object.fromEntries(Object.entries(read().launchChecks ?? {}).filter(([key]) => key !== id));
  write({ ...read(), launchChecks: at ? { ...rest, [id]: at } : rest });
}

/** Internal – lib/admin/actions.ts sets a backlog item's status (System › Backlog) and logs it. */
export function setBacklog(id: string, status: AdminData["backlog"][string]) {
  write({ ...read(), backlog: { ...read().backlog, [id]: status } });
}

/** Internal – lib/admin/actions.ts saves the location decision (Vision › Standort) and logs it. */
export function setLocation(location: AdminData["location"]) {
  write({ ...read(), location });
}

/** Internal – lib/admin/actions.ts decides and logs together. */
export function setApplicationStatus(id: string, status: ApplicationStatus) {
  write({ ...read(), applications: read().applications.map((a) => (a.id === id ? { ...a, status } : a)) });
}

/** Internal – every admin action goes through lib/admin/actions.ts, which writes here. */
export function appendAdminLog(action: AdminAction, target: string, by: string, ref?: string) {
  const entry: AdminLogEntry = { id: newId("log"), action, target, by, createdAt: new Date().toISOString(), ...(ref ? { ref } : {}) };
  write({ ...read(), log: [entry, ...read().log] });
}

// ─── Launch › Marketing (admin only; through lib/admin/actions.ts, which logs) ──────────────────────────────────────────────────────────

export function addMarketingContact(contact: Omit<MarketingContact, "id" | "createdAt">): MarketingContact {
  const added: MarketingContact = { ...contact, id: newId("mc"), createdAt: new Date().toISOString() };
  write({ ...read(), marketingContacts: [added, ...read().marketingContacts] });
  return added;
}

export function patchMarketingContact(id: string, patch: Partial<Omit<MarketingContact, "id" | "createdAt">>) {
  write({ ...read(), marketingContacts: read().marketingContacts.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
}

/** Deleting is final (privacy): the contact is gone from the list; the log keeps only that a contact was deleted. */
export function deleteMarketingContact(id: string) {
  write({ ...read(), marketingContacts: read().marketingContacts.filter((c) => c.id !== id) });
}

export function setMarketingStep(id: string, done: boolean) {
  write({ ...read(), marketingSteps: { ...read().marketingSteps, [id]: done } });
}

/** Internal – Houses › "✓ Erledigt": the House leaves "Braucht Hilfe" until it comes back (needsHelp). */
/** A host's tax details (Settings › Payments & payouts) – stored for the admin only; the log says that they came, never what. */
export function submitHostTax(userId: string, data: { taxId: string; address: string }) {
  const at = new Date().toISOString();
  write({ ...read(), hostTax: { ...(read().hostTax ?? {}), [userId]: { taxId: data.taxId.trim().slice(0, 40), address: data.address.trim().slice(0, 300), at } } });
  appendAdminLog("host_tax_submitted", userId, userId);
}

export function setHouseDone(stayId: string, spotsFilled: number) {
  write({ ...read(), houseDone: { ...read().houseDone, [stayId]: { at: new Date().toISOString().slice(0, 10), spotsFilled } } });
}

/** Internal – Houses: a lever pulled, kept with the House's spots at that moment (its result is read later). */
export function addHouseAction(action: Omit<HouseAction, "id">) {
  write({ ...read(), houseActions: [{ ...action, id: newId("ha") }, ...(read().houseActions ?? [])] });
}

/** Internal – Houses › Nachfrage: these people were told today (one a day each). */
export function markNudged(keys: readonly string[], day: string) {
  write({ ...read(), nudged: { ...(read().nudged ?? {}), ...Object.fromEntries(keys.map((k) => [k, day])) } });
}

/** Internal – a message from the team that opens a "Simpulo Support" conversation (Houses › Host helfen, Ausweichen): answered at once. */
export function addTeamMessage(input: { userId: string; email: string; text: string; by: string; stayId?: string; phase: PlatformPhase }): SupportTicket {
  const at = new Date().toISOString();
  const ticket: SupportTicket = {
    id: newId("t"),
    userId: input.userId,
    email: input.email,
    category: "question",
    message: "",
    fromTeam: true,
    // Sent from the admin, not from a device: the context names the House only.
    context: { page: input.stayId ? `/h/${input.stayId}` : "/", ...(input.stayId && { houseId: input.stayId }), device: "Admin", screenWidth: 0, phase: input.phase },
    attachments: [],
    status: "answered",
    priority: "normal",
    tags: ["houses"],
    votes: 0,
    adminNotes: "",
    replies: [{ id: newId("r"), from: "admin", by: input.by, text: input.text, createdAt: at }],
    createdAt: at,
  };
  write({ ...read(), tickets: [ticket, ...read().tickets] });
  return ticket;
}

/** Internal – Houses › "Für Content vormerken": the House lands in Marketing › Content (once). */
export function addContentHouse(stayId: string) {
  if (read().contentHouses.some((c) => c.stayId === stayId)) return;
  write({ ...read(), contentHouses: [{ stayId, at: new Date().toISOString().slice(0, 10) }, ...read().contentHouses] });
}

// ─── Launch › Marketing › Countdown and Content (through lib/admin/actions.ts, which logs) ───────────────────────────────────────────

// ─── Geld › Kosten ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function addCostEntry(entry: Omit<CostEntry, "id">): CostEntry {
  const added: CostEntry = { ...entry, id: newId("ce") };
  write({ ...read(), costEntries: [added, ...(read().costEntries ?? [])] });
  return added;
}

export function deleteCostEntry(id: string) {
  write({ ...read(), costEntries: (read().costEntries ?? []).filter((c) => c.id !== id) });
}

// ─── System › Zeitplan & Vorbereitung ──────────────────────────────────────────────────────────────────────────────────────────────

export function patchRoadmapTodo(id: string, patch: { status?: "open" | "inProgress" | "done" | "later"; note?: string; cost?: string }) {
  const all = { ...(read().roadmapTodos ?? {}) };
  all[id] = { ...all[id], ...patch };
  write({ ...read(), roadmapTodos: all });
}

export function setRoadmapReached(id: string, reached: boolean) {
  const all = { ...(read().roadmapReached ?? {}) };
  if (reached) all[id] = new Date().toISOString();
  else delete all[id];
  write({ ...read(), roadmapReached: all });
}

/** /owners (CLAUDE.md "Owner-Akquise"): an application – into the pipeline as "Bewerbung", channel "/owners" (the email flow starts). */
export function addOwnerLead(lead: Omit<OwnerLead, "id" | "createdAt" | "lastContact" | "stage" | "channel" | "placeIds" | "next">): OwnerLead {
  const now = new Date().toISOString();
  const added: OwnerLead = { ...lead, id: newId("ol"), createdAt: now, lastContact: now, stage: "applied", channel: "owners", placeIds: [], next: "Call vereinbaren" };
  write({ ...read(), ownerLeads: [...(read().ownerLeads ?? mockOwnerLeads()), added] });
  return added;
}

/** Admin › Owner › Quellen (CLAUDE.md "Where to look"): the whole list, in its order. */
export function setPlaceSources(list: import("../placeSources").PlaceSource[]) {
  write({ ...read(), placeSources: list });
}

/** A user opened a source in "Where to look" – the mock count goes up (later counted on the server). */
export function countSourceClick(id: string) {
  const list = read().placeSources ?? mockPlaceSources();
  write({ ...read(), placeSources: list.map((s) => (s.id === id ? { ...s, clicks: s.clicks + 1 } : s)) });
}

/** Admin › Owner › Gefundene Orte (CLAUDE.md "Find your own place"): a link a crew found becomes an owner contact – stage "Gefunden",
 *  written to by hand later through the listing's contact form (never an automatic cold email). */
export function addFoundOwnerLead(lead: Pick<OwnerLead, "name" | "city" | "country" | "bedrooms" | "link" | "message">): OwnerLead {
  const now = new Date().toISOString();
  const added: OwnerLead = { ...lead, id: newId("ol"), kind: "owner", type: "house", createdAt: now, lastContact: now, stage: "found", channel: "contactForm", placeIds: [], next: "Über das Inserat anschreiben" };
  write({ ...read(), ownerLeads: [...(read().ownerLeads ?? mockOwnerLeads()), added] });
  return added;
}

/** Admin › Owner: an owner changed (stage, next step, a contact, the flow). */
export function patchOwnerLead(id: string, patch: Partial<OwnerLead>) {
  write({ ...read(), ownerLeads: (read().ownerLeads ?? mockOwnerLeads()).map((l) => (l.id === id ? { ...l, ...patch } : l)) });
}

/** Admin › Owner › Vorlagen: a template's own text (null: back to the template). */
export function setOwnerTemplate(channel: string, text: string | null) {
  const all = { ...(read().ownerTemplates ?? {}) };
  if (text === null) delete all[channel];
  else all[channel] = text;
  write({ ...read(), ownerTemplates: all });
}

/** Admin › Pre-Launch: the board changed (a part of it replaced). */
export function patchPrelaunchBoard(patch: Partial<import("@/lib/data/prelaunchBoard").PrelaunchBoard>) {
  const board = read().prelaunchBoard ?? mockPrelaunchBoard();
  write({ ...read(), prelaunchBoard: { ...board, ...patch } });
}

/** A task ticked off or back ("<week's first day>:<id>"). */
export function setLaunchTask(key: string, done: boolean) {
  const tasks = { ...(read().launchTasks ?? {}) };
  if (done) tasks[key] = new Date().toISOString();
  else delete tasks[key];
  write({ ...read(), launchTasks: tasks });
}

export function addLaunchCustomTask(week: string, text: string) {
  write({ ...read(), launchCustomTasks: [...(read().launchCustomTasks ?? []), { id: newId("lt"), week, text }] });
}

/** Zeitplan › To-dos: an own to-do with its due day and group (stored with the countdown's own tasks – one list). */
export function addOwnTodo(text: string, due: string, week: string, group: string) {
  write({ ...read(), launchCustomTasks: [...(read().launchCustomTasks ?? []), { id: newId("lt"), week, text, due, group }] });
}

/** Zeitplan › Meilensteine: postponed or not, and its note. */
export function patchRoadmapMilestone(id: string, patch: { postponed?: boolean; note?: string }) {
  const all = { ...(read().roadmapMilestones ?? {}) };
  all[id] = { ...all[id], ...patch };
  write({ ...read(), roadmapMilestones: all });
}

export function deleteLaunchCustomTask(id: string) {
  write({ ...read(), launchCustomTasks: (read().launchCustomTasks ?? []).filter((t) => t.id !== id) });
}

export function addContentPost(post: Omit<ContentPost, "id">): ContentPost {
  const added: ContentPost = { ...post, id: newId("cp") };
  write({ ...read(), contentPosts: [...(read().contentPosts ?? []), added] });
  return added;
}

export function patchContentPost(id: string, patch: Partial<Omit<ContentPost, "id">>) {
  write({ ...read(), contentPosts: (read().contentPosts ?? []).map((p) => (p.id === id ? { ...p, ...patch } : p)) });
}

export function deleteContentPost(id: string) {
  write({ ...read(), contentPosts: (read().contentPosts ?? []).filter((p) => p.id !== id) });
}

/** Admin › Launch: a phase's dates or a goal ticked; the machine's condition; events; expenses and the budget; the profile checklist. */
export function patchLaunchPhase(id: string, patch: { from?: string; to?: string | null; done?: Record<string, boolean> }) {
  const all = read().launchPhases ?? {};
  write({ ...read(), launchPhases: { ...all, [id]: { ...all[id], ...patch, done: { ...all[id]?.done, ...patch.done } } } });
}
export function setMachineCondition(condition: { fullHouses: number; revenue: number }) {
  write({ ...read(), machineCondition: condition });
}
/** Admin › System › Freigaben: switch a release. */
export function setRelease(id: string, on: boolean) {
  write({ ...read(), releases: { ...read().releases, [id]: on } });
}
/** Admin › Marketing › E-Mail: switch a template on or off; remember the launch email. */
export function setEmailTemplate(id: string, on: boolean) {
  write({ ...read(), emailTemplates: { ...read().emailTemplates, [id]: on } });
}
export function markLaunchMailSent(at: string) {
  write({ ...read(), launchMailSentAt: at });
}
/** Admin › Houses › Bildbibliothek: add or remove an area photo. */
export function addLibraryImage(image: Omit<import("@/lib/imageLibrary").LibraryImage, "id">) {
  const added = { ...image, id: newId("lib") };
  write({ ...read(), imageLibrary: [...(read().imageLibrary ?? []), added] });
  return added;
}
export function removeLibraryImage(id: string) {
  write({ ...read(), imageLibrary: (read().imageLibrary ?? []).filter((x) => x.id !== id) });
}
/** Admin › Vision › Pyramide and Marketing › Motoren: an entry's edit (merged). */
export function patchPyramid(id: string, patch: NonNullable<AdminData["pyramid"]>[string]) {
  const all = read().pyramid ?? {};
  write({ ...read(), pyramid: { ...all, [id]: { ...all[id], ...patch } } });
}
export function patchMotor(id: string, patch: NonNullable<AdminData["motors"]>[string]) {
  const all = read().motors ?? {};
  write({ ...read(), motors: { ...all, [id]: { ...all[id], ...patch } } });
}
/** Admin › Marketing › Treppe: a step's edit (merged). */
export function patchStair(no: number, patch: StairEdit) {
  const all = read().stairs ?? {};
  write({ ...read(), stairs: { ...all, [String(no)]: { ...all[String(no)], ...patch } } });
}
/** Admin › Launch › Vor Ort: the founder's own stays. */
export function patchOwnStay(id: string, patch: Partial<Omit<OwnStay, "id">>) {
  write({ ...read(), ownStays: (read().ownStays ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)) });
}
export function addOwnStay(stay: Omit<OwnStay, "id">): OwnStay {
  const added = { ...stay, id: newId("os") };
  write({ ...read(), ownStays: [...(read().ownStays ?? []), added] });
  return added;
}
export function deleteOwnStay(id: string) {
  write({ ...read(), ownStays: (read().ownStays ?? []).filter((x) => x.id !== id) });
}
/** Admin › Analyse › Orte: one change to the places' settings (a hub's region, a threshold, a Fokus-Hub, a candidate). */
export function patchPlaces(patch: (now: NonNullable<AdminData["places"]>) => NonNullable<AdminData["places"]>) {
  write({ ...read(), places: patch(read().places ?? {}) });
}
export function setPlatformSignal(signal: { minSharePercent: number; factor: number }) {
  write({ ...read(), platformSignal: signal });
}
/** One launch target: a top-level number (online, occupied) or a group's (places, kinds, waves, checkpoints). */
export function setLaunchTarget(key: "online" | "occupied" | "places" | "kinds" | "waves" | "checkpoints" | "lifestyles", value: number, group?: string) {
  const now = read().launchTargets ?? {};
  const next = group && key !== "online" && key !== "occupied" ? { ...now, [key]: { ...(now[key] as Record<string, number> | undefined), [group]: value } } : { ...now, [key]: value };
  write({ ...read(), launchTargets: next });
}
export function addLaunchEvent(event: Omit<LaunchEvent, "id">): LaunchEvent {
  const added = { ...event, id: newId("ev") };
  write({ ...read(), launchEvents: [...(read().launchEvents ?? []), added] });
  return added;
}
export function patchLaunchEvent(id: string, patch: Partial<Omit<LaunchEvent, "id">>) {
  write({ ...read(), launchEvents: (read().launchEvents ?? []).map((e) => (e.id === id ? { ...e, ...patch } : e)) });
}
export function deleteLaunchEvent(id: string) {
  write({ ...read(), launchEvents: (read().launchEvents ?? []).filter((e) => e.id !== id) });
}
export function addLaunchExpense(expense: Omit<LaunchExpense, "id">) {
  write({ ...read(), launchExpenses: [...(read().launchExpenses ?? []), { ...expense, id: newId("ex") }] });
}
export function deleteLaunchExpense(id: string) {
  write({ ...read(), launchExpenses: (read().launchExpenses ?? []).filter((e) => e.id !== id) });
}
export function setLaunchBudget(amount: number) {
  write({ ...read(), launchBudget: Math.max(0, amount) });
}
export function setProfileCheck(key: string, on: boolean) {
  write({ ...read(), profileChecks: { ...read().profileChecks, [key]: on } });
}

/** Marketing › Kanäle: an account changed (status, handle, "Handles sichern"). */
export function patchChannelAccount(id: string, patch: Partial<Omit<ChannelAccount, "id">>) {
  // The accounts as they stand (a saved list of the first concept is replaced by the current start values).
  const all = channelAccountsOf(read());
  write({ ...read(), channelAccounts: all.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
}

/** Content-Plan: a post added, changed, removed – and the start grid's order (piece id → place). */
export function addContentPiece(piece: Omit<ContentPiece, "id">, id = newId("cpc")): ContentPiece {
  const added: ContentPiece = { ...piece, id };
  write({ ...read(), contentPieces: [...(read().contentPieces ?? []), added] });
  return added;
}
export function patchContentPiece(id: string, patch: Partial<Omit<ContentPiece, "id">>) {
  write({ ...read(), contentPieces: (read().contentPieces ?? []).map((p) => (p.id === id ? { ...p, ...patch } : p)) });
}
/** Marketing › Post drafts: a draft's status or text (generated drafts live in lib/postDrafts.ts; only what changed is stored). */
export function patchPostDraft(key: string, patch: { status?: "draft" | "approved" | "scheduled" | "posted"; text?: string }) {
  const all = read().postDrafts ?? {};
  const prev = all[key] ?? { status: "draft" as const };
  write({ ...read(), postDrafts: { ...all, [key]: { ...prev, ...patch } } });
}
export function deleteContentPiece(id: string) {
  write({ ...read(), contentPieces: (read().contentPieces ?? []).filter((p) => p.id !== id) });
}
export function setGridOrder(order: Record<string, number | null>) {
  write({ ...read(), contentPieces: (read().contentPieces ?? []).map((p) => (p.id in order ? { ...p, gridPos: order[p.id] } : p)) });
}

export function setMarketingClips(count: number) {
  write({ ...read(), marketingClips: Math.max(0, count) });
}

/**
 * A contact's demo link was opened (?ref=<contact id>, lib/store.tsx reads it on arrival): open or replied → "Demo gesehen", logged. Never
 * a step back (House opened, later stay). In the mock only in this browser; with Firestore a Cloud Function on the visit does it.
 */
export function markContactDemoSeen(id: string): MarketingContact | null {
  const contact = read().marketingContacts.find((c) => c.id === id);
  if (!contact || (contact.status !== "open" && contact.status !== "replied")) return null;
  patchMarketingContact(id, { status: "demo", demoSeenAt: new Date().toISOString() });
  appendAdminLog("marketing_demo_seen", contact.name, "system");
  return contact;
}

// ─── Launch › Marketing › Partner ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function addMarketingPartner(partner: Omit<MarketingPartner, "id" | "refCode" | "createdAt">): MarketingPartner {
  const id = newId("mp");
  const added: MarketingPartner = { ...partner, id, refCode: id, createdAt: new Date().toISOString() };
  write({ ...read(), marketingPartners: [added, ...read().marketingPartners] });
  return added;
}

export function patchMarketingPartner(id: string, patch: Partial<Omit<MarketingPartner, "id" | "refCode" | "createdAt">>) {
  write({ ...read(), marketingPartners: read().marketingPartners.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
}

/** Deleting is final (privacy). */
export function deleteMarketingPartner(id: string) {
  write({ ...read(), marketingPartners: read().marketingPartners.filter((p) => p.id !== id) });
}
