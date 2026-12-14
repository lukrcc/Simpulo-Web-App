"use client";

// The open chat's info column (CLAUDE.md "Messages – Kopfzeile als Button, Info-Spalte neu geordnet"): from 744px, 340px on the right of
// the chat – no overlay, no blur; the chat's head opens and closes it. A House chat: the House card (photo 16:9, name, "dates · place",
// "Open House page ›" and "{domain} ↗"), Pinned (the dark cards; a click scrolls to the card), "Crew · n of m" (faces and open places),
// "Media & links · n" (three square previews + ›, a click opens the media view); fixed below only Mute and Leave this House. A 1:1 chat:
// the profile card (avatar, name, the Good-to-know line, View profile ›), the Houses you shared, Media; below Mute and Block.
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { ArrowUpRight, Ban, Bell, BellOff, ChevronLeft, ChevronRight, LogOut, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { useToast } from "@/components/ui/Toast";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { KIND, useRentPaidCount } from "@/components/chat/ChatActionCard";
import { CardIcon } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useFormat } from "@/i18n/format";
import { canSee, viewContextOf } from "@/lib/privacy";
import { livingOf } from "@/config/living";
import { crewInOf, findUser, getCrew, getCurrentUser, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { ChatCard, Message, Stay, Thread, User } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";
import { setChatInfoOpen } from "@/lib/messengerLayout";
import { Shortlist } from "@/components/places/Shortlist";

/** Scroll the chat to a card (its row carries id="msg-{id}") and let it glow for a moment. */
function jumpToMessage(id: string) {
  const el = document.getElementById(`msg-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.dataset.flash = "";
  setTimeout(() => delete el.dataset.flash, 1600);
}

/** The chat's photos and links – the info column's "Media & links" and the head's preview count read the same. */
export function mediaOf(thread: Thread) {
  const photos = thread.messages.flatMap((m) => (m.attachments ?? []).filter((a) => a.kind === "image").map((a) => ({ id: `${m.id}-${a.url}`, url: a.url, msg: m.id })));
  const links = thread.messages.flatMap((m) => [...(m.text.match(/https?:\/\/[^\s]+/g) ?? [])].map((url) => ({ id: `${m.id}-${url}`, url })));
  return { photos, links };
}

/** Every card of the chat (a counter-proposal of a place stays with its parent). */
export function pinnedOf(thread: Thread): Message[] {
  return thread.messages.filter((m) => m.card && !(m.card.kind === "place" && m.card.parentId));
}

/** The domain of the House's listing link, "" without one. */
export function listingOf(stay: Stay): { link: string | undefined; domain: string } {
  const link = stay.listing?.url ?? stay.accommodationLink;
  try {
    return { link, domain: link ? new URL(link).hostname.replace(/^www\./, "") : "" };
  } catch {
    return { link, domain: "" };
  }
}

function InfoBody({ thread, stay, other }: { thread: Thread; stay?: Stay; other?: User }) {
  const [media, setMedia] = useState(false);
  return (
    <div className="relative min-h-0 flex-1">
      <div className="scroll-pane info-scroll h-full overflow-y-auto overscroll-contain px-5 pb-8 pt-5">
        {media ? (
          <MediaView thread={thread} onBack={() => setMedia(false)} />
        ) : thread.type === "house" && stay ? (
          <HouseInfo thread={thread} stay={stay} onMedia={() => setMedia(true)} />
        ) : (
          <PersonInfo thread={thread} other={other} onMedia={() => setMedia(true)} />
        )}
      </div>
    </div>
  );
}

export function ChatInfoPanel({ thread, stay, other }: { thread: Thread; stay?: Stay; other?: User }) {
  const t = useTranslations("messages.thread.info");
  const ref = useRef<HTMLElement>(null);
  // Closes with ✕, a click beside it (not on the title capsule, which toggles it itself) or Esc – no blur, no dimming of the chat.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || ref.current?.contains(target) || target.closest("[data-chat-capsule]")) return;
      // Menus, sheets and dialogs opened from the panel live in portals – a click in them isn't "beside".
      if (target.closest('[role="dialog"], [role="menu"], [data-menu-layer]')) return;
      setChatInfoOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector('[role="dialog"]')) setChatInfoOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    // A panel ON the chat (CLAUDE.md "Messages – Titel-Kapsel"): right, the tab bar's glass with a shadow; the chat keeps its width.
    <aside
      ref={ref}
      aria-label={t("title")}
      data-chat-info
      className="glass-float absolute bottom-[calc(var(--tabbar-safe)+12px)] right-3 top-3 z-30 flex w-[min(360px,calc(100%-24px))] flex-col overflow-hidden rounded-[24px] shadow-(--shadow-float) max-md:inset-x-2 max-md:bottom-[max(8px,var(--safe-bottom))] max-md:top-[calc(var(--safe-top)+8px)] max-md:w-auto"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-ink/8 px-5">
        <h2 className="text-body font-semibold text-ink">{t("title")}</h2>
        <button type="button" onClick={() => setChatInfoOpen(false)} aria-label={t("close")} className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {/* The content scrolls (a slim scrollbar, always there); the actions stay fixed below. */}
      <InfoBody thread={thread} stay={stay} other={other} />
      <div data-info-actions className="shrink-0 border-t border-ink/8 px-5 pb-3 pt-2">
        <MuteRow threadId={thread.id} />
        {thread.type === "house" && stay ? <LeaveRow stay={stay} /> : other && <BlockRow other={other} />}
      </div>
    </aside>
  );
}

const SECTION = "flex flex-col gap-3 border-b border-ink/8 py-5 first:pt-0 last:border-b-0";
const LABEL = "text-small font-semibold text-muted";

function HouseInfo({ thread, stay, onMedia }: { thread: Thread; stay: Stay; onMedia: () => void }) {
  const t = useTranslations("messages.thread.info");
  const tCards = useTranslations("messages.thread.cards");
  const f = useFormat();
  const store = useStore();
  const pinned = pinnedOf(thread);
  const { link, domain } = listingOf(stay);
  const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
  const inCount = crewInOf(store, stay);
  return (
    <>
      {/* The House card: photo 16:9 (the cards' radius), name, "dates · place", then the two links. */}
      <section className={SECTION}>
        <div className="relative aspect-video w-full overflow-hidden rounded-(--card-radius) bg-line">{cover && <Img src={cover} alt="" fill sizes="300px" className="object-cover" />}</div>
        <div className="min-w-0">
          <p className="text-h3 text-ink">{stay.title}</p>
          <p className="truncate text-small text-muted">
            {f.stayDates(stay)} · {f.placeLabel(stay)}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Link href={`/house/${stay.slug}`} className="inline-flex items-center gap-1 text-body font-medium text-ink hover:underline">
            {t("openHousePage")}
            <ChevronRight aria-hidden className="size-4 text-muted" />
          </Link>
          {link && domain && (
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-body font-medium text-ink hover:underline">
              {domain}
              <ArrowUpRight aria-hidden className="size-4 text-muted" />
            </a>
          )}
        </div>
      </section>
      <section className={SECTION}>
        <h3 className={LABEL}>{t("pinned")}</h3>
        {pinned.length === 0 ? (
          <p className="text-small text-muted">{t("noPinned")}</p>
        ) : (
          // Small cards in the Simpulo cards' style (dark, the kind's coloured symbol, title + status, ›); a click jumps to the card.
          <ul className="flex flex-col gap-2">
            {pinned.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => jumpToMessage(m.id)} className="band-dark chat-dark-card group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-ink transition-transform duration-150 hover:scale-[0.99]">
                  <CardIcon icon={KIND[m.card!.kind].icon} tone={KIND[m.card!.kind].tone} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium">{cardLabel(m.card!, tCards)}</span>
                    <span className="block truncate text-small text-muted">
                      <CardStatus thread={thread} message={m} />
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {/* The crew's shortlist of places found elsewhere (CLAUDE.md "Find your own place") – only when there is one. */}
      <Shortlist stay={stay} className={SECTION} />
      <section className={SECTION}>
        <h3 className={LABEL}>{t("crewTitle", { in: inCount, total: stay.spotsTotal })}</h3>
        {/* Faces and the open places (dashed circles). */}
        <ul className="flex flex-wrap items-center gap-1.5">
          {getCrew(store, stay).map((u) => (
            <li key={u.id}>
              <PersonPhoto src={u.photos[0]} alt={u.name.split(" ")[0]} size={32} className="size-8" />
            </li>
          ))}
          {Array.from({ length: Math.max(0, stay.spotsTotal - inCount) }, (_, i) => (
            <li key={`open-${i}`} aria-hidden className="size-8 rounded-full border border-dashed border-ink/30" />
          ))}
        </ul>
      </section>
      <OwnerRow stay={stay} />
      <MediaRow thread={thread} onOpen={onMedia} />
    </>
  );
}

/** "Owner" (CLAUDE.md "Owner view – Messages"): the crew's chat with the owner of the place it booked – apart from its own House chat. */
function OwnerRow({ stay }: { stay: Stay }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const me = store.currentUserId;
  const request = store.placeRequests.find((r) => r.stayId === stay.id && r.status === "confirmed");
  const thread = request && store.threads.find((th) => th.type === "owner" && th.placeRequestId === request.id && me !== null && th.participantIds.includes(me));
  const place = request && store.places.find((p) => p.id === request.placeId);
  if (!thread || !place) return null;
  return (
    <section className={SECTION}>
      <h3 className={LABEL}>{t("ownerChat")}</h3>
      <Link href={`/messages/${thread.id}`} className="group flex items-center gap-3 rounded-2xl text-left">
        <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-line">{place.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="40px" className="object-cover" />}</span>
        <span className="min-w-0 flex-1 text-body text-ink">{t("ownerChatLine", { place: place.name })}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  );
}

/** "Media & links · n": three square previews (radius 12) and ›; a click opens the media view. */
function MediaRow({ thread, onOpen }: { thread: Thread; onOpen: () => void }) {
  const t = useTranslations("messages.thread.info");
  const { photos, links } = mediaOf(thread);
  const count = photos.length + links.length;
  return (
    <section className={SECTION}>
      <button type="button" onClick={onOpen} className="group flex w-full flex-col gap-3 text-left">
        <span className="flex w-full items-center justify-between">
          <span className={LABEL}>{t("mediaCount", { count })}</span>
          <ChevronRight aria-hidden className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
        </span>
        {photos.length > 0 ? (
          <span className="grid grid-cols-3 gap-2">
            {photos.slice(0, 3).map((p) => (
              <span key={p.id} className="relative aspect-square overflow-hidden rounded-xl bg-line">
                <Img src={p.url} alt="" fill sizes="100px" className="object-cover" />
              </span>
            ))}
          </span>
        ) : (
          count === 0 && <span className="text-small text-muted">{t("noMedia")}</span>
        )}
      </button>
    </section>
  );
}

/** The media view (in the column): all photos as a grid (a click jumps to the message), then the links. "‹ Info" goes back. */
function MediaView({ thread, onBack }: { thread: Thread; onBack: () => void }) {
  const t = useTranslations("messages.thread.info");
  const { photos, links } = mediaOf(thread);
  return (
    <div className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="-ml-1 inline-flex items-center gap-1 self-start text-body font-medium text-ink hover:underline">
        <ChevronLeft aria-hidden className="size-4" />
        {t("mediaBack")}
      </button>
      <h3 className="text-h3 text-ink">{t("mediaCount", { count: photos.length + links.length })}</h3>
      {photos.length > 0 && (
        <section className="flex flex-col gap-2">
          <h4 className={LABEL}>{t("photos")}</h4>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <button key={p.id} type="button" onClick={() => jumpToMessage(p.msg)} className="relative aspect-square overflow-hidden rounded-xl bg-line">
                <Img src={p.url} alt="" fill sizes="100px" className="object-cover" />
              </button>
            ))}
          </div>
        </section>
      )}
      {links.length > 0 && (
        <section className="flex flex-col gap-2">
          <h4 className={LABEL}>{t("links")}</h4>
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="truncate text-small text-ink hover:underline">
              {l.url.replace(/^https?:\/\/(www\.)?/, "")}
            </a>
          ))}
        </section>
      )}
      {photos.length + links.length === 0 && <p className="text-small text-muted">{t("noMedia")}</p>}
    </div>
  );
}

type CardWords = ReturnType<typeof useTranslations<"messages.thread.cards">>;
function cardLabel(card: ChatCard, tCards: CardWords): string {
  if (card.kind === "poll") return card.question;
  if (card.kind === "cost" || card.kind === "place") return `${tCards(`kind.${card.kind}`)} · ${card.title}`;
  return tCards(`kind.${card.kind}`);
}

function CardStatus({ thread, message }: { thread: Thread; message: Message }) {
  const card = message.card!;
  return card.kind === "payment" ? <RentStatus thread={thread} card={card} /> : <OtherStatus card={card} />;
}

function OtherStatus({ card }: { card: ChatCard }) {
  return <>{useStatusLine(card)}</>;
}

function RentStatus({ thread, card }: { thread: Thread; card: Extract<ChatCard, { kind: "payment" }> }) {
  const t = useTranslations("messages.thread.info.status");
  const { paid, total } = useRentPaidCount(thread, card);
  return <>{t("rent", { paid, total })}</>;
}

function useStatusLine(card: ChatCard): string {
  const t = useTranslations("messages.thread.info.status");
  switch (card.kind) {
    case "cost":
      return t("cost", { done: card.settled.length, total: card.split.length });
    case "poll": {
      const votes = new Set(card.options.flatMap((o) => o.votes)).size;
      const closed = Boolean(card.deadline && card.deadline < new Date().toISOString());
      return t(closed ? "pollClosed" : "pollOpen", { votes });
    }
    case "place":
      return card.picked ? t("placePicked") : card.notPicked ? t("placeNotPicked") : t("placeAgreed", { count: card.agreedBy.length });
    case "checkin":
      return t("checkin", { count: card.gotIt.length });
    case "deposit":
      return t("deposit");
    case "plan":
      return card.answer === "in" ? t("planIn") : card.answer === "notNow" ? t("planNotNow") : t("planOpen");
    default:
      return "";
  }
}

function PersonInfo({ thread, other, onMedia }: { thread: Thread; other?: User; onMedia: () => void }) {
  const t = useTranslations("messages.thread.info");
  const tl = useTranslations("profile.living");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId;
  if (!other) return null;
  const ctx = viewContextOf(store, other.id, me);
  const both = (stay: Stay, id: string) => stay.hostId === id || isCrewMember(store, stay, id);
  const together = me ? store.stays.filter((s) => both(s, me) && both(s, other.id)).toSorted((a, b) => b.startDate.localeCompare(a.startDate)) : [];
  const living = canSee(store, other, "living", ctx) ? livingOf(other) : {};
  const goodToKnow = [living.rhythm && tl(`rhythm.${living.rhythm}`), living.order && tl(`order.${living.order}`), living.social && tl(`social.${living.social}`)].filter(Boolean).join(" · ");
  return (
    <>
      {/* The profile card: avatar, name, the Good-to-know line (rhythm · order · social), View profile ›. */}
      <section className={SECTION}>
        <div className="flex items-center gap-3">
          <PersonPhoto src={other.photos[0]} alt={other.name} size={56} className="size-14" />
          <div className="min-w-0">
            <p className="truncate text-h3 text-ink">{other.name.split(" ")[0]}</p>
            {goodToKnow && <p className="truncate text-small text-muted">{goodToKnow}</p>}
          </div>
        </div>
        <ProfileTrigger userId={other.id} className="inline-flex items-center gap-1 text-body font-medium text-ink hover:underline">
          {t("viewProfile")}
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </ProfileTrigger>
      </section>
      <section className={SECTION}>
        <h3 className={LABEL}>{t("together")}</h3>
        {together.length === 0 ? (
          <p className="text-small text-muted">{t("noTogether")}</p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {together.map((s) => {
              const cover = housePhotos(s, findUser(store, s.hostId))[0];
              return (
                <li key={s.id}>
                  <Link href={`/house/${s.slug}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-ink/5">
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-line">{cover && <Img src={cover} alt="" fill sizes="40px" className="object-cover" />}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-body text-ink">{s.title}</span>
                      <span className="block truncate text-small text-muted">{f.shortRange(s.startDate, s.endDate)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <MediaRow thread={thread} onOpen={onMedia} />
    </>
  );
}

const ROW = "-mx-2 flex h-11 w-[calc(100%+16px)] items-center gap-3 rounded-xl px-2 text-left text-body text-ink transition-colors hover:bg-ink/5";

/** Mute this chat (CLAUDE.md "Messenger ruhig"): it no longer counts on the tab bar. */
function MuteRow({ threadId }: { threadId: string }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const showToast = useToast();
  const muted = (settingsOf(getCurrentUser(store)).mutedThreads ?? []).includes(threadId);
  return (
    <button
      type="button"
      onClick={() => {
        store.toggleMuteThread(threadId);
        showToast(muted ? t("unmutedToast") : t("mutedToast"));
      }}
      className={ROW}
    >
      {muted ? <Bell aria-hidden className="size-5 text-muted" /> : <BellOff aria-hidden className="size-5 text-muted" />}
      {muted ? t("unmute") : t("mute")}
    </button>
  );
}

/** Leave this House (a guest – the host cancels the House in its area instead): asked first. */
function LeaveRow({ stay }: { stay: Stay }) {
  const t = useTranslations("houses.crewMenu");
  const store = useStore();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const me = store.currentUserId;
  if (!me || stay.hostId === me || !isCrewMember(store, stay, me)) return null;
  const paid = store.payments.some((p) => p.stayId === stay.id && p.userId === me && p.status === "paid");
  return (
    <>
      <button type="button" onClick={() => setConfirm(true)} className={cn(ROW, "text-danger")}>
        <LogOut aria-hidden className="size-5" />
        {t("leave")}
      </button>
      <ConfirmSheet
        open={confirm}
        title={t("leaveTitle")}
        description={paid ? t("leavePaidDescription") : t("leaveDescription")}
        confirmLabel={t("leaveConfirm")}
        onConfirm={() => {
          router.push("/messages");
          store.leaveStay(stay.id);
        }}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}

/** Block (a direct chat): asked first; the chat ends. */
function BlockRow({ other }: { other: User }) {
  const t = useTranslations("safety");
  const tInfo = useTranslations("messages.thread.info");
  const store = useStore();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const name = other.name.split(" ")[0];
  return (
    <>
      <button type="button" onClick={() => setConfirm(true)} className={cn(ROW, "text-danger")}>
        <Ban aria-hidden className="size-5" />
        {t("block", { name })}
      </button>
      <ConfirmSheet
        open={confirm}
        title={t("block", { name })}
        description={tInfo("blockText", { name })}
        confirmLabel={t("block", { name })}
        onConfirm={() => {
          store.blockUser(other.id);
          setChatInfoOpen(false);
          router.push("/messages");
        }}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}
