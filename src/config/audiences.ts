// Admin › Analyse › Zielgruppen (CLAUDE.md "Analyse › Zielgruppen"): who uses Simpulo, and how often – our assumptions per group next to
// what the data shows. The start values are ASSUMPTIONS; they're edited in Admin (AdminData.audiences, over these). Firestore-ready: one
// document per group (`audiences/{id}`: name, role, usage { min, max }, duration, value, note, channels, pitch). The id never changes, the name may.
// Names and notes are data (editable), not interface words – German, like the rest of the admin.

export type AudienceRole = "guest" | "host" | "both";

export interface Audience {
  /** Fixed id (also the value of User.audience) */
  id: string;
  name: string;
  role: AudienceRole;
  /** Estimated Houses per person per year, from–to */
  usage: { min: number; max: number };
  /** Estimated length of a stay (free text, e.g. "1–4 Wochen") */
  duration: string;
  /** How valuable the group is for Simpulo, 1–3 */
  value: 1 | 2 | 3;
  note: string;
  /** Where we reach them (free texts, e.g. "Instagram #digitalnomad") */
  channels: string[];
  /** How we speak to them – one sentence, English (it goes to them); the first sentence of their Akquise template */
  pitch: string;
}

/** The start values (assumptions), most usage first. */
export const AUDIENCES: readonly Audience[] = [
  { id: "locals", name: "Locals mit eigenem Haus", role: "host", usage: { min: 12, max: 16 }, duration: "1–2 Wochen", value: 3, note: "", channels: ["Facebook-Gruppen Villa share", "Airbnb-Hosts vor Ort", "Coworking-Aushänge"], pitch: "You already have the place – fill it a few weeks at a time with people who share your thing." },
  { id: "fullTimeNomads", name: "Vollzeit-Nomaden", role: "both", usage: { min: 6, max: 12 }, duration: "2–4 Wochen", value: 3, note: "", channels: ["Instagram #digitalnomad", "Nomad List", "Facebook-Gruppen Bali / Lisbon Nomads"], pitch: "You move every few weeks anyway – why not with people you'd actually want to live with?" },
  { id: "proHosts", name: "Profi-Hosts", role: "host", usage: { min: 6, max: 12 }, duration: "1–2 Wochen", value: 3, note: "", channels: ["LinkedIn Retreat-Organisatoren", "Coliving-Betreiber", "Retreat Guru / BookRetreats"], pitch: "Run your stays on Simpulo: your crew finds you, pays through us, and you keep doing what you love." },
  { id: "expats", name: "Expats / Short Trips", role: "guest", usage: { min: 4, max: 8 }, duration: "2–5 Nächte", value: 2, note: "", channels: ["Facebook-Gruppen Expats in …", "InterNations", "Meetup"], pitch: "Short trips with people from your new city – a long weekend away, already with friends." },
  { id: "creators", name: "Creator", role: "both", usage: { min: 3, max: 6 }, duration: "1–2 Wochen", value: 3, note: "", channels: ["Instagram #creator", "TikTok", "YouTube"], pitch: "Open a House for your community – a few weeks together around the thing your people love." },
  { id: "eventTravellers", name: "Event-Reisende", role: "both", usage: { min: 2, max: 4 }, duration: "3–7 Nächte", value: 2, note: "", channels: ["Event-Communities (Festivals, Marathons)", "Reddit r/festivals", "Discord-Server"], pitch: "Going to the same event? Share a House with people heading there too." },
  { id: "partTimeNomads", name: "Teilzeit-Nomaden", role: "guest", usage: { min: 2, max: 4 }, duration: "2–4 Wochen", value: 2, note: "", channels: ["Instagram #remotework", "Reddit r/digitalnomad", "Workation-Newsletter"], pitch: "A month away from home, with a crew that works and lives like you." },
  { id: "sabbatical", name: "Sabbatical", role: "guest", usage: { min: 2, max: 4 }, duration: "3–6 Wochen", value: 2, note: "", channels: ["LinkedIn Career Break", "Reddit r/sabbatical", "Blogs zu Auszeiten"], pitch: "Taking time off? Spend part of it living with people who are doing the same." },
  { id: "workation", name: "Remote / Workation", role: "guest", usage: { min: 1, max: 3 }, duration: "1–3 Wochen", value: 2, note: "", channels: ["LinkedIn Remote Jobs", "Slack-Communities Remote", "Instagram #workation"], pitch: "Work remotely for a week or two – from a House with people who get it." },
  { id: "founders", name: "Founder / Teams", role: "host", usage: { min: 1, max: 3 }, duration: "1–2 Wochen", value: 2, note: "", channels: ["LinkedIn Founder", "Indie Hackers", "Startup-Slack-Gruppen"], pitch: "Take your team or founder friends away for a sprint – one House, one focus." },
  { id: "sportGroups", name: "Sportgruppen", role: "host", usage: { min: 1, max: 3 }, duration: "1 Woche", value: 2, note: "", channels: ["Strava-Clubs", "Vereins-Newsletter", "Instagram #trainingcamp"], pitch: "A training week together – surf, run or lift, and live under one roof." },
  { id: "silverNomads", name: "Silver Nomads", role: "guest", usage: { min: 1, max: 3 }, duration: "2–6 Wochen", value: 1, note: "", channels: ["Facebook-Gruppen 50+ Travel", "Newsletter Slow Travel", "Reddit r/solotravel"], pitch: "Travel slowly and not alone – a few weeks with people who like the same pace." },
  { id: "friendGroups", name: "Freundesgruppen", role: "host", usage: { min: 1, max: 2 }, duration: "3–7 Nächte", value: 1, note: "", channels: ["WhatsApp-Gruppen", "Instagram Stories", "Mund-zu-Mund"], pitch: "Plan the next trip with your friends – and fill the free rooms with people like you." },
  { id: "learners", name: "Studenten / Lernende", role: "guest", usage: { min: 1, max: 2 }, duration: "1–4 Wochen", value: 1, note: "", channels: ["Uni-Gruppen", "Sprachschulen", "Instagram #studyabroad"], pitch: "Learn somewhere new and live with people doing the same." },
];

export type AudienceId = string;

/** The groups as they stand now: the start values with what was edited in Admin (AdminData.audiences). */
export function audiencesWith(edits: Record<string, Partial<Omit<Audience, "id">>> | undefined): Audience[] {
  // Channels and the pitch replace the start values whole when edited.
  return AUDIENCES.map((a) => ({ ...a, ...edits?.[a.id], usage: { ...a.usage, ...edits?.[a.id]?.usage } }));
}

/** The middle of the assumed range – the bar "Annahme". */
export const assumedUsage = (a: Audience) => (a.usage.min + a.usage.max) / 2;

/** A deviation from the assumption above this share is marked (Admin › Analyse › Zielgruppen). */
export const AUDIENCE_DEVIATION_MARK = 0.5;
