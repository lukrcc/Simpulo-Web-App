"use client";

import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useBack } from "@/components/ui/BackButton";
import { ArrowLeft, BellOff, ChevronRight, LifeBuoy, MapPin, Sparkles } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { openGetHelp } from "@/lib/support/feedback";
import { useResolvedTheme } from "@/lib/theme";
import { CrewMenu } from "@/components/stay/CrewMenu";
import { Avatar } from "@/components/ui/Avatar";
import { Img } from "@/components/ui/Img";
import { crewInOf, findUser, getCurrentUser, isSimpuloThread, settingsOf, useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Stay, Thread, User } from "@/lib/types";
import type { MoreMenuItem } from "@/components/ui/MoreMenu";
import { cn, housePhotos } from "@/lib/utils";

/**
 * The chat's title capsule (CLAUDE.md "Messages – Titel-Kapsel, ziehbare Trennlinie"): no head bar – a small floating capsule at the top centre
 * of the chat, the tab bar's glass, 40px: a mini picture, the chat's name, for a House " · 3/5", a chevron. The messages scroll visibly behind
 * it. A click opens the info as a panel over the chat (ChatInfoPanel). Phones: the same capsule, with the way back and the chat's "…" as small
 * glass circles beside it.
 */
export function ChatTitleBar({ thread, stay, other, embedded, onInfo, infoOpen = false, menu }: { thread?: Thread; stay?: Stay; other?: User; embedded: boolean; /** Opens/closes the info panel; none: no chevron (Simpulo Support) */ onInfo?: () => void; infoOpen?: boolean; /** Phones: the chat's "…" */ menu?: React.ReactNode }) {
  const capsule = <TitleCapsule thread={thread} stay={stay} other={other} onInfo={onInfo} infoOpen={infoOpen} />;
  if (embedded) return <div data-chat-title className="pointer-events-auto">{capsule}</div>;
  return (
    <div data-chat-title className="pointer-events-none flex w-full items-center gap-2 px-3">
      <BackToInbox embedded={false} />
      <div className="flex min-w-0 flex-1 justify-center">
        <div className="pointer-events-auto min-w-0 max-w-full">{capsule}</div>
      </div>
      {menu ? <span className="glass-float pointer-events-auto flex shrink-0 rounded-full shadow-(--shadow-float)">{menu}</span> : <span aria-hidden className="size-10 shrink-0" />}
    </div>
  );
}

function TitleCapsule({ thread, stay, other, onInfo, infoOpen }: { thread?: Thread; stay?: Stay; other?: User; onInfo?: () => void; infoOpen: boolean }) {
  const t = useTranslations("messages.thread");
  const tSupport = useTranslations("help.conversation");
  const store = useStore();
  const muted = thread ? (settingsOf(getCurrentUser(store)).mutedThreads ?? []).includes(thread.id) : false;
  let picture: React.ReactNode = null;
  let name = "";
  let meta: string | null = null;
  if (thread?.type === "owner") {
    const request = store.placeRequests.find((r) => r.id === thread.placeRequestId);
    const place = store.places.find((p) => p.id === thread.placeId);
    name = request?.houseTitle ?? t("unknown");
    picture = <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-line">{place?.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="32px" className="object-cover" />}</span>;
  } else if (thread && isSimpuloThread(thread)) {
    // Your Simpulo chat: the mark in Simpulo's orange.
    name = tSupport("simpulo");
    picture = (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-(--brand-action) text-on-signal">
        <Sparkles aria-hidden className="size-4" />
      </span>
    );
  } else if (thread?.type === "crew") {
    // A crew in the making: its title, a pin in a circle (no House photo yet).
    name = thread.title ?? t("unknown");
    picture = (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-(--chip-bg) text-ink">
        <MapPin aria-hidden className="size-4" />
      </span>
    );
  } else if (thread?.type === "house" && stay) {
    const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
    name = stay.title;
    meta = `${crewInOf(store, stay)}/${stay.spotsTotal}`;
    picture = <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-line">{cover && <Img src={cover} alt="" fill sizes="32px" className="object-cover" />}</span>;
  } else if (other) {
    name = other.name.split(" ")[0];
    picture = <Avatar user={other} size="sm" />;
  } else if (!thread) {
    name = tSupport("title");
    picture = (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-inverse">
        <LifeBuoy aria-hidden className="size-4" />
      </span>
    );
  } else {
    name = t("unknown");
  }
  const inner = (
    <>
      {picture}
      <span className="min-w-0 truncate text-body font-semibold text-ink">{name}</span>
      {meta && <span className="shrink-0 text-body tabular-nums text-muted">· {meta}</span>}
      {muted && <BellOff aria-label={t("mutedLabel")} className="size-3.5 shrink-0 text-muted" />}
      {onInfo && <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none", infoOpen && "rotate-90")} />}
    </>
  );
  // A softly warm capsule (CLAUDE.md "Messages – getönte Titel-Kapsel": --next-step-bg, #FCFAF8 / dark #2A2622), the chevron right, hover a
  // touch darker with a pointer.
  const cls = "flex h-10 max-w-[min(100%,480px)] items-center gap-2 rounded-full bg-(--next-step-bg) pl-1 pr-3 shadow-(--shadow-float)";
  if (!onInfo) return <div className={cls}>{inner}</div>;
  return (
    <button
      type="button"
      data-chat-capsule
      onClick={onInfo}
      aria-expanded={infoOpen}
      aria-label={t("info.openFor", { name })}
      className={cn(cls, "cursor-pointer transition-[background-color] duration-150 hover:bg-[color-mix(in_oklab,var(--next-step-bg)_93%,var(--text))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)")}
    >
      {inner}
    </button>
  );
}

function BackToInbox({ embedded }: { embedded: boolean }) {
  const t = useTranslations("messages.thread");
  // history.back() when there's a page of ours behind it (the installed app has no browser back), the list otherwise.
  const base = messagesBase(useMessagesScope());
  const back = useBack(base);
  if (embedded) return null;
  return (
    <Link href={base} onClick={back} aria-label={t("backToMessages")} className="glass-float pointer-events-auto grid size-10 shrink-0 place-items-center rounded-full text-ink shadow-(--shadow-float)">
      <ArrowLeft className="size-5" />
    </Link>
  );
}

/**
 * The House chat's "…" by role (CLAUDE.md "Messenger ruhig"): the host Manage House · Edit House · Stop taking requests | Mute · Get help ·
 * Report | Cancel this House (red); a guest Mute · Get help · Report | Leave this House (red). The phone's head and the info bar share it.
 */
export function CrewChatMenu({ stay, threadId, extraItems = [], top }: { stay: Stay; threadId: string; /** On top of the House's group (the chat card's head: Who's in, Your stay) */ extraItems?: MoreMenuItem[]; /** Above the entries, keeps the menu open (the chat theme) */ top?: React.ReactNode }) {
  const { dark } = useChatMenu();
  const t = useTranslations("messages.thread");
  const tHelp = useTranslations("help");
  const store = useStore();
  const showToast = useToast();
  const muted = (settingsOf(getCurrentUser(store)).mutedThreads ?? []).includes(threadId);
  return (
    <CrewMenu
      stay={stay}
      afterLeaveHref="/messages"
      hideView
      dark={dark}
      extraItems={extraItems}
      top={top}
      helpItems={[
        {
          label: muted ? t("unmute") : t("mute"),
          onSelect: () => {
            store.toggleMuteThread(threadId);
            showToast(muted ? t("unmutedToast") : t("mutedToast"));
          },
        },
        { label: tHelp("getHelpLink"), onSelect: () => openGetHelp({ houseId: stay.id }) },
        { label: tHelp("report"), onSelect: () => openGetHelp({ houseId: stay.id, category: "safety" }) },
      ]}
    />
  );
}

/** The chat's "…" takes the tone of the chat: dark in dark mode (one calm background per mode – no chat backgrounds to pick any more). */
function useChatMenu() {
  return { dark: useResolvedTheme() === "dark" };
}
