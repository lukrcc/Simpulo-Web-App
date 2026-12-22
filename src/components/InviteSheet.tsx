"use client";

import { Check, ChevronRight, Image as ImageIcon, Link2, QrCode, Share } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useMonthName } from "@/components/explore/SearchFields";
import { SimpuloQR } from "@/components/SimpuloQR";
import { Button } from "@/components/ui/ActionButton";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Avatar } from "@/components/ui/Avatar";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { INVITE_POLICY } from "@/config/policies";
import { useTodayIso } from "@/lib/birthDate";
import { inForPlaceName, isActiveInFor } from "@/lib/inFor";
import { inviteSuggestions, useCanInvite } from "@/lib/invites";
import { friendInviteLink } from "@/lib/links";
import { CapsuleGroup } from "@/components/ui/CapsuleGroup";
import { shortNameOf } from "@/lib/shortName";
import { findUser, friendSpotsFor, isConnection, useStore, type InviteResult } from "@/lib/store";
import { shareUrl } from "@/lib/growth";
import type { HouseInvite, Stay, User } from "@/lib/types";
import { cn, firstName, housePhotos, openSpots } from "@/lib/utils";
import { copyText } from "@/lib/clipboard";
import { SharePrompt } from "@/components/share/SharePrompt";
import { useShareCards } from "@/components/share/shareCards";

const isTouchDevice = () => "ontouchstart" in window || navigator.maxTouchPoints > 0;

/**
 * "Invite friends" – the one way to invite into a House, from every entry (House page, crew circles, chat, Open a House › Fill your House,
 * Your houses, a profile). Head: the House (photo, title, "{n} spots open"). Then "Share" (ShareLink: spots for friends 1–3, the system's
 * share or Copy link, the QR code on a computer), and the people to pick: Your people · Saved · "In for {place} · {month}" (lib/inFor.ts).
 * No search for people – nobody can be looked up by name (lib/privacy.ts); anyone else gets the link. Pick several → "Invite {n}" (in-app + email through lib/notify). Mouse: the side panel; touch: a bottom sheet.
 * `page`: the same content on a page of its own (Open a House › "Fill your House").
 */
export function InviteSheet({ stay, houses, open, onClose, preselect = [], title }: { stay?: Stay; /** No `stay`: pick one of these first (a profile's "Invite to your House") */ houses?: Stay[]; open: boolean; onClose: () => void; preselect?: string[]; title?: string }) {
  const t = useTranslations("invite");
  const [picked, setPicked] = useState<Stay | null>(null);
  const house = stay ?? picked ?? (houses?.length === 1 ? houses[0] : null);
  const [selected, setSelected] = useState<string[]>(preselect);
  const close = () => {
    onClose();
    setPicked(null);
  };
  const send = useSendInvites(house, () => {
    setSelected([]);
    close();
  });
  return (
    <Sheet
      variant="panel"
      open={open}
      onClose={close}
      title={title ?? t("title")}
      footer={
        house ? (
          <div className="flex w-full items-center justify-end">
            <Button variant={selected.length > 0 ? "primary" : "secondary"} onClick={() => send(selected)} disabled={selected.length === 0}>
              {selected.length > 0 ? t("inviteCount", { count: selected.length }) : t("invite")}
            </Button>
          </div>
        ) : undefined
      }
    >
      {/* The panel's body has no padding of its own: 24px, like its head and foot. */}
      <div className="px-6 pb-6 pt-2">
        {house ? <InvitePanel stay={house} selected={selected} onSelect={setSelected} /> : <HousePicker houses={houses ?? []} onPick={setPicked} />}
      </div>
    </Sheet>
  );
}

/** Sends to everyone picked; one toast says how it went (sent, the daily limit, said no to invites). */
function useSendInvites(stay: Stay | null, done: () => void) {
  const t = useTranslations("invite");
  const store = useStore();
  const showToast = useToast();
  return (ids: string[]) => {
    if (!stay || ids.length === 0) return;
    const results: InviteResult[] = ids.map((id) => store.inviteToStay(stay.id, id));
    const sent = results.filter((r) => r === "sent").length;
    if (results.includes("limit")) showToast(t("limitReached", { count: INVITE_POLICY.inviteNonConnectionsPerDay, sent }));
    else if (sent > 0) showToast(t("sent", { count: sent, hours: INVITE_POLICY.inviteHoldHours }));
    else showToast(t("notSent"));
    if (sent > 0) done();
  };
}

/** No House given (a profile): which of yours? */
function HousePicker({ houses, onPick }: { houses: Stay[]; onPick: (stay: Stay) => void }) {
  const t = useTranslations("invite");
  const store = useStore();
  return (
    <div>
      <p className="mb-3 text-body text-muted">{t("pickHouse")}</p>
      <ul className="space-y-1">
        {houses.map((stay) => (
          <li key={stay.id}>
            <button type="button" onClick={() => onPick(stay)} className="group flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors duration-150 hover:bg-ink/5">
              <HousePhoto stay={stay} photo={housePhotos(stay, findUser(store, stay.hostId))[0]} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-ink">{stay.title}</span>
                <span className="block truncate text-small text-muted">{t("spotsOpen", { count: openSpots(stay) })}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HousePhoto({ stay, photo }: { stay: Stay; photo?: string }) {
  return <span className="relative size-14 shrink-0 overflow-hidden rounded-[14px] bg-ink/6">{photo && <Img src={photo} alt="" fill sizes="56px" className="object-cover" />}{!photo && <span className="sr-only">{stay.title}</span>}</span>;
}

/** The content: the House, "Share link", the people. Picking stops at the open spots; the daily limit for people with no tie is shown. */
function InvitePanel({ stay, selected, onSelect, bare = false }: { stay: Stay; selected: string[]; onSelect: (ids: string[]) => void; /** Only the people (the House's head and the link stand elsewhere – Open a House's last page) */ bare?: boolean }) {
  const t = useTranslations("invite");
  const store = useStore();
  const today = useTodayIso();
  const monthName = useMonthName();
  const me = store.currentUserId;
  if (!me || !today) return null;
  const spots = openSpots(stay);
  const { people, saved, inFor } = inviteSuggestions(store, me, stay, today);
  // People picked from the search earlier stay visible in their own list.
  const pickedElse = selected.flatMap((id) => ([...people, ...saved, ...inFor].some((p) => p.id === id) ? [] : (findUser(store, id) ?? [])));
  const sentToday = store.joinRequests.filter((r) => r.invitedBy === me && r.createdAt.slice(0, 10) === today && !isConnection(store, me, r.userId)).length;
  const strangersPicked = selected.filter((id) => !isConnection(store, me, id)).length;
  const strangersLeft = Math.max(0, INVITE_POLICY.inviteNonConnectionsPerDay - sentToday - strangersPicked);
  const full = selected.length >= spots;
  const toggle = (user: User) => {
    if (selected.includes(user.id)) return onSelect(selected.filter((id) => id !== user.id));
    if (full || (!isConnection(store, me, user.id) && strangersLeft === 0)) return;
    onSelect([...selected, user.id]);
  };
  const disabledFor = (user: User) => !selected.includes(user.id) && (full || (!isConnection(store, me, user.id) && strangersLeft === 0));
  // "In for Lisbon · Mar": the place and month this House answers.
  const signal = store.inFor.find((s) => inFor.some((u) => u.id === s.userId) && isActiveInFor(s, today));
  const inForTitle = signal ? t("inForTitle", { place: inForPlaceName(signal), month: monthName(stay.startDate.slice(0, 7), "bare") }) : t("inForTitleNoPlace");
  const row = (user: User, note: string) => <PersonRow key={user.id} user={user} note={note} on={selected.includes(user.id)} disabled={disabledFor(user)} onToggle={() => toggle(user)} />;

  return (
    <div className="flex flex-col gap-8">
      {!bare && (
        <div className="flex items-center gap-4">
          <HousePhoto stay={stay} photo={housePhotos(stay, findUser(store, stay.hostId))[0]} />
          <div className="min-w-0">
            <p className="truncate text-h3 text-ink">{stay.title}</p>
            <p className="text-small text-muted">{t("spotsOpen", { count: spots })}</p>
          </div>
        </div>
      )}

      {!bare && <ShareLink stay={stay} />}

      {people.length > 0 && (
        <Section title={t("yourPeople")} hint={t("yourPeopleText")}>
          {people.map((u) => row(u, t("livedWith")))}
        </Section>
      )}
      {saved.length > 0 && <Section title={t("saved")}>{saved.map((u) => row(u, t("savedNote")))}</Section>}
      {inFor.length > 0 && <Section title={inForTitle}>{inFor.map((u) => row(u, t("inForNote")))}</Section>}
      {pickedElse.length > 0 && <Section title={t("picked")}>{pickedElse.map((u) => row(u, t("pickedNote")))}</Section>}


      <p className="text-small text-muted">
        {full ? t("allSpotsPicked") : t("strangersLeft", { count: strangersLeft, limit: INVITE_POLICY.inviteNonConnectionsPerDay })}
      </p>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-nav font-semibold text-muted">{title}</h3>
      {hint && <p className="-mt-1 mb-2 text-small text-muted">{hint}</p>}
      <ul>{children}</ul>
    </section>
  );
}

/** One person: avatar 40px, first name, a note; a round check on the right (chosen: ink with a white check). */
function PersonRow({ user, note, on, disabled, onToggle }: { user: User; note: string; on: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        disabled={disabled}
        onClick={onToggle}
        className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors duration-150 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
      >
        <Avatar user={user} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-ink">{firstName(user)}</span>
          <span className="block truncate text-small text-muted">{note}</span>
        </span>
        <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150", on ? "border-ink bg-ink text-inverse" : "border-ink/20 text-transparent")}>
          <Check className="size-3.5 motion-safe:transition-transform motion-safe:duration-200" strokeWidth={3} />
        </span>
      </button>
    </li>
  );
}

/**
 * "Share": first how many spots the link holds ("Spots for friends", 1–3, never more than are open – each held for 48h, then free again), then
 * the system's share (Web Share API: title, "Come with me to {House}? I saved you a spot for 48h." and the link) or, without it, "Copy link"
 * ("Copied"). On a computer the link's QR code too. The link is made on first use – /house/{slug}?invite={token}&ref={me}&src=invite, so the
 * chat shows the House's preview (lib/links.ts friendInviteLink).
 */
function ShareLink({ stay }: { stay: Stay }) {
  const t = useTranslations("invite");
  const { invite, maxSpots, spots, setSpots, canShare, desktop, urlOf, ensure, copy, share } = useFriendLink(stay);
  const held = invite?.spots ?? 1;
  return (
    <section>
      <h3 className="mb-3 text-nav font-semibold text-muted">{t("shareTitle")}</h3>
      {/* Spots for friends: chosen before the link exists; the link then holds exactly these. */}
      {maxSpots === 0 && <p className="mb-4 text-small text-muted">{t("spotsAfterPaying")}</p>}
      {(invite || maxSpots > 1) && (
        <div className="mb-4">
          <p className="mb-2 text-small font-semibold text-ink">{t("spotsForFriends")}</p>
          {invite ? (
            <p className="text-small text-muted">{t("linkReady", { count: held })}</p>
          ) : (
            <CapsuleGroup size="sm" label={t("spotsForFriends")} value={String(spots)} onChange={(v) => setSpots(Number(v))} options={Array.from({ length: maxSpots }, (_, i) => ({ value: String(i + 1), content: t("spotCount", { count: i + 1 }) }))} />
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {canShare ? (
          <>
            <Button size="sm" onClick={share}>
              <Share aria-hidden />
              {t("share")}
            </Button>
            <Button variant="secondary" size="sm" onClick={copy}>
              <Link2 aria-hidden />
              {t("copy")}
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={copy}>
            <Link2 aria-hidden />
            {t("copy")}
          </Button>
        )}
        {desktop && !invite && (
          <Button variant="secondary" size="sm" onClick={() => ensure()}>
            <QrCode aria-hidden />
            {t("qr")}
          </Button>
        )}
      </div>
      {maxSpots > 0 && <p className="mt-2 text-small text-muted">{t("spotsForFriendsText", { count: invite ? held : Math.min(spots, maxSpots) })}</p>}
      {/* On a computer: the link's QR code, to open it on the phone. */}
      {desktop && invite && (
        <div className="mt-4 flex items-center gap-4">
          <div className="rounded-[20px] bg-stage-text p-3">
            <SimpuloQR url={urlOf(invite)} size={136} />
          </div>
          <p className="max-w-[24ch] text-small text-muted">{t("scanToJoin")}</p>
        </div>
      )}
    </section>
  );
}

/** The friend link of a House: made on first use, holding the chosen spots (the host always, a member once paid); copy and share. */
export function useFriendLink(stay: Stay) {
  const t = useTranslations("invite");
  const tCommon = useTranslations("common");
  const store = useStore();
  const showToast = useToast();
  const [invite, setInvite] = useState<HouseInvite | null>(null);
  // Spots for friends (store friendSpotsFor): the host always, a member once paid, up to the House's limit – 0: the link holds no spot.
  const maxSpots = friendSpotsFor(store, stay, store.currentUserId);
  const [spots, setSpots] = useState(1);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const desktop = typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches && !isTouchDevice();
  const urlOf = (made: HouseInvite) => friendInviteLink(stay.slug, made.token, store.currentUserId);
  const ensure = () => {
    if (invite) return urlOf(invite);
    // No spot to hold (not paid yet, or the host set 0): the House's own link, with who shared it and where (?ref, ?src).
    if (maxSpots === 0) return shareUrl(`/house/${stay.slug}`, { refUserId: store.currentUserId, channel: "invite" });
    const made = store.createHouseInvite(stay.id, { spots: Math.min(spots, maxSpots) });
    if (!made) {
      showToast(t("linkFailed"));
      return null;
    }
    setInvite(made);
    return urlOf(made);
  };
  const copy = async () => {
    const url = ensure();
    if (!url) return;
    try {
      await copyText(url);
      showToast(t("copied"));
    } catch {
      showToast(tCommon("linkCopyFailed"));
    }
  };
  const share = async () => {
    const url = ensure();
    if (!url) return;
    try {
      await navigator.share({ title: stay.title, text: t("message", { title: shortNameOf(stay) }), url });
    } catch {
      // Cancelled – nothing to show.
    }
  };
  return { invite, maxSpots, spots, setSpots, canShare, desktop, urlOf, ensure, copy, share };
}

/**
 * Open a House's last page (CLAUDE.md "Open a House Teil 2"): "Fill your House" and "Your House is open." in one. Under the head one row to
 * share – Share (primary; without the system's share it copies) · Copy link · QR code · Story image as capsules –, then "Spots for friends"
 * (capsules) and the people (Your people, Saved, who's in for it) with a round check on the right; "Invite" only once someone is picked.
 * Under it the page's text links. Without an open spot: only the sharing.
 */
export function OpenedInvite({ stay, preselect = [], head, onStory, storyBusy = false, extra, links }: { stay: Stay; preselect?: string[]; head: ReactNode; onStory: () => void; storyBusy?: boolean; /** More capsules in the share row (the flow's invite link) */ extra?: ReactNode; links: ReactNode }) {
  const t = useTranslations("invite");
  const tOpened = useTranslations("create.opened");
  const { invite, maxSpots, spots, setSpots, canShare, urlOf, ensure, copy, share } = useFriendLink(stay);
  const can = useCanInvite(stay.id);
  const [selected, setSelected] = useState<string[]>(preselect);
  const [qr, setQr] = useState(false);
  const send = useSendInvites(stay, () => setSelected([]));
  const held = invite?.spots ?? 1;
  const shareCards = useShareCards();
  return (
    <div className="flex flex-col gap-10">
      {head}
      <SharePrompt kind="house" id={stay.id} spec={shareCards.house(stay)} />
      <section className="space-y-4">
        <div role="group" aria-label={t("shareTitle")} className="flex flex-wrap items-center gap-2">
          <Button size="md" onClick={canShare ? share : copy}>
            <Share aria-hidden />
            {t("share")}
          </Button>
          <PanelCapsule onClick={copy}>
            <Link2 aria-hidden className="size-4" />
            {t("copy")}
          </PanelCapsule>
          <PanelCapsule
            on={qr}
            aria-pressed={qr}
            onClick={() => {
              if (!qr) ensure();
              setQr(!qr);
            }}
          >
            <QrCode aria-hidden className="size-4" />
            {t("qr")}
          </PanelCapsule>
          <PanelCapsule onClick={onStory} disabled={storyBusy}>
            <ImageIcon aria-hidden className="size-4" />
            {tOpened("story")}
          </PanelCapsule>
          {extra}
        </div>
        {qr && invite && (
          <div className="flex items-center gap-4">
            <div className="rounded-[20px] bg-stage-text p-3">
              <SimpuloQR url={urlOf(invite)} size={136} />
            </div>
            <p className="max-w-[24ch] text-small text-muted">{t("scanToJoin")}</p>
          </div>
        )}
      </section>
      {can && maxSpots > 0 && (
        <section>
          <h2 className="mb-3 text-nav font-semibold text-muted">{t("spotsForFriends")}</h2>
          {invite ? (
            <p className="text-small text-muted">{t("linkReady", { count: held })}</p>
          ) : (
            <div role="radiogroup" aria-label={t("spotsForFriends")} className="flex flex-wrap gap-2">
              {Array.from({ length: maxSpots }, (_, i) => i + 1).map((n) => (
                <PanelCapsule key={n} role="radio" aria-checked={spots === n} on={spots === n} onClick={() => setSpots(n)}>
                  {t("spotCount", { count: n })}
                </PanelCapsule>
              ))}
            </div>
          )}
          <p className="mt-2 text-small text-muted">{t("spotsForFriendsText", { count: invite ? held : Math.min(spots, maxSpots) })}</p>
        </section>
      )}
      {can && (
        <>
          <InvitePanel stay={stay} selected={selected} onSelect={setSelected} bare />
          <div className="flex justify-end">
            <Button onClick={() => send(selected)} disabled={selected.length === 0}>
              {selected.length > 0 ? t("inviteCount", { count: selected.length }) : t("invite")}
            </Button>
          </div>
        </>
      )}
      <div className="-ml-4 flex flex-wrap items-center gap-2">{links}</div>
    </div>
  );
}

/** After joining or paying: "Bring someone? 2 spots left" + "Invite" (the invite sheet) – only while there's a spot and the House hasn't started. */
export function BringSomeone({ stay, className }: { stay: Stay; className?: string }) {
  const t = useTranslations("invite");
  const can = useCanInvite(stay.id);
  const [open, setOpen] = useState(false);
  if (!can) return null;
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-3", className)}>
      <span className="text-body text-ink">{t("bringSomeone", { count: openSpots(stay) })}</span>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {t("inviteFriends")}
      </Button>
      <InviteSheet stay={stay} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
