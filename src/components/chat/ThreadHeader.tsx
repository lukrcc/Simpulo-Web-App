"use client";

import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { profileHref } from "@/lib/privacy";
import { useBack } from "@/components/ui/BackButton";
import { ArrowLeft, BellOff, ChevronRight, ImageIcon, Link2, Pin, Users } from "lucide-react";
import { listingOf, mediaOf, pinnedOf } from "@/components/chat/ChatInfoPanel";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { iconButtonStyles } from "@/components/ui/IconButton";
import { useTranslations } from "next-intl";
import { openGetHelp } from "@/lib/support/feedback";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { useResolvedTheme } from "@/lib/theme";
import { CrewMenu } from "@/components/stay/CrewMenu";
import { Button } from "@/components/ui/ActionButton";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { Img } from "@/components/ui/Img";
import { useFormat } from "@/i18n/format";
import { crewInOf, findUser, getCrew, getCurrentUser, settingsOf, useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Stay, Thread, User } from "@/lib/types";
import type { MoreMenuItem } from "@/components/ui/MoreMenu";
import { cn, housePhotos } from "@/lib/utils";
import { shortNameOf } from "@/lib/shortName";

/** The head as ONE button over the whole bar (CLAUDE.md "Chat-Kopfzeile – Hover auf ganzer Leiste"): edge to edge, full height, no inner box;
 *  hover the whole bar a touch darker (light black 4 %, dark white 6 %) with a fine inner shadow at the top, active a little stronger; 150ms,
 *  no scale. The chevron moves 2px right on hover. */
/** Phones: the head is a link into the House area, a soft rounded hover (no info column there). */
const PHONE_HEAD = "group/head -my-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-150 hover:bg-(--chip-bg-hover) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
const HEAD_BUTTON = "group/head -mx-4 flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 text-left transition-[background-color,box-shadow] duration-150 hover:bg-(--chat-head-hover) hover:shadow-(--chat-head-shadow) active:bg-(--chat-head-active) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--focus-ring)";

/** Right in the head's box: small grey symbols with numbers – pinned, crew "n/m", media, and a link symbol with a listing. No faces, no date. */
function HeadPreview({ thread, stay }: { thread?: Thread; stay?: Stay }) {
  const t = useTranslations("messages.thread.info.preview");
  const store = useStore();
  const pinned = thread ? pinnedOf(thread).length : 0;
  const media = thread ? (({ photos, links }) => photos.length + links.length)(mediaOf(thread)) : 0;
  const listing = stay ? Boolean(listingOf(stay).link) : false;
  const item = "inline-flex items-center gap-1 tabular-nums";
  return (
    <span data-head-preview className="flex shrink-0 items-center gap-3 text-small text-muted max-md:hidden">
      {pinned > 0 && (
        <span className={item} aria-label={t("pinned", { count: pinned })}>
          <Pin aria-hidden className="size-3.5" />
          {pinned}
        </span>
      )}
      {stay && (
        <span className={item} aria-label={t("crew", { in: crewInOf(store, stay), total: stay.spotsTotal })}>
          <Users aria-hidden className="size-3.5" />
          {crewInOf(store, stay)}/{stay.spotsTotal}
        </span>
      )}
      {media > 0 && (
        <span className={item} aria-label={t("media", { count: media })}>
          <ImageIcon aria-hidden className="size-3.5" />
          {media}
        </span>
      )}
      {listing && <Link2 aria-label={t("listing")} className="size-3.5" />}
    </span>
  );
}

/** One 64px row – the desktop panel and the mobile page alike. The glass is the frame's: messages scroll under it. */
function headerClass(embedded: boolean) {
  return cn("relative flex h-16 shrink-0 items-center gap-2 border-b border-ink/8", embedded ? "px-4" : "px-2 sm:px-4");
}

function BackToInbox({ embedded }: { embedded: boolean }) {
  const t = useTranslations("messages.thread");
  // history.back() when there's a page of ours behind it (the installed app has no browser back), the list otherwise.
  const base = messagesBase(useMessagesScope());
  const back = useBack(base);
  if (embedded) return null;
  return (
    <Link href={base} onClick={back} aria-label={t("backToMessages")} className={iconButtonStyles("md")}>
      <ArrowLeft className="size-5" />
    </Link>
  );
}

/**
 * A House's chat head (CLAUDE.md "Messenger ruhig"): the House's picture, its name, "Feb 12–26 · 3 of 5 in" and the crew's faces – the whole
 * head (but the "…") is ONE link into the House's area (/h/[id]); no "View House" button. Right the "…" by role: the host Manage House · Edit
 * House · Stop taking requests | Mute · Get help · Report | Cancel this House (red); a guest Mute · Get help · Report | Leave House (red).
 */
export function CrewHeader({ stay, embedded, threadId, menu, onInfo, infoOpen = false }: { stay: Stay; embedded: boolean; threadId: string; /** From 744px: the chat's "···" with the chat theme (ChatTools) */ menu?: React.ReactNode; /** From 744px: the whole row opens and closes the info column (CLAUDE.md "Messages Desktop korrigiert") */ onInfo?: () => void; infoOpen?: boolean }) {
  const t = useTranslations("messages.thread");
  const f = useFormat();
  const store = useStore();
  const crew = getCrew(store, stay);
  const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
  const muted = (settingsOf(getCurrentUser(store)).mutedThreads ?? []).includes(threadId);
  const meta = t("crewMeta", { dates: f.stayDates(stay), filled: crewInOf(store, stay), total: stay.spotsTotal });

  return (
    <>
      <header data-chat-head className={headerClass(embedded)}>
        <BackToInbox embedded={embedded} />
        <HeadTarget
          href={`/houses/${stay.id}`}
          onInfo={onInfo}
          infoOpen={infoOpen}
          label={onInfo ? t("info.open") : t("openHouseArea", { house: stay.title })}
          className={onInfo ? HEAD_BUTTON : PHONE_HEAD}
        >
          <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-line">{cover && <Img src={cover} alt="" fill sizes="40px" className="object-cover" />}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-body font-semibold leading-5 text-ink">{stay.title}</span>
              {onInfo && <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-150", infoOpen ? "rotate-180" : "", "group-hover/head:translate-x-0.5")} />}
              {muted && <BellOff aria-label={t("mutedLabel")} className="size-3.5 shrink-0 text-muted" />}
            </span>
            <span className="block truncate text-small text-muted">{onInfo ? (infoOpen ? t("info.hide") : t("info.clickHouse")) : meta}</span>
          </span>
          {onInfo ? (
            <HeadPreview thread={store.threads.find((th) => th.id === threadId)} stay={stay} />
          ) : (
            <span className="shrink-0 max-sm:hidden">
              <AvatarStack users={crew} size="xs" max={embedded ? 4 : 3} />
            </span>
          )}
        </HeadTarget>
        {!onInfo && (menu ?? <CrewChatMenu stay={stay} threadId={threadId} />)}
      </header>

      {stay.status === "closed" && <p className="shrink-0 px-4 pb-2 text-small text-muted">{t("closed")}</p>}
    </>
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

/**
 * A question (1:1 thread): the person's avatar, their first name and muted "about {shortName}" (a link to the House – every direct chat has
 * one); right "…" (Report, Block). The host also gets "View request" when this person asked to join.
 */
export function DirectHeader({ stay, other, embedded, threadId, menu, onInfo, infoOpen = false }: { /** Unset: a chat between two people, about no House (CLAUDE.md "Direktnachrichten") */ stay?: Stay; other?: User; embedded: boolean; threadId: string; /** From 744px: the chat's "···" with the chat theme (ChatTools) */ menu?: React.ReactNode; /** From 744px: the whole row opens and closes the info column */ onInfo?: () => void; infoOpen?: boolean }) {
  const t = useTranslations("messages.thread");
  const f = useFormat();
  const { dark } = useChatMenu();
  const router = useRouter();
  const store = useStore();
  const hosting = Boolean(stay && stay.hostId === store.currentUserId);
  const request = stay && hosting && other ? store.joinRequests.find((r) => r.stayId === stay.id && r.userId === other.id) : undefined;
  const cover = stay ? housePhotos(stay, findUser(store, stay.hostId))[0] : undefined;
  return (
    <header data-chat-head className={headerClass(embedded)}>
      <BackToInbox embedded={embedded} />
      {onInfo ? (
        // From 744px the whole row is one button (CLAUDE.md "Messages Desktop korrigiert"): picture, name ›, the House it's about.
        <button type="button" onClick={onInfo} aria-expanded={infoOpen} aria-label={t("info.open")} className={HEAD_BUTTON}>
          {other && (
            <span className="relative shrink-0">
              <Avatar user={other} size="md" />
              {cover && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 block size-4 overflow-hidden rounded-[4px]">
                  <Img src={cover} alt="" fill sizes="16px" className="object-cover" />
                </span>
              )}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-body font-semibold leading-5 text-ink">{other ? other.name.split(" ")[0] : t("unknown")}</span>
              <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-150", infoOpen ? "rotate-180" : "", "group-hover/head:translate-x-0.5")} />
            </span>
            <span className="block truncate text-small text-muted">{infoOpen ? t("info.hide") : t("info.clickProfile")}</span>
          </span>
          <HeadPreview thread={store.threads.find((th) => th.id === threadId)} />
        </button>
      ) : (
        <>
      {/* A person: always round; the House it's about as a small badge (16px, radius 4) at the bottom right – no rings (CLAUDE.md
          "Messages – Person und House"). */}
      {other && (
        <span className="relative shrink-0">
          <Avatar user={other} size="md" linked />
          {cover && (
            <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 block size-4 overflow-hidden rounded-[4px]">
              <Img src={cover} alt="" fill sizes="16px" className="object-cover" />
            </span>
          )}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {other ? (
          onInfo ? (
            <button type="button" onClick={onInfo} aria-label={t("info.open")} className="block max-w-full truncate text-left text-body font-semibold leading-5 hover:underline">
              {other.name.split(" ")[0]}
            </button>
          ) : (
            <Link href={profileHref(other.id)} className="block truncate text-body font-semibold leading-5 hover:underline">
              {other.name.split(" ")[0]}
            </Link>
          )
        ) : (
          <p className="truncate text-body font-semibold leading-5">{t("unknown")}</p>
        )}
        {stay && (
          <Link href={`/h/${stay.id}`} className="block truncate text-small text-muted hover:underline">
            {t("aboutShort", { name: shortNameOf(stay) })} · {f.shortRange(stay.startDate, stay.endDate)}
          </Link>
        )}
      </div>
      {request && stay && (
        <Button variant="secondary" size="sm" href={`/h/${stay.id}?tab=manage&focus=requests`}>
          {t("viewRequest")}
        </Button>
      )}
      {/* Blocking ends the chat – it's gone from the inbox, so go back there. */}
      {menu ?? (other && (
        <span className="relative flex shrink-0">
          <SafetyMenu target={{ kind: "user", id: other.id }} user={other} onBlocked={() => router.push("/messages")} dark={dark} />
        </span>
      ))}
        </>
      )}
    </header>
  );
}

/** The chat's "…" takes the tone of the chat: dark in dark mode (one calm background per mode – no chat backgrounds to pick any more). */
function useChatMenu() {
  return { dark: useResolvedTheme() === "dark" };
}

/** The House's title area: a button opening the info column (from 744px), else the link into the House's area. */
function HeadTarget({ href, onInfo, infoOpen, label, className, children }: { href: string; onInfo?: () => void; infoOpen?: boolean; label: string; className: string; children: React.ReactNode }) {
  if (onInfo)
    return (
      <button type="button" onClick={onInfo} aria-expanded={infoOpen} aria-label={label} className={className}>
        {children}
      </button>
    );
  return (
    <Link href={href} aria-label={label} className={className}>
      {children}
    </Link>
  );
}


/** An owner chat's head (CLAUDE.md "Owner view – Messages"): the place's photo, the House's name, the place under it – for the crew "Owner ·
 *  {place}". */
export function OwnerChatHeader({ threadId, embedded }: { threadId: string; embedded: boolean }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const thread = store.threads.find((th) => th.id === threadId);
  const request = store.placeRequests.find((r) => r.id === thread?.placeRequestId);
  const place = store.places.find((p) => p.id === thread?.placeId);
  const isOwner = place?.ownerId === store.currentUserId;
  return (
    <header data-chat-head className={headerClass(embedded)}>
      <BackToInbox embedded={embedded} />
      <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-line">{place?.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="40px" className="object-cover" />}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold leading-5 text-ink">{request?.houseTitle ?? t("unknown")}</p>
        <p className="truncate text-small text-muted">{isOwner ? place?.name : t("ownerLine", { place: place?.name ?? "" })}</p>
      </div>
    </header>
  );
}
