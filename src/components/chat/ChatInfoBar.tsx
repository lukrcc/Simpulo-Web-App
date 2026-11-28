"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { findUser, useStore } from "@/lib/store";
import { SUPPORT_THREAD_ID } from "@/lib/support/conversation";
import { useResolvedTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { CHAT_COLORS, useChatColor } from "@/lib/chatColors";
import { CrewChatMenu } from "./ThreadHeader";
import { WhosInSheet } from "./WhosInSheet";

/**
 * The open chat's tools at the chat strip's right end (CLAUDE.md "Messages breiter und ruhiger" – there is no chat head from 744px): the
 * four colour dots and "···" by role (a House: Who's in · Your stay on top of the crew menu; a question: Report · Block). Simpulo Support: none.
 */
export function ChatTools({ threadId, onSearch }: { threadId: string; /** "Search chats" in "···" (also ⌘K) */ onSearch?: () => void }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const router = useRouter();
  const dark = useResolvedTheme() === "dark";
  const [whosIn, setWhosIn] = useState(false);
  const thread = store.threads.find((x) => x.id === threadId);
  const stay = thread ? store.stays.find((s) => s.id === thread.houseId) : undefined;
  const tInbox = useTranslations("messages.inbox");
  const search = onSearch ? [{ label: tInbox("searchChats"), onSelect: onSearch }] : [];
  // "Chat theme" on top of "···" (CLAUDE.md "Messages – final"): the four swatches; picking one keeps the menu open.
  const theme = <ChatThemePicker threadId={threadId} />;
  // Simpulo Support: no theme, no crew menu – only "Search chats".
  if (threadId === SUPPORT_THREAD_ID || !thread || !stay) return search.length > 0 ? <MoreMenu items={search} label={tInbox("searchChats")} /> : null;
  let menu = null;
  if (thread.type === "house") {
    const isHost = stay.hostId === store.currentUserId;
    menu = (
      <>
        <CrewChatMenu stay={stay} threadId={thread.id} top={theme} extraItems={[...search, { label: t("whosIn"), onSelect: () => setWhosIn(true) }, ...(isHost ? [] : [{ label: t("yourStaySettings"), href: `/houses/${stay.id}?tab=plan` }])]} />
        <WhosInSheet stay={stay} open={whosIn} onClose={() => setWhosIn(false)} />
      </>
    );
  } else {
    const other = findUser(store, thread.participantIds.find((id) => id !== store.currentUserId) ?? "");
    menu = other ? <SafetyMenu target={{ kind: "user", id: other.id }} user={other} onBlocked={() => router.push("/messages")} dark={dark} extraItems={search} top={theme} /> : null;
  }
  return (
    <span data-chat-tools className="flex shrink-0 items-center gap-3">
      {menu}
    </span>
  );
}

/**
 * "Chat theme" (CLAUDE.md "Messages – final"): the four themes as swatches with their names – Default · Ocean · Sage · Sunset; per chat and
 * person (lib/chatColors.ts). The chosen one carries a ring.
 */
function ChatThemePicker({ threadId }: { threadId: string }) {
  const t = useTranslations("messages.thread.chatColors");
  const store = useStore();
  const [color, setColor] = useChatColor(store.currentUserId, threadId);
  return (
    <div className="px-2 pb-2 pt-1">
      <p className="mb-2 text-small text-muted">{t("theme")}</p>
      <div role="radiogroup" aria-label={t("theme")} className="flex gap-3">
        {CHAT_COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={color === c} onClick={() => setColor(c)} data-tap="none" className="flex flex-col items-center gap-1 text-small text-ink">
            <span className={cn("size-7 rounded-full transition-shadow duration-150", color === c ? "shadow-[0_0_0_2px_var(--glass-solid,#fff),0_0_0_3.5px_var(--text)]" : "hover:opacity-80")} style={{ backgroundColor: `var(--chat-color-${c})` }} />
            {t(c)}
          </button>
        ))}
      </div>
    </div>
  );
}
