// The ONE check for short texts people type (CLAUDE.md "Texte prüfen"): an own theme, a House title, an offer – later names, tags, more.
// Every free-typed field of a flow goes through validateUserText; nothing checks text on its own. Rules now (in the browser):
// a length per kind, letters of any script (umlauts, accents), digits, spaces and . , ' - & ( ) ! ? only, no emojis, no links, a short
// word list (lib/data/blockedWords.ts). The message is English and calm (lib/i18n/en.ts create.errors.userText).
import { BLOCKED_WORDS } from "@/lib/data/blockedWords";
import { tEn } from "@/lib/i18n/translate";

export type UserTextKind = "theme" | "title" | "offer" | "skill";

/** The most characters per kind. */
export const TEXT_LIMITS: Readonly<Record<UserTextKind, number>> = { theme: 20, title: 50, offer: 80, skill: 20 };

export type TextProblem = "empty" | "tooLong" | "emoji" | "link" | "characters" | "blocked";

export type TextResult = { ok: true } | { ok: false; problem: TextProblem; message: string };

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/u;
const LINK = /(https?:|www\.|@[a-z0-9_]{2,}|\b[a-z0-9-]+\.(com|net|org|io|app|co|de|me|ly|info|biz|xyz|link|site|online|shop)\b)/i;
const ALLOWED = /^[\p{L}\p{M}\p{N} .,'’&()!?-]+$/u;

/** Lower case, accents off, simple look-alikes back to letters ("sh1t" → "shit"). */
function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[0134$@5]/g, (c) => ({ "0": "o", "1": "i", "3": "e", "4": "a", $: "s", "@": "a", "5": "s" })[c] ?? c);
}

const blockedIn = (text: string) => {
  const words = new Set(fold(text).split(/[^a-z]+/).filter(Boolean));
  return BLOCKED_WORDS.some((w) => words.has(w));
};

/** What's wrong with a text, or null (the plain check – no message). */
export function textProblem(text: string, kind: UserTextKind): TextProblem | null {
  const value = text.trim();
  if (!value) return "empty";
  if (EMOJI.test(value)) return "emoji";
  if (LINK.test(value)) return "link";
  if (!ALLOWED.test(value)) return "characters";
  if (value.length > TEXT_LIMITS[kind]) return "tooLong";
  if (blockedIn(value)) return "blocked";
  // TODO(moderation): the server check hangs on here – a Firebase Function (callable "moderateText") that sends the text to a moderation API
  // and answers ok / a problem. It runs again on save (never trust the browser); this browser check stays as the quick first filter.
  return null;
}

/** ok, or the calm English message to show under the field. */
export function validateUserText(text: string, kind: UserTextKind): TextResult {
  const problem = textProblem(text, kind);
  return problem ? { ok: false, problem, message: tEn(`create.errors.userText.${problem}`, { max: TEXT_LIMITS[kind] }) } : { ok: true };
}
