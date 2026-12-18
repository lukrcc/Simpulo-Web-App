"use client";

import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useBack } from "@/components/ui/BackButton";
import { BellOff, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { HouseAvatar, houseAvatarSrc } from "@/components/chat/HouseAvatar";
import { SimpuloAvatar } from "@/components/chat/SimpuloAvatar";
import { useFormatLocale } from "@/i18n/formatLocale";
import { CHAT_HEADER_POSITION } from "@/config/chatHeader";

/** What a chat's head shows (the phone's head row and, from 744px, the top bar's pill on /messages): the picture – a House a rounded square,
 *  a person a circle, Simpulo and Support their mark on a neutral ground –, the name, the context line, where a click leads. */
function useChatHead({ thread, stay, other, size }: { thread?: Thread; stay?: Stay; other?: User; size: 24 | 28 | 40 }) {
  const t = useTranslations("messages.thread");
  const tSupport = useTranslations("help.conversation");
  const f = useFormat();
  const store = useStore();
  const muted = thread ? (settingsOf(getCurrentUser(store)).mutedThreads ?? []).includes(thread.id) : false;
  const dim = size === 24 ? "size-6" : size === 28 ? "size-7" : "size-10";
  const box = cn("relative shrink-0 overflow-hidden bg-line", dim);
  // 24px: the floating capsule – every picture round (CLAUDE.md "Messages – House-Kopfzeile als schwebende Kapsel").
  const square = size === 24 ? "rounded-full" : size === 28 ? "rounded-[8px]" : "rounded-[10px]";
  // Simpulo (Support, your Simpulo chat): the S avatar – a black circle with a white "S".
  const mark = <SimpuloAvatar size={size} />;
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
    name = stay.title;
    href = `/house/${stay.slug}`;
    picture = <HouseAvatar src={houseAvatarSrc(stay, findUser(store, stay.hostId))} title={stay.title} size={size} className={square} />;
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

/** The chat's context line: House "3 of 5 · Feb · Mayrhofen", Support "Support", a person none – the capsule's tooltip, the info panel's line. */
export function useChatHeadLine({ thread, stay }: { thread?: Thread; stay?: Stay }): string | null {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const locale = useFormatLocale();
  const simpulo = !thread || isSimpuloThread(thread) || thread.type === "support";
  if (simpulo) return t("supportLine");
  if (!(thread?.type === "house" && stay)) return null;
  const place = stay.location.area || stay.location.city || stay.city;
  const month = stay.startDate ? new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${stay.startDate.slice(0, 7)}-15T00:00:00Z`)) : "";
  return place ? t("headLine", { in: crewInOf(store, stay), total: stay.spotsTotal, month, place }) : t("headLineNoPlace", { in: crewInOf(store, stay), total: stay.spotsTotal, month });
}

/**
 * The chat's head from 744px (CLAUDE.md "Messages – House-Kopfzeile als schwebende Kapsel"): no bar, no fade, no background – a solid capsule
 * floats on top of the chat area (CHAT_HEADER_POSITION: centred, or top left next to the rail's knob), the messages run underneath it.
 * One line: a small round cover (24px) – a person: the avatar, Support: the S – the name, a chevron. "3 of 5 · Feb · Mayrhofen" only as its
 * tooltip and in the info panel. A click opens and closes the info panel.
 */
export function ChatHead({ thread, stay, other }: { thread?: Thread; stay?: Stay; other?: User }) {
  const t = useTranslations("messages.thread");
  const tInfo = useTranslations("messages.thread.info");
  const open = useChatInfoOpen();
  const { picture, name } = useChatHead({ thread, stay, other, size: 24 });
  const simpulo = !thread || isSimpuloThread(thread) || thread.type === "support";
  const line = useChatHeadLine({ thread, stay });
  const shown = simpulo ? t("simpuloName") : name;
  return (
    <div data-chat-head-bar className={cn("pointer-events-none flex pt-3", CHAT_HEADER_POSITION === "left" ? "justify-start pl-8 pr-16" : "justify-center px-16")}>
      <button
        type="button"
        data-chat-head-capsule
        aria-expanded={open}
        aria-label={tInfo(open ? "close" : "openFor", { name: shown })}
        data-tooltip-info={line ?? undefined}
        onClick={() => setChatInfoOpen(!open)}
        className="press pointer-events-auto flex h-10 min-w-0 max-w-full items-center gap-2 rounded-full bg-(--surface-raised) pl-2 pr-3 shadow-(--chat-capsule-shadow) transition-colors hover:bg-(--light-surface-hover)"
      >
        <span className="flex size-6 shrink-0 overflow-hidden rounded-full">{simpulo ? <SimpuloAvatar size={24} /> : picture}</span>
        <span className="truncate text-body font-semibold text-ink">{shown}</span>
        <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-150", open && "rotate-90")} />
      </button>
    </div>
  );
}
