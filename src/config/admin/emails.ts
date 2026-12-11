// Admin › E-Mails (CLAUDE.md "Admin › E-Mails"): the transactional emails as an overview – no sending here. German admin words, the
// subjects in English (they go to people). Sending later via Resend or Postmark; receipts come from Stripe.

export const EMAIL_RULE = "E-Mail nur bei Geld, Frist oder Status.";
/** Bundling (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"). */
export const EMAIL_BUNDLE_RULE = "Höchstens 1 Sammel-E-Mail pro Tag – Ausnahme: eine Gruppe mit Frist (sofort).";
export const EMAIL_LATER = "Versand später über Resend oder Postmark – Belege (Zahlungsquittungen) über Stripe.";

export const EMAIL_TITLE = "E-Mails";
export const EMAIL_COLUMNS = { name: "Vorlage", trigger: "Auslöser", subject: "Betreff", reason: "Grund" } as const;

export type EmailReason = "Status" | "Geld" | "Frist";

export const EMAIL_OVERVIEW: readonly { id: string; name: string; trigger: string; subject: string; reason: EmailReason }[] = [
  { id: "verify", name: "E-Mail bestätigen", trigger: "Neues Konto mit E-Mail", subject: "Confirm your email", reason: "Status" },
  { id: "reset", name: "Passwort zurücksetzen", trigger: "„Forgot password“ angefordert", subject: "Reset your password", reason: "Status" },
  { id: "accepted", name: "Request accepted", trigger: "Host nimmt eine Anfrage an", subject: "You're in – {House} said yes", reason: "Status" },
  { id: "receipt", name: "Payment receipt", trigger: "Anteil bezahlt (Beleg von Stripe)", subject: "Your payment for {House}", reason: "Geld" },
  { id: "due", name: "Vote / Payment due (Erinnerung)", trigger: "Abstimmung oder Zahlung läuft bald ab", subject: "{House}: {n} hours left", reason: "Frist" },
  { id: "unread", name: "Unread messages", trigger: "Sammel-Mail nach 12 h ungelesen", subject: "New messages in {House}", reason: "Status" },
  { id: "booked", name: "Place booked + proof", trigger: "Host lädt den Buchungsnachweis hoch", subject: "{House} is booked", reason: "Status" },
  { id: "groupMatch", name: "Group forming matches you", trigger: "Neue Gruppe passt zu deinem Intent – sofort (Gruppe mit Frist)", subject: "A crew is forming for {Place} in {Month}", reason: "Frist" },
  { id: "weekly", name: "Weekly update", trigger: "Einmal pro Woche: neue Treffer zu deinen Plänen (Sammel-Mail)", subject: "This week for your plans", reason: "Status" },
];
