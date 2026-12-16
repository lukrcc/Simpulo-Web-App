// The simple word list for texts people type (lib/moderation.ts validateUserText) – whole words, lower case, without accents. A first
// filter only; the real moderation comes later on the server (see the placeholder in lib/moderation.ts). Add words here, nowhere else.
export const BLOCKED_WORDS: readonly string[] = [
  "fuck", "fucking", "shit", "bitch", "cunt", "asshole", "dick", "pussy", "whore", "slut", "bastard",
  "nazi", "hitler", "porn", "porno", "xxx", "escort", "hooker", "viagra", "casino", "cocaine", "heroin",
];
