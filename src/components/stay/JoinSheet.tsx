"use client";

// The House page's ONE join sheet (CLAUDE.md "House-Seite: Join als Gruppe"): the capsule's button, the crew row's open card and its empty circles
// all open it. "Who's coming?": you (fixed) and friend slots – up to the free spots minus yours; each slot is someone you know (your people, the
// people you lived with, friends) or an invite link (the friend confirms with their own account). One request for everyone, the host decides
// once; friends who don't confirm within INVITE_HOLD_H hours drop out, the rest stays; everyone pays their own share once the host says yes.
// No note (CLAUDE.md "Join-Sheet ohne Nachricht"): the House line, who's coming, one line on paying, Cancel · Send – the host decides from the
// profile. joinMode "open" alone: "Join House" / "Join & pay"; with friends it stays a request. Slot logic: lib/invites/group.ts.
import { askIntoOnce } from "@/lib/intoPrompt";
import { Check, Link2, Search, TriangleAlert, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buttonStyles } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { INVITE_HOLD_H, MAX_OPEN_REQUESTS } from "@/config/policies";
import { makeInviteToken } from "@/lib/groupRequest";
import { addSlot, canAskAlong, fillSlot, initialSlots, maxFriendSlots, membersFromSlots, removeSlot, spotsAsked, type FriendSlot } from "@/lib/invites/group";
import { findUser, isCrewMember, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { useYourPeople } from "@/lib/useYourPeople";
import { friendsOf, livedWithPeople } from "@/lib/yourPeople";
import { cn, firstName, housePhotos } from "@/lib/utils";
import { LinkShare, Shell, useBusyIn, type RequestPanelSend } from "./RequestPanel";
import { WishRoom } from "./HouseRooms";
import { RequestSummary } from "./HouseSections";

const CONFIRM_MS = 2200;
/** Friend suggestions shown at first (crew mates first), "Show more" adds the next ones. */
const LIST_MAX = 4;

export function JoinSheet({ stay, left, friendSlot = false, open: openMode, conflict, onSend, onJoin, onClose }: {
  stay: Stay;
  /** Free spots right now */
  left: number;
  /** Opened from an empty circle: one empty friend slot already there */
  friendSlot?: boolean;
  /** joinMode "open": straight in */
  open: boolean;
  /** "You're already in Founder Lisbon on these dates" */
  conflict?: ReactNode;
  onSend: RequestPanelSend;
  /** Instant: join, then pay */
  onJoin: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("house.page.joinSheet");
  const tPanel = useTranslations("house.page.requestPanel");
  const tDetail = useTranslations("house.page.detail");
  const store = useStore();
  const host = findUser(store, stay.hostId);
  const hostName = host ? firstName(host) : "";
  const me = store.currentUserId;
  const meUser = me ? findUser(store, me) : undefined;
  const busyIn = useBusyIn(stay);
  const yours = useYourPeople();
  const [slots, setSlots] = useState<FriendSlot[]>(() => initialSlots(friendSlot, left));
  const [editing, setEditing] = useState<number | null>(() => (friendSlot && maxFriendSlots(left) > 0 ? 0 : null));
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(LIST_MAX);
  const [sent, setSent] = useState(false);
  const [filmOk, setFilmOk] = useState(false);
  // A Simpulo Place (CLAUDE.md "Zimmer-Logik vereinfacht"): the room is picked here – only free rooms, fixed prices from the owner; no draw.
  const placeRooms = Boolean(stay.simpuloPlaceId) && !openMode;
  const [roomId, setRoomId] = useState<string | null>(null);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => latestClose.current(), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  const max = maxFriendSlots(left);
  const count = spotsAsked(slots);
  const withFriends = count > 1;
  // With friends the host decides on everyone together – a request even in an open House.
  const instant = openMode && !withFriends;
  const needsFilmOk = Boolean(stay.contentHouse) && !filmOk;
  const blocked = needsFilmOk;

  // The people you know: your people, who you lived with, friends – not the host, not who's already picked or already in.
  const contacts = useMemo(() => {
    if (!me) return [];
    const seen = new Set<string>([me, stay.hostId]);
    const out: User[] = [];
    // Crew mates (lived with) first, then your people, then friends.
    for (const u of [...livedWithPeople(store, me), ...yours.map((p) => p.user), ...friendsOf(store, me)]) {
      if (seen.has(u.id) || u.suspendedAt || isCrewMember(store, stay, u.id)) continue;
      seen.add(u.id);
      out.push(u);
    }
    return out;
  }, [me, stay, yours, store]);
  const picked = new Set(slots.flatMap((s) => (s.kind === "person" ? [s.userId] : [])));
  const q = query.trim().toLowerCase().replace(/^@/, "");
  const matches = contacts.filter((u) => !picked.has(u.id) && (q.length === 0 || u.name.toLowerCase().includes(q)));
  const list = matches.slice(0, shown);

  const send = () => {
    if (blocked) return;
    if (instant) {
      onJoin();
      return onClose();
    }
    const members = membersFromSlots(slots);
    onSend(
      { message: "", friends: members.flatMap((m) => (m.userId ? [m.userId] : [])), links: members.flatMap((m) => (m.inviteToken ? [m.inviteToken] : [])), ...(placeRooms && roomId ? { roomId } : {}) },
      () => {
        setSent(true);
        window.setTimeout(askIntoOnce, 1800);
      },
    );
  };

  const add = () => {
    const next = addSlot(slots, left);
    if (next.length === slots.length) return;
    setSlots(next);
    setEditing(next.length - 1);
    setQuery("");
    setShown(LIST_MAX);
  };
  const pick = (index: number, user: User) => {
    setSlots(fillSlot(slots, index, { kind: "person", userId: user.id }));
    setEditing(null);
    setQuery("");
  };
  const link = (index: number) => {
    setSlots(fillSlot(slots, index, { kind: "link", token: makeInviteToken() }));
    setEditing(null);
  };
  const drop = (index: number) => {
    setSlots(removeSlot(slots, index));
    setEditing(null);
  };

  return (
    <Shell
      title={instant ? t("titleJoin") : tPanel("titleHouse", { title: stay.title })}
      onClose={onClose}
      maxHeight="max-h-[85vh]"
      footer={
        sent ? undefined : (
          // Cancel · Join & pay / Send request – sticky at the sheet's bottom, always visible.
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={onClose} className={buttonStyles("tertiary", "md")}>
              {t("cancel")}
            </button>
            <button type="button" disabled={blocked} onClick={send} className={cn(buttonStyles("brand", "md"), blocked && "pointer-events-none opacity-40")} data-preview-action>
              {instant ? t("join") : withFriends ? t("sendCount", { count }) : tPanel("send")}
            </button>
          </div>
        )
      }
    >
      {sent ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
          <span className="grid size-11 place-items-center rounded-full bg-ink text-inverse">
            <Check aria-hidden className="size-5" strokeWidth={2.5} />
          </span>
          <p className="text-h3 text-ink">{tPanel("sentTitle")}</p>
          <p className="text-small text-muted">{withFriends ? t("sentGroup", { host: hostName }) : tPanel("sentText", { host: hostName })}</p>
        </div>
      ) : (
        <div data-join-sheet className="flex flex-col gap-5">
          {/* 1 · The House: picture, title, dates · place · price per person. */}
          <RequestSummary stay={stay} photo={housePhotos(stay, host)[0]} />
          {/* Who's coming: you, then a slot per friend (only when a friend fits – two or more spots free). */}
          {max > 0 && (
            <section data-whos-coming className="flex flex-col gap-2">
              <h3 className="text-small font-semibold text-ink">{t("whosComing")}</h3>
              <ul className="flex flex-col gap-2">
                <li className="flex items-center gap-3">
                  <PersonPhoto src={meUser?.photos[0]} alt="" name={meUser?.name ?? ""} size={36} className="size-9" />
                  <span className="text-body font-semibold text-ink">{meUser ? firstName(meUser) : t("you")}</span>
                  <span className="text-small text-muted">· {t("you")}</span>
                </li>
                {slots.map((slot, i) => {
                  const user = slot.kind === "person" ? findUser(store, slot.userId) : undefined;
                  const busy = user ? busyIn(user.id) : null;
                  return (
                    <li key={i} data-friend-slot={slot.kind} className="rounded-2xl bg-(--fill)/60 p-3">
                      <div className="flex items-center gap-3">
                        {user ? (
                          <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={36} className="size-9" />
                        ) : (
                          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-ink/25 text-muted">
                            {slot.kind === "link" ? <Link2 className="size-4" /> : null}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body font-semibold text-ink">{user ? firstName(user) : slot.kind === "link" ? t("linkSlot") : t("friendSlot", { n: i + 1 })}</span>
                          {busy && <span className="block truncate text-small text-(--warn-text)">{tPanel("conflict", { house: busy.shortName ?? busy.title })}</span>}
                          {slot.kind === "link" && <span className="block text-small text-muted">{t("linkSlotLine", { hours: INVITE_HOLD_H })}</span>}
                        </span>
                        <button type="button" onClick={() => drop(i)} aria-label={t("remove")} className="grid size-8 shrink-0 place-items-center rounded-full bg-(--surface) text-ink hover:bg-ink/10">
                          <X aria-hidden className="size-4" />
                        </button>
                      </div>
                      {slot.kind === "link" && <LinkShare stay={stay} token={slot.token} />}
                      {slot.kind === "empty" && editing === i && (
                        <div className="mt-3 flex flex-col gap-2">
                          {/* The search and "Copy link" in one row – a link instead of a big button. */}
                          <div className="flex items-center gap-3">
                            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-(--surface) px-4 text-small">
                              <Search aria-hidden className="size-4 shrink-0 text-muted" />
                              <input value={query} onChange={(e) => { setQuery(e.target.value); setShown(LIST_MAX); }} placeholder={t("searchName")} aria-label={t("searchName")} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted" />
                            </label>
                            <button type="button" onClick={() => link(i)} className="inline-flex shrink-0 items-center gap-1.5 text-small font-semibold text-ink underline-offset-4 hover:underline">
                              <Link2 aria-hidden className="size-4" />
                              {tPanel("copyLink")}
                            </button>
                          </div>
                          <ul className="flex flex-col">
                            {list.length === 0 && <li className="px-2 py-2 text-small text-muted">{tPanel("noMatch")}</li>}
                            {list.map((u) => {
                              const free = canAskAlong(store.joinRequests, u.id, MAX_OPEN_REQUESTS);
                              return (
                                <li key={u.id}>
                                  <button type="button" disabled={!free} onClick={() => pick(i, u)} aria-label={tPanel("add", { name: firstName(u) })} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors enabled:hover:bg-ink/5 disabled:opacity-50">
                                    <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={32} className="size-8" />
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-body text-ink">{firstName(u)}</span>
                                      {!free && <span className="block truncate text-small text-muted">{t("busy", { count: MAX_OPEN_REQUESTS })}</span>}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                          {matches.length > shown && (
                            <button type="button" onClick={() => setShown((n) => n + LIST_MAX)} className="w-fit px-2 text-small font-semibold text-ink underline-offset-4 hover:underline">
                              {t("showMore", { count: matches.length - shown })}
                            </button>
                          )}
                        </div>
                      )}
                      {slot.kind === "empty" && editing !== i && (
                        <button type="button" onClick={() => { setEditing(i); setQuery(""); }} className="mt-2 text-small font-semibold text-ink underline-offset-4 hover:underline">
                          {t("slotHint")}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {slots.length < max && (
                <button type="button" onClick={add} className="w-fit text-small font-semibold text-ink underline-offset-4 hover:underline">
                  {t("addFriend")}
                </button>
              )}
            </section>
          )}
          {stay.contentHouse && (
            <label data-film-consent className="flex cursor-pointer items-start gap-3 text-body text-ink">
              <input type="checkbox" checked={filmOk} onChange={(e) => setFilmOk(e.target.checked)} className="mt-1 size-4 shrink-0 accent-(--text)" />
              <span>
                {tPanel("filmConsent")}
                <span className="block text-small text-muted">{tPanel("filmConsentNote")}</span>
              </span>
            </label>
          )}
          {placeRooms && <WishRoom stay={stay} value={roomId} onChange={setRoomId} />}
          {/* 3 · One line, the same everywhere: asking is free, paying comes with the host's yes. */}
          <p className="text-small text-muted">{instant ? t("instantJoin") : tDetail("payAfterHost", { host: hostName })}</p>
          {/* The date clash right above the button (CLAUDE.md "House-Seite: Kopf nur Chip + Titel") – no longer on the page. */}
          {conflict && (
            <p data-join-conflict className="flex items-start gap-2 rounded-2xl bg-(--fill) p-3 text-small text-ink">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-(--warn-text)" />
              <span>{conflict}</span>
            </p>
          )}
        </div>
      )}
    </Shell>
  );
}
