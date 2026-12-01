// Admin › Marketing › Akquise: the goal, the daily target and the start templates. The templates are English (they go to the people we write
// to) – short, an invitation, not a sale; editable in Admin (AdminData.acquisitionTemplates keeps the edited ones). {Name}, {Ort}, {Thema} are
// placeholders, highlighted in Admin and filled by hand.
import type { Audience } from "@/config/audiences";

/** Founding Hosts before the launch */
export const FOUNDING_GOAL = 100;
/** DMs a day (Akquise › Heute) */
export const DM_DAILY_TARGET = 20;

/** A template per target group (config/audiences.ts id) and the one for moving to WhatsApp. */
export type AcquisitionTemplateId = string;
export const WHATSAPP_TEMPLATE_ID = "whatsapp";

export interface AcquisitionTemplate {
  /** Only the email template (Großer Creator) has a subject */
  subject: string | null;
  body: string;
}

const SIGN = "– Lukas, founder";
const FREE = "Free to open a House, no commitment.";

/**
 * A target group's start template (CLAUDE.md "Analyse › Zielgruppen"): its pitch (Ansprache) is the first sentence – an invitation, not a
 * sale. Edited ones are kept in AdminData.acquisitionTemplates by the group's id.
 */
export function audienceTemplate(audience: Pick<Audience, "pitch">): AcquisitionTemplate {
  return { subject: null, body: `Hey {Name}! ${audience.pitch}\n\nI'm building Simpulo and would love you as one of our first 100 Founding Hosts – a House in {Ort}, around {Thema}. ${FREE}\n\n${SIGN}` };
}

/** Moving on to WhatsApp after a reply. */
export const WHATSAPP_TEMPLATE: AcquisitionTemplate = {
  subject: null,
  body: `Great to hear from you, {Name}! Easier to talk on WhatsApp – here's my number: https://wa.me/{Nummer}\n\n${SIGN}`,
};

/**
 * Admin › Launch › Anschreiben (CLAUDE.md "Admin › Launch – finaler Pre-Launch-Plan"): the templates for DMs from the private account – no
 * signature (it's a person writing, not a brand). English, they go out. Edited ones live in AdminData.acquisitionTemplates under "launch:<id>".
 */
export const LAUNCH_TEMPLATE_IDS = ["nomad", "local", "smallCreator", "bigCreator", "searchReply", "groupPost", "whatsapp", "referral"] as const;
export type LaunchTemplateId = (typeof LAUNCH_TEMPLATE_IDS)[number];
export const LAUNCH_TEMPLATES: Readonly<Record<LaunchTemplateId, AcquisitionTemplate>> = {
  nomad: { subject: null, body: `Hey {Name}! Saw you're in {Ort} too. I'm building Simpulo – you open a House for a few weeks and people who share your thing join you. Would you open the first one for {Thema} here? ${FREE} Happy to set it up with you on a quick call.` },
  local: { subject: null, body: `Hi {Name}! You've got a place in {Ort} – would you open it for a few weeks to people who share your thing ({Thema})? I'm building Simpulo and looking for the first hosts. ${FREE} 15 minutes on a call and it's done.` },
  smallCreator: { subject: null, body: `Hey {Name}, love your {Thema} posts. I'm building Simpulo – live together for a few weeks with people who share your thing. Would you open a House in {Ort} and invite your people? ${FREE}` },
  bigCreator: { subject: "A House for your community in {Ort}?", body: `Hi {Name},\n\nI'm building Simpulo: people live together for a few weeks in a House, around one thing they love – for your community that could be {Thema} in {Ort}.\n\nWe're looking for 100 Founding Hosts before we open. You'd host, your people join, and you're on stage at the launch. ${FREE}\n\nUp for a 15-minute call?` },
  searchReply: { subject: null, body: `Hey {Name}! Saw you're looking for a place in {Ort} – how about sharing a House with a few people into {Thema}? I'm building Simpulo for exactly that. Want me to set one up with you?` },
  groupPost: { subject: null, body: `Hi all! I'm building Simpulo: you open a House for a few weeks and people who share your thing join you. Looking for the first Founding Hosts in {Ort} – anyone into {Thema}? ${FREE} Happy to answer questions here.` },
  whatsapp: { subject: null, body: `Great to hear from you, {Name}! Easier to talk on WhatsApp – here's my number: https://wa.me/{Nummer}` },
  referral: { subject: null, body: `Thanks again, {Name}! Do you know 2–3 people who'd also host a House? A name or a handle is enough – I'll reach out and mention you.` },
};
