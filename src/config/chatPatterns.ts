// The chat's background patterns by the House's theme (CLAUDE.md "Messages – Sidebar-Fehler + Chat-Muster"). The mapping only – the
// drawings are components/chat/ChatPattern.tsx. (There is no lib/config; constants live in src/config.) Direct chats are always "neutral".

export type ChatPatternKind = "mountain" | "waves" | "palms" | "city" | "neutral";

/** The House's categories (people), activities and interests → a pattern. The first match in this order wins. */
export const PATTERN_BY_THEME: Readonly<Record<string, ChatPatternKind>> = {
  surf: "waves",
  "surf-water": "waves",
  diving: "waves",
  adventure: "mountain",
  adventurers: "mountain",
  hiking: "mountain",
  ski: "mountain",
};

/** Places (city, area or country, lower case) → a pattern. */
export const PATTERN_BY_PLACE: Readonly<Record<string, ChatPatternKind>> = {
  bali: "palms",
  canggu: "palms",
  ubud: "palms",
  uluwatu: "palms",
  "koh phangan": "palms",
  phuket: "palms",
  "gili air": "palms",
  indonesia: "palms",
  "costa rica": "palms",
  chamonix: "mountain",
  zillertal: "mountain",
  bangkok: "city",
  lisbon: "city",
  berlin: "city",
  barcelona: "city",
  "mexico city": "city",
  medellín: "city",
  tokyo: "city",
  "new york": "city",
  london: "city",
  "buenos aires": "city",
};

/** Title words that name a pattern when nothing above matched. */
export const PATTERN_BY_WORD: ReadonlyArray<[RegExp, ChatPatternKind]> = [
  [/\bsurf/, "waves"],
  [/\b(ski|snow|alp|mountain)/, "mountain"],
  [/\b(tropic|island|beach)/, "palms"],
];
