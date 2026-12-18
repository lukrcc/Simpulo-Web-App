// The chat's faint background pattern (CLAUDE.md "Messages – Sidebar-Fehler + Chat-Muster"): ONE set in one style – the same 64px tile, the
// same 1.5px stroke, two motifs per tile – mountain · waves · palms · city · neutral (two small rings, Simpulo's "o"). Which one a House gets:
// config/chatPatterns.ts (its theme, then its place, then its title); direct chats and everything else the neutral one. In the text colour at
// --chat-pattern-opacity (light and dark tuned apart, tokens.css), behind the messages, never catching the pointer.
import { PATTERN_BY_PLACE, PATTERN_BY_THEME, PATTERN_BY_WORD, type ChatPatternKind } from "@/config/chatPatterns";
import type { Stay } from "@/lib/types";

export type { ChatPatternKind };

/** The pattern of a House (undefined: a direct chat – neutral). */
export function chatPatternOf(stay: Stay | undefined): ChatPatternKind {
  if (!stay) return "neutral";
  const themes = [...(stay.people ?? []), ...(stay.activities ?? []), ...(stay.into ?? []), stay.vibe, ...(stay.moreVibes ?? [])].filter(Boolean).map(String);
  for (const theme of themes) {
    const kind = PATTERN_BY_THEME[theme];
    if (kind) return kind;
  }
  const places = [stay.location?.city, stay.location?.area, stay.city, stay.location?.country].filter(Boolean).map((p) => String(p).toLowerCase());
  for (const place of places) {
    const kind = PATTERN_BY_PLACE[place];
    if (kind) return kind;
  }
  const text = `${stay.title} ${stay.customVibe ?? ""}`.toLowerCase();
  return PATTERN_BY_WORD.find(([re]) => re.test(text))?.[1] ?? "neutral";
}

/** One tile size for all, two motifs each (top left, bottom right) – the same density everywhere. */
const SIZE = 64;
const PATHS: Record<ChatPatternKind, string> = {
  mountain: "M6 30l10-13 7 9 5-6 10 10M30 58l10-13 7 9 5-6 10 10",
  waves: "M6 22c5-5 10-5 15 0s10 5 15 0M30 50c5-5 10-5 15 0s10 5 15 0",
  palms: "M14 32c0-7 1-11 4-15M18 17c-4-3-9-3-12 1M18 17c4-3 9-3 12 1M18 17c-1-4-5-6-9-5M46 60c0-7 1-11 4-15M50 45c-4-3-9-3-12 1M50 45c4-3 9-3 12 1M50 45c-1-4-5-6-9-5",
  city: "M6 30v-9h5v9M11 30v-14h6v14M17 30v-7h5v7M4 30h20M38 58v-9h5v9M43 58v-14h6v14M49 58v-7h5v7M36 58h20",
  neutral: "M16 16m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M48 48m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
};

export function ChatPattern({ kind }: { kind: ChatPatternKind }) {
  const id = `chat-pattern-${kind}`;
  return (
    <svg aria-hidden data-chat-pattern={kind} className="pointer-events-none absolute inset-0 -z-10 size-full text-ink opacity-(--chat-pattern-opacity)">
      <defs>
        <pattern id={id} width={SIZE} height={SIZE} patternUnits="userSpaceOnUse">
          <path d={PATHS[kind]} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
