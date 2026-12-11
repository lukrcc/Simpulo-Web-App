/*
 * Contact details stay hidden until the viewer has paid their share in that House (DECISIONS.md "Kontaktdaten erst nach Zahlung", CLAUDE.md
 * "Kontaktdaten in Messages erst nach Zahlung"): the message keeps what was written, each viewer sees it masked until then. Frontend and mock only
 * for now; with a real backend this has to run on the server too. Catches what's written plainly, not "null one five one".
 */

const MASK = "•••";
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CHAT_LINK = /(?:https?:\/\/)?(?:www\.)?(?:wa\.me|t\.me|telegram\.me|telegram\.dog|(?:web\.)?telegram\.org|(?:chat\.|api\.|web\.)?whatsapp\.com)(?:\/[^\s]*)?/gi;
/** An @handle (Instagram, Telegram …) – not an email (those are masked first). */
const HANDLE = /(?<![\w.@])@[A-Za-z0-9_][A-Za-z0-9_.]{1,29}/g;
const NUMBER_RUN = /(?<![\w/.])\+?\(?\d[\d ().\-/]{6,}\d(?![\w])/g;
const DATE = /^(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4})$/;

/** A phone number, not a date, a price or a year range: a + or leading 0, or too many digits for anything else. */
function looksLikePhone(run: string): boolean {
  const digits = run.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15 || DATE.test(run)) return false;
  return run.startsWith("+") || run.startsWith("(") || digits.startsWith("0") || digits.length >= 9;
}

/** The text with phone numbers, email addresses and WhatsApp / Telegram links replaced, and whether anything was. */
export function maskContacts(text: string, mask: string = MASK): { text: string; masked: boolean } {
  const out = text
    .replace(EMAIL, mask)
    .replace(CHAT_LINK, mask)
    .replace(HANDLE, mask)
    .replace(NUMBER_RUN, (run) => (looksLikePhone(run) ? mask : run));
  return { text: out, masked: out !== text };
}

/** Does `text` hold contact details? */
export const hasContacts = (text: string) => maskContacts(text).masked;

/**
 * May this viewer see contact details in this chat? Only in a House's chat, once they have paid their share there (a paid payment) – the
 * host too (they book the place). Direct chats, crews in the making and owner chats: never (no House paid yet).
 */
export function contactsUnlocked(
  data: { payments: readonly { stayId: string; userId: string; status: string }[]; stays: readonly { id: string; hostId: string }[] },
  thread: { type: string; houseId?: string } | undefined,
  viewerId: string | null,
): boolean {
  if (!thread || !viewerId || thread.type !== "house" || !thread.houseId) return false;
  const stay = data.stays.find((s) => s.id === thread.houseId);
  if (!stay) return false;
  if (stay.hostId === viewerId) return true;
  return data.payments.some((p) => p.stayId === stay.id && p.userId === viewerId && p.status === "paid");
}
