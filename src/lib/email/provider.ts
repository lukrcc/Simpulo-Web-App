// The email provider behind one interface (CLAUDE.md "E-Mail als eigener Kanal"), exchangeable like lib/payments: "mock" puts every email in
// the Dev menu's outbox; "resend" sends them from the server. No address, no key in the code – the provider's settings come from the
// environment on the server.
import { APP_MODE } from "@/lib/appMode";
import type { EmailProviderId } from "@/config/email";
import { addToOutbox, type OutboxEmail } from "./outbox";

export interface EmailProvider {
  id: EmailProviderId;
  send(email: OutboxEmail): void;
}

const mock: EmailProvider = {
  id: "mock",
  send(email) {
    console.info("[email]", email.to, email.subject);
    addToOutbox(email);
  },
};

/**
 * TODO(email): Resend for the transactional emails – a server action / Cloud Function renders the template (src/emails) and calls
 * resend.emails.send({ from, to, subject, react, headers: { "List-Unsubscribe": … } }); opens and clicks come back by webhook. The browser
 * never holds the key: this client side only hands the email to that function.
 */
const resend: EmailProvider = {
  id: "resend",
  send(email) {
    console.info("[email] → resend (not connected yet)", email.subject);
  },
};

export const emailProvider: EmailProvider = APP_MODE === "production" ? resend : mock;
