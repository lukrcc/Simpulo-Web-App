// The one contract between the app and where its data comes from: the mock (dev, demo) or the real source (production).
import type { HouseAction } from "@/lib/houseHelp";
import type { HypothesisStatus } from "@/config/hypotheses";
import type { SavedSearch } from "../savedSearches";
import type { LinkPreview } from "../links";
import type { GrowthEvent } from "../growth";
import type { HostTier, Vibe, AdminLogEntry, Place, HostApplication, JoinRequest, SupportTicket, Withdrawal, Payment, PlatformPhase, Stay, Thread, User, WaitlistEntry } from "../types";
import type { Page, PageRequest } from "./paging";

/** A photo's lower third: the darkening's colour (its hue and saturation at 12 % lightness) and its mean lightness 0–1. */
export interface PhotoMeta {
  tint: string;
  lum: number;
  /** The whole photo's average colour (hex) – the stage's breath of colour (lib/stageTint.ts) */
  accent?: string;
  /** The photo's mood (hex): main – its dominant colour (the House page's stage, 5 %), dark – its dark muted colour (the run under a photo tile's
   *  words) */
  palette?: { main: string; dark: string };
}

/** What the app starts from. */
export interface AppData {
  stays: Stay[];
  users: User[];
  joinRequests: JoinRequest[];
  threads: Thread[];
}

/** A House a host ran before the data starts (the mock's earnings history): enough to show what it paid out. */
export interface PastEarning {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  guests: number;
  share: number;
  hostFee: number;
  currency: "EUR" | "USD" | "GBP";
}

/** The admin collections (/admin): the waitlist and host application write to these; every admin action goes into the log. */
export interface AdminData {
  waitlist: WaitlistEntry[];
  /**
   * Admin › Analyse › Orte (CLAUDE.md "Analyse › Orte"): hubs added to the region table, the label thresholds, the Fokus-Hubs (hub → phase
   * 1–4; Marketing filters by them), the places kept as candidates from "Gesucht, nicht gefunden".
   */
  places?: { hubRegions?: Record<string, { country: string; region: import("@/config/admin/places").RegionId }>; rules?: Partial<import("@/config/admin/places").PlaceRules>; focus?: Record<string, number>; candidates?: string[]; /** "Places crews loved in {place}" in Open a House, switched on per place (off by default) */ lovedPlaces?: Record<string, boolean> };
  /** Admin › Marketing › E-Mail: templates switched off (config/email.ts; unset = on) */
  emailTemplates?: Record<string, boolean>;
  /** The launch email "Houses are live": when it was sent (once) */
  launchMailSentAt?: string;
  applications: HostApplication[];
  log: AdminLogEntry[];
  /** "Help & feedback" (Admin › Support) */
  tickets: SupportTicket[];
  /** Admin › Money: private withdrawals entered by hand */
  withdrawals: Withdrawal[];
  /** Admin › Heute: a task done, or put off until a day (YYYY-MM-DD), by task id */
  taskStates: Record<string, { done?: boolean; snoozedUntil?: string }>;
  /** Geld › Steuern: receipts attached later, by receipt number → file name (the mock keeps only the name) */
  receipts: Record<string, string>;
  /** Geld › Steuern: questions for the tax advisor */
  taxQuestions: TaxQuestion[];
  /** Finanzierung › Unterlagen: each document's status by key (config/funding.ts DOCUMENTS); missing = "missing" */
  fundingDocs: Record<string, "missing" | "inProgress" | "done">;
  /** Admin › System › Backlog: each item's status (config/backlog.ts ids), over the start value there */
  backlog: Record<string, "open" | "inProgress" | "done" | "parked">;
  /** Admin › System › Launch: points confirmed by hand (config/launch.ts ids) → when */
  launchChecks?: Record<string, string>;
  /** Admin › Marketing › Akquise: the Founding-Host contacts (lib/acquisition.ts – Firestore later, admins only) */
  acquisitionContacts?: import("@/lib/acquisition").AcquisitionContact[];
  /** Akquise › Vorlagen: templates edited in Admin, by id (config/acquisition.ts holds the start texts) */
  acquisitionTemplates?: Record<string, { subject: string | null; body: string }>;
  /** Akquise › Heute: DMs sent, by day (YYYY-MM-DD) */
  acquisitionDms?: Record<string, number>;
  /** Admin › Analyse › Zielgruppen: the assumptions edited in Admin, by group id (config/audiences.ts holds the start values) */
  audiences?: Record<string, Partial<Omit<import("@/config/audiences").Audience, "id">>>;
  /** The money system (CLAUDE.md "Geldsystem"): the deposit rule in % (System › Einstellungen); unset = CHECKOUT_POLICY.depositPercent (20) */
  depositPercent?: number;
  /** Admin › Vision › Grundsätze: the principles as edited (config/admin/principles.ts holds the start values); set = the whole list */
  principles?: import("@/config/admin/principles").Principle[];
  /** Admin › Geld › Zahlungsfluss: the page's texts as edited (config/admin/paymentFlow.ts holds the start values), per card */
  paymentFlow?: Partial<import("@/config/admin/paymentFlow").PaymentFlowContent>;
  /** Zahlungsfluss › Offene Fragen: ticked (question text → true) */
  paymentFlowChecks?: Record<string, boolean>;
  /** System › Bilder (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): per candidate approved/rejected per pool and its focal point */
  coverReview?: import("@/lib/covers/getHouseCover").CoverReview;
  /** Price per room by tier: the factors set in Admin › System › Einstellungen (config/houses.ts ROOM_FACTORS holds the defaults) */
  roomFactors?: Partial<Record<import("@/config/houses").RoomTier, number>>;
  /** Admin › Analyse › Hosts: the edited profile texts, assumptions, pool ranks and the reasons from conversations (config/admin/hostTypes.ts holds the start values) */
  hostTypes?: {
    profiles?: Partial<Record<import("@/config/admin/hostTypes").HostKind, Partial<Record<import("@/config/admin/hostTypes").ProfileRow, string>>>>;
    assumptions?: Record<string, number>;
    ranks?: Partial<Record<import("@/config/admin/hostTypes").HostPool, Partial<Record<import("@/config/admin/hostTypes").HostKind, number>>>>;
    reasons?: string[];
  };
  /** Admin › Labore: a lab's status and test answers set by click (lib/admin/labs.ts ids), over the start values there */
  labStates?: Record<string, { status?: "idea" | "test" | "revenue"; test?: Partial<Record<"uniqueData" | "strengthensCore" | "littleCapital" | "littlePersonalData" | "payingBuyer", "yes" | "no" | "open">> }>;
  /** Aufgaben › Sicherheit: the kind of a safety case set by hand (task id → config/support-templates.ts SafetySubtype); else recognised */
  safetySubtypes?: Record<string, "harassment" | "payment" | "onsite">;
  /** Vision › Standort: the chosen country (null = noch offen) and why */
  location: { country: string | null; reason: string };
  /** Launch › Marketing › Kontakte – creators written to (Firestore marketingContacts, admins only: firestore.rules) */
  marketingContacts: MarketingContact[];
  /** Launch › Marketing › Countdown: the phase tasks ticked off, by step id (config/marketing.ts MARKETING_NEXT_STEPS) */
  marketingSteps: Record<string, boolean>;
  /** Launch › Marketing › Content: 2D series clips made so far */
  marketingClips: number;
  /**
   * Admin › Houses › "Braucht Hilfe": a House marked done, by its id – when, and how full it was then. It comes back once
   * HOUSE_DONE_RECHECK_DAYS have passed without it filling further (lib/admin/metrics.ts needsHelp).
   */
  houseDone: Record<string, { at: string; spotsFilled: number }>;
  /** Admin › Houses › "Läuft gut" → "Für Content vormerken": Houses for Marketing › Content */
  contentHouses: { stayId: string; at: string }[];
  /** Admin › Houses: every lever pulled, with the House's spots at that moment – its result is read later (lib/houseHelp.ts actionOutcome) */
  houseActions?: HouseAction[];
  /** Admin › Houses › Nachfrage: who was told about a House on which day (account id or email → YYYY-MM-DD) – at most one a day (NUDGE_POLICY) */
  nudged?: Record<string, string>;
  /**
   * Tax details hosts entered (Settings › Payments & payouts, only past HOST_TAX_INFO's threshold, behind its switch) – Admin only; the host
   * never sees them again after saving. Later Firestore, readable by admins only.
   */
  hostTax?: Record<string, HostTaxData & { at: string }>;
  /** Launch › Marketing › Partner – one record per collaboration (Firestore marketingPartners, admins only: firestore.rules) */
  marketingPartners: MarketingPartner[];
  /** Admin › Zeitplan: every to-do's status, note and cost (lib/roadmap.ts planTodos – preparation, code, marketing, own) */
  roadmapTodos?: Record<string, { status?: "open" | "inProgress" | "done" | "later"; note?: string; cost?: string }>;
  /** Milestones marked as reached (Zeitplan: M1–M6, the marketing phases, the launch) → when */
  roadmapReached?: Record<string, string>;
  /** Zeitplan › Meilensteine: marked as postponed, and a note */
  roadmapMilestones?: Record<string, { postponed?: boolean; note?: string }>;
  /** Geld › Kosten: costs entered by hand (Stripe's fees come from the bookings) – profit = revenue − costs */
  costEntries?: CostEntry[];
  /** Owner-Akquise (CLAUDE.md "Owner-Akquise"): the one pipeline of owners and agencies – Admin › Owner and Pre-Launch › Places read it */
  ownerLeads?: import("./ownerLeads").OwnerLead[];
  /** Admin › Owner › Quellen (CLAUDE.md "Where to look"): the curated links per country/city, in their order; the users' "Where to look" reads them */
  placeSources?: import("../placeSources").PlaceSource[];
  /** Admin › Owner › Vorlagen as edited (channel id → text); unset: the template */
  ownerTemplates?: Record<string, string>;
  /** Admin › Pre-Launch (CLAUDE.md "Admin › Pre-Launch"): the board's own lists – host and owner pipelines, posts, notes, ticks, pitches */
  prelaunchBoard?: import("./prelaunchBoard").PrelaunchBoard;
  /** Countdown: tasks ticked off – "<the week's first day>:<task id>" → when */
  launchTasks?: Record<string, string>;
  /** Countdown › "Diese Woche": tasks added by hand to a week (its Monday) */
  launchCustomTasks?: LaunchCustomTask[];
  /** Content › the calendar's shorts */
  contentPosts?: ContentPost[];
  /** Content › sprints: a few days of shooting and cutting, drawn as bands over the calendar */
  contentSprints?: ContentSprint[];
  /** Content-Plan: the posts (start grid and weekly plan) – Firestore contentPieces */
  contentPieces?: ContentPiece[];
  /** Marketing › Post drafts (CLAUDE.md "Marketing-Maschine"): per generated draft (its key) the status and an edited text – Firestore postDrafts */
  postDrafts?: Record<string, { status: "draft" | "approved" | "scheduled" | "posted"; text?: string }>;
  /** Content-Plan › Quellen: UGC creators – Firestore ugcCreators */
  ugcCreators?: UgcCreator[];
  /** Content-Plan › Quellen: b-roll clips in stock, by place */
  brollStock?: Record<string, number>;
  /** Admin › Launch › Fahrplan: a phase's dates and the goals ticked by hand, over config/launch-cockpit.ts (Firestore launchPhases/{id}) */
  launchPhases?: Record<string, { from?: string; to?: string | null; done?: Record<string, boolean> }>;
  /** Admin › Launch › Fahrplan: when the machine may start (either holds) */
  machineCondition?: { fullHouses: number; revenue: number };
  /** Wachstum › Plattformen: the Android-app signal's thresholds (config/admin/platforms.ts) */
  platformSignal?: { minSharePercent: number; factor: number };
  /** Admin › Launch: the launch's targets (online, by place, by kind, occupancy %, waves, checkpoint thresholds) – over config/launch-cockpit.ts */
  launchTargets?: { online?: number; places?: Record<string, number>; kinds?: Record<string, number>; occupied?: number; waves?: Record<string, number>; checkpoints?: Record<string, number>; lifestyles?: Record<string, number> };
  /** Admin › Vision › Pyramide: edits per level over config/admin/pyramid.ts – Firestore visionPyramid/{id} */
  pyramid?: Record<string, Partial<Pick<import("@/config/admin/pyramid").PyramidLevel, import("@/config/admin/pyramid").PyramidField | "status">>>;
  /** Admin › Marketing › Motoren: edits per motor over config/admin/motors.ts – Firestore marketingMotors/{id} */
  motors?: Record<string, Partial<Pick<import("@/config/admin/motors").MotorDef, "name" | "why" | "cost" | "from" | "metric" | "source" | "status">>>;
  /** Admin › System › Freigaben (config/releases.ts): released product features */
  releases?: Record<string, boolean>;
  /** Admin › Houses › Bildbibliothek: area photos the admin added (the demo seed: lib/mock-imageLibrary.ts) – Firestore imageLibrary */
  imageLibrary?: import("@/lib/imageLibrary").LibraryImage[];
  /** Admin › Marketing › Treppe: edits per step over config/admin/stairs.ts – Firestore marketingStairs/{no} */
  stairs?: Record<string, StairEdit>;
  /** Admin › Launch › Vor Ort: the founder's own House rhythm – Firestore ownStays */
  ownStays?: OwnStay[];
  /** Admin › Launch › Vor Ort – Firestore launchEvents */
  launchEvents?: LaunchEvent[];
  /** Admin › Launch › Budget – Firestore launchExpenses; the frame until the launch */
  launchExpenses?: LaunchExpense[];
  launchBudget?: number;
  /** Marketing › Kanäle › Profile einrichten: points ticked by hand (config/launch-cockpit.ts PROFILE_CHECKS) */
  profileChecks?: Record<string, boolean>;
  /** Marketing › Kanäle: the accounts (start values config/channels.ts) – Firestore channelAccounts */
  channelAccounts?: import("@/config/channels").ChannelAccount[];
}

/** Admin › Launch › Vor Ort: an event – visited, an own dinner, a coworking or coliving; the contacts it brought (Akquise ids). */
/** A step of the marketing stair as edited in Admin (CLAUDE.md "Marketing › Treppe"); unset fields: the start value. */
export interface StairEdit {
  name?: string;
  doing?: string;
  metricName?: string;
  metricSource?: string;
  threshold?: number;
  next?: string;
  lesson?: string;
  href?: string;
  /** A manual step ticked */
  manualDone?: boolean;
  /** YYYY-MM-DD – when the step was first seen reached */
  reachedAt?: string;
}

/** The founder's own stay in a hub (CLAUDE.md "Admin › Launch – eigener House-Rhythmus"): where, which House, when, as what, whom it brought. */
export interface OwnStay {
  id: string;
  /** The hub ("Bangkok", "Bali · Canggu" …) */
  hub: string;
  /** The House on Simpulo, if it is one */
  houseId?: string;
  /** A name for it ("Bangkok House 1") */
  name: string;
  /** YYYY-MM-DD */
  from: string;
  to: string;
  role: "guest" | "host";
  /** New contacts met there – Marketing › Akquise contact ids (Founding Hosts among them count as hosts) */
  contactIds: string[];
  note: string;
}

export interface LaunchEvent {
  id: string;
  name: string;
  place: string;
  /** YYYY-MM-DD */
  date: string;
  kind: import("@/config/launch-cockpit").EventKind;
  contactIds: string[];
  note: string;
  /** An own dinner: venue reserved · 10–15 yes · 5-minute pitch · laptop to open Houses */
  dinnerChecks?: Partial<Record<(typeof import("@/config/launch-cockpit").DINNER_CHECKS)[number], boolean>>;
}

/** Admin › Launch › Budget: one expense. */
export interface LaunchExpense {
  id: string;
  category: import("@/config/launch-cockpit").ExpenseCategory;
  /** EUR */
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** The launch phase (0–4) */
  phase: number;
  note: string;
}

/** Content-Plan (CLAUDE.md "Marketing › Content-Plan"): one post – in the start grid (gridPos 1–12) and/or on a day of the weekly plan. */
export interface ContentPiece {
  id: string;
  title: string;
  format: import("@/config/content-plan").ContentFormat;
  source: import("@/config/content-plan").ContentSource;
  /** Target group (config/audiences.ts id); null = none */
  audience: string | null;
  /** The first line – English */
  hook: string;
  /** Three content steps (what happens in it, in order) */
  steps?: string[];
  /** What it's made from (footage, screen recording …) */
  material?: string;
  /** Its length, e.g. "20–30 s" */
  length?: string;
  stage: import("@/config/content-plan").ContentStage;
  pinned: boolean;
  /** Its place in the start grid (1–12); null = not in it */
  gridPos: number | null;
  /** Publishing day (YYYY-MM-DD); null = not planned yet */
  date: string | null;
  platforms: import("@/config/content-plan").ContentPlatform[];
  /** The link in its bio / caption, with ?src= (Wachstum counts it) */
  trackingLink: string;
  note: string;
  /** A host's photos may be used (host posts; without it the stage stops at "Material") */
  photoPermission?: boolean;
  /** Whose account it goes out on (Kanäle); unset = the founder's */
  account?: import("@/config/content-plan").ContentAccount;
  /** Pinned videos: made by me or a freelancer, and what it cost (EUR) */
  madeBy?: "self" | "freelancer";
  cost?: number;
  /** The tool it's made with (host cards: Canva) */
  tool?: string;
  /** The series "Alone vs. crew" (the machine's stock): place, the price alone, the price per person in a House (est.) */
  series?: { name: "aloneVsCrew"; place: string; priceAlone: number; pricePerPerson: number };
  /** A repost: permission given by the creator (without it the stage stops at "Material") and whom it's from (@handle) */
  repostPermission?: boolean;
  creditHandle?: string;
  /** Made from an Akquise contact turning „Bestätigt“ */
  contactId?: string | null;
}

/** A UGC creator delivering clips: tier A content only · B creator-host · C ambassador. */
export interface UgcCreator {
  id: string;
  name: string;
  hub: string;
  tier: import("@/config/content-plan").UgcTier;
  clipsPerMonth: number;
  deliveredThisMonth: number;
  /** YYYY-MM-DD */
  contractUntil: string;
}

/** Geld › Kosten: what a cost is for. */
export type CostCategory = "tools" | "creator" | "marketing" | "other";

/** A cost entered by hand (Geld › Kosten): amount in EUR, its day, category; `recurring` = every month on that day from then on. */
export interface CostEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  category: CostCategory;
  recurring: boolean;
  note: string;
  /** Marketing only: the channel it paid for (the utm_source key of Wachstum › Kanäle, "" = direct); unset = not assigned */
  channel?: string;
}

/** A task added by hand to one week of the launch strategy. */
export interface LaunchCustomTask {
  id: string;
  /** The first day of its strategy week (YYYY-MM-DD) – for one added in Zeitplan the Monday of its due day */
  week: string;
  text: string;
  /** Added in Zeitplan › To-dos: its due day (else the week's Sunday) and group (else Marketing) */
  due?: string;
  group?: string;
}

/** One short in the content calendar: planned or published. */
export interface ContentPost {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  /** config/marketing.ts SHORT_CHANNELS */
  channel: string;
  status: "planned" | "published";
}

/** A content sprint: from–to (YYYY-MM-DD, both included). */
export interface ContentSprint {
  id: string;
  from: string;
  to: string;
  label: string;
}

/** Creator · community operator · connector · place/brand. */
export type PartnerKind = "creator" | "streamer" | "community" | "connector" | "brand";
/** What moves a contact or partner most: money · like-minded people · status (config/marketing.ts MOTIVATION_OFFERS). */
export type MarketingMotivation = "money" | "peers" | "status";
/** The creator ladder: 1 hosts themselves · 2 "{Name}'s people" · 3 "Curated by". */
export type PartnerLadder = 1 | 2 | 3;
export type PartnerAgreementStatus = "draft" | "active" | "ended";

/** One collaboration (Admin › Launch › Marketing › Partner). Admins only – never shown in the app. No payouts from here. */
export interface MarketingPartner {
  /** "mp-…" */
  id: string;
  /** The contact it grew from (Kontakte), if any */
  contactId: string | null;
  name: string;
  kind: PartnerKind;
  /** Geld · Gleichgesinnte · Status – unset = not judged yet */
  motivation?: MarketingMotivation;
  /** Followers / members across their channels */
  reach: number;
  channels: string[];
  ladder: PartnerLadder;
  foundingHost: boolean;
  /** Their account when they host (→ Admin › Hosts) */
  hostUserId: string | null;
  agreement: {
    /** Their share in % (of Simpulo's revenue from what they brought) */
    sharePercent: number;
    from: string | null;
    to: string | null;
    /** Their share only once the stay is paid */
    payoutAfterPaidStay: boolean;
    contentRights: string;
    collabPosts: boolean;
    contractUrl: string;
    status: PartnerAgreementStatus;
  };
  /** Linked Houses (besides the ones they host themselves) */
  houseIds: string[];
  /** Their own ref code – the link /?ref=<code> */
  refCode: string;
  content: { planned: number; delivered: number; approved: number };
  notes: { id: string; at: string; text: string }[];
  /** The next step and its due day (YYYY-MM-DD); due ones show in the Posteingang */
  nextStep: { text: string; due: string | null } | null;
  createdAt: string;
}

/** How a creator was written to. */
export type MarketingContactWay = "email" | "dm" | "form";
/** open → replied → demo seen → House opened; "later": not now (a launch mail only with consent). */
export type MarketingContactStatus = "open" | "replied" | "demo" | "house" | "later";

/** One creator on the marketing list (Admin › Launch › Marketing › Kontakte). Admins only – never shown in the app. */
export interface MarketingContact {
  /** "mc-…" – also the demo link's ?ref= */
  id: string;
  name: string;
  /** Their email, when known – a host application with the same email is linked to the contact */
  email?: string;
  /** Instagram, TikTok, YouTube … */
  channel: string;
  niche: string;
  /** Where the contact is (a hub – Marketing › Pipeline filters by the Fokus-Hubs of Analyse › Orte) */
  hub?: string;
  followers: number;
  contactWay: MarketingContactWay;
  /** The first message (YYYY-MM-DD); null = not written to yet */
  firstMessageAt: string | null;
  /** Follow-ups sent: 0–2 – after the second, quiet */
  followUps: 0 | 1 | 2;
  status: MarketingContactStatus;
  /** Agreed to the launch mail – with the date (YYYY-MM-DD) */
  launchConsent: boolean;
  launchConsentAt: string | null;
  /** Marked for the launch mail – only possible with consent */
  launchMail?: boolean;
  note: string;
  /** Creator · Streamer · Community-Betreiber · Connector · Ort/Marke – unset = not judged yet */
  kind?: PartnerKind;
  /** Geld · Gleichgesinnte · Status – unset = not judged yet; picks the "Passendes Angebot" */
  motivation?: MarketingMotivation;
  /** When the demo link was opened (set by the visit) */
  demoSeenAt?: string;
  createdAt: string;
}

/** A question for the tax advisor (Geld › Steuern): open → discussed → settled, with a note. */
export interface TaxQuestion {
  id: string;
  text: string;
  status: "open" | "discussed" | "settled";
  note: string;
}

/** Art of a journal line: income (service fees, Simpulo's share of host fees) · fee (Stripe) · refund · payout (passed on to hosts) · cost */
export type LedgerKind = "income" | "fee" | "refund" | "payout" | "cost";

/**
 * ONE line of the bookkeeping journal (lib/admin/ledger.ts – the one source for every financial export). Amounts in `currency`; `fxRate`
 * = EUR per unit (1 for EUR). Refunds are negative. Beyond the fixed fields: `partyId` (the host a payout went to – DAC7) and `receipt`
 * (the receipt's file name for costs and fees; null = missing).
 */
export interface LedgerEntry {
  /** YYYY-MM-DD */
  date: string;
  /** Belegnummer, "K-2026-0042" */
  receiptNo: string;
  kind: LedgerKind;
  net: number;
  /** Percent (19, 0 …) */
  taxRate: number;
  tax: number;
  gross: number;
  currency: string;
  fxRate: number;
  category: string;
  /** ISO 3166 alpha-2 */
  country: string;
  /** Kundenart for income and refunds; null for the rest */
  customerType: "private" | "business" | null;
  description: string;
  /** Stripe's id (ch_…, re_…, po_…, in_…); null without one */
  stripeRef: string | null;
  partyId: string | null;
  receipt: string | null;
}

/** Simpulo's business account (Geld › Steuern: the reserve against it). */
export interface BankBalance {
  account: string;
  balance: number;
  /** YYYY-MM-DD */
  at: string;
}

/** A host's tax data for DAC7 (Geld › Steuern); a missing field = not given yet. */
export interface HostTaxData {
  taxId?: string;
  address?: string;
  birthDate?: string;
}

/** Simpulo's own payouts from Stripe (Admin › Money): read here, changed only in Stripe. */
export interface PlatformPayouts {
  /** "daily" · "weekly" · "monthly" */
  schedule: string;
  /** The bank account on file at Stripe ("Qonto ••1234") */
  account: string;
  /** EUR, ready to pay out */
  available: number;
  next: { date: string; amount: number } | null;
  /** Stripe's payout settings */
  manageUrl: string;
}

/** Admin › Traffic – demo data until Google Analytics reports it (phase 4). */
export interface TrafficReport {
  visitorsPerWeek: readonly { week: string; visitors: number }[];
  countries: readonly { country: string; share: number }[];
  sources: readonly { source: string; share: number }[];
  /** The way to the sign-up, in order */
  funnel: readonly { step: "visit" | "house" | "joinTapped" | "signedUp"; count: number }[];
}

/** History the admin Cockpit and Money draw (lib/admin/metrics.ts), per month. */
export interface MetricsHistory {
  /** Oldest first; 0 = this month so far */
  fullHousesPerMonth: readonly { monthsAgo: number; full: number }[];
  /** What Simpulo kept per month, EUR */
  profitPerMonth: readonly { monthsAgo: number; profit: number }[];
  /**
   * The overview's monthly series (0 = this month so far): the north star "Gemeinsame Nächte" (people × nights in full Houses), the booking
   * volume (everything guests paid: rent, host fee, service fee, EUR), active users (searched, reserved, requested or stayed), new guests
   * (first stay), repeat guests (percent). The mock gives realistic values; the real source computes them from its records
   * (lib/admin/metrics.ts monthlySeries – repeat guests then only for this month).
   */
  series?: {
    sharedNights: readonly number[];
    bookingVolume: readonly number[];
    activeUsers: readonly number[];
    newGuests: readonly number[];
    repeatRate: readonly number[];
    /** Guests with at least one mutual choice after their House (percent; lib/admin/metrics.ts afterMetrics computes it from the records) */
    connectionRate?: readonly number[];
    /** Wert-Check: guests still in touch with someone of their crew 30 days after (percent, data point after.inTouch30) */
    stillInTouch?: readonly number[];
    /** Wert-Check: hosts whose second House over Simpulo followed within VALUE_CHECK.secondHouseWithinMonths (percent of the month's hosts) */
    secondHouse?: readonly number[];
    /** Wert-Check: new mutual connections (pairs who chose each other, after.mutual) per month */
    mutualPairs?: readonly number[];
  };
  /**
   * Admin › Wachstum: per month (0 = this month so far) the guests with a booking (paid their share) and how many of them have Simpulo
   * installed, by device – iPhone (Safari: Add to Home Screen) and Android (Chrome's install). The mock gives realistic values; the real
   * source needs the install records per account (data point app.installed, lib/install.ts app_installed) – until then "noch nicht messbar".
   */
  installs?: Readonly<Record<"ios" | "android", readonly { booked: number; installed: number }[]>>;
  /**
   * Admin › Wachstum › Verhalten: asking the host, per full month (oldest first, the last = last full month) – direct chats, those that led to
   * a request, the guest's messages before it, requests and those with a note. The mock gives realistic values; the real source counts its
   * chats and requests (lib/admin/metrics.ts askingHostMetrics).
   */
  asking?: readonly { chats: number; requested: number; guestMessages: number; requests: number; withNote: number }[];
  /**
   * The network as it stands (Übersicht › Qualität, Algorithmus › Netzwerk heute): pairs who lived together, repeat guests, days until
   * full. The mock gives realistic values; the real source computes them from its records (lib/admin/metrics.ts algorithmMetrics).
   */
  network?: NetworkStats;
  /**
   * Per House, how lively it is (Admin › Houses): days since its last request, the oldest unanswered request (hours), days until it was
   * full. The mock gives realistic values for some Houses (the others count as active); the real source reads the requests.
   */
  houseActivity?: Readonly<Record<string, { quietDays?: number; oldestPendingHours?: number; daysToFull?: number }>>;
  /**
   * The months before the last twelve (12 = a year ago, oldest first), for the overview's longer periods (8 quarters, every year): profit,
   * full Houses and the shared nights per month. The mock gives a plausible start (Jan 2024 on); the real source computes them from its records.
   */
  olderMonths?: readonly { monthsAgo: number; profit: number; full: number; sharedNights: number }[];
  /**
   * The overview's main numbers as they stood on the same day of the week, month and year before (Übersicht › change "like a stock"):
   * profit and full Houses of that month up to that day, the shares in percent. The real source computes profit and full Houses from its
   * records up to that day (lib/admin/metrics.ts getChange); the shares need stored daily snapshots (TODO(backend): a nightly aggregate).
   */
  snapshots?: Readonly<Record<"week" | "month" | "year", OverviewSnapshot>>;
  /**
   * Übersicht › Offene Houses: how many real Houses were open for requests at the end of the period compared with (Woche · Monat · Quartal ·
   * Jahr). The mock's Houses were nearly all created in October 2026, so counting them back would jump; the real source counts from the
   * Houses' creation and start dates (lib/admin/metrics.ts openHouses).
   */
  openHousesBefore?: Readonly<Record<"week" | "month" | "quarter" | "year", number>>;
  /**
   * Vision › Technik: what each provider cost over the last 12 months, EUR. ⚠ The mock gives example values; the real source reads the
   * invoices (TODO(backend): from billing exports – Google Cloud, Stripe fees, …).
   */
  providerCosts?: Readonly<Record<"firebase" | "stripe" | "analytics" | "maps" | "email", number>>;
}

/** The overview's numbers on one past day (see MetricsHistory.snapshots); null = not known. */
export interface OverviewSnapshot {
  profit: number | null;
  /** Admin › Houses: Houses that needed help that day */
  needsHelp?: number | null;
  /** The north star so far that month */
  sharedNights?: number | null;
  fullHouses: number | null;
  /** 0–100 */
  reservedShare: number | null;
  /** 0–100 */
  repeatRate: number | null;
}

/**
 * One House's outcome (Admin › Analyse): what it was, who came and what Simpulo kept – EUR. The mock gives two years of realistic Houses; the
 * real source derives them from its Houses, requests and payments (lib/admin/metrics.ts outcomesFromRecords).
 */
export interface HouseOutcome {
  id: string;
  hostId: string;
  topic: Vibe;
  nights: number;
  /** Crew size, host included */
  crewSize: number;
  /** config/accommodation.ts category id; null = not given */
  category: string | null;
  hub: string;
  tier: HostTier;
  /** YYYY-MM-DD */
  startDate: string;
  /** The guests who came (host not included) */
  guestIds: readonly string[];
  /** Their countries, in the same order (Admin › Analyse › Spektrum „Wer bucht“) – from their profiles; unset = unknown */
  guestCountries?: readonly (string | null)[];
  /** Their target groups (config/audiences.ts ids), in the same order (Admin › Analyse › Zielgruppen) – from their profiles; null = none */
  guestAudiences?: readonly (string | null)[];
  /** The host's target group */
  hostAudience?: string | null;
  /** EUR: what one guest paid for the stay (share + host fee, without the service fee) – Admin › Analyse › Orte */
  pricePerPerson?: number;
  /** How many of the guests found it on Explore (no invite or referral link) */
  viaExplore?: number;
  /** EUR: the guests' service fees */
  serviceFee: number;
  /** EUR: Simpulo's share of the host fees */
  hostFeeShare: number;
  /** null = it didn't fill */
  daysToFull: number | null;
  /** 0–1 */
  fillRate: number;
  /** Social depth (config/depth.ts); none = Balanced */
  depth?: "easy" | "balanced" | "deep";
  /** "Host from your place": the saved place it was a window of; null/unset = a place found for this House (Admin › Analyse › Ort-Herkunft) */
  placeId?: string | null;
  /** "Mit dir wieder" (data point after.again – the rating isn't built: only the mock's example values): crew pairs who answered, mutual "again" */
  againPairs?: number;
  againMutual?: number;
  /** The link to the place, normalised (lib/listings.ts) – with the link preview's title, nothing else of the other site */
  listing?: import("@/lib/listings").ListingRef & { title?: string };
  /** Admin › Analyse › Hosts: Crew House (the host earns nothing) or Hosted House (a host fee or an offer) */
  houseType?: "crew" | "hosted";
  /** EUR: the host fee per person (Hosted) */
  hostFeePerPerson?: number;
  /** Days from opening to the first request; null = none came */
  daysToFirstRequest?: number | null;
  /** How many of the guests came through the host's own link */
  viaHostLink?: number;
  /** Cancelled before anyone moved in */
  abandoned?: boolean;
  /** The host was a guest in a House before hosting this one */
  hostWasGuest?: boolean;
  /** Where Simpulo found this host (config/admin/hostTypes.ts POOLS); unset = unknown */
  hostPool?: import("@/config/admin/hostTypes").HostPool;
  /** The host's links: visitors, their requests, and how many of them opened another House page */
  hostLinkVisitors?: number;
  hostLinkRequests?: number;
  hostLinkBrowsed?: number;
  /** Requests from strangers by source */
  strangerSources?: { explore: number; search: number; notify: number; seo: number };
}

/** A guest's payment that didn't go through (Admin › Heute, "Geld"). */
export interface PaymentIssue {
  id: string;
  /** Stripe's PaymentIntent (pi_…) – „In Stripe öffnen“ in the inbox; mock issues have none */
  stripePaymentIntentId?: string;
  stayId: string;
  userId: string;
  /** In the House's currency */
  amount: number;
  /** "card_declined" · "insufficient_funds" · "expired_card" */
  reason: string;
  /** ISO */
  at: string;
}

export interface NetworkStats {
  mutualPairs: number;
  allPairs: number;
  peopleWithMutual: number;
  guests: number;
  repeatGuests: number;
  fullHouses: number;
  medianDaysToFull: number | null;
  daysToFullBuckets: readonly { key: string; count: number }[];
  /**
   * Gegenseitiges „Mit dir wieder“ (data point after.again, the rating after the stay – not built yet): crew pairs who both answered, and
   * those who both said "again". Only the mock has example values; the real source until the rating exists: none.
   */
  againPairs?: number;
  againMutual?: number;
  /** Bookings (accepted guests in real Houses) and how many came through an invite (link or the invite sheet) or through Your people (someone
   *  of theirs was already in the crew) – example values in the mock; the real source counts its records (lib/admin/metrics.ts networkBookings) */
  bookings?: number;
  bookingsViaInvite?: number;
  bookingsViaPeople?: number;
}

/** A hypothesis's current value and verdict (config/hypotheses.ts) */
export interface HypothesisResult {
  current: string;
  status: HypothesisStatus;
}

/** The platform phases in order (config/platform.ts); in dev the Dev menu's "Phase" picks one and the mock data set that goes with it. */
export const PLATFORM_PHASES = ["prelaunch", "beta", "live"] as const satisfies readonly PlatformPhase[];

export interface DataAdapter {
  getData(phase: PlatformPhase): AppData;
  getHouses(): Stay[];
  getUsers(): User[];
  getJoinRequests(): JoinRequest[];
  /** The saved searches a data state starts with */
  getSavedSearches(phase: PlatformPhase): readonly SavedSearch[];
  /** Houses from outside waiting for their host */
  getClaimableHouses(): Stay[];
  /** Who a past demo session is logged in as; null in production */
  defaultUserId: string | null;
  installedUsers: ReadonlySet<string>;
  /** Dev menu: one person per Your houses layout – a new account, a guest who never hosted, a host; null in production */
  devPersonas: { new: string; guest: string; host: string } | null;
  paidUsers(stayId: string): string[];
  /** Earlier Houses of a host, for Earnings (the real source: the payout records) */
  pastEarnings(userId: string): PastEarning[];
  previewForUrl(url: string, fallbackTitle?: string): LinkPreview;
  withAttribution(requests: JoinRequest[], stays: Stay[]): JoinRequest[];
  /** "Host from your place": the saved places a data state starts with, and its Houses with their `placeId` (windows) */
  withPlaces(stays: Stay[]): { stays: Stay[]; places: Place[] };
  withChatHistory(threads: Thread[], seed: { stays: Stay[]; users: User[]; joinRequests: JoinRequest[] }): { threads: Thread[]; lastReadAt: Record<string, string> };
  growthEvents(seed: { stays: Stay[]; joinRequests: JoinRequest[]; payments: Payment[] }): GrowthEvent[];
  /**
   * The next page of an ordered list (Open Houses, Your houses, Updates), after the cursor. The mock pages the list it is handed, after a short
   * delay; the real source runs the list's query with startAfter(cursor) + limit and ignores `list`.
   */
  loadPage<T>(list: readonly T[], keyOf: (item: T) => string, request: PageRequest): Promise<Page<T>>;
  /** A photo's lower third, measured once (scripts/image-meta.mjs; later on upload): its dark tint and mean lightness – null when unknown */
  getPhotoMeta(src: string): PhotoMeta | null;
  /** The admin collections a data state starts with (the browser keeps its own changes, lib/admin/store.ts) */
  getAdminData(): AdminData;
  /** Admin › Traffic: demo numbers in the mock, null until the analytics source exists */
  getTrafficReport(): TrafficReport | null;
  /** Admin: the history behind the Cockpit – mock months; null where the real source computes it from its records */
  getMetricsHistory(): MetricsHistory | null;
  /** Admin › Data & Algorithm: where each hypothesis stands, by its id (missing = not measured yet) */
  getHypothesisResults(): Readonly<Record<string, HypothesisResult>>;
  /** Admin › Money: Simpulo's payout settings and balance at Stripe; null until it's connected */
  getPlatformPayouts(): PlatformPayouts | null;
  /** Admin › Analyse: the Houses' outcomes – mock history; null where the real source derives them from its records */
  getHouseOutcomes(): HouseOutcome[] | null;
  /** Admin › Heute: payments that failed – mock cases; null until Stripe reports them */
  getPaymentIssues(): PaymentIssue[] | null;
  /** Geld › Steuern: the bookkeeping journal – mock example data; the real source builds it from Stripe and the bank (null until then) */
  getLedger(): LedgerEntry[] | null;
  /** Geld › Steuern: the business account's balance (Qonto) – mock; null until the bank is connected */
  getBankBalance(): BankBalance | null;
  /**
   * Admin › Übersicht „● live“: how many people are on Simpulo right now (a visit in the last 5 minutes). The mock simulates it; the real
   * source needs Simpulo's own visitor count (Firebase phase, TODO(firestore): a presence count per minute) – until then null.
   */
  getLiveVisitors(): number | null;
  /** Geld › Einnahmequellen: what a lab with status „Einnahme“ earns a month, by lab id – mock values; the real source later (null) */
  getLabRevenue(): Readonly<Record<string, number>> | null;
  /** Geld › Steuern › DAC7: hosts' tax data by user id – mock; the real source from the payout onboarding */
  getHostTaxData(): Readonly<Record<string, HostTaxData>>;
}
