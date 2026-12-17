// The chat's faint background pattern (CLAUDE.md "Messages – Chat-Kapsel mit House-Panel"): by the House's theme – surf waves, ski/adventure
// mountains, Bali/tropical palms, creators a camera/play – else Simpulo's neutral small circles; direct chats always the neutral one. One SVG
// pattern in the text colour at ~6 % (light and dark follow --text), behind the messages, never catching the pointer.
import type { Stay } from "@/lib/types";

export type ChatPatternKind = "waves" | "mountains" | "palms" | "camera" | "dots";

/** Countries that read "tropical" (Bali and its neighbours). */
const TROPICAL = new Set(["indonesia", "thailand", "vietnam", "philippines", "malaysia", "sri lanka", "costa rica", "brazil", "mexico", "colombia", "cambodia", "laos"]);

/** The pattern of a House (undefined: a direct chat – the neutral one). The order: surf, ski/adventure, tropical, creators. */
export function chatPatternOf(stay: Stay | undefined): ChatPatternKind {
  if (!stay) return "dots";
  const text = `${stay.title} ${stay.customVibe ?? ""}`.toLowerCase();
  const acts = stay.activities ?? [];
  const themes = [stay.vibe, ...(stay.moreVibes ?? [])];
  if (acts.includes("surf") || themes.includes("surf-water") || /\bsurf/.test(text)) return "waves";
  if (acts.includes("adventure") || themes.includes("adventure") || /\b(ski|snow|alp|mountain)/.test(text)) return "mountains";
  const country = (stay.location?.country ?? "").toLowerCase();
  if (TROPICAL.has(country) || /\b(bali|canggu|ubud|uluwatu|tropic)/.test(`${text} ${stay.city ?? ""}`.toLowerCase())) return "palms";
  if ((stay.people ?? []).includes("creators") || themes.includes("creator")) return "camera";
  return "dots";
}

const TILE: Record<ChatPatternKind, { size: number; path: string }> = {
  waves: { size: 56, path: "M4 22c6-6 12-6 18 0s12 6 18 0 12-6 18 0M-24 50c6-6 12-6 18 0s12 6 18 0 12-6 18 0" },
  mountains: { size: 64, path: "M6 40l12-16 8 10 6-7 14 13M38 62l10-12 6 7 5-5 9 10" },
  palms: { size: 72, path: "M20 54c0-12 2-22 6-30M26 24c-6-4-14-4-18 2M26 24c6-5 14-4 18 1M26 24c-2-6-8-10-14-9M26 24c3-6 9-9 15-7M52 70c4-8 8-10 14-10" },
  camera: { size: 64, path: "M10 22h8l3-4h10l3 4h8v16H10zM26 30m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M44 50l10 6-10 6z" },
  dots: { size: 40, path: "M10 10m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M30 30m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0" },
};

export function ChatPattern({ kind }: { kind: ChatPatternKind }) {
  const { size, path } = TILE[kind];
  const id = `chat-pattern-${kind}`;
  return (
    <svg aria-hidden data-chat-pattern={kind} className="pointer-events-none absolute inset-0 -z-10 size-full text-ink opacity-[0.06]">
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <path d={path} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
