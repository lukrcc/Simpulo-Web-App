// Admin › Marketing › Akquise: winning the first 100 Founding Hosts before the launch. The data model and its numbers – pure, no clock,
// no storage – so the same shapes move to Firestore later (TODO(firestore): collection `acquisitionContacts`, admins only, one document per
// contact with its history as an array; `acquisitionDays/{YYYY-MM-DD}` for the DMs sent; `acquisitionTemplates/{id}` for edited templates).
// Simpulo never talks to WhatsApp, Instagram or email here – the page only opens links.

export type AcquisitionPlatform = "instagram" | "tiktok" | "linkedin" | "email" | "group" | "reddit" | "personal";
export const ACQUISITION_PLATFORMS: readonly AcquisitionPlatform[] = ["instagram", "tiktok", "linkedin", "email", "group", "reddit", "personal"];

/** The old "Typ" of a contact – replaced by the target group (config/audiences.ts); only to carry saved contacts over. */
export type AcquisitionType = "nomad" | "smallCreator" | "bigCreator" | "earningHost" | "group";
export const AUDIENCE_OF_TYPE: Readonly<Record<AcquisitionType, string>> = { nomad: "fullTimeNomads", smallCreator: "creators", bigCreator: "creators", earningHost: "proHosts", group: "friendGroups" };

/** The chain, in order – „Abgesagt“ stands beside it and never counts in it. */
export const ACQUISITION_CHAIN = ["contacted", "replied", "call", "draft", "confirmed", "friendsInvited", "launchKit", "posted"] as const;
export type AcquisitionChainStatus = (typeof ACQUISITION_CHAIN)[number];
export type AcquisitionStatus = AcquisitionChainStatus | "declined";
export const ACQUISITION_STATUSES: readonly AcquisitionStatus[] = [...ACQUISITION_CHAIN, "declined"];

export interface AcquisitionContact {
  id: string;
  name: string;
  platform: AcquisitionPlatform;
  /** Their profile (Instagram, TikTok …) or a mailto: link – opened, never called */
  profileUrl: string;
  /** Their target group (config/audiences.ts id – the same list as Analyse › Zielgruppen) */
  audience: string;
  followers: number;
  status: AcquisitionStatus;
  nextStep: string;
  /** YYYY-MM-DD; null = nothing due */
  dueAt: string | null;
  /** International number, digits only (for wa.me) – optional */
  whatsapp: string | null;
  /** The House draft they opened (Open a House) – optional */
  draftUrl: string | null;
  note: string;
  /** Every status change with its day (the first entry: written to) */
  history: { status: AcquisitionStatus; at: string }[];
  /** Launch-Tag: the three checks */
  launch: { kit: boolean; story: boolean; bio: boolean };
  /** Admin › Launch › Onboarding: the contact who recommended them (their Empfehlungen count) */
  referredBy?: string | null;
  /** Admin › Launch › Onboarding: how they get their first House (unset = not started; path A by default) */
  onboarding?: AcquisitionOnboarding;
}

/** A – opens the House himself (Founding-Link, the standard) · B – we build it for him (claim link) · C – fallback: the Quick House form. */
export type OnboardingPath = "A" | "B" | "C";
export const ONBOARDING_PATHS: readonly OnboardingPath[] = ["A", "B", "C"];
/** Link gesendet → Entwurf gebaut → Claim gesendet → Bestätigt */
export const ONBOARDING_STATUSES = ["linkSent", "draftBuilt", "claimSent", "confirmed"] as const;
export type OnboardingStatus = (typeof ONBOARDING_STATUSES)[number];
/** The steps of Open a House someone can get stuck at ("Wo hing er?") – the ids of config/open-house-steps.ts, in the flow's order. */
export const STUCK_STEPS = ["vibe", "place", "where", "when", "kind", "people", "price", "cover", "check"] as const;
export type StuckStep = (typeof STUCK_STEPS)[number];

/** The answers of the Quick House form (/quick/{token}) – the fallback path C. */
export interface QuickHouseAnswers {
  theme: string;
  place: string;
  when: string;
  people: number;
  /** Photos uploaded (the mock keeps only how many) */
  photos: number;
  instagram: string;
  /** ISO */
  at: string;
}

export interface AcquisitionOnboarding {
  path: OnboardingPath;
  status: OnboardingStatus;
  /** "Wo hing er?": the steps of Open a House that caused trouble, and a free text */
  stuckAt: StuckStep[];
  stuckNote: string;
  /** Path A: the Founding-Link's token (/founding/{token}) – made on first copy */
  foundingToken?: string;
  /** Path C: the Quick House form's token (/quick/{token}) */
  quickToken?: string;
  quickForm?: QuickHouseAnswers;
  /** Path B/C: the House we built for them (a prepared House, status draft_unclaimed, claimed via its claim link) */
  stayId?: string;
}

/** Someone who said yes in the call: from „Entwurf“ on (and not „Abgesagt“) – the Onboarding list. */
export const isCommitted = (c: Pick<AcquisitionContact, "status">) => c.status !== "declined" && chainIndex(c.status) >= chainIndex("draft");

/** A contact's onboarding with its defaults: path A, status from the contact (confirmed and later → "confirmed"). */
export function onboardingOf(c: Pick<AcquisitionContact, "status" | "onboarding">): AcquisitionOnboarding {
  return c.onboarding ?? { path: "A", status: isFounding(c) ? "confirmed" : "linkSent", stuckAt: [], stuckNote: "" };
}

/** A status's place in the chain; -1 for „Abgesagt“. */
export const chainIndex = (status: AcquisitionStatus) => (status === "declined" ? -1 : ACQUISITION_CHAIN.indexOf(status));

/** From „Bestätigt“ on a contact is a Founding Host (and on the Launch-Tag list). */
export const isFounding = (c: Pick<AcquisitionContact, "status">) => chainIndex(c.status) >= chainIndex("confirmed");

/** Did they ever answer? Any step past „Angeschrieben“ in their history (a later „Abgesagt“ still counts as an answer). */
export const hasReplied = (c: Pick<AcquisitionContact, "history">) => c.history.some((h) => chainIndex(h.status) >= chainIndex("replied"));

/** A next step that is due today or earlier – only while the contact is still on the way (not declined, not posted). */
export const isDue = (c: Pick<AcquisitionContact, "dueAt" | "status">, today: string) => c.dueAt !== null && c.dueAt <= today && c.status !== "declined" && c.status !== "posted";
export const isOverdue = (c: Pick<AcquisitionContact, "dueAt" | "status">, today: string) => c.dueAt !== null && c.dueAt < today && c.status !== "declined" && c.status !== "posted";

/** Calls held between two days: the history's „Call“ entries in that span. */
export const callsBetween = (contacts: readonly AcquisitionContact[], from: string, to: string) =>
  contacts.reduce((n, c) => n + c.history.filter((h) => h.status === "call" && h.at >= from && h.at <= to).length, 0);

export interface AcquisitionNumbers {
  contacts: number;
  founding: number;
  replied: number;
  /** Antwort ÷ Angeschrieben (0–1), null without contacts */
  replyRate: number | null;
  posted: number;
  declined: number;
  /** Contacts per status right now */
  byStatus: Record<AcquisitionStatus, number>;
}

export function acquisitionNumbers(contacts: readonly AcquisitionContact[]): AcquisitionNumbers {
  const byStatus = Object.fromEntries(ACQUISITION_STATUSES.map((s) => [s, 0])) as Record<AcquisitionStatus, number>;
  for (const c of contacts) byStatus[c.status] += 1;
  const replied = contacts.filter(hasReplied).length;
  return {
    contacts: contacts.length,
    founding: contacts.filter(isFounding).length,
    replied,
    replyRate: contacts.length > 0 ? replied / contacts.length : null,
    posted: byStatus.posted,
    declined: byStatus.declined,
    byStatus,
  };
}

/** A WhatsApp link (wa.me) – digits only, null without a number. */
export const waLink = (number: string | null) => {
  const digits = (number ?? "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
};

/** Fill the placeholders a template knows ({Name}, {Ort}, {Thema}); unknown ones stay visible. */
export const fillTemplate = (text: string, values: Partial<Record<"Name" | "Ort" | "Thema", string>>) =>
  text.replace(/\{(Name|Ort|Thema)\}/g, (all, key: "Name" | "Ort" | "Thema") => values[key] ?? all);
