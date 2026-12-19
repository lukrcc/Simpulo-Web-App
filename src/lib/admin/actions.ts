"use client";

// Every admin action – and each writes its line in the admin log. No admin component changes data any other way.
import type { PrelaunchBoard } from "@/lib/data/prelaunchBoard";
import type { OwnerLead } from "@/lib/data/ownerLeads";
import type { PlaceRules, RegionId } from "@/config/admin/places";
import type { AcquisitionContact } from "@/lib/acquisition";
import { setPlatformPhase } from "@/config/platform";
import { readPlatformPhase } from "@/lib/data";
import { HIGHLIGHT_POLICY, HOST_REFERRAL } from "@/config/policies";
import type { NudgeAudience } from "@/lib/houseHelp";
import { day, eur } from "@/lib/i18n/adminFormat";
import { getCurrentUser, useStore } from "@/lib/store";
import { notify, notifyByEmail } from "@/lib/notify";
import { tEn } from "@/lib/i18n/translate";
import { waitlistStatus } from "@/lib/types";
import type { ApplicationStatus, HostHelpItem, HostTier, HostApplication, PlatformPhase, Report, ReportOutcome, Stay, SupportTicket, TicketStatus } from "@/lib/types";
import { addContentHouse, addHouseAction, addTeamMessage, markNudged, addMarketingContact, addMarketingPartner, deleteMarketingContact, deleteMarketingPartner, patchMarketingContact, patchMarketingPartner, setHouseDone, setMarketingClips, setMarketingStep, patchRoadmapTodo, setRoadmapReached, addCostEntry, deleteCostEntry, setLaunchTask, patchPrelaunchBoard, patchOwnerLead, addFoundOwnerLead, setPlaceSources, setOwnerTemplate, addLaunchCustomTask, deleteLaunchCustomTask, addOwnTodo, patchRoadmapMilestone, addContentPost, patchContentPost, deleteContentPost, addContentPiece, patchContentPiece, deleteContentPiece, setGridOrder, patchPostDraft } from "./store";
import { claimToken } from "@/lib/growth";
import type { AcquisitionOnboarding } from "@/lib/acquisition";
import type { ChannelAccount } from "@/config/channels";
import { trackingLinkOf } from "@/lib/contentPlan";
import { useAdminData } from "./store";
import type { AdminData } from "@/lib/data/adapter";
import { setSafetySubtype } from "./store";
import { appendAdminLog, patchApplication, patchTaxQuestion, setBacklog, setLaunchCheck, patchLabState, patchOnboarding, ensureHostIntro, patchChannelAccount, patchLaunchPhase, setMachineCondition, setLaunchTarget, patchPlaces, setPlatformSignal, patchStair, setRelease, setEmailTemplate, markLaunchMailSent, addLibraryImage, removeLibraryImage, patchPyramid, patchMotor, patchOwnStay, addOwnStay, deleteOwnStay, addLaunchEvent, patchLaunchEvent, deleteLaunchEvent, addLaunchExpense, deleteLaunchExpense, setLaunchBudget, setProfileCheck, patchAudience, patchHostTypes, setRoomFactor, setPrinciples, setDepositPercent, setPaymentFlowCard, setPaymentFlowCheck, setCoverDecision,
  addAcquisitionContact, patchAcquisitionContact, removeAcquisitionContact, setAcquisitionTemplate, bumpAcquisitionDms, setFundingDoc, setLocation, patchTicket, setReceipt, setTaskState, pushWithdrawal, setApplicationStatus } from "./store";
import { sendTemplate } from "@/lib/email/send";
import { waitlistUnsubscribeHref } from "@/lib/waitlistSignup";
import type { ContentPiece, ContentPost, CostEntry, LaunchEvent, LaunchExpense, MarketingContact, MarketingPartner, TaxQuestion } from "@/lib/data";

/** Reports opened in this visit (the log line once each). */
const viewedReports = new Set<string>();
const currentPhase = (): PlatformPhase => readPlatformPhase();

export function useAdminActions() {
  const store = useStore();
  const by = getCurrentUser(store)?.id ?? "unknown";
  const data = useAdminData();
  return {
    /**
     * Annehmen (yes) · Rückfrage (maybe) · Ablehnen (no) on an application – each into the log, each with an email to the applicant (mock: the
     * Dev menu's log). "Annehmen" makes the account a founding host (pre-launch: that unlocks Open a House – config/platform.ts
     * canOpenHouseAs); without an account the account with the same email is linked first. Moving away from "yes" takes it back.
     */
    decide(application: HostApplication, status: ApplicationStatus, question?: string) {
      if (application.status === status && status !== "maybe") return;
      const at = new Date().toISOString();
      const account = application.userId ?? (application.email ? store.users.find((u) => u.email?.toLowerCase() === application.email!.toLowerCase())?.id : undefined);
      setApplicationStatus(application.id, status);
      patchApplication(application.id, { ...(account && !application.userId && { userId: account }), ...(status === "yes" || status === "no" ? { decidedAt: at } : {}), ...(status === "maybe" && question ? { question: { text: question, at } } : {}) });
      appendAdminLog(status === "maybe" ? "application_question" : "application_decided", `${application.name} · ${status}`, by);
      if (account && (status === "yes" || application.status === "yes")) {
        store.setFoundingHost(account, status === "yes");
        if (status === "yes") appendAdminLog("founding_host_added", application.name, by);
      }
      // Host brings host (prepared, behind its switch): the accepted host was brought by the host whose link they came through.
      if (HOST_REFERRAL.enabled && account && status === "yes" && application.referredBy) store.setHostReferredBy(account, application.referredBy);
      const to = account ?? application.email ?? application.id;
      // The answer by email – the catalogue's entries (config/notifications.ts); the question itself is the body.
      if (status === "yes") notifyByEmail(to, "applicationAccepted");
      else if (status === "no") notifyByEmail(to, "applicationDeclined");
      else if (status === "maybe" && question) notifyByEmail(to, "applicationQuestion", { body: question });
    },
    /** A report was opened in the Posteingang – the access goes into the log (once per report and visit). */
    viewReport(report: Report, detail: string) {
      if (viewedReports.has(report.id)) return;
      viewedReports.add(report.id);
      appendAdminLog("report_viewed", detail, by, report.stayId);
    },
    /**
     * Verwarnen · Aus dem House entfernen · Konto sperren · Unbegründet – the store applies it and tells both sides (lib/store.tsx
     * decideReport); the log keeps what and about whom.
     */
    moderate(report: Report, outcome: ReportOutcome, detail: string) {
      if (report.decision) return;
      store.decideReport(report.id, outcome);
      appendAdminLog("report_decided", `${detail} · ${outcome}`, by, report.stayId);
      // The statement of reasons to the person concerned (store) – in the log too.
      if (outcome !== "unfounded" && report.subjectId) appendAdminLog("notice_sent", `${detail} · ${outcome}`, by, report.stayId);
      // The form without an account: the result goes to the email given (with an account the store's notification does it).
      if (report.reporterEmail && !report.reporterId) {
        const key = outcome === "unfounded" ? "reportUnfounded" : "reportActioned";
        notifyByEmail(report.reporterEmail, "reportDecided", { text: tEn(`messages.notify.${key}`) });
      }
    },
    /**
     * Aufgaben › Sicherheit: "Kontakt einschränken" – the reported person's messages to the reporter are limited while it is looked into.
     * Mock: only logged. TODO(backend): a contact restriction on the thread (no new direct messages, no invites) until the report is decided.
     */
    restrictContact(subjectName: string, otherName: string, ref?: string) {
      appendAdminLog("contact_restricted", `${subjectName} → ${otherName}`, by, ref);
    },
    /** Aufgaben › Sicherheit: the kind of a case changed by hand (Belästigung · Zahlung außerhalb · Sicherheit vor Ort) – logged. */
    setSafetySubtype(taskId: string, kind: "harassment" | "payment" | "onsite", label: string) {
      setSafetySubtype(taskId, kind);
      appendAdminLog("safety_subtype", label, by, taskId);
    },
    /**
     * Aufgaben › Sicherheit (payment outside the app, suspected fraud): a warning to the host as Simpulo Support (Messages) – logged without
     * its text. TODO(backend): a formal warning on the host's record.
     */
    warnHost(host: { id: string; email?: string; name: string }, text: string, stayId?: string) {
      addTeamMessage({ userId: host.id, email: host.email ?? "", text, by, stayId, phase: currentPhase() });
      appendAdminLog("host_warned", host.name, by, stayId);
    },
    /** Aufgaben › Sicherheit: an answer to whoever reported (an account: Simpulo Support in Messages; the form: an email) – logged without its text. */
    replyToReporter(report: Report, text: string, label: string) {
      const reporter = report.reporterId ? store.users.find((u) => u.id === report.reporterId) : undefined;
      if (reporter) addTeamMessage({ userId: reporter.id, email: reporter.email ?? "", text, by, stayId: report.stayId, phase: currentPhase() });
      else if (report.reporterEmail) notifyByEmail(report.reporterEmail, "supportReply", { body: text });
      appendAdminLog("report_replied", label, by, report.stayId);
    },
    /** Aufgaben › Sicherheit: the House takes no requests for now (the host's own switch, set by the admin) – logged. */
    pauseHouse(stay: { id: string; title: string }) {
      store.setAcceptingRequests(stay.id, false);
      appendAdminLog("house_paused", stay.title, by, stay.id);
    },
    /** A widerspruch: it stands or it's granted (the store undoes what it can and tells the person) – into the log. */
    decideAppeal(noticeId: string, outcome: "upheld" | "reversed", detail: string) {
      store.decideAppeal(noticeId, outcome);
      appendAdminLog("appeal_decided", `${detail} · ${outcome}`, by);
    },
    /**
     * An answer to a ticket: added to its replies, sent through lib/notify (in-app + email for an account, email only for a guest – in the
     * mock only logged), status "answered" (an idea keeps planned / done).
     */
    reply(ticket: SupportTicket, text: string) {
      const at = new Date().toISOString();
      patchTicket(ticket.id, (t) => ({ replies: [...t.replies, { id: `r-${Date.now().toString(36)}`, from: "admin", by, text, createdAt: at }], status: t.status === "planned" || t.status === "done" ? t.status : "answered" }));
      const line = `Simpulo replied: ${text.length > 80 ? `${text.slice(0, 79)}…` : text}`;
      if (ticket.userId) notify(ticket.userId, "supportReply", { key: "supportReply", values: {}, eventId: `support-${ticket.id}-${Date.now()}`, href: "/messages?id=support", text: line });
      else notifyByEmail(ticket.email, "supportReply", { body: text });
      appendAdminLog("ticket_replied", ticketLabel(ticket), by);
    },
    /** Admin › Anfragen (CLAUDE.md "Admin-Postfach"): an answer – the same as a ticket's, in Messages › Simpulo Support; logged with the request. */
    replyInquiry(ticket: SupportTicket, text: string) {
      const at = new Date().toISOString();
      patchTicket(ticket.id, (t) => ({ replies: [...t.replies, { id: `r-${Date.now().toString(36)}`, from: "admin", by, text, createdAt: at }], status: "answered", ...(t.inquiry && { inquiry: { ...t.inquiry, readAt: t.inquiry.readAt ?? at } }) }));
      const line = `Simpulo replied: ${text.length > 80 ? `${text.slice(0, 79)}…` : text}`;
      if (ticket.userId) notify(ticket.userId, "supportReply", { key: "supportReply", values: {}, eventId: `support-${ticket.id}-${Date.now()}`, href: "/messages?id=support", text: line });
      else notifyByEmail(ticket.email, "supportReply", { body: text });
      appendAdminLog("inquiry_reply", ticketLabel(ticket), by, ticket.id);
    },
    /** An internal note – never shown to the person. */
    noteInquiry(ticket: SupportTicket, text: string) {
      const at = new Date().toISOString();
      patchTicket(ticket.id, (t) => (t.inquiry ? { inquiry: { ...t.inquiry, notes: [...t.inquiry.notes, { text, at, by }] } } : {}));
      appendAdminLog("inquiry_note", ticketLabel(ticket), by, ticket.id);
    },
    /** "Erledigt" – and back to open. */
    setInquiryDone(ticket: SupportTicket, done: boolean) {
      const at = new Date().toISOString();
      patchTicket(ticket.id, (t) => (t.inquiry ? { status: done ? "closed" : "open", inquiry: { ...t.inquiry, doneAt: done ? at : undefined } } : {}));
      appendAdminLog("inquiry_done", `${ticketLabel(ticket)} · ${done ? "erledigt" : "wieder offen"}`, by, ticket.id);
    },
    /** Opened by the team: no longer unread (not logged – reading isn't an action). */
    readInquiry(ticket: SupportTicket) {
      if (!ticket.inquiry || ticket.inquiry.readAt) return;
      const at = new Date().toISOString();
      patchTicket(ticket.id, (t) => (t.inquiry ? { inquiry: { ...t.inquiry, readAt: at } } : {}));
    },
    setTicketStatus(ticket: SupportTicket, status: TicketStatus) {
      if (ticket.status === status) return;
      patchTicket(ticket.id, () => ({ status }));
      appendAdminLog("ticket_status", `${ticketLabel(ticket)} · ${status}`, by);
    },
    setTicketTags(ticket: SupportTicket, tags: readonly string[]) {
      patchTicket(ticket.id, () => ({ tags }));
      appendAdminLog("ticket_tags", `${ticketLabel(ticket)} · ${tags.join(", ") || "–"}`, by);
    },
    setTicketNote(ticket: SupportTicket, adminNotes: string) {
      if (ticket.adminNotes === adminNotes) return;
      patchTicket(ticket.id, () => ({ adminNotes }));
      appendAdminLog("ticket_note", ticketLabel(ticket), by);
    },
    /** A duplicate wish: closed and pointing at the other ticket, whose votes grow by its own. */
    merge(ticket: SupportTicket, into: SupportTicket) {
      if (ticket.id === into.id || ticket.mergedInto) return;
      patchTicket(into.id, (t) => ({ votes: t.votes + ticket.votes }));
      patchTicket(ticket.id, () => ({ mergedInto: into.id, status: "closed" }));
      appendAdminLog("ticket_merged", `${ticketLabel(ticket)} → ${ticketLabel(into)}`, by);
    },
    /**
     * "Pay out now": Simpulo's balance to the bank account on file at Stripe – never anywhere else. Mock: only logged. TODO(phase 5): a server
     * Function calls stripe.payouts.create on the platform account (no destination given: Stripe pays the account on file).
     */
    payOutNow(amount: number, account: string) {
      appendAdminLog("payout_requested", `${eur(amount)} → ${account}`, by);
    },
    /** A private withdrawal from the company account, entered by hand (Qonto) – for "what's left in the company". */
    addWithdrawal(date: string, amount: number, note?: string) {
      pushWithdrawal({ date, amount, note });
      appendAdminLog("withdrawal_added", `${eur(amount)} · ${day(date)}`, by);
    },
    /** A tier by hand (Applications, Houses › Hosts) – for an application, or a host's account. */
    setApplicationTier(application: HostApplication, tier: HostTier) {
      if (application.hostTier === tier) return;
      patchApplication(application.id, { hostTier: tier });
      appendAdminLog("host_tier_changed", `${application.name} · ${tier}`, by);
    },
    setHostTier(user: { id: string; name: string; hostTier?: HostTier }, tier: HostTier) {
      if (user.hostTier === tier) return;
      store.setHostTier(user.id, tier);
      appendAdminLog("host_tier_changed", `${user.name} · ${tier}`, by);
    },
    /**
     * Early warning (Admin › Houses). Mock: only logged (the caller shows the toast). TODO(backend): "Hervorheben" moves the House up on
     * Explore for a while; "Warteliste informieren" mails the matching sign-ups (lib/notify); "Host erinnern" sends the host a nudge.
     */
    /**
     * Houses › Sichtbarkeit: "Im Explore hervorheben" – the House moves up in Explore's default order for HIGHLIGHT_POLICY.days (as if it
     * started HIGHLIGHT_POLICY.rankShiftDays earlier); at most HIGHLIGHT_POLICY.maxConcurrent at once (the button says so before). Logged.
     */
    highlightHouse(stay: Stay) {
      const until = new Date(Date.now() + HIGHLIGHT_POLICY.days * 86_400_000).toISOString();
      store.boostHouse(stay.id, until);
      addHouseAction({ stayId: stay.id, lever: "visibility", at: new Date().toISOString(), filledAt: stay.spotsFilled, total: stay.spotsTotal });
      appendAdminLog("house_highlighted", `${stay.title} · bis ${day(until)}`, by, stay.id);
    },
    /**
     * Houses › Nachfrage: "Passende Leute benachrichtigen" – the audience of lib/houseHelp.ts nudgeAudience (consent given, nobody twice a day):
     * accounts through notify() (catalogue "houseNudge": push + the daily bundle), waitlist sign-ups without an account by email. Mock: the
     * Dev menu's log. Logged with how many were reached.
     */
    nudgeHouse(stay: Stay, audience: NudgeAudience, today: string) {
      const keys = [...new Set([...audience.waitlist, ...audience.inFor, ...audience.saved])];
      const house = stay.shortName ?? stay.title;
      for (const key of keys) {
        const user = store.users.find((u) => u.id === key);
        if (user) notify(user.id, "houseNudge", { house, url: `/house/${stay.slug}`, prefs: user.settings?.notifications });
        else notifyByEmail(key, "houseNudge", { house, url: `/house/${stay.slug}` });
      }
      markNudged(keys, today);
      addHouseAction({ stayId: stay.id, lever: "demand", at: new Date().toISOString(), filledAt: stay.spotsFilled, total: stay.spotsTotal, reached: keys.length });
      appendAdminLog("waitlist_notified", `${stay.title} · ${keys.length}`, by, stay.id);
    },
    remindHost(stay: { id?: string; title: string }, hostName: string) {
      appendAdminLog("host_reminded", `${hostName} · ${stay.title}`, by, stay.id);
    },
    /**
     * Houses › Host helfen: the message (from the template, as edited) to the host as "Simpulo Support" in Messages, and the tips that follow
     * from the comparison as a checklist in the host's Manage tab (Stay.hostHelp). Logged.
     */
    sendHostSuggestions(stay: Stay, text: string, items: HostHelpItem[]) {
      const host = store.users.find((u) => u.id === stay.hostId);
      if (!host) return;
      addTeamMessage({ userId: host.id, email: host.email ?? "", text, by, stayId: stay.id, phase: currentPhase() });
      notify(host.id, "teamMessage", { house: stay.shortName ?? stay.title, url: "/messages?id=support", prefs: host.settings?.notifications });
      store.setHostHelp(stay.id, items);
      addHouseAction({ stayId: stay.id, lever: "host", at: new Date().toISOString(), filledAt: stay.spotsFilled, total: stay.spotsTotal });
      appendAdminLog("host_suggestions", `${host.name.split(" ")[0]} · ${stay.title}`, by, stay.id);
    },
    /**
     * Houses › Ausweichen: only a suggestion to the host(s) – move the dates or join a similar House – as "Simpulo Support"; nothing changes
     * by itself (guests would have to agree or are refunded – the message says so). Logged.
     */
    proposeAlternative(stay: Stay, text: string, otherHostId?: string) {
      for (const id of [stay.hostId, ...(otherHostId && otherHostId !== stay.hostId ? [otherHostId] : [])]) {
        const host = store.users.find((u) => u.id === id);
        if (!host) continue;
        addTeamMessage({ userId: host.id, email: host.email ?? "", text, by, stayId: stay.id, phase: currentPhase() });
        notify(host.id, "teamMessage", { house: stay.shortName ?? stay.title, url: "/messages?id=support", prefs: host.settings?.notifications });
      }
      addHouseAction({ stayId: stay.id, lever: "alternative", at: new Date().toISOString(), filledAt: stay.spotsFilled, total: stay.spotsTotal });
      appendAdminLog("alternative_proposed", stay.title, by, stay.id);
    },
    /** Houses › "✓ Erledigt": out of "Braucht Hilfe" until it comes back without getting better. */
    markHouseDone(stay: { id: string; title: string; spotsFilled: number }) {
      setHouseDone(stay.id, stay.spotsFilled);
      appendAdminLog("house_done", stay.title, by, stay.id);
    },
    /** Houses › Läuft gut: ask the host for a quote (for Marketing). Mock: only logged. */
    /** Hosts › Detail: a message to the host as Simpulo Support (Messages › Simpulo Support; logged without its text). */
    messageHost(host: { id: string; email?: string; name: string }, text: string) {
      addTeamMessage({ userId: host.id, email: host.email ?? "", text, by, phase: currentPhase() });
      appendAdminLog("host_message", host.name, by);
    },
    askHostQuote(stay: Stay, hostName: string) {
      addHouseAction({ stayId: stay.id, lever: "quote", at: new Date().toISOString(), filledAt: stay.spotsFilled, total: stay.spotsTotal });
      appendAdminLog("host_quote_asked", `${hostName} · ${stay.title}`, by, stay.id);
    },
    /** Houses › Läuft gut: put the House aside for Marketing › Content. */
    markForContent(stay: Stay) {
      addContentHouse(stay.id);
      addHouseAction({ stayId: stay.id, lever: "content", at: new Date().toISOString(), filledAt: stay.spotsFilled, total: stay.spotsTotal });
      appendAdminLog("content_marked", stay.title, by, stay.id);
    },
    /** Heute: a task done (it's gone) – `label` is how it reads in the log. */
    /** Geld › Steuern: a receipt for a cost (the mock keeps only the file name). */
    attachReceipt(receiptNo: string, fileName: string) {
      setReceipt(receiptNo, fileName);
      appendAdminLog("receipt_attached", `${receiptNo} · ${fileName}`, by);
    },
    /** Geld › Steuern: a question for the tax advisor – its status or its note. */
    updateTaxQuestion(question: TaxQuestion, patch: Partial<Pick<TaxQuestion, "status" | "note">>) {
      if (Object.entries(patch).every(([k, v]) => question[k as keyof TaxQuestion] === v)) return;
      patchTaxQuestion(question.id, patch);
      appendAdminLog("tax_question_updated", `${question.text}${patch.status ? ` · ${patch.status}` : ""}`, by);
    },
    /** Finanzierung › Unterlagen: a document's status. */
    setFundingDocStatus(key: string, label: string, status: "missing" | "inProgress" | "done") {
      setFundingDoc(key, status);
      appendAdminLog("funding_doc", `${label} · ${status}`, by);
    },
    /** System › Backlog: an item's status. */
    setBacklogStatus(id: string, title: string, status: "open" | "inProgress" | "done" | "parked", statusLabel: string) {
      setBacklog(id, status);
      appendAdminLog("backlog_status", `${title} · ${statusLabel}`, by);
    },
    /** Akquise: a new Founding-Host contact (logged with its name). */
    addAcquisitionContact(contact: Omit<AcquisitionContact, "id">) {
      const added = addAcquisitionContact(contact);
      appendAdminLog("acq_contact", `${added.name} · neu`, by, added.id);
      return added;
    },
    /** Akquise: change a contact's fields; a new status is logged and lands in its history (with today's day). */
    patchAcquisitionContact(contact: AcquisitionContact, patch: Partial<Omit<AcquisitionContact, "id" | "history">>, today: string, statusLabel?: string) {
      patchAcquisitionContact(contact.id, patch, today);
      if (patch.status && patch.status !== contact.status) appendAdminLog("acq_status", `${contact.name} · ${statusLabel ?? patch.status}`, by, contact.id);
      // Content-Plan (CLAUDE.md "Marketing › Content-Plan"): a contact turning „Bestätigt“ gets a post "Host-Vorstellung: {Name}" – an idea,
      // source host, on the next free day of the weekly plan; once per contact. The photo permission is a tick on the post.
      if (patch.status === "confirmed" && contact.status !== "confirmed") ensureHostIntro({ ...contact, ...patch });
    },
    /** Admin › Launch: phases, the machine's condition, events, expenses, budget, the profile checklist – each logged. */
    setLaunchPhase(id: string, label: string, patch: { from?: string; to?: string | null; done?: Record<string, boolean> }) {
      patchLaunchPhase(id, patch);
      appendAdminLog("launch_task", `Phase ${label} · geändert`, by);
    },
    setMachineCondition(condition: { fullHouses: number; revenue: number }) {
      setMachineCondition(condition);
      appendAdminLog("launch_task", `Maschine: ${condition.fullHouses} volle Houses oder ${condition.revenue} € Umsatz`, by);
    },
    setRelease(id: string, name: string, on: boolean) {
      setRelease(id, on);
      appendAdminLog("launch_task", `Freigabe „${name}“: ${on ? "an" : "aus"}`, by);
    },
    /** Admin › Marketing › E-Mail: a template on or off (off: nothing of it goes out). */
    setEmailTemplate(id: string, name: string, on: boolean) {
      setEmailTemplate(id, on);
      appendAdminLog("launch_task", `E-Mail-Vorlage „${name}“: ${on ? "aktiv" : "aus"}`, by);
    },
    /** "Houses are live" to everyone confirmed on the waitlist – once (lib/email/send.ts lets each address have it once). Returns how many went. */
    sendLaunchMail(entries: readonly { email: string; token?: string }[]): number {
      const sentTo = entries.filter((e) => sendTemplate(e.email, "housesLive", {}, e.token ? { unsubscribeHref: waitlistUnsubscribeHref(e.token) } : {}));
      markLaunchMailSent(new Date().toISOString());
      appendAdminLog("launch_task", `Launch-Mail „Houses are live“ an ${sentTo.length} Adressen der Warteliste`, by);
      return sentTo.length;
    },
    addLibraryImage(image: Omit<import("@/lib/imageLibrary").LibraryImage, "id">) {
      const added = addLibraryImage(image);
      appendAdminLog("launch_task", `Bildbibliothek: Bild für ${image.place} hinzugefügt`, by);
      return added;
    },
    removeLibraryImage(image: import("@/lib/imageLibrary").LibraryImage) {
      removeLibraryImage(image.id);
      appendAdminLog("launch_task", `Bildbibliothek: Bild für ${image.place} entfernt`, by);
    },
    patchPyramid(id: string, name: string, patch: NonNullable<import("@/lib/data").AdminData["pyramid"]>[string]) {
      patchPyramid(id, patch);
      appendAdminLog("launch_task", `Pyramide ${name}: ${Object.keys(patch).join(", ")}`, by);
    },
    patchMotor(id: string, name: string, patch: NonNullable<import("@/lib/data").AdminData["motors"]>[string]) {
      patchMotor(id, patch);
      appendAdminLog("launch_task", `Motor ${name}: ${Object.keys(patch).join(", ")}`, by);
    },
    patchStair(no: number, patch: import("@/lib/data").StairEdit, quiet = false) {
      patchStair(no, patch);
      if (!quiet) appendAdminLog("launch_task", `Treppe Stufe ${no}: ${Object.keys(patch).join(", ")}`, by);
    },
    patchOwnStay(stay: import("@/lib/data").OwnStay, patch: Partial<Omit<import("@/lib/data").OwnStay, "id">>) {
      patchOwnStay(stay.id, patch);
      appendAdminLog("launch_task", `Eigener Aufenthalt ${stay.name}: ${Object.keys(patch).join(", ")}`, by);
    },
    addOwnStay(stay: Omit<import("@/lib/data").OwnStay, "id">) {
      const added = addOwnStay(stay);
      appendAdminLog("launch_task", `Eigener Aufenthalt ${stay.name} · angelegt`, by);
      return added;
    },
    deleteOwnStay(stay: import("@/lib/data").OwnStay) {
      deleteOwnStay(stay.id);
      appendAdminLog("launch_task", `Eigener Aufenthalt ${stay.name} · gelöscht`, by);
    },
    setPlatformSignal(signal: { minSharePercent: number; factor: number }) {
      setPlatformSignal(signal);
      appendAdminLog("launch_task", `Signal Android-App: ab ${signal.minSharePercent} % Anteil und ${signal.factor} × Abbruch`, by);
    },
    /** Admin › Analyse › Orte (CLAUDE.md "Analyse › Orte") – each change into the log. */
    setHubRegion(hub: string, country: string, region: RegionId) {
      patchPlaces((p) => ({ ...p, hubRegions: { ...p.hubRegions, [hub]: { country, region } } }));
      appendAdminLog("places", `Hub zugeordnet: ${hub} → ${country} · ${region}`, by);
    },
    /** "Places crews loved in {place}" in Open a House – on or off for one place (CLAUDE.md "Unterkunfts-Links auswerten"). */
    setLovedPlace(place: string, on: boolean) {
      patchPlaces((p) => ({ ...p, lovedPlaces: { ...p.lovedPlaces, [place]: on } }));
      appendAdminLog("places", `Places crews loved · ${place}: ${on ? "an" : "aus"}`, by);
    },
    setPlaceRule(key: keyof PlaceRules, value: number) {
      patchPlaces((p) => ({ ...p, rules: { ...p.rules, [key]: value } }));
      appendAdminLog("places", `Orte-Schwelle ${key}: ${value}`, by);
    },
    setFocusHub(hub: string, phase: number | null) {
      patchPlaces((p) => {
        const focus = { ...p.focus };
        if (phase === null) delete focus[hub];
        else focus[hub] = phase;
        return { ...p, focus };
      });
      appendAdminLog("places", phase === null ? `Fokus-Hub entfernt: ${hub}` : `Fokus-Hub ${hub}: Phase ${phase}`, by);
    },
    /** "Interessenten anschreiben": one message as Simpulo Support to each person (hosts and people in for the place) – one log line. */
    messageInterested(place: string, people: readonly { id: string; email?: string }[], text: string) {
      for (const p of people) addTeamMessage({ userId: p.id, email: p.email ?? "", text, by, phase: currentPhase() });
      appendAdminLog("places", `Interessenten angeschrieben: ${place} (${people.length})`, by);
    },
    togglePlaceCandidate(place: string) {
      let added = false;
      patchPlaces((p) => {
        const list = p.candidates ?? [];
        added = !list.includes(place);
        return { ...p, candidates: added ? [...list, place] : list.filter((x) => x !== place) };
      });
      appendAdminLog("places", added ? `Kandidat gemerkt: ${place}` : `Kandidat entfernt: ${place}`, by);
    },
    setLaunchTarget(key: "online" | "occupied" | "places" | "kinds" | "waves" | "checkpoints" | "lifestyles", value: number, group?: string) {
      setLaunchTarget(key, value, group);
      appendAdminLog("launch_task", `Launch-Ziel ${group ? `${key} · ${group}` : key}: ${value}`, by);
    },
    addLaunchEvent(event: Omit<LaunchEvent, "id">) {
      const added = addLaunchEvent(event);
      appendAdminLog("launch_task", `Event ${event.name} · angelegt`, by);
      return added;
    },
    patchLaunchEvent(event: LaunchEvent, patch: Partial<Omit<LaunchEvent, "id">>) {
      patchLaunchEvent(event.id, patch);
      appendAdminLog("launch_task", `Event ${patch.name ?? event.name} · geändert`, by);
    },
    deleteLaunchEvent(event: LaunchEvent) {
      deleteLaunchEvent(event.id);
      appendAdminLog("launch_task", `Event ${event.name} · gelöscht`, by);
    },
    addLaunchExpense(expense: Omit<LaunchExpense, "id">) {
      addLaunchExpense(expense);
      appendAdminLog("launch_task", `Ausgabe ${expense.amount} € · ${expense.note}`, by);
    },
    deleteLaunchExpense(expense: LaunchExpense) {
      deleteLaunchExpense(expense.id);
      appendAdminLog("launch_task", `Ausgabe ${expense.amount} € · gelöscht`, by);
    },
    setLaunchBudget(amount: number) {
      setLaunchBudget(amount);
      appendAdminLog("launch_task", `Budget ${amount} €`, by);
    },
    setProfileCheck(key: string, on: boolean, label: string) {
      setProfileCheck(key, on);
      appendAdminLog("launch_task", `${label} · ${on ? "erledigt" : "offen"}`, by);
    },
    /** Marketing › Kanäle: an account's status or "Handles sichern" – logged. */
    setChannelAccount(account: ChannelAccount, patch: Partial<Omit<ChannelAccount, "id">>, what: string) {
      patchChannelAccount(account.id, patch);
      appendAdminLog("content_piece", `Kanal ${account.handle} · ${what}`, by);
    },
    /** Launch › Onboarding: path, status, "Wo hing er?" – logged. */
    setOnboarding(contact: AcquisitionContact, patch: Partial<AcquisitionOnboarding>, what: string) {
      patchOnboarding(contact.id, patch);
      appendAdminLog("acq_contact", `${contact.name} · Onboarding · ${what}`, by, contact.id);
    },
    /** Launch › Onboarding: the Founding-Link's (path A) or the Quick form's (path C) token – made once, then kept. */
    tokenFor(contact: AcquisitionContact, kind: "founding" | "quick"): string {
      const was = kind === "founding" ? contact.onboarding?.foundingToken : contact.onboarding?.quickToken;
      if (was) return was;
      const token = claimToken();
      patchOnboarding(contact.id, kind === "founding" ? { foundingToken: token } : { quickToken: token });
      return token;
    },
    /** Akquise: remove a contact for good (data protection – the log keeps only the id). */
    removeAcquisitionContact(id: string) {
      removeAcquisitionContact(id);
      appendAdminLog("acq_contact", `${id} · gelöscht`, by, id);
    },
    /** Akquise › Vorlagen: save an edited template, or null back to the start text. */
    setAcquisitionTemplate(id: string, label: string, template: { subject: string | null; body: string } | null) {
      setAcquisitionTemplate(id, template);
      appendAdminLog("acq_template", `${label} · ${template ? "geändert" : "zurückgesetzt"}`, by);
    },
    /** Akquise › Heute: +1 DM sent today (not logged – a counter). */
    bumpAcquisitionDms(day: string, by_: number) {
      bumpAcquisitionDms(day, by_);
    },
    /** Labore: a lab's status (Idee · Test · Einnahme) – "Einnahme" only with a paying buyer (the page checks, lib/admin/labState.ts). */
    setLabStatus(id: string, name: string, status: "idea" | "test" | "revenue", statusLabel: string) {
      patchLabState(id, { status });
      appendAdminLog("lab_status", `${name} · ${statusLabel}`, by);
    },
    /** Geld › Zahlungsfluss: a card's texts edited / an open question ticked. */
    setPaymentFlowCard(id: import("@/config/admin/paymentFlow").FlowCardId, card: import("@/config/admin/paymentFlow").FlowCard) {
      setPaymentFlowCard(id, card);
      appendAdminLog("payment_flow", card.title, by);
    },
    setPaymentFlowCheck(key: string, done: boolean) {
      setPaymentFlowCheck(key, done);
      appendAdminLog("payment_flow", `${done ? "✓" : "○"} ${key}`, by);
    },
    /** System › Bilder: a candidate approved ✓ / rejected ✗ in a pool, or its focal point set. */
    setCoverDecision(id: string, pool: string, decision: { approved?: boolean; focal?: { x: number; y: number } }) {
      setCoverDecision(id, { ...(decision.approved !== undefined ? { pools: { [pool]: decision.approved } } : {}), ...(decision.focal ? { focal: decision.focal } : {}) });
      appendAdminLog("cover_review", `${pool} · ${id} · ${decision.approved === undefined ? "Fokus" : decision.approved ? "✓" : "✗"}`, by);
    },
    /** System › Einstellungen: the deposit rule in % (the money system). */
    setDepositPercent(value: number) {
      setDepositPercent(value);
      appendAdminLog("room_factor", `Anzahlung: ${value} %`, by);
    },
    /** Vision › Grundsätze: the whole list after an edit or a new principle. */
    setPrinciples(list: import("@/config/admin/principles").Principle[], what: string) {
      setPrinciples(list);
      appendAdminLog("principles", what, by);
    },
    /** System › Einstellungen: a room tier's price factor (CLAUDE.md "Preis pro Zimmer über Stufen"). */
    setRoomFactor(tier: import("@/config/houses").RoomTier, value: number, label: string) {
      setRoomFactor(tier, value);
      appendAdminLog("room_factor", label, by);
    },
    /** Analyse › Hosts: profile texts, assumptions, pool ranks, reasons from conversations (never the real values). */
    setHostTypes(patch: Partial<NonNullable<AdminData["hostTypes"]>>, what: string) {
      patchHostTypes(patch);
      appendAdminLog("host_types_edited", what, by);
    },
    /** Analyse › Zielgruppen: a group's assumptions (never the real values – they come from the data). */
    setAudience(id: string, name: string, patch: NonNullable<AdminData["audiences"]>[string]) {
      patchAudience(id, patch);
      appendAdminLog("audience_edited", name, by);
    },
    /** Labore: one answer of a lab's test; a paying buyer that is no longer "ja" takes "Einnahme" back to "Test". */
    setLabTest(id: string, name: string, key: "uniqueData" | "strengthensCore" | "littleCapital" | "littlePersonalData" | "payingBuyer", value: "yes" | "no" | "open", label: string, demote: boolean) {
      patchLabState(id, demote ? { test: { [key]: value }, status: "test" } : { test: { [key]: value } });
      appendAdminLog("lab_test", `${name} · ${label}`, by);
    },
    /** System › Launch: a point confirmed by hand (or taken back). */
    confirmLaunchCheck(id: string, label: string, confirmed: boolean) {
      setLaunchCheck(id, confirmed ? new Date().toISOString() : null);
      appendAdminLog("launch_check", `${label} · ${confirmed ? "bestätigt" : "zurückgenommen"}`, by);
    },
    /** Geld › Kosten: a cost entered or removed (logged with amount and category). */
    addCostEntry(entry: Omit<CostEntry, "id">, label: string) {
      addCostEntry(entry);
      appendAdminLog("cost_entry", `${label} · ${entry.amount} € · ${entry.date}${entry.recurring ? " · monatlich" : ""}`, by);
    },
    deleteCostEntry(entry: CostEntry, label: string) {
      deleteCostEntry(entry.id);
      appendAdminLog("cost_entry", `${label} · ${entry.amount} € · entfernt`, by);
    },
    /** System › Zeitplan & Vorbereitung: a to-do's status (logged with the new status). */
    setRoadmapTodoStatus(id: string, title: string, status: "open" | "inProgress" | "done" | "later", label: string) {
      patchRoadmapTodo(id, { status });
      appendAdminLog("roadmap_todo", `${title} · ${label}`, by);
    },
    /** System › Zeitplan & Vorbereitung: a to-do's note or cost (logged without the value). */
    setRoadmapTodoField(id: string, title: string, field: "note" | "cost", value: string, label: string) {
      patchRoadmapTodo(id, { [field]: value });
      appendAdminLog("roadmap_todo", `${title} · ${label}`, by);
    },
    /** System › Zeitplan & Vorbereitung: a code milestone reached (or back). */
    setRoadmapReached(id: string, label: string, reached: boolean) {
      setRoadmapReached(id, reached);
      appendAdminLog("roadmap_milestone", `${label} · ${reached ? "erreicht" : "zurückgenommen"}`, by);
    },
    /** Zeitplan › Meilensteine: postponed (or back) and the note (logged without its text). */
    setMilestonePostponed(id: string, label: string, postponed: boolean) {
      patchRoadmapMilestone(id, { postponed });
      appendAdminLog("roadmap_milestone", `${label} · ${postponed ? "verschoben" : "nicht mehr verschoben"}`, by);
    },
    setMilestoneNote(id: string, label: string, note: string) {
      patchRoadmapMilestone(id, { note });
      appendAdminLog("roadmap_milestone", `${label} · Notiz`, by);
    },
    /** Zeitplan › To-dos: an own to-do added (logged with its due day). */
    addOwnTodo(text: string, due: string, week: string, group: string) {
      addOwnTodo(text, due, week, group);
      appendAdminLog("roadmap_todo", `${text} · neu · fällig ${due}`, by);
    },
    /** A due milestone whose to-dos are all done (logged once, when the last one is ticked). */
    logRoadmapMilestone(label: string) {
      appendAdminLog("roadmap_milestone", `${label} · erreicht`, by);
    },
    /** Admin › Owner › Quellen: the list changed – `what` for the log ("Bali · Airbnb · bearbeitet"). */
    setPlaceSources(list: import("../placeSources").PlaceSource[], what: string) {
      setPlaceSources(list);
      appendAdminLog("owner_lead", what, by);
    },
    /** Admin › Owner › Gefundene Orte: a found link as an owner contact (stage "Gefunden"). */
    addFoundOwnerLead(lead: Parameters<typeof addFoundOwnerLead>[0]) {
      addFoundOwnerLead(lead);
      appendAdminLog("owner_lead", `${lead.name} · aus Gefundene Orte angelegt`, by);
    },
    /** Admin › Owner: an owner changed – `what` for the log ("Ana · Prüfung"). */
    patchOwnerLead(id: string, patch: Partial<OwnerLead>, what: string) {
      patchOwnerLead(id, patch);
      appendAdminLog("owner_lead", what, by);
    },
    setOwnerTemplate(channel: string, text: string | null, what: string) {
      setOwnerTemplate(channel, text);
      appendAdminLog("owner_lead", what, by);
    },
    /** Admin › Pre-Launch: a part of the board changed – `what` says it for the log ("Host Maya · Call"). */
    setPrelaunchBoard(patch: Partial<PrelaunchBoard>, what: string) {
      patchPrelaunchBoard(patch);
      appendAdminLog("prelaunch_board", what, by);
    },
    /** Marketing › Countdown: a task ticked off or back ("<week's first day>:<id>"). */
    setLaunchTask(key: string, text: string, done: boolean) {
      setLaunchTask(key, done);
      appendAdminLog("launch_task", `${text} · ${done ? "erledigt" : "offen"}`, by);
    },
    addLaunchTask(week: string, text: string) {
      addLaunchCustomTask(week, text);
      appendAdminLog("launch_task", `${text} · neu`, by);
    },
    deleteLaunchTask(id: string, text: string) {
      deleteLaunchCustomTask(id);
      appendAdminLog("launch_task", `${text} · entfernt`, by);
    },
    /** Marketing › Content: a short planned, published, moved or removed. */
    addContentPost(post: Omit<ContentPost, "id">) {
      const added = addContentPost(post);
      appendAdminLog("content_post", `${post.date} · ${post.title} · geplant`, by);
      return added;
    },
    updateContentPost(post: ContentPost, patch: Partial<Omit<ContentPost, "id">>, what: string) {
      patchContentPost(post.id, patch);
      appendAdminLog("content_post", `${patch.date ?? post.date} · ${post.title} · ${what}`, by);
    },
    /** Content-Plan: a post added (its tracking link from its id), changed, removed; the start grid reordered. */
    addContentPiece(piece: Omit<ContentPiece, "id" | "trackingLink">) {
      const id = `cpc-${Date.now().toString(36)}`;
      const added = addContentPiece({ ...piece, trackingLink: trackingLinkOf(id) }, id);
      appendAdminLog("content_piece", `${added.title} · angelegt`, by);
      return added;
    },
    updateContentPiece(piece: ContentPiece, patch: Partial<Omit<ContentPiece, "id">>, what: string) {
      patchContentPiece(piece.id, patch);
      appendAdminLog("content_piece", `${patch.title ?? piece.title} · ${what}`, by);
    },
    /** Marketing › Post drafts: status or text of a generated draft. */
    setPostDraft(key: string, title: string, patch: { status?: "draft" | "approved" | "scheduled" | "posted"; text?: string }, what: string) {
      patchPostDraft(key, patch);
      appendAdminLog("post_draft", `${title} · ${what}`, by);
    },
    deleteContentPiece(piece: ContentPiece) {
      deleteContentPiece(piece.id);
      appendAdminLog("content_piece", `${piece.title} · gelöscht`, by);
    },
    setGridOrder(order: Record<string, number | null>) {
      setGridOrder(order);
      appendAdminLog("content_piece", "Start-Raster umsortiert", by);
    },
    deleteContentPost(post: ContentPost) {
      deleteContentPost(post.id);
      appendAdminLog("content_post", `${post.date} · ${post.title} · entfernt`, by);
    },
    /** Marketing › Countdown: a phase task ticked off (or back). */
    setMarketingStep(id: string, text: string, done: boolean) {
      setMarketingStep(id, done);
      appendAdminLog("marketing_step", `${text} · ${done ? "erledigt" : "offen"}`, by);
    },
    /** Marketing › Kontakte: a new contact (the detail opens with it). */
    addMarketingContact(contact: Omit<MarketingContact, "id" | "createdAt">): MarketingContact {
      const added = addMarketingContact(contact);
      appendAdminLog("marketing_contact_added", added.name, by);
      return added;
    },
    /** Marketing › Kontakte: one field changed (`what` names it for the log, without personal values). */
    updateMarketingContact(contact: MarketingContact, patch: Partial<Omit<MarketingContact, "id" | "createdAt">>, what: string) {
      patchMarketingContact(contact.id, patch);
      appendAdminLog("marketing_contact_updated", `${patch.name ?? contact.name} · ${what}`, by);
    },
    /** Marketing › Kontakte: deleted for good (privacy) – the log keeps only that one was deleted, not who. */
    deleteMarketingContact(contact: MarketingContact) {
      deleteMarketingContact(contact.id);
      appendAdminLog("marketing_contact_deleted", contact.id, by);
    },
    /** Marketing › Content: the 2D series' clips made. */
    setMarketingClips(count: number) {
      setMarketingClips(count);
      appendAdminLog("marketing_clips", String(Math.max(0, count)), by);
    },
    /** Marketing › Kontakte: the CSV for one's own records. */
    logMarketingExport(count: number) {
      appendAdminLog("marketing_export", `${count} Kontakte`, by);
    },
    /** Marketing › Partner: a partner from a contact ("Als Partner anlegen") – its data taken over, the contact linked back. */
    partnerFromContact(contact: MarketingContact): MarketingPartner {
      const added = addMarketingPartner({
        contactId: contact.id,
        name: contact.name,
        kind: contact.kind ?? "creator",
        ...(contact.motivation ? { motivation: contact.motivation } : {}),
        reach: contact.followers,
        channels: [contact.channel],
        ladder: 1,
        foundingHost: false,
        hostUserId: null,
        agreement: { sharePercent: 0, from: null, to: null, payoutAfterPaidStay: true, contentRights: "", collabPosts: false, contractUrl: "", status: "draft" },
        houseIds: [],
        content: { planned: 0, delivered: 0, approved: 0 },
        notes: [],
        nextStep: null,
      });
      appendAdminLog("partner_added", `${added.name} (aus Kontakt)`, by);
      return added;
    },
    /** Marketing › Partner: a new one by hand. */
    addPartner(partner: Omit<MarketingPartner, "id" | "refCode" | "createdAt">): MarketingPartner {
      const added = addMarketingPartner(partner);
      appendAdminLog("partner_added", added.name, by);
      return added;
    },
    /** Marketing › Partner: one part changed (`what` names it for the log). */
    updatePartner(partner: MarketingPartner, patch: Partial<Omit<MarketingPartner, "id" | "refCode" | "createdAt">>, what: string) {
      patchMarketingPartner(partner.id, patch);
      appendAdminLog("partner_updated", `${patch.name ?? partner.name} · ${what}`, by);
    },
    /** Marketing › Partner › Verlauf: a dated note. */
    addPartnerNote(partner: MarketingPartner, text: string) {
      const note = { id: `${partner.id}-n${Date.now().toString(36)}`, at: new Date().toISOString(), text };
      patchMarketingPartner(partner.id, { notes: [note, ...partner.notes] });
      appendAdminLog("partner_note", partner.name, by);
    },
    /** Marketing › Partner: deleted for good (privacy) – the log keeps only the id. */
    deletePartner(partner: MarketingPartner) {
      deleteMarketingPartner(partner.id);
      appendAdminLog("partner_deleted", partner.id, by);
    },
    logPartnerExport(count: number) {
      appendAdminLog("partner_export", `${count} Partner`, by);
    },
    /** Vision › Standort: the chosen country and why. */
    decideLocation(country: string | null, reason: string) {
      setLocation({ country, reason });
      appendAdminLog("location_decided", country ?? "noch offen", by);
    },
    /** Geld › Steuern: an export was made (format · period). */
    logExport(label: string) {
      appendAdminLog("export_created", label, by);
    },
    completeTask(id: string, label: string) {
      setTaskState(id, { done: true });
      appendAdminLog("task_done", label, by);
    },
    /** Heute: "Später" – the task comes back on `until` (tomorrow). */
    snoozeTask(id: string, label: string, until: string) {
      setTaskState(id, { snoozedUntil: until });
      appendAdminLog("task_snoozed", `${label} · ${day(until)}`, by);
    },
    /** Heute › Geld: a nudge to the guest whose payment failed. Mock: only logged. TODO(backend): lib/notify payment_reminder. */
    remindGuest(name: string, houseTitle: string) {
      appendAdminLog("guest_reminded", `${name} · ${houseTitle}`, by);
    },
    /** The platform phase – the same storage as the Dev menu's switch; the page reloads with that phase's data. */
    changePhase(phase: PlatformPhase) {
      appendAdminLog("phase_changed", phase, by);
      // Live: everyone confirmed on the waitlist hears that Houses are open (catalogue "waitlistOpen") – accounts in the app and by email,
      // the rest by email. Mock: the Dev menu's log.
      if (phase === "live") {
        const confirmed = data.waitlist.filter((e) => waitlistStatus(e) === "confirmed");
        for (const entry of confirmed) {
          const account = entry.userId ? store.users.find((u) => u.id === entry.userId) : undefined;
          if (account) notify(account.id, "waitlistOpen", { key: "waitlistOpen", values: {}, eventId: `waitlist-open-${entry.id}`, href: "/houses", text: tEn("messages.notify.waitlistOpen"), url: "/houses", prefs: account.settings?.notifications });
          else notifyByEmail(entry.email, "waitlistOpen", { url: "/houses" });
        }
        appendAdminLog("waitlist_notified", `Launch · ${confirmed.length}`, by);
      }
      setPlatformPhase(phase);
      // A moment for the store to keep the new notices before the page loads again.
      window.setTimeout(() => window.location.reload(), 300);
    },
  };
}

/** "#t-12 · Idea" – how a ticket reads in the log. */
const ticketLabel = (ticket: SupportTicket) => `${ticket.id} · ${ticket.category}`;
