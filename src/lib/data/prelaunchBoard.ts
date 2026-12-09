// Admin › Pre-Launch (CLAUDE.md "Admin › Pre-Launch"): the board's own lists – the host pipeline, the pre-launch
// posts, the notes from Phase 0 (Bangkok), the ticked tasks and the pitch texts. Kept in AdminData.prelaunchBoard (mock: localStorage via
// lib/admin/store.ts); Firestore later: prelaunch/{board} with subcollections hosts, places, posts, insights – admins only.
// Everything else on the page (Houses online, the waitlist, Places live) is read from the live data, never copied here.

export const PRELAUNCH_HOST_TYPES = ["pro", "creator", "nomad"] as const;
export type PrelaunchHostType = (typeof PRELAUNCH_HOST_TYPES)[number];
export const HOST_STAGES = ["candidate", "contacted", "call", "onboarded", "live"] as const;
export type HostStage = (typeof HOST_STAGES)[number];
export interface PrelaunchHost {
  id: string;
  name: string;
  type: PrelaunchHostType;
  city: string;
  stage: HostStage;
  /** The next step, in a few words */
  next: string;
  /** Their own ?src= (the waitlist counts its sign-ups) */
  src: string;
  founding: boolean;
}

// The Places pipeline is the owner pipeline (lib/data/ownerLeads.ts) – Pre-Launch › Places reads it, never a second list.

export const POST_PILLARS = ["transformation", "houses", "remote", "hosts"] as const;
export type PostPillar = (typeof POST_PILLARS)[number];
export const POST_STATUSES = ["idea", "filmed", "edited", "posted"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];
export interface PrelaunchPost {
  id: string;
  title: string;
  pillar: PostPillar;
  status: PostStatus;
}

export const INSIGHT_KINDS = ["talk", "message", "works", "fails"] as const;
export type InsightKind = (typeof INSIGHT_KINDS)[number];
export interface PrelaunchInsight {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  kind: InsightKind;
  text: string;
}

export interface PrelaunchBoard {
  hosts: PrelaunchHost[];
  posts: PrelaunchPost[];
  insights: PrelaunchInsight[];
  /** Ticked tasks (week plan, launch day): key → when */
  checks: Record<string, string>;
  /** The pitch texts per host type as edited (unset: the template) */
  pitches: Partial<Record<PrelaunchHostType, string>>;
}

/** ⚠ MOCK: a board in the middle of the pre-launch. */
export function mockPrelaunchBoard(): PrelaunchBoard {
  const h = (id: string, name: string, type: PrelaunchHostType, city: string, stage: HostStage, next: string, founding: boolean): PrelaunchHost => ({ id, name, type, city, stage, next, src: `host-${id}`, founding });
  return {
    hosts: [
      h("h1", "Maya", "pro", "Canggu", "live", "Zweites House planen", true),
      h("h2", "Jonas", "creator", "Canggu", "onboarded", "Fotos fürs House", true),
      h("h3", "Priya", "pro", "Ubud", "call", "Call am Donnerstag", false),
      h("h4", "Leo", "nomad", "Bangkok", "live", "Story-Bild schicken", true),
      h("h5", "Sofia", "creator", "Lisbon", "contacted", "Nachfassen", false),
      h("h6", "Kenji", "nomad", "Chiang Mai", "candidate", "Anschreiben", false),
      h("h7", "Amara", "pro", "Uluwatu", "onboarded", "House veröffentlichen", true),
      h("h8", "Tom", "nomad", "Canggu", "call", "Call vereinbaren", false),
      h("h9", "Zara", "creator", "Mexico City", "candidate", "Anschreiben", false),
      h("h10", "Nico", "nomad", "Koh Phangan", "contacted", "Antwort abwarten", false),
      h("h11", "Freya", "pro", "Ericeira", "live", "Erinnerung T–1", true),
      h("h12", "Mateo", "nomad", "Medellín", "candidate", "Im Coworking ansprechen", false),
    ],
    posts: [
      { id: "c1", title: "Allein in Bangkok vs. mit Crew", pillar: "transformation", status: "posted" },
      { id: "c2", title: "Rundgang: Villa in Canggu", pillar: "houses", status: "edited" },
      { id: "c3", title: "Ein Tag remote im House", pillar: "remote", status: "filmed" },
      { id: "c4", title: "Maya öffnet ihr erstes House", pillar: "hosts", status: "idea" },
      { id: "c5", title: "Was 4 Wochen mit Fremden verändern", pillar: "transformation", status: "idea" },
      { id: "c6", title: "Drei Houses, drei Stile", pillar: "houses", status: "idea" },
    ],
    insights: [
      { id: "i1", date: "2027-01-18", kind: "talk", text: "Zwei Nomaden im Coworking: wollen keine Coliving-Firma, sondern Leute wie sie." },
      { id: "i2", date: "2027-01-22", kind: "message", text: "„Find your people for a month“ kommt besser an als „Share a place“." },
      { id: "i3", date: "2027-01-29", kind: "works", text: "Persönlicher Link mit ?src= pro Host – Leute melden sich lieber über jemanden, den sie kennen." },
      { id: "i4", date: "2027-02-04", kind: "fails", text: "Der Preis „ab €400 pp“ ohne Zimmer-Infos wirkt unseriös." },
    ],
    checks: {},
    pitches: {},
  };
}
