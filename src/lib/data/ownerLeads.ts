// Owner acquisition (CLAUDE.md "Owner-Akquise"): one pipeline of owners and agencies – found by hand (cold, only ever written to by hand via
// the templates) or applied themselves on /owners (then, and only then, the email flow runs). Kept in AdminData.ownerLeads (mock:
// localStorage via lib/admin/store.ts); Firestore later: ownerLeads/{id}, admins only – the /owners form writes through a Cloud Function.
// Pre-Launch › Places reads this same list (never a second one).

export const OWNER_STAGES = ["found", "contacted", "applied", "review", "live", "rejected"] as const;
export type OwnerStage = (typeof OWNER_STAGES)[number];
/** The pipeline's columns in order (rejected stands beside them) */
export const OWNER_PIPELINE: readonly OwnerStage[] = ["found", "contacted", "applied", "review", "live"];

export const OWNER_CHANNELS = ["agency", "facebook", "linkedin", "contactForm", "personal", "owners"] as const;
export type OwnerChannel = (typeof OWNER_CHANNELS)[number];
/** The channels written to by hand (templates); "owners" is the self-application on /owners. */
export const COLD_CHANNELS: readonly OwnerChannel[] = ["agency", "facebook", "linkedin", "contactForm", "personal"];

export const OWNER_PLACE_TYPES = ["house", "apartment", "loft"] as const;
export type OwnerPlaceType = (typeof OWNER_PLACE_TYPES)[number];

export interface OwnerLead {
  id: string;
  name: string;
  email?: string;
  country: string;
  city: string;
  /** An owner, or an agency managing several places */
  kind: "owner" | "agency";
  /** Agencies: how many places they manage */
  properties?: number;
  type: OwnerPlaceType;
  bedrooms?: number;
  /** Photos or website */
  link?: string;
  message?: string;
  channel: OwnerChannel;
  stage: OwnerStage;
  /** The next step, in a few words */
  next: string;
  /** Last contact (ISO) – the reminders count from it */
  lastContact: string;
  createdAt: string;
  /** Their places on Simpulo (Place ids) – shown once they're live */
  placeIds: string[];
  /** The email flow (self-applied only): paused, approved (onboarding checklist), live (confirmation), a call booked */
  flow?: { paused?: boolean; callBookedAt?: string; approvedAt?: string; liveAt?: string };
}

/** The email flow – it starts only after an application on /owners (never cold). `after` from the application, or from the event. */
export const OWNER_FLOW = [
  { id: "confirm", from: "applied", days: 0 },
  { id: "howItWorks", from: "applied", days: 1 },
  { id: "reminder", from: "applied", days: 4 },
  { id: "onboarding", from: "approved", days: 0 },
  { id: "liveConfirm", from: "live", days: 0 },
] as const;
export type OwnerFlowStep = (typeof OWNER_FLOW)[number]["id"];

/** Reminders for me: nothing happened for this many days. */
export const OWNER_REMINDER_DAYS = [3, 7] as const;

const DAY_MS = 86_400_000;
const at = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY_MS).toISOString();

/**
 * The flow of one owner (mock – nothing is sent; the Firebase phase sends them): each step's time and state – sent (its time has come),
 * planned, skipped (the reminder once a call is booked) or waiting (its event hasn't happened). Paused: nothing after now goes out.
 */
export function flowOf(lead: OwnerLead, now: number) {
  if (lead.channel !== "owners") return null;
  const base = { applied: lead.createdAt, approved: lead.flow?.approvedAt, live: lead.flow?.liveAt };
  return OWNER_FLOW.map((step) => {
    const from = base[step.from];
    if (!from) return { id: step.id, at: null, state: "waiting" as const };
    const when = at(from, step.days);
    if (step.id === "reminder" && lead.flow?.callBookedAt && lead.flow.callBookedAt <= when) return { id: step.id, at: when, state: "skipped" as const };
    if (Date.parse(when) <= now) return { id: step.id, at: when, state: "sent" as const };
    return { id: step.id, at: when, state: lead.flow?.paused ? ("paused" as const) : ("planned" as const) };
  });
}

/** The next planned email of an owner's flow (null: none). */
export function nextEmailOf(lead: OwnerLead, now: number) {
  return flowOf(lead, now)?.find((s) => s.state === "planned") ?? null;
}

/** Days since the last contact. */
export const daysSince = (lead: OwnerLead, now: number) => Math.floor((now - Date.parse(lead.lastContact)) / DAY_MS);

/** Open leads where nothing happened for at least 3 days (the reminders). */
export function staleLeads(leads: readonly OwnerLead[], now: number) {
  return leads.filter((l) => l.stage !== "live" && l.stage !== "rejected" && daysSince(l, now) >= OWNER_REMINDER_DAYS[0]).toSorted((a, b) => daysSince(b, now) - daysSince(a, now));
}

/** ⚠ MOCK: a pipeline in the middle of the pre-launch – agencies, cold contacts, self-applications; two live owners with their places. */
export function mockOwnerLeads(): OwnerLead[] {
  const l = (id: string, name: string, kind: OwnerLead["kind"], city: string, country: string, type: OwnerPlaceType, channel: OwnerChannel, stage: OwnerStage, next: string, lastContact: string, extra: Partial<OwnerLead> = {}): OwnerLead => ({
    id, name, kind, city, country, type, channel, stage, next, lastContact, createdAt: extra.createdAt ?? lastContact, placeIds: [], ...extra,
  });
  return [
    l("ol1", "Bali Villa Collective", "agency", "Canggu", "Indonesia", "house", "agency", "review", "Vertrag schicken", "2026-12-04T10:00:00Z", { properties: 14, email: "hello@balivillas.example" }),
    l("ol2", "Made Surya", "owner", "Canggu", "Indonesia", "house", "personal", "live", "Zweites Haus ansprechen", "2026-12-01T09:00:00Z", { placeIds: ["pl-bali-canggu"] }),
    l("ol3", "Ari Homes Bangkok", "agency", "Bangkok", "Thailand", "house", "linkedin", "live", "Weitere Objekte listen", "2026-11-28T08:00:00Z", { properties: 6, placeIds: ["pl-bkk-ari", "pl-bkk-thonglor"] }),
    l("ol4", "Ketut Wirawan", "owner", "Ubud", "Indonesia", "house", "facebook", "contacted", "Nachfassen", "2026-12-02T12:00:00Z"),
    l("ol5", "Lisboa Stays", "agency", "Lisbon", "Portugal", "apartment", "contactForm", "contacted", "Antwort abwarten", "2026-11-25T15:00:00Z", { properties: 22 }),
    l("ol6", "Ana Ferreira", "owner", "Ericeira", "Portugal", "house", "owners", "applied", "Call vereinbaren", "2026-12-06T18:00:00Z", { email: "ana@example.com", bedrooms: 4, link: "https://example.com/casa-ana", message: "We rent it out in winter only.", createdAt: "2026-12-06T18:00:00Z" }),
    l("ol7", "Somchai P.", "owner", "Chiang Mai", "Thailand", "house", "owners", "applied", "Call am Freitag", "2026-12-03T07:30:00Z", { email: "somchai@example.com", bedrooms: 5, createdAt: "2026-12-03T07:30:00Z", flow: { callBookedAt: "2026-12-05T09:00:00Z" } }),
    l("ol8", "Casa Roma Norte", "owner", "Mexico City", "Mexico", "loft", "owners", "review", "Fotos prüfen", "2026-11-30T20:00:00Z", { email: "roma@example.com", bedrooms: 4, createdAt: "2026-11-22T20:00:00Z", flow: { callBookedAt: "2026-11-24T16:00:00Z", approvedAt: "2026-11-30T20:00:00Z" } }),
    l("ol9", "Koh Phangan Retreats", "agency", "Koh Phangan", "Thailand", "house", "agency", "found", "Anschreiben", "2026-11-20T10:00:00Z", { properties: 9 }),
    l("ol10", "Laureles Living", "owner", "Medellín", "Colombia", "house", "facebook", "found", "Anschreiben", "2026-11-18T10:00:00Z"),
    l("ol11", "Tenerife Sun Homes", "agency", "Tenerife", "Spain", "house", "linkedin", "rejected", "–", "2026-11-15T10:00:00Z", { properties: 30, message: "Nur Ferienwohnungen für Paare." }),
  ];
}
