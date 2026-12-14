// Admin › Marketing › Kontakte (CLAUDE.md "Marketing › Kontakte"): a small CRM – who we talk to, where, and what's next. Instagram and WhatsApp
// are channels, this list is the memory. Only what the work together needs, the source noted, deleted on request. Mock data with invented
// names (no real people); later Firestore `contacts/{id}`, admins only.

export type ContactKind = "creator" | "landlord" | "host" | "partner" | "investor" | "other";
export type ContactChannel = "instagram" | "whatsapp" | "email" | "inPerson";
export type ContactStatus = "new" | "contacted" | "replied" | "active" | "paused" | "declined";

export const CONTACT_KINDS: readonly ContactKind[] = ["creator", "landlord", "host", "partner", "investor", "other"];
export const CONTACT_CHANNELS: readonly ContactChannel[] = ["instagram", "whatsapp", "email", "inPerson"];
export const CONTACT_STATUSES: readonly ContactStatus[] = ["new", "contacted", "replied", "active", "paused", "declined"];

export interface ContactLogEntry {
  /** YYYY-MM-DD */
  at: string;
  text: string;
}

export interface CrmContact {
  id: string;
  name: string;
  kind: ContactKind;
  channel: ContactChannel;
  /** Instagram handle (without @), WhatsApp number (+66…) or e-mail address; in person: empty */
  handle: string;
  city: string;
  status: ContactStatus;
  /** YYYY-MM-DD */
  lastContact: string | null;
  nextStep: { text: string; due: string | null } | null;
  notes: string;
  /** Where we met */
  source: string;
  creatorCode?: string;
  followers?: number;
  log: ContactLogEntry[];
}

/** The channel's link: Instagram profile, WhatsApp chat (wa.me), mailto – none in person or without a handle. */
export function contactHref(c: Pick<CrmContact, "channel" | "handle">): string | null {
  const h = c.handle.trim();
  if (!h) return null;
  if (c.channel === "instagram") return `https://instagram.com/${encodeURIComponent(h.replace(/^@/, ""))}`;
  if (c.channel === "whatsapp") {
    const digits = h.replace(/\D/g, "");
    return digits ? `https://wa.me/${digits}` : null;
  }
  if (c.channel === "email") return `mailto:${h}`;
  return null;
}

/** Is the next step past its date (before `today`, YYYY-MM-DD)? */
export const isOverdue = (c: Pick<CrmContact, "nextStep" | "status">, today: string) => Boolean(c.nextStep?.due && c.nextStep.due < today && c.status !== "declined");

/** Invented people only. */
export const MOCK_CONTACTS: readonly CrmContact[] = [
  { id: "c01", name: "Mila Varga", kind: "creator", channel: "instagram", handle: "mila.slowtravels", city: "Canggu", status: "active", lastContact: "2026-12-08", nextStep: { text: "Collab-Video „Day in my life“ abstimmen", due: "2026-12-18" }, notes: "Mag ruhige Formate, filmt selbst.", source: "Coworking Canggu", creatorCode: "MILA10", followers: 24_000, log: [{ at: "2026-11-20", text: "Angeschrieben (DM)" }, { at: "2026-11-24", text: "Antwort, Call vereinbart" }, { at: "2026-12-08", text: "Bedingungen bestätigt" }] },
  { id: "c02", name: "Jonah Reyes", kind: "creator", channel: "instagram", handle: "jonah.onthemove", city: "Bangkok", status: "contacted", lastContact: "2026-12-05", nextStep: { text: "Nachfassen", due: "2026-12-12" }, notes: "", source: "Instagram-Suche #digitalnomad", followers: 41_000, log: [{ at: "2026-12-05", text: "Angeschrieben (DM)" }] },
  { id: "c03", name: "Priya Anand", kind: "creator", channel: "email", handle: "priya.anand@example.org", city: "Lisbon", status: "replied", lastContact: "2026-12-10", nextStep: { text: "Creator-Bedingungen schicken", due: "2026-12-16" }, notes: "Größerer Account, lieber per Mail.", source: "Empfehlung von Mila", followers: 112_000, log: [{ at: "2026-12-02", text: "Mail geschickt" }, { at: "2026-12-10", text: "Interesse, will Zahlen sehen" }] },
  { id: "c04", name: "Kiet Nguyen", kind: "creator", channel: "instagram", handle: "kiet.codes.abroad", city: "Da Nang", status: "new", lastContact: null, nextStep: { text: "Erste DM schreiben", due: "2026-12-15" }, notes: "", source: "TikTok", followers: 9_800, log: [] },
  { id: "c05", name: "Somchai Prasert", kind: "landlord", channel: "whatsapp", handle: "+66 81 234 5678", city: "Chiang Mai", status: "active", lastContact: "2026-12-09", nextStep: { text: "Fotos der Zimmer anfragen", due: "2026-12-11" }, notes: "Haus mit 5 Zimmern in Nimman, ganzjährig frei außer März.", source: "Persönlich vor Ort", log: [{ at: "2026-11-28", text: "Besichtigung" }, { at: "2026-12-09", text: "Zusage für Listing" }] },
  { id: "c06", name: "Wayan Putra", kind: "landlord", channel: "whatsapp", handle: "+62 812 3456 7890", city: "Ubud", status: "contacted", lastContact: "2026-12-03", nextStep: { text: "Preis für 1 Monat klären", due: "2026-12-10" }, notes: "Villa, 4 Zimmer.", source: "Facebook-Gruppe Ubud Rentals", log: [{ at: "2026-12-03", text: "Angeschrieben" }] },
  { id: "c07", name: "Clara Mendes", kind: "landlord", channel: "email", handle: "clara.mendes@example.org", city: "Lisbon", status: "paused", lastContact: "2026-11-15", nextStep: { text: "Im Februar wieder melden", due: "2027-02-01" }, notes: "Wohnung erst ab Frühjahr frei.", source: "Kontaktformular /owners", log: [{ at: "2026-11-15", text: "Bewerbung über /owners" }] },
  { id: "c08", name: "Tomás Herrera", kind: "host", channel: "instagram", handle: "tomas.surfhouse", city: "Canggu", status: "active", lastContact: "2026-12-11", nextStep: { text: "Erstes House eröffnen", due: "2026-12-20" }, notes: "Will ein Surf-House im März.", source: "Surfcamp Canggu", log: [{ at: "2026-12-01", text: "Kennengelernt" }, { at: "2026-12-11", text: "Call, Founding Host" }] },
  { id: "c09", name: "Lena Brandt", kind: "host", channel: "whatsapp", handle: "+49 151 2345678", city: "Bangkok", status: "replied", lastContact: "2026-12-07", nextStep: { text: "Founding-Link schicken", due: "2026-12-09" }, notes: "", source: "Nomad-Meetup Bangkok", log: [{ at: "2026-12-07", text: "Antwort auf DM" }] },
  { id: "c10", name: "Arjun Mehta", kind: "host", channel: "inPerson", handle: "", city: "Bangkok", status: "declined", lastContact: "2026-11-30", nextStep: null, notes: "Kein Interesse am Hosten, vielleicht als Gast.", source: "Coworking Ari", log: [{ at: "2026-11-30", text: "Abgesagt" }] },
  { id: "c11", name: "Nomad Hub Ari", kind: "partner", channel: "email", handle: "hello@nomadhub.example.org", city: "Bangkok", status: "contacted", lastContact: "2026-12-06", nextStep: { text: "Termin für Infoabend", due: "2026-12-17" }, notes: "Coworking, möchte Events zusammen machen.", source: "Persönlich vor Ort", log: [{ at: "2026-12-06", text: "Mail mit Idee geschickt" }] },
  { id: "c12", name: "Sun Yoga Canggu", kind: "partner", channel: "instagram", handle: "sunyoga.canggu", city: "Canggu", status: "new", lastContact: null, nextStep: null, notes: "", source: "Instagram", log: [] },
  { id: "c13", name: "Marta Lindqvist", kind: "investor", channel: "email", handle: "marta.lindqvist@example.org", city: "Lisbon", status: "replied", lastContact: "2026-12-04", nextStep: { text: "Kennzahlen nach dem Launch schicken", due: "2027-05-20" }, notes: "Angel, interessiert an Community-Produkten.", source: "Empfehlung", log: [{ at: "2026-12-01", text: "Intro per Mail" }, { at: "2026-12-04", text: "Antwort: nach dem Launch" }] },
  { id: "c14", name: "Ben Okafor", kind: "other", channel: "whatsapp", handle: "+66 92 345 6789", city: "Koh Phangan", status: "paused", lastContact: "2026-11-22", nextStep: null, notes: "Fotograf, eventuell für Place-Fotos.", source: "Persönlich vor Ort", log: [{ at: "2026-11-22", text: "Kennengelernt" }] },
];
