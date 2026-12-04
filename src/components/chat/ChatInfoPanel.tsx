"use client";

// The open chat's info column (CLAUDE.md "Messages Desktop als App-Layout"): from 744px, 340px on the right of the chat – no overlay, no
// blur; ⓘ in the chat's head (or a click on its title) opens it, × closes it. A House chat: "Pinned" (every card in the chat – rent, polls,
// shared costs, places, check-in – with its status; a click scrolls to the card), then the dates, the crew (faces + "n of m in") and the
// listing ↗. A 1:1 chat: the person in short and the Houses you shared.
import { ArrowUpRight, Ban, Bell, BellOff, ChevronRight, ImageIcon, LogOut, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { useToast } from "@/components/ui/Toast";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { KIND, useRentPaidCount } from "@/components/chat/ChatActionCard";
import { CardIcon } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useFormat } from "@/i18n/format";
import { canSee, profileHref, viewContextOf } from "@/lib/privacy";
import { crewInOf, findUser, getCrew, getCurrentUser, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { ChatCard, Message, Stay, Thread, User } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";
import { setChatInfoOpen } from "@/lib/messengerLayout";

/** Scroll the chat to a card (its row carries id="msg-{id}") and let it glow for a moment. */
function jumpToMessage(id: string) {
  const el = document.getElementById(`msg-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.dataset.flash = "";
  setTimeout(() => delete el.dataset.flash, 1600);
}

export function ChatInfoPanel({ thread, stay, other }: { thread: Thread; stay?: Stay; other?: User }) {
  const t = useTranslations("messages.thread.info");
  return (
    <aside aria-label={t("title")} data-chat-info className="flex h-full w-[340px] shrink-0 flex-col border-l border-line bg-(--chat-bg)">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink/8 px-5">
        <h2 className="text-body font-semibold text-ink">{t("title")}</h2>
        <button type="button" onClick={() => setChatInfoOpen(false)} aria-label={t("close")} className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {/* The content scrolls (a slim scrollbar, always there); a soft fade at its foot; the actions stay fixed below. */}
      <div className="relative min-h-0 flex-1">
        <div className="scroll-pane info-scroll h-full overflow-y-auto overscroll-contain px-5 pb-8 pt-5">
          {thread.type === "house" && stay ? <HouseInfo thread={thread} stay={stay} /> : <PersonInfo other={other} />}
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-[linear-gradient(to_bottom,transparent,var(--chat-bg))]" />
      </div>
      <div data-info-actions className="shrink-0 border-t border-ink/8 px-5 pb-[calc(var(--tabbar-safe)+8px)] pt-2">
        <MuteRow threadId={thread.id} />
        {thread.type === "house" && stay ? (
          <>
            <MediaLinks thread={thread} />
            <LeaveRow stay={stay} />
          </>
        ) : (
          other && <BlockRow other={other} />
        )}
      </div>
    </aside>
  );
}

const SECTION = "flex flex-col gap-3 border-b border-ink/8 py-5 first:pt-0 last:border-b-0";
const LABEL = "text-small font-semibold text-muted";

function HouseInfo({ thread, stay }: { thread: Thread; stay: Stay }) {
  const t = useTranslations("messages.thread.info");
  const tCards = useTranslations("messages.thread.cards");
  const f = useFormat();
  const format = f;
  const store = useStore();
  const pinned = thread.messages.filter((m) => m.card && !(m.card.kind === "place" && m.card.parentId));
  const link = stay.listing?.url ?? stay.accommodationLink;
  let domain = "";
  try {
    domain = link ? new URL(link).hostname.replace(/^www\./, "") : "";
  } catch {
    domain = "";
  }
  const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
  return (
    <>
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
      <section className={SECTION}>
        <h3 className={LABEL}>{t("dates")}</h3>
        <p className="text-body text-ink">{f.stayDates(stay)}</p>
        <p className="-mt-2 text-small text-muted">{format.placeLabel(stay)}</p>
      </section>
      <section className={SECTION}>
        <h3 className={LABEL}>{t("crew")}</h3>
        {/* Faces and the open places (dashed circles), then "n of m in". */}
        <ul className="flex flex-wrap items-center gap-1.5">
          {getCrew(store, stay).map((u) => (
            <li key={u.id}>
              <PersonPhoto src={u.photos[0]} alt={u.name.split(" ")[0]} size={32} className="size-8" />
            </li>
          ))}
          {Array.from({ length: Math.max(0, stay.spotsTotal - crewInOf(store, stay)) }, (_, i) => (
            <li key={`open-${i}`} aria-hidden className="size-8 rounded-full border border-dashed border-ink/30" />
          ))}
        </ul>
        <p className="text-small text-muted">{t("crewCount", { in: crewInOf(store, stay), total: stay.spotsTotal })}</p>
      </section>
      <section className={SECTION}>
        {link && (
          <>
            <h3 className={LABEL}>{t("listing")}</h3>
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-body font-medium text-ink hover:underline">
              {stay.listing?.title ?? domain}
              <ArrowUpRight aria-hidden className="size-4 text-muted" />
            </a>
          </>
        )}
        <Link href={`/house/${stay.slug}`} className="flex items-center gap-3 rounded-xl transition-opacity hover:opacity-80">
          <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-line">{cover && <Img src={cover} alt="" fill sizes="40px" className="object-cover" />}</span>
          <span className="text-body font-medium text-ink">{t("openHousePage")}</span>
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </Link>
      </section>
    </>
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

function PersonInfo({ other }: { other?: User }) {
  const t = useTranslations("messages.thread.info");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId;
  if (!other) return null;
  const ctx = viewContextOf(store, other.id, me);
  const both = (stay: Stay, id: string) => stay.hostId === id || isCrewMember(store, stay, id);
  const together = me ? store.stays.filter((s) => both(s, me) && both(s, other.id)).toSorted((a, b) => b.startDate.localeCompare(a.startDate)) : [];
  return (
    <>
      <section className={SECTION}>
        <div className="flex items-center gap-3">
          <PersonPhoto src={other.photos[0]} alt={other.name} size={56} className="size-14" />
          <div className="min-w-0">
            <p className="truncate text-body font-semibold text-ink">{other.name.split(" ")[0]}</p>
            {other.country && <p className="truncate text-small text-muted">{other.country}</p>}
          </div>
        </div>
        {other.bio && canSee(store, other, "bio", ctx) && <p className="line-clamp-4 whitespace-pre-line text-body text-ink">{other.bio}</p>}
        <Link href={profileHref(other.id)} className="inline-flex items-center gap-1.5 text-body font-medium text-ink hover:underline">
          {t("viewProfile")}
          <ArrowUpRight aria-hidden className="size-4 text-muted" />
        </Link>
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

/** Media & links: the chat's photos and links, folded open here. */
function MediaLinks({ thread }: { thread: Thread }) {
  const t = useTranslations("messages.thread.info");
  const [open, setOpen] = useState(false);
  const photos = thread.messages.flatMap((m) => (m.attachments ?? []).filter((a) => a.kind === "image").map((a) => ({ id: `${m.id}-${a.url}`, url: a.url, msg: m.id })));
  const links = thread.messages.flatMap((m) => [...(m.text.match(/https?:\/\/[^\s]+/g) ?? [])].map((url) => ({ id: `${m.id}-${url}`, url })));
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={ROW}>
        <ImageIcon aria-hidden className="size-5 text-muted" />
        <span className="flex-1">{t("media")}</span>
        <span className="text-small text-muted tabular-nums">{photos.length + links.length}</span>
        <ChevronRight aria-hidden className={cn("size-4 text-muted transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="info-scroll mt-2 flex max-h-48 flex-col gap-2 overflow-y-auto">
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5">
              {photos.slice(0, 9).map((p) => (
                <button key={p.id} type="button" onClick={() => jumpToMessage(p.msg)} className="relative aspect-square overflow-hidden rounded-lg bg-line">
                  <Img src={p.url} alt="" fill sizes="100px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="truncate text-small text-ink hover:underline">
              {l.url.replace(/^https?:\/\/(www\.)?/, "")}
            </a>
          ))}
          {photos.length + links.length === 0 && <p className="text-small text-muted">{t("noMedia")}</p>}
        </div>
      )}
    </div>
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
