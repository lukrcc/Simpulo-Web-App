"use client";

import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useBack } from "@/components/ui/BackButton";
import { BellOff, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { openGetHelp } from "@/lib/support/feedback";
import { useResolvedTheme } from "@/lib/theme";
import { CrewMenu } from "@/components/stay/CrewMenu";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { useFormat } from "@/i18n/format";
import { isVerified } from "@/lib/verification";
import { Img } from "@/components/ui/Img";
import { crewInOf, findUser, getCurrentUser, isSimpuloThread, settingsOf, useStore } from "@/lib/store";
import { setChatInfoOpen, useChatInfoOpen } from "@/lib/messengerLayout";
import { useToast } from "@/components/ui/Toast";
import type { Stay, Thread, User } from "@/lib/types";
import type { MoreMenuItem } from "@/components/ui/MoreMenu";
import { cn, housePhotos } from "@/lib/utils";

/** What a chat's head shows (the phone's head row and, from 744px, the top bar's pill on /messages): the picture – a House a rounded square,
 *  a person a circle, Simpulo and Support their mark on a neutral ground –, the name, the context line, where a click leads. */
function useChatHead({ thread, stay, other, size }: { thread?: Thread; stay?: Stay; other?: User; size: 28 | 40 }) {
  const t = useTranslations("messages.thread");
  const tSupport = useTranslations("help.conversation");
  const f = useFormat();
  const store = useStore();
  const muted = thread ? (settingsOf(getCurrentUser(store)).mutedThreads ?? []).includes(thread.id) : false;
  const dim = size === 28 ? "size-7" : "size-10";
  const box = cn("relative shrink-0 overflow-hidden bg-line", dim);
  const square = size === 28 ? "rounded-[8px]" : "rounded-[10px]";
  const mark = (
    // The one Simpulo chat: a black circle with an orange ring (CLAUDE.md "Messages – Seitenleiste klappt auf").
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-(--surface-dark) ring-2 ring-(--accent) ring-inset", dim)}>
      <SimpuloO size={size === 28 ? 14 : 18} />
    </span>
  );
  let picture: React.ReactNode = null;
  let name = "";
  let href: string | null = null;
  let person: User | undefined;
  if (thread?.type === "owner") {
    const request = store.placeRequests.find((r) => r.id === thread.placeRequestId);
    const place = store.places.find((p) => p.id === thread.placeId);
    name = request?.houseTitle ?? t("unknown");
    picture = <span className={cn(box, square)}>{place?.photos[0] && <Img src={place.photos[0]} alt="" fill sizes={`${size}px`} className="object-cover" />}</span>;
  } else if (thread && isSimpuloThread(thread)) {
    name = tSupport("simpulo");
    picture = mark;
  } else if (thread?.type === "crew") {
    name = thread.title ?? t("unknown");
    picture = (
      <span className={cn("flex shrink-0 items-center justify-center bg-(--chip-bg) text-ink", dim, square)}>
        <MapPin aria-hidden className="size-4" />
      </span>
    );
  } else if (thread?.type === "house" && stay) {
    const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
    name = stay.title;
    href = `/house/${stay.slug}`;
    picture = <span className={cn(box, square)}>{cover && <Img src={cover} alt="" fill sizes={`${size}px`} className="object-cover" />}</span>;
  } else if (other) {
    name = other.name.split(" ")[0];
    person = other;
    picture = <PersonPhoto src={other.photos[0]} alt="" name={other.name} size={size} className={dim} />;
  } else if (!thread) {
    name = tSupport("simpulo");
    picture = mark;
  } else {
    name = t("unknown");
  }
  // The context: the House, its area, its dates; a House chat its area, dates and "3 of 5 in".
  const place = stay ? stay.location.area || stay.location.city || stay.city : null;
  const context = stay
    ? thread?.type === "house"
      ? [place, f.stayDates(stay), t("headInOf", { in: crewInOf(store, stay), total: stay.spotsTotal })].filter(Boolean).join(" · ")
      : [stay.title, place, f.stayDates(stay)].filter(Boolean).join(" · ")
    : null;
  return { picture, name, context, href, person, muted };
}

/**
 * The chat capsule (CLAUDE.md "Messages – Chat-Kapsel mit House-Panel", from 744px, only with a chat open): where "simpulo search" stands, from
 * the left edge to ~24px before the middle capsule; the same height, radius and glass. The round House photo (a person's avatar), the title, under
 * it "place · dates · N of M in" (a person: their name and the House you share), a chevron right. A click opens and closes the panel beside the
 * chat (ChatInfoPanel); Esc and its ✕ close it too.
 */
export function ChatTopPill({ thread, stay, other }: { thread?: Thread; stay?: Stay; other?: User }) {
  const t = useTranslations("messages.thread.info");
  const store = useStore();
  const open = useChatInfoOpen();
  const { name } = useChatHead({ thread, stay, other, size: 28 });
  // Round pictures always (a House's photo too). Only the name – no place, dates or head count (CLAUDE.md "House-Verwaltung als Kachel-Seite").
  const cover = stay ? housePhotos(stay, findUser(store, stay.hostId))[0] : undefined;
  return (
    <button
      type="button"
      data-chat-top-pill
      data-chat-capsule
      aria-expanded={open}
      aria-label={t(open ? "close" : "openFor", { name })}
      onClick={() => setChatInfoOpen(!open)}
      className="material float-press pointer-events-auto flex h-(--float-height) w-full min-w-0 max-w-[min(360px,40vw)] items-center gap-2.5 rounded-full pl-1.5 pr-3 text-left lg:max-w-none"
    >
      {other ? (
        <PersonPhoto src={other.photos[0]} alt="" name={other.name} size={28} className="size-7 shrink-0" />
      ) : (
        <span className="relative size-7 shrink-0 overflow-hidden rounded-full bg-(--fill)">{cover && <Img src={cover} alt="" fill sizes="28px" className="object-cover" />}</span>
      )}
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-nav font-semibold text-ink">{name}</span>
      </span>
      <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-150", open && "rotate-90")} />
    </button>
  );
}

/**
 * The chat's head on phones (CLAUDE.md "Messages neu – ruhig wie ein Messenger"; from 744px the top bar's pill takes its place – ChatTopPill):
 * left the picture and the name (+ Verified), under it the context. A person opens their card (openProfile); a House chat the House page. Right
 * "{House} ›" when a person's chat is about one, then the chat's "…". The way back to the list first.
 */
export function ChatTitleBar({ thread, stay, other, embedded, menu }: { thread?: Thread; stay?: Stay; other?: User; embedded: boolean; /** The chat's "…" */ menu?: React.ReactNode }) {
  const t = useTranslations("messages.thread");
  const { picture, name, context, href, person, muted } = useChatHead({ thread, stay, other, size: 40 });
  const label = (
    <span className="flex min-w-0 items-center gap-1">
      <span className="truncate text-body font-semibold text-ink">{name}</span>
      {person && isVerified(person) && <VerifiedBadge size={14} />}
      {muted && <BellOff aria-label={t("mutedLabel")} className="size-3.5 shrink-0 text-muted" />}
    </span>
  );
  const who = (
    <span className="flex min-w-0 items-center gap-3">
      {picture}
      <span className="flex min-w-0 flex-col">
        {label}
        {context && <span className="truncate text-small text-ink/70">{context}</span>}
      </span>
    </span>
  );
  return (
    <div data-chat-title className={cn("flex h-16 w-full shrink-0 items-center gap-3 border-b border-line bg-(--chat-bg)", embedded ? "px-6" : "px-3")}>
      <BackToInbox embedded={embedded} />
      <div className="min-w-0 flex-1">
        {person ? (
          <ProfileTrigger userId={person.id} className="flex min-w-0 max-w-full items-center rounded-xl text-left hover:opacity-85">
            {who}
          </ProfileTrigger>
        ) : href ? (
          <Link href={href} className="flex min-w-0 max-w-full items-center rounded-xl hover:opacity-85">
            {who}
          </Link>
        ) : (
          who
        )}
      </div>
      {stay && thread?.type !== "house" && (
        <Link href={`/house/${stay.slug}`} className="hidden shrink-0 items-center gap-0.5 rounded-full px-3 py-1.5 text-small font-medium text-ink transition-colors hover:bg-ink/5 sm:inline-flex">
          <span className="max-w-[220px] truncate">{stay.shortName ?? stay.title}</span>
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </Link>
      )}
      {menu && <span className="flex shrink-0">{menu}</span>}
    </div>
  );
}

function BackToInbox({ embedded }: { embedded: boolean }) {
  const t = useTranslations("messages.thread");
  // history.back() when there's a page of ours behind it (the installed app has no browser back), the list otherwise.
  const base = messagesBase(useMessagesScope());
  const back = useBack(base);
  if (embedded) return null;
  return (
    <Link href={base} onClick={back} aria-label={t("backToMessages")} className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-ink/5">
      <ChevronLeft className="size-6" />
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
