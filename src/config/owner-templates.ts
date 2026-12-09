// Admin › Owner › Vorlagen (CLAUDE.md "Owner-Akquise"): the messages for owners written to by hand – one per channel, with {name} {ort} {typ}.
// English, they go to owners. Never sent automatically: cold contacts only ever get what Lukas copies and sends himself (legal reasons).
export const OWNER_TEMPLATE_CHANNELS = ["facebook", "linkedin", "contactForm", "callFollowUp"] as const;
export type OwnerTemplateChannel = (typeof OWNER_TEMPLATE_CHANNELS)[number];

export const OWNER_TEMPLATES: Record<OwnerTemplateChannel, string> = {
  facebook:
    "Hi {name}, saw your {typ} in {ort} in the group. I run Simpulo – small groups of remote workers who rent a whole place for a month. 0 % fee for owners, paid monthly. Would your low season be open for that? Happy to tell you more.",
  linkedin:
    "Hi {name}, I'm building Simpulo: groups of 4–6 remote workers who live together for a month. For owners and agencies in {ort} that means whole months booked, 0 % fee, one contact. Open for a short call this week?",
  contactForm:
    "Hello {name}, I'm Lukas from Simpulo. We bring small groups who rent a whole {typ} in {ort} for one month or longer – paid monthly, no fee for you. If that fits your low season, you can apply in two minutes at simpulo.app/owners. Thank you!",
  callFollowUp:
    "Hi {name}, thanks for the call! As promised: next steps for your {typ} in {ort} – 1) photos of every room, 2) rooms and prices, 3) the months that are free, 4) your payout details. Reply here with anything you need.",
};
