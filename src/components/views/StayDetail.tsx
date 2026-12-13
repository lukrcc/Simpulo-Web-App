"use client";

import { FullHouseEntry } from "@/components/stay/FullHouseEntry";
import { HouseRooms, WishRoom } from "@/components/stay/HouseRooms";
import { PlacePreview } from "@/components/ui/PlacePreview";
import { lifestyleOf } from "@/lib/houseModel";
import { RoomTimeline } from "@/components/stay/RoomTimeline";
import { ThisPlace } from "@/components/stay/ThisPlace";
import { RequestPeriod } from "@/components/stay/RequestPeriod";
import { checkRoomStay, daysBetween, freeRoomWindows, roomFor, type FreeWindow } from "@/lib/houses/rules";
import { useRooms } from "@/lib/houses/useRooms";
import { HOUSE_RULES } from "@/config/houses";
import { INVITE_POLICY } from "@/config/policies";
import { canMessage } from "@/lib/messagePermission";
import { WhatsPlanned } from "@/components/stay/ProgramParts";
import { useDevSetting } from "@/lib/devSettings";
import { firstTouch } from "@/lib/growth";
import { paidOverlapOf } from "@/lib/overlap";
import { shortNameOf } from "@/lib/shortName";
import Link from "next/link";
import { Camera, Check, DoorClosed, ExternalLink, Lock, MailOpen, Plus, RotateCcw, SearchX, Share, ShieldX, UserPlus, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { ConfirmPopover } from "@/components/ui/ConfirmPopover";
import { ageOn, MIN_AGE } from "@/lib/birthDate";
import { audienceFit, didntWorkOut } from "@/lib/requests";
import { canApplyAsHost, canPay, canRequest, canReserve, launch, usePlatformPhase } from "@/config/platform";
import { HOST_APPLY_HREF } from "@/components/platform/useJoinWaitlist";
import { openWaitlist } from "@/lib/waitlistSignup";
import { hasOffer, waitlistOpen, waitlistPosition, waitlistReason } from "@/lib/waitlist";
import { AuthOptions } from "@/components/auth/AuthSheet";
import { CodeAgreement, codeNeeded, useCodeGate, useCodeTitle } from "@/components/consent/Agreements";
import { isVerified, openVerify, useRequireVerified } from "@/lib/verification";
import type { RequestPanelSend } from "@/components/stay/RequestPanel";
import { useConsentVersions } from "@/lib/consent";
import { FormField, formInput, formTextarea } from "@/components/form/FormLayout";
import { PreviewBanner, PreviewProvider } from "@/components/PreviewMode";
import { PhotoSheet } from "@/components/PhotoSheet";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { HouseQrSheet } from "@/components/stay/HouseQrSheet";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { useHouseShareSheet } from "@/components/share/HouseShare";
import { HouseCard } from "@/components/HouseCard";
import { MyShare } from "@/components/payments/MyShare";
import { Container } from "@/components/layout/Container";
import { CrewVotes } from "@/components/stay/CrewVotes";
import { HouseHero } from "@/components/stay/HouseHero";
import { SuggestedHouse } from "@/components/stay/SuggestedHouse";
import { BAR_ROUND, HouseDesktop, HostOffersCard } from "@/components/stay/HouseDesktop";
import { FRAME_BODY_TOP } from "@/components/PageFrame";
import { HouseArea } from "@/components/stay/HouseArea";
import { HouseSkeleton } from "@/components/skeletons/HouseSkeleton";
import { InviteSheet } from "@/components/InviteSheet";
import { useCanInvite } from "@/lib/invites";
import { useHouseRole } from "@/lib/useHouseRole";
import { PastCrews } from "@/components/stay/ArcAfterwards";
import { HouseActions, HouseDay, HouseLooking, HouseRules, HouseSpaceFacts, HouseStay, HouseJoinBar, HouseMore, HouseOffer, HouseWhy, RequestSummary } from "@/components/stay/HouseSections";
import { PaySheet } from "@/components/stay/PaySheet";
import { InviteBanner, InviteJoinSheet } from "@/components/stay/HouseInvites";
import { markRequestStarted } from "@/lib/email/requestStarted";
import { Button } from "@/components/ui/ActionButton";
import { iconButtonStyles } from "@/components/ui/IconButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ModalFooter, PHONE_FOOTER, Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { againHref, createHref } from "@/components/create/model";
import { useFormat } from "@/i18n/format";
import { crewThreadId, findUser, getCrew, getCurrentUser, getMyRequest, isBlocked, isCrewMember, settingsOf, useStore, validHouseInvite } from "@/lib/store";
import type { JoinRequest, Stay } from "@/lib/types";
import { useHouseStage } from "@/lib/houseTransition";
import { memberStage } from "@/lib/joinFlow";
import { cn, housePhotos, openSpots, typicalDayOf } from "@/lib/utils";
import { SEARCH_HEAD_START_HOURS } from "@/config/explore";
import { inHeadStart, isListedStay } from "@/lib/launch";
import { copyText } from "@/lib/clipboard";

/** Houses already counted as viewed in this page load (memory only). */
const viewedHouses = new Set<string>();

export function StayDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const store = useStore();
  // /h/[id] takes the id or the slug; /house/[slug] the slug.
  const stay = store.stays.find((s) => s.slug === slug || s.id === slug);

  // Drafts (and Houses still waiting to be claimed) exist only for their host.
  if (!stay || ((stay.status === "draft" || stay.status === "draft_unclaimed") && stay.hostId !== store.currentUserId)) {
    return <StayUnavailable reason="notFound" />;
  }
  // Hosted by someone you blocked: as if it weren't there.
  if (isBlocked(store, stay.hostId)) return <StayUnavailable reason="blocked" exceptId={stay.id} />;
  // Closed: gone for everyone but the host and the crew (isCrewMember counts the host), who still need the page.
  if (stay.status === "closed" && !isCrewMember(store, stay, store.currentUserId)) return <StayUnavailable reason="closed" exceptId={stay.id} />;
  // Taken down after a report (Admin › Posteingang): gone for everyone but the host, who has the reasons in /notices.
  if (stay.takenDownAt && stay.hostId !== store.currentUserId) return <StayUnavailable reason="removed" exceptId={stay.id} />;

  // A Suggested House (CLAUDE.md "Suggested Houses"): its own page – no host, crew, chat, plan, payment or join.
  if (stay.isExample) return <SuggestedHouse stay={stay} />;
  return <StayDetailContent stay={stay} />;
}

/**
 * /houses/[id] – a House's private area (CLAUDE.md "Klare Ziele für alle House-Karten"): the host and the guests who are in (or whose time in
 * it ended) see the area with its tabs; anyone else is sent to the public House page (/house/[slug]). Waits for the restored session.
 */
export function HouseAreaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const store = useStore();
  const router = useRouter();
  const stay = store.stays.find((s) => s.id === id || s.slug === id);
  const { role, ended, area } = useHouseRole(stay?.id ?? id);
  const ready = store.sessionRestored;
  useEffect(() => {
    if (ready && stay && !area) router.replace(`/house/${stay.slug}`);
  }, [ready, stay, area, router]);
  if (!stay) return ready ? <StayUnavailable reason="notFound" /> : <HouseSkeleton />;
  if (isBlocked(store, stay.hostId)) return <StayUnavailable reason="blocked" exceptId={stay.id} />;
  if (!ready || !area) return <HouseSkeleton />;
  return <HouseArea stay={stay} role={role === "host" ? "host" : "member"} ended={ended} />;
}

const UNAVAILABLE_ICONS = { notFound: SearchX, closed: DoorClosed, blocked: UserX, removed: ShieldX } as const;
const MAX_OTHER_HOUSES = 3;

/** Missing, closed or blocked-host House: one friendly line, the way back, and a few open Houses to go on with. */
function StayUnavailable({ reason, exceptId }: { reason: keyof typeof UNAVAILABLE_ICONS; exceptId?: string }) {
  const t = useTranslations("safety.unavailable");
  const store = useStore();
  const today = new Date().toISOString().slice(0, 10);
  const others = store.stays
    .filter((s) => s.id !== exceptId && isListedStay(s) && s.endDate >= today && !isBlocked(store, s.hostId))
    .slice(0, MAX_OTHER_HOUSES);

  return (
    <Container page>
      <div className="mx-auto max-w-xl">
        <EmptyState
          icon={UNAVAILABLE_ICONS[reason]}
          title={t(`${reason}Title`)}
          description={t(`${reason}Description`)}
          action={
            <Button href="/">{t("explore")}</Button>
          }
        />
      </div>
      {others.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-body-lg font-semibold">{t("others")}</h2>
          <div className="card-grid [--card-cols:3] [--card-min:280px]">
            {others.map((s) => (
              <HouseCard key={s.id} stay={s} host={findUser(store, s.hostId)} crew={getCrew(store, s)} />
            ))}
          </div>
        </section>
      )}
    </Container>
  );
}

function StayDetailContent({ stay }: { stay: Stay }) {
  const t = useTranslations("house");
  const tPlatform = useTranslations("platform");
  const tOverlap = useTranslations("overlap");
  const store = useStore();
  const router = useRouter();
  const pathname = usePathname();
  useHouseStage();
  // ?preview=guest (host only) – read in its own boundary, so the page itself renders on the server for everyone.
  const [previewParam, setPreviewParam] = useState(false);
  // ?archive=1 (CLAUDE.md "Fremdes Profil – Archiv-Modus"): a past House from a profile – no booking, the crew as "{n} lived here".
  const [archive, setArchive] = useState(false);
  const tPreview = useTranslations("common.ui.preview");
  const tCommon = useTranslations("common");
  const showToast = useToast();
  const requireVerified = useRequireVerified();
  const tCheck = useTranslations("verify");
  const requireAuth = useRequireAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  /** The request asks for two spots ("Request with a friend") */
  const [withFriend, setWithFriend] = useState(false);
  // The flowing House: a free window picked on the room timeline (its room and dates prefill the request).
  const [period, setPeriod] = useState<{ roomId: string; from: string; to: string } | null>(null);
  /** The invite sheet (components/InviteSheet) – the one way to bring people in */
  const [inviting, setInviting] = useState(false);
  /** ?with=<request id>: a friend's link – confirm to request together */
  const [friendParam, setFriendParam] = useState<string | null>(null);
  /** The request sheet asks for a place on the waitlist instead of a spot */
  const [waitlistSheet, setWaitlistSheet] = useState(false);
  // When the page opened: whether an offer is still running (the store's clock drops it when it runs out).
  const [openedAt] = useState(() => new Date().toISOString());
  const tVerify = useTranslations("verification");
  const tWithdraw = useTranslations("withdraw");
  const format = useFormat();
  /** Bumped after a sent request – remounts the sheet so the next one starts empty. */
  const [requestKey, setRequestKey] = useState(0);
  function closeRequestSheet(sent: boolean) {
    setSheetOpen(false);
    setFocusParam(null);
    // Closed mid-way: remembered for the "Still thinking about it?" email 24 h later (config/email.ts requestUnfinished); sent: forgotten.
    markRequestStarted(sent || !store.currentUserId ? null : { userId: store.currentUserId, stayId: stay.id, at: new Date().toISOString() });
    if (!sent) return; // closed mid-way: keep the message for next time
    setRequestKey((k) => k + 1);
    // After a request: bring a friend along – the share sheet, one tap away (CLAUDE.md "Teilen und Einladen").
    showToast(tShare("afterRequest"), "done", undefined, { action: { label: tShare("button"), onClick: () => houseShare.open() }, ms: 8000 });
  }
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const tInstall = useTranslations("install");
  const [paying, setPaying] = useState(false);
  // ?invite=token – read in its own boundary, like ?preview.
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);
  // Share: the one share sheet (Copy link · WhatsApp · Messages · Instagram Story · More) – components/share/HouseShare.tsx.
  const houseShare = useHouseShareSheet(stay);
  const tInvite = useTranslations("invite");
  const tShare = useTranslations("growth.share");
  // Host or crew, a free spot, not started: the invite sheet (lib/invites.ts).
  const canBring = useCanInvite(stay.id);
  // A friend's link (?with=): their open "with a friend" request in this House.
  const friendRequest = friendParam ? store.joinRequests.find((r) => r.id === friendParam && r.stayId === stay.id && r.withFriend && (r.status === "pending" || r.status === "accepted")) : undefined;
  const friendOwner = friendRequest ? findUser(store, friendRequest.userId) : undefined;
  const friendName = friendOwner ? friendOwner.name.split(" ")[0] : "";

  const host = findUser(store, stay.hostId);
  const crew = getCrew(store, stay);
  // "Preview as guest" (?preview=guest, host only): render as a logged-out stranger; nothing changes data.
  const previewing = stay.hostId === store.currentUserId && previewParam;
  // Dev menu "House role" (dev only; "auto" elsewhere): the page acts as that role, whatever the real one is – a visitor has no request.
  const devRole = useDevSetting("houseRole");
  const myRequest = previewing || devRole === "visitor" ? undefined : getMyRequest(store, stay.id);
  // Who invited me (the host or someone in the crew) – for "Don't invite me again".
  const inviterId = myRequest?.status === "invited" ? (myRequest.invitedBy ?? stay.hostId) : stay.hostId;
  const inviterName = findUser(store, inviterId)?.name.split(" ")[0] ?? "";
  const me = previewing ? undefined : getCurrentUser(store);
  // Requests work without a photo – but the host should see who's asking.
  const askForPhoto = myRequest?.status === "pending" && me !== undefined && me.photos.length === 0;
  const isHost = !previewing && (devRole === "auto" ? stay.hostId === store.currentUserId : devRole === "host");
  const isMember = !previewing && (devRole === "auto" ? isCrewMember(store, stay, store.currentUserId) : devRole === "member");
  const spotsLeft = openSpots(stay);
  // A valid invite link (pending, not expired): reserved spot, banner, Join → account → payment. Used, expired or
  // cancelled ones simply don't match – the page is the normal one.
  const invite =
    !isHost && !isMember && !previewing && (stay.status === "published" || stay.status === "booked")
      ? validHouseInvite(store, stay.id, inviteToken)
      : undefined;
  const photos = housePhotos(stay, host);
  const summaryRef = useRef<HTMLElement>(null);
  const stage = previewing ? null : memberStage(store, stay, store.currentUserId);
  // Who's looking (lib/useHouseRole.ts): a member (requested, accepted, paying, paid) gets their way through the House instead of "Request to join".
  const { role: liveRole, area } = useHouseRole(stay.id);
  const role = previewing ? "visitor" : liveRole;
  // The short link /h/[id]: who may enter the House's private area goes there (/houses/[id], with the query); everyone else stays on the
  // public page – also someone who asked or was invited (CLAUDE.md "Klare Ziele für alle House-Karten"). /house/[slug] is always public.
  const toArea = !previewing && area && pathname.startsWith("/h/");
  useEffect(() => {
    if (toArea && store.sessionRestored) router.replace(`/houses/${stay.id}${window.location.search}`);
  }, [toArea, store.sessionRestored, router, stay.id]);
  // ?focus= (Needs you, notifications): a member's "pay" opens the pay sheet; the host is sent on to the management page with it.
  const [focusParam, setFocusParam] = useState<string | null>(null);
  useEffect(() => {
    if (!focusParam) return;
    // The step in view: the head (the member's Ember step, the host's status) scrolls up under the header.
    summaryRef.current?.scrollIntoView({ block: "start" });
    // The host: to the management page – except "invite", which opens the invite sheet right here.
    if (role === "host" && focusParam !== "invite") router.replace(`/houses/${stay.id}?tab=manage&focus=${focusParam}`);
  }, [focusParam, role, router, stay.id]);
  // A member's ?focus=pay opens the pay sheet once (closing it clears the focus).
  const payOpen = paying || (role === "member" && focusParam === "pay");
  // ?focus=invite (host or crew, "Fill 3 spots"): the invite sheet; ?focus=request (a visitor, "Join them"): the request sheet.
  const clearFocus = () => setFocusParam(null);

  const { track } = store;
  const viewedByHost = stay.hostId === store.currentUserId;
  // Analytics: one view per House and page load (kept in memory – nothing stored on the device), not the host looking at their own House.
  useEffect(() => {
    if (viewedByHost || viewedHouses.has(stay.id)) return;
    viewedHouses.add(stay.id);
    track("house_viewed", { houseId: stay.id });
  }, [stay.id, viewedByHost, track]);

  /** A free window of the room timeline: the request with its room and dates filled in. */
  function startRequestFor(window: FreeWindow) {
    setPeriod({ roomId: window.roomId, from: window.from, to: window.to });
    startRequest(true);
  }

  function startRequest(keepPeriod = false) {
    store.track("join_started", { houseId: stay.id });
    if (!keepPeriod) setPeriod(null);
    setWithFriend(false);
    setWaitlistSheet(false);
    // "Verified" step 1 before the first request (CLAUDE.md "Verifizierung in zwei Stufen"); signed out, the sheet asks after its login.
    requireVerified(() => setSheetOpen(true));
  }

  /** "Request with a friend": the same request, for two spots; the friend confirms through a link afterwards. */
  function startRequestWithFriend() {
    store.track("join_started", { houseId: stay.id });
    setWithFriend(true);
    setWaitlistSheet(false);
    requireVerified(() => setSheetOpen(true));
  }

  /** The friend's link: /h/[id]?with=<request id>. */
  async function copyFriendLink(requestId: string) {
    try {
      await copyText(`${window.location.origin}/h/${stay.id}?with=${requestId}`);
      showToast(tInvite("copied", { hours: INVITE_POLICY.inviteHoldHours }));
    } catch {
      showToast(tCommon("linkCopyFailed"));
    }
  }

  /** Opened from a friend's link: request too, paired with theirs. */
  const codeGate = useCodeGate("guestCode");
  function confirmWithFriend(pairedWith: string) {
    requireAuth((userId) => {
      if (userId === stay.hostId) return showToast(t("ownHouse"));
      // A request like any other: the guidelines first when this is the first one.
      codeGate.gate(userId, () => requireVerified(() => {
        store.requestToJoin(stay.id, "", { pairedWith });
        setFriendParam(null);
        showToast(tInvite("friendDone", { name: friendName }));
      }, userId));
    }, { reason: "join", hostName: host?.name.split(" ")[0] });
  }

  /** Full House: "Join waitlist" is a request to the host too, with an optional message. */
  function startWaitlist() {
    setWaitlistSheet(true);
    setSheetOpen(true);
  }

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  const hostFirstName = host?.name.split(" ")[0] ?? t("theHost");

  /** Closed Houses: talk to the host directly (log in first if needed). */
  // "Ask {host} a question →" in the text: the existing message to the host about this House – for visitors only.
  // "Ask {Host} a question" only where the host takes messages from this visitor (their "Who can message me"; logged out: asked after login).
  const askAllowed = !store.currentUserId || canMessage(store, store.currentUserId, stay.hostId, stay);
  const askHost = !isHost && !stay.isExample && host && askAllowed ? { name: hostFirstName, onClick: messageHost } : undefined;

  function messageHost() {
    if (previewing) return showToast(tPreview("noChanges"));
    requireAuth((userId) => {
      if (userId === stay.hostId) {
        router.push(`/h/${stay.id}?tab=manage`);
        return;
      }
      // userId is passed explicitly: right after an inline login the store doesn't know the new user yet.
      const threadId = store.openDirectThread(stay.id, stay.hostId, userId);
      if (threadId) router.push(`/messages/${threadId}`);
    }, { reason: "message", hostName: host?.name.split(" ")[0] });
  }

  function joinWithInvite() {
    requireAuth((userId) => {
      if (userId === stay.hostId) return showToast(t("ownHouse"));
      setInviteSheetOpen(true);
    }, { reason: "join", hostName: host?.name.split(" ")[0] });
  }

  function respondToInvite(accept: boolean) {
    if (previewing) return showToast(tPreview("noChanges"));
    store.respondToInvite(stay.id, accept);
    // In: "Bring someone?" right away – the toast's action opens the invite sheet (it shows once there's a free spot).
    // (The invite's spot was held already: accepting leaves the open spots as they are.)
    if (accept && openSpots(stay) > 0) showToast(t("invite.acceptedToast", { title: stay.title }), undefined, undefined, { ms: 8000, action: { label: tInvite("bringSomeone", { count: openSpots(stay) }), onClick: () => setInviting(true) } });
    else showToast(accept ? t("invite.acceptedToast", { title: stay.title }) : t("invite.declinedToast"));
  }

  // The waitlist (src/lib/waitlist.ts): open once every spot is taken; your own place; a spot offered to you for 24h.
  // The text columns' balance: a rough length of each side (characters; a typical-day row or a rule ≈ 40). Left more than twice the right:
  // "Who I'm looking for" moves right.
  const leftText = stay.whyText.trim().length + stay.lookingForText.trim().length;
  const rightText = typicalDayOf(stay).length * 40 + stay.houseRules.reduce((sum, r) => sum + Math.max(40, r.length), 0) + (stay.hostFeePerPerson ? (stay.hostOffer ?? []).reduce((sum, r) => sum + Math.max(40, r.length), 0) : 0);
  const lookingRight = leftText > 2 * rightText;
  const canJoin = !isHost && !isMember && !myRequest && stay.status === "published" && stay.acceptingRequests && spotsLeft > 0;
  // "full": the waitlist is the main action; "covered": every free spot has an open request – Request to join stays, the waitlist beside it.
  const waitlistWhy = waitlistReason(store, stay);
  const canWaitlist = !isHost && !isMember && !myRequest && stay.status === "published" && waitlistWhy !== null && waitlistOpen(store, stay);
  const myPosition = myRequest?.status === "waitlisted" ? waitlistPosition(store, stay.id, myRequest.userId) : null;
  const offer = myRequest?.status === "waitlisted" && hasOffer(myRequest, openedAt) ? myRequest : undefined;
  // Payments already due: taking the spot is paying for it.
  const payToTake = stay.accommodationStatus === "locked" && Boolean(stay.pricePerPerson) && stay.spotsFilled + 1 >= stay.spotsTotal;
  function takeSpot() {
    store.takeWaitlistSpot(stay.id);
    if (payToTake) setPaying(true);
  }
  // Only verified guests (the host's choice): no request without the check – and the way to it.
  const verifiedOnly = Boolean(stay.verifiedGuestsOnly) && !isHost && !isMember && !myRequest && !me?.verified;
  // An audience House (women only): a calm line above the button. The profile says otherwise → the button stays, but can't be pressed;
  // the profile doesn't say (or logged out) → the same line, and the request goes through – the host decides.
  const audience = !isHost && !isMember && !myRequest ? audienceFit(stay, me) : "none";
  // Blocked by the host (DIRECT_MESSAGE_POLICY): no request to their House – the button stays, not pressable, with a neutral line.
  const blockedByHost = !isHost && !isMember && !myRequest && me !== undefined && settingsOf(findUser(store, stay.hostId)).blockedUserIds.includes(me.id);
  // An open request (to join or for the waitlist) can be taken back: a link under the actions, confirmed in a small popover.
  const withdrawNote =
    myRequest && !previewing && (myRequest.status === "pending" || myRequest.status === "waitlist_requested") ? (
      <ConfirmPopover
        trigger={tWithdraw(myRequest.status === "pending" ? "action" : "waitlistAction")}
        title={tWithdraw(myRequest.status === "pending" ? "title" : "waitlistTitle")}
        text={tWithdraw("text")}
        confirmLabel={tWithdraw("confirm")}
        cancelLabel={tWithdraw("keep")}
        onConfirm={() => {
          store.withdrawRequest(stay.id);
          showToast(tWithdraw("toast"));
        }}
        triggerClassName="text-small"
      />
    ) : null;
  // Already in another House on these dates (paid): said calmly; the request still goes out (PARALLEL_POLICY).
  const paidClash = !isHost ? paidOverlapOf(store, stay) : null;
  const overlapNotice = paidClash ? tOverlap("alreadyIn", { name: shortNameOf(paidClash) }) : undefined;
  const ctaNote = withdrawNote ?? (blockedByHost
    ? t("page.notForYou")
    : verifiedOnly && spotsLeft > 0
    ? tVerify.rich("verifiedOnlyHint", { link: (chunks) => <Link href="/settings/verification" className="font-semibold text-ink underline-offset-4 hover:underline">{chunks}</Link> })
    : offer?.offerExpiresAt
    ? t("page.offerUntil", { time: `${format.day(offer.offerExpiresAt)} ${format.time(offer.offerExpiresAt)}` })
    : canWaitlist && waitlistWhy === "covered" && canJoin
      ? t("page.allSpotsRequested")
      : canWaitlist || myRequest?.status === "waitlisted"
      ? t("page.waitlistMoveUp")
      : undefined);

  // The platform phase (config/platform.ts): before the launch nobody asks to join (the waitlist, for now a toast); in the beta a spot is
  // reserved, no payment until launch.
  const phase = usePlatformPhase();
  const requestsOpen = canRequest(phase);
  // An example House (pre-launch, beta): never bookable – "Join the waitlist", and "Host one like this" beside it.
  const example = Boolean(stay.isExample);
  // The waitlist sheet, with this House's place and theme filled in (lib/waitlistSignup.ts).
  const joinHouseWaitlist = () => openWaitlist({ where: stay.location.city || stay.city || null, category: stay.vibe, month: stay.startDate.slice(0, 7), from: "house" });
  const phaseAction = example ? { kind: "waitlist" as const, onClick: joinHouseWaitlist } : isHost || isMember || myRequest ? undefined : canApplyAsHost(phase) ? { kind: "waitlist" as const, onClick: joinHouseWaitlist } : canReserve(phase) ? { kind: "reserve" as const, onClick: () => requireAuth(() => { store.reserveSpot(stay.id); showToast(t("page.phase.reservedToast")); }, { reason: "join", hostName: hostFirstName }) } : undefined;
  const ctaFor = (withSecondary: boolean) => (
    <StayCta
      phaseAction={phaseAction}
      withSecondary={withSecondary}
      big={withSecondary}
      stay={stay}
      isHost={isHost}
      request={myRequest}
      paymentDue={stage === "payment_due" && !isHost && canPay(phase)}
      onPay={() => setPaying(true)}
      spotsLeft={spotsLeft}
      invited={invite !== undefined}
      onJoinInvite={joinWithInvite}
      onRequest={() => startRequest()}
      onMessageHost={messageHost}
      onRespond={respondToInvite}
      waitlist={{ can: canWaitlist, onJoin: startWaitlist, position: myPosition, offer: offer ? { pay: payToTake, onTake: takeSpot } : undefined }}
      verifiedOnly={verifiedOnly}
      audienceBlocked={audience === "blocked" || blockedByHost}
    />
  );
  const cta = ctaFor(true);
  // The header's booking capsule (CLAUDE.md "Buchen in der Kopfleisten-Mitte"): the plain "Request to join" opens the panel under it – the
  // sign-in, the quick intro and the ID check first (useRequireVerified), like the sheet before. Every other state keeps its own action.
  const panelRequest = !previewing && canJoin && requestsOpen && !example && !invite && !phaseAction && !(audience === "blocked" || blockedByHost) && !(verifiedOnly && !isVerified(me));
  const openRequestPanel = (open: () => void) => {
    store.track("join_started", { houseId: stay.id });
    requireAuth((userId) => {
      if (userId === stay.hostId) return showToast(t("ownHouse"));
      requireVerified(open, userId);
    }, { reason: "join", hostName: hostFirstName });
  };
  const sendPanelRequest: RequestPanelSend = ({ message, friends }, done) => {
    const userId = store.currentUserId;
    if (!userId) return;
    // The guidelines before the first request (CLAUDE.md "Zustimmungen").
    codeGate.gate(userId, () => {
      store.requestToJoin(stay.id, message, { withFriend: friends.length > 0 });
      markRequestStarted(null);
      done();
    });
  };
  // Waiting (CLAUDE.md "Klare Ziele für alle House-Karten"): Your houses' Waiting cards open this page at its top – the dark strip says where
  // things stand, the button beside it is the one that fits (the request's "Request sent", an invite's Accept · Decline).
  const waitingNotice =
    myRequest?.status === "pending"
      ? t("page.waitingForHost")
      : myRequest?.status === "invited"
        ? myRequest.reservedUntil
          ? t("page.invitedAnswerBy", { date: `${format.day(myRequest.reservedUntil)} ${format.time(myRequest.reservedUntil)}` })
          : t("page.invitedAnswer")
        : undefined;

  // The crew-only and host-only panels: between the facts and the House's own story.
  const showOpenYourOwn = !isHost && !isMember && !invite && stay.status !== "closed" && stay.status !== "completed" && (didntWorkOut(myRequest) || (!myRequest && (!stay.acceptingRequests || spotsLeft === 0)));
  // The host's line in the head: "3 of 6 in · 2 requests" (management lives at /h/[id]/manage).
  const openRequests = store.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested")).length;
  // Under the host's price only what needs them: "● 1 request to review" (orange dot) → Manage. The crew stands in the right column.
  const hostStatus =
    openRequests > 0 ? (
      <Link href={`/houses/${stay.id}?tab=manage&focus=requests`} className="inline-flex items-center gap-2 font-semibold text-ink underline-offset-4 hover:underline">
        <span aria-hidden className="size-2 rounded-full bg-accent" />
        {t("page.requestsToReview", { count: openRequests })}
      </Link>
    ) : undefined;

  // The head's parts, shared by the phone/tablet head (HouseHero) and the desktop card page (HouseDesktop).
  const heroSecondary = (example ? (
              <Button variant="creamOutline" size="lg" href={HOST_APPLY_HREF}>
                {tPlatform("example.hostLike")}
              </Button>
            ) : (
            <>
              {/* One row for visitors: "Request to join" (orange) · "Request with a friend" (outline). Asking the host lives in the text
                  ("Ask {host} a question →" under Who I'm looking for and House rules); the host and crew invite through the crew's "+". */}
              {!isHost && canJoin && !myRequest && requestsOpen && (
                <Button variant="creamOutline" size="lg" onClick={startRequestWithFriend} data-preview-action>
                  <UserPlus aria-hidden />
                  {tInvite("requestWithFriend")}
                </Button>
              )}
            </>
            ));
  const heroNote = example ? tPlatform("example.note", { month: launch.targetMonth }) : (ctaNote ?? (phaseAction?.kind === "reserve" || myRequest?.reserved ? t("page.phase.noPaymentUntilLaunch") : undefined));
  const heroNotice = example ? undefined : isHost ? hostStatus : (waitingNotice ?? (audience === "blocked" || audience === "unknown" ? t("page.audienceWomen") : overlapNotice));
  const heroShowSteps = !isHost && !invite && stage !== "paid" && (stage !== null || canJoin) && requestsOpen && !example;
  const heroActions = (<HouseActions
              share={
                previewing ? undefined : (
                  <button type="button" onClick={houseShare.open} aria-label={tInvite("share")} className={iconButtonStyles("sm")}>
                    <Share className="size-4" aria-hidden />
                  </button>
                )
              }
              menu={
                previewing ? undefined : isHost ? (
                  <MoreMenu items={[{ label: tInstall("qrMenu"), onSelect: () => setQrOpen(true) }]} label={tCommon("ui.moreMenu.moreOptions")} buttonClassName={iconButtonStyles("sm")} />
                ) : (
                  <SafetyMenu target={{ kind: "stay", id: stay.id }} extraItems={[{ label: tInstall("qrMenu"), onSelect: () => setQrOpen(true) }]} buttonClassName={iconButtonStyles("sm")} />
                )
              }
              onBack={goBack}
            />);

  // The text of the House, the same in both layouts: left (Why · Who · the vote), right (the place, the day, the space, rules, the offer).
  const textLeft = (
    <>
            <div className="empty:hidden">
              <HouseWhy stay={stay} />
            </div>
            {!lookingRight && (
              <div className="empty:hidden">
                <HouseLooking stay={stay} ask={askHost} />
              </div>
            )}
            {/* The crew's vote on the place or the dates (the crew itself is in the head). */}
            {role !== "member" && (
              <div className="empty:hidden">
                <CrewVotes stay={stay} />
              </div>
            )}
    </>
  );
  const textRight = (
    <>
            {/* "The place" (CLAUDE.md "Link-Vorschau für Unterkunfts-Links"): the Place preview as soon as a link to the place is set. */}
            <ThePlace stay={stay} />
            <div className="empty:hidden">
              <HouseDay stay={stay} />
              {/* A Pro host's programme as a preview – titles and the arc's own moments; times and places come two days before. */}
              <WhatsPlanned stay={stay} />
            </div>
            {/* "The space": the public part of "About the space" (config/space.ts PUBLIC_SPACE). */}
            <div className="empty:hidden">
              <HouseRooms stay={stay} />
            </div>
            <div className="empty:hidden">
              <HouseStay stay={stay} />
              <HouseSpaceFacts stay={stay} />
            </div>
            <div className="empty:hidden">
              <HouseRules stay={stay} />
            </div>
            <div className="empty:hidden">
              <HouseOffer stay={stay} />
            </div>
            {lookingRight && (
              <div className="empty:hidden">
                <HouseLooking stay={stay} ask={askHost} />
              </div>
            )}
    </>
  );
  const textAfter = (
    <>
        {/* The flowing House (CLAUDE.md "Fließendes House"): its rooms with their own dates; a free window starts the request with its dates. */}
        {stay.rooms && stay.rooms.length > 0 && (
          <div className="mt-16">
            <RoomTimeline stay={stay} onPick={role === "visitor" && canJoin && !myRequest ? startRequestFor : undefined} />
          </div>
        )}
        {/* What past crews of this host's Houses left: ratings (averages from 3), public tips, shared stories – nothing when there's none. */}
        <div className="mt-16 empty:hidden">
          <PastCrews stay={stay} />
        </div>
        {/* "This place" (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): the earlier rounds at the same place and their moments. */}
        <div className="mt-16 empty:hidden">
          <ThisPlace stay={stay} />
        </div>
    </>
  );

  // On its way to the private area (/h/[id] → /houses/[id]).
  if (toArea) return <HouseSkeleton />;

  return (
    <PreviewProvider active={previewing}>
    <Suspense fallback={null}>
      <PreviewParam onChange={setPreviewParam} />
    </Suspense>
    {previewing && <PreviewBanner message={tPreview("house")} onExit={() => router.replace(pathname)} />}
    <Suspense fallback={null}>
      <InviteParam onChange={setInviteToken} />
    </Suspense>
    <Suspense fallback={null}>
      <ArchiveParam onChange={setArchive} />
    </Suspense>
    <Suspense fallback={null}>
      <FocusParam onChange={setFocusParam} />
    </Suspense>
    <Suspense fallback={null}>
      <FriendParam onChange={setFriendParam} />
    </Suspense>
    {friendRequest && !myRequest && role === "visitor" && (
      <Container className="pt-4 md:pb-8 md:pt-6">
        <div className="card-soft flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
          <div className="min-w-0 md:max-w-[560px]">
            <p className="text-h3 text-ink">{tInvite("friendTitle", { name: friendName })}</p>
            <p className="mt-1 text-body text-muted">{tInvite("friendText", { name: friendName, host: hostFirstName, title: stay.title })}</p>
          </div>
          <Button onClick={() => confirmWithFriend(friendRequest.id)}>{tInvite("friendConfirm")}</Button>
        </div>
      </Container>
    )}
    {invite && (
      <Container className="pt-4 md:pb-8 md:pt-10">
        <InviteBanner stay={stay} invite={invite} />
      </Container>
    )}
    {/* From 1100px the card page (CLAUDE.md "Öffentliche House-Seite im Karten-Stil"): photo card, head, Host · Crew · The place, the text
        in two columns, the sticky join card in column 4; "More houses like this" as a row on the page's tone. */}
    <HouseDesktop
      archive={archive}
      onShare={previewing ? undefined : houseShare.open}
      barMenu={
        previewing ? undefined : isHost ? (
          <MoreMenu items={[{ label: tInstall("qrMenu"), onSelect: () => setQrOpen(true) }]} label={tCommon("ui.moreMenu.moreOptions")} buttonClassName={BAR_ROUND} />
        ) : (
          <SafetyMenu target={{ kind: "stay", id: stay.id }} extraItems={[{ label: tInstall("qrMenu"), onSelect: () => setQrOpen(true) }]} buttonClassName={BAR_ROUND} />
        )
      }
      stay={stay}
      host={host}
      crew={crew}
      cta={cta}
      secondary={heroSecondary}
      actions={heroActions}
      note={heroNote}
      notice={heroNotice === overlapNotice ? undefined : heroNotice}
      conflict={heroNotice === overlapNotice ? overlapNotice : undefined}
      onOpenRequest={panelRequest ? openRequestPanel : undefined}
      onSendRequest={panelRequest ? sendPanelRequest : undefined}
      showSteps={heroShowSteps}
      onRequestWithFriend={!isHost && canJoin && !myRequest && requestsOpen && !example ? startRequestWithFriend : undefined}
      left={
        <>
          <div className="empty:hidden">
            <HouseWhy stay={stay} />
          </div>
          <div className="empty:hidden">
            <HouseLooking stay={stay} ask={askHost} />
          </div>
          {role !== "member" && (
            <div className="empty:hidden">
              <CrewVotes stay={stay} />
            </div>
          )}
          <HostOffersCard stay={stay} />
          <div className="empty:hidden">
            <HouseOffer stay={stay} />
          </div>
        </>
      }
      right={
        <>
          <div className="empty:hidden">
            <HouseDay stay={stay} />
            <WhatsPlanned stay={stay} />
          </div>
          <div className="empty:hidden">
            <HouseRules stay={stay} />
          </div>
          <div className="empty:hidden">
            <HouseRooms stay={stay} />
          </div>
          <div className="empty:hidden">
            <HouseStay stay={stay} />
            <HouseSpaceFacts stay={stay} />
          </div>
        </>
      }
      after={textAfter}
    />
    <div className="hidden split:block">
      <div className="page-grid">
        <FullHouseEntry stay={stay} className="mt-(--section-gap)" />
      </div>
      <HouseMore stay={stay} />
      {/* Room for the glass booking bar (HouseActionBar, --house-bar-h) and its 12px over the tab bar: the dark strip ends visibly above
          the bar (CLAUDE.md "House-Seite: Buchen als Glas-Leiste"). The page's own foot (--tabbar-safe) follows. */}
      <div aria-hidden data-house-bar-room className="h-[calc(var(--house-bar-h,0px)+12px)]" />
    </div>
    {/* Phones and tablets: the band (HouseHero) with its booking bar, the text under it. */}
    <div className="split:hidden">
    {/* The House as the page's main object: the full-width band under the header (components/HeroBand). */}
      <HouseHero
          archive={archive}
          ref={summaryRef}
          stay={stay}
          host={host}
          crew={crew}
          cta={cta}
          // Several spots open and the visitor can still ask: the crew column offers asking together too.
          onRequestWithFriend={!isHost && canJoin && !myRequest && requestsOpen && !example ? startRequestWithFriend : undefined}
          // The host: help with this House, under the facts.
          showHelp={isHost && !example}
          secondary={heroSecondary}
          stage={stage}
          // The beta: a reserved spot isn't paid for – said once, under the actions.
          note={heroNote}
          notice={heroNotice}
          showSteps={heroShowSteps}
          actions={heroActions}
        />
    <Container className="explore-width">
      {/* Under the band, 32px down – so the window's edge (--stage-peek) cuts under the headings, never through a line of text: the sections
          in one order, 40px apart, right on the page's background. Text reads at most 760px wide. */}
      <div className={cn(FRAME_BODY_TOP, "flex flex-col gap-10")}>
        {/* What only applies to you right now: declined or full, an invite, the host's hints, the crew group, your share, a photo. */}
        <div className="flex flex-col gap-6 empty:hidden md:max-w-[760px]">
          {/* Declined, or the crew is full (and the waitlist has no room): the same trip, as their own House. */}
          {showOpenYourOwn && !canWaitlist && <OpenYourOwn stay={stay} declined={didntWorkOut(myRequest)} />}

          {/* Invited from a past crew: who asked, and that the spot waits for the answer (the buttons are the CTA). */}
          {myRequest?.status === "invited" && (
            <div className="flex items-start gap-4">
              <MailOpen className="mt-1 size-5 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 text-body">
                {/* A heading like the sections' (text-subhead, 12px to the text): the window's edge under the band cuts under it. */}
                <h2 className="text-subhead text-ink">{t("invite.title", { name: inviterName })}</h2>
                <p className="mt-3 text-muted">{t("invite.text")}</p>
                {/* "Don't invite me again": no more invites from this person – this one is declined, nobody is told. */}
                <button
                  type="button"
                  onClick={() => {
                    if (previewing) return showToast(tPreview("noChanges"));
                    store.stopInvitesFrom(inviterId);
                    showToast(tInvite("stopped", { name: inviterName }));
                  }}
                  className="mt-2 text-small font-semibold text-muted underline-offset-4 transition-colors duration-150 hover:text-ink hover:underline"
                >
                  {tInvite("dontInviteAgain")}
                </button>
              </div>
            </div>
          )}

          {/* The host, right after opening it: who sees it so far. */}
          {isHost && stay.visibility === "unlisted" && <p className="text-body text-muted">{t("unlistedHint")}</p>}
          {isHost && stay.visibility !== "unlisted" && inHeadStart(stay) && <p className="text-body text-muted">{t("headStartHint", { hours: SEARCH_HEAD_START_HOURS })}</p>}

          {/* The crew's own WhatsApp / Telegram group: confirmed members only, once the crew is complete. */}
          {isMember && stay.crewGroupUrl && stay.spotsFilled >= stay.spotsTotal && (
            <Button variant="secondary" href={stay.crewGroupUrl} external className="self-start">
              <ExternalLink aria-hidden />
              {t("openCrewGroup")}
            </Button>
          )}

          {/* Your own share, once paid. While it's due, the head's main action is paying. */}
          {stage === "paid" && <MyShare stay={stay} />}

          {askForPhoto && (
            <div className="flex items-center gap-4">
              <Camera className="size-5 shrink-0 text-muted" aria-hidden />
              <p className="min-w-0 flex-1 text-body text-ink">{t("photoPrompt", { name: hostFirstName })}</p>
              <Button variant="secondary" onClick={() => requireAuth(() => setPhotoSheetOpen(true), { reason: "login" })}>
                {t("addPhoto")}
              </Button>
            </div>
          )}
        </div>

        {/* Two balanced columns from 1100px (7 / 5 on the 12-column grid, 64px apart, no line between): left Why I'm hosting · Who I'm looking
            for (and an open vote), right A typical day · House rules · What's included. When the left would be more than twice as long as the
            right (by its text), Who I'm looking for moves right. No boxes; the crew is in the head. */}
        <div className="grid items-start gap-12 split:grid-cols-12 split:gap-x-16 split:gap-y-0">
          <div className="flex min-w-0 flex-col gap-12 split:col-span-7">
            {textLeft}
          </div>
          <div className="flex min-w-0 flex-col gap-12 split:col-span-5">
            {textRight}
          </div>
        </div>
        {textAfter}
      </div>
    </Container>

    {/* Under the text: More houses like this as a dark band, the last section (the place sits in the head now). Phones: room for the fixed
        action strip. */}
    <Container className="explore-width">
      <FullHouseEntry stay={stay} className="mt-(--section-gap)" />
    </Container>
    <HouseMore stay={stay} />
    <div aria-hidden className="h-40 split:hidden" />
    </div>
    <Container className="explore-width">

      {/* The floating bar: a member sees the current step and its action instead of "Request to join". */}
      {/* Below 1100px only – from 1100px the glass booking bar over the tab bar (HouseActionBar). */}
      <div className={archive ? "hidden" : "split:hidden"}>
        <HouseJoinBar
          stay={stay}
          photo={photos[0]}
          joinCardRef={summaryRef}
          cta={ctaFor(false)}
        />
      </div>

      <PaySheet
        stay={stay}
        open={payOpen}
        onClose={() => {
          setPaying(false);
          setFocusParam(null);
        }}
      />
      {codeGate.sheet}
      {houseShare.sheet}
      <PhotoSheet open={photoSheetOpen} onClose={() => setPhotoSheetOpen(false)} />
      {canBring && (
        <InviteSheet
          stay={stay}
          open={inviting || focusParam === "invite"}
          onClose={() => {
            setInviting(false);
            clearFocus();
          }}
        />
      )}
      <HouseQrSheet stay={stay} open={qrOpen} onClose={() => setQrOpen(false)} />
      {invite && <InviteJoinSheet stay={stay} invite={invite} open={inviteSheetOpen} onClose={() => setInviteSheetOpen(false)} />}
      <RequestSheet
        key={`${requestKey}-${period?.roomId ?? ""}-${period?.from ?? ""}`}
        waitlist={waitlistSheet}
        stay={stay}
        photo={photos[0]}
        period={period}
        open={sheetOpen || (focusParam === "request" && role === "visitor" && canJoin && !myRequest)}
        hostName={hostFirstName}
        loggedIn={me !== undefined}
        blockedNote={previewing ? tPreview("hostRequestsDisabled") : undefined}
        onClose={closeRequestSheet}
        // Called with the logged-in user – right away, or after the sheet's own login step.
        onSend={(message, userId, chosen) => {
          if (userId === stay.hostId) {
            setSheetOpen(false);
            showToast(t("ownHouse"));
            return false;
          }
          const send = () => {
            if (waitlistSheet) store.requestWaitlist(stay.id, message);
            else {
              const id = store.requestToJoin(stay.id, message, { withFriend, ...(chosen && { period: chosen }) });
              // Two spots: the friend confirms through a link – offered right away.
              if (withFriend) showToast(tInvite("withFriendSent"), undefined, undefined, { ms: 10000, action: { label: tInvite("withFriendCopy"), onClick: () => void copyFriendLink(id) } });
            }
          };
          // Signed in inside the sheet and not verified yet: the check first, then the request goes out.
          if (!isVerified(store.users.find((u) => u.id === userId))) {
            setSheetOpen(false);
            openVerify(() => {
              send();
              showToast(tCheck("requestSent", { host: hostFirstName }));
            });
            return false;
          }
          send();
          return true;
        }}
      />
    </Container>
    </PreviewProvider>
  );
}

/**
 * Reports ?preview=guest to the House page. useSearchParams makes everything up to the nearest Suspense render
 * only in the browser – here that's just this empty component, not the House.
 */
function PreviewParam({ onChange }: { onChange: (preview: boolean) => void }) {
  const preview = useSearchParams().get("preview") === "guest";
  useEffect(() => onChange(preview), [preview, onChange]);
  return null;
}

/** ?archive=1 on the House page (a past House opened from a profile) – in its own boundary, like ?preview. */
function ArchiveParam({ onChange }: { onChange: (archive: boolean) => void }) {
  const archive = useSearchParams().get("archive") === "1";
  useEffect(() => onChange(archive), [archive, onChange]);
  return null;
}

/** ?with= on the House page (a friend's "Request with a friend" link) – in its own boundary, like ?focus. */
function FriendParam({ onChange }: { onChange: (requestId: string | null) => void }) {
  const requestId = useSearchParams().get("with");
  useEffect(() => onChange(requestId), [requestId, onChange]);
  return null;
}

/** ?focus= on the House page (from Needs you and notifications) – in its own boundary, like ?preview. */
function FocusParam({ onChange }: { onChange: (focus: string | null) => void }) {
  // ?step= (Needs you: the step to show) and the older ?focus= mean the same.
  const params = useSearchParams();
  const focus = params.get("step") ?? params.get("focus");
  useEffect(() => onChange(focus), [focus, onChange]);
  return null;
}

/**
 * Invite links (?invite=token on the House page – the friends' links, so the preview is the House's) go to the invite's own page,
 * /invite/[token]. The referrer (?ref=) and the channel (?src=invite) are taken first (lib/growth.ts firstTouch) and kept on the way.
 */
function InviteParam({ onChange }: { onChange: (token: string | null) => void }) {
  const params = useSearchParams();
  const token = params.get("invite");
  const router = useRouter();
  useEffect(() => {
    if (!token) return onChange(null);
    firstTouch();
    const keep = new URLSearchParams();
    for (const key of ["ref", "src"]) {
      const value = params.get(key);
      if (value) keep.set(key, value);
    }
    router.replace(`/invite/${token}${keep.size ? `?${keep.toString()}` : ""}`);
  }, [token, params, onChange, router]);
  return null;
}

/** "Open your own House for the same dates" – prefilled in /create (region + dates). */
function OpenYourOwn({ stay, declined }: { stay: Stay; declined: boolean }) {
  const t = useTranslations("growth.ownHouse");
  const format = useFormat();
  const dates = format.stayDatesLong(stay);
  const place = format.placeName(stay);
  return (
    <div>
      {/* A heading like the sections' (text-subhead, 12px to the text): the window's edge under the band cuts under it, never through text. */}
      <h2 className="text-subhead text-ink">{declined ? t("titleDeclined") : t("titleFull")}</h2>
      <p className="mt-3 text-small text-muted">
        {stay.startDate && stay.endDate ? t("text", { dates, place }) : t("textNoDates", { place })}
      </p>
      <Button variant="secondary" href={createHref({ region: stay.region, from: stay.startDate, to: stay.endDate })} className="mt-4">
        <Plus aria-hidden />
        {t("action")}
      </Button>
    </div>
  );
}

interface StayCtaProps {
  stay: Stay;
  isHost: boolean;
  request?: JoinRequest;
  /** The crew is complete and the place chosen: paying is the next step */
  paymentDue: boolean;
  onPay: () => void;
  spotsLeft: number;
  /** A valid invite link: Join takes the reserved spot (account, then payment) */
  invited: boolean;
  onJoinInvite: () => void;
  onRequest: () => void;
  onMessageHost: () => void;
  /** Invited from a past crew: accept or decline */
  onRespond: (accept: boolean) => void;
  /** Full House: join the waitlist; your place on it; a spot offered to you (take it – or pay for it, once payments are due) */
  waitlist: { can: boolean; onJoin: () => void; position: number | null; offer?: { pay: boolean; onTake: () => void } };
  /** Beside "Request to join", when every free spot has an open request: secondary "Join waitlist" (not in the floating bar) */
  withSecondary: boolean;
  /** The host takes only verified guests, and the viewer isn't one */
  verifiedOnly: boolean;
  /** Women-only House, and the profile says otherwise */
  audienceBlocked?: boolean;
  /** The head's large buttons (48px); the floating bar keeps 44px */
  big?: boolean;
  /** The platform phase's main action instead of "Request to join" (config/platform.ts): prelaunch "Join the waitlist", beta "Reserve a spot" */
  phaseAction?: { kind: "waitlist" | "reserve"; onClick: () => void };
}

const noSubscribe = () => () => {};
const todayIso = () => new Date().toISOString().slice(0, 10);

function StayCta({ stay, isHost, request, paymentDue, onPay, spotsLeft, invited, onJoinInvite, onRequest, onMessageHost, onRespond, waitlist, withSecondary, verifiedOnly, audienceBlocked, big = false, phaseAction }: StayCtaProps) {
  const t = useTranslations("request.cta");
  const tVerifyCta = useTranslations("verification");
  // Today only in the browser: the server (and the prerender) must not read the clock – "" there, so nothing has ended yet.
  const today = useSyncExternalStore(noSubscribe, todayIso, () => "");
  // Exactly one main action on the page: whichever state the CTA is in replaces "Request to join" (the default below). In the head's strip it's
  // the one orange button ("join in", --brand-action), a second choice beside it a light outline; in the floating glass bar ink, the usual primary.
  const variant = big ? "brand" : "primary";
  const outline = big ? "creamOutline" : "secondary";
  const size = big ? "lg" : "md";
  // An example House: always the waitlist – it can't be over, full or asked for.
  if (stay.isExample && phaseAction) {
    return (
      <Button variant={variant} size={size} onClick={phaseAction.onClick} data-preview-action>
        {t("phaseWaitlist")}
      </Button>
    );
  }
  // Over, and you were in it (host or crew): the same House again, with the same people.
  if (stay.status === "completed" && (isHost || request?.status === "accepted")) {
    return (
      <Button variant={variant} size={size} href={againHref(stay.id)}>
        <RotateCcw aria-hidden />
        {t("again")}
      </Button>
    );
  }
  if (isHost) {
    return (
      <Button variant={variant} size={size} href={`/h/${stay.id}?tab=manage`}>
        {t("manage")}
      </Button>
    );
  }
  if (paymentDue) {
    return (
      <Button variant={variant} size={size} onClick={onPay} data-preview-action>
        {t("pay")}
      </Button>
    );
  }
  // A spot reserved in the beta: held, nothing to do until launch.
  if (request?.reserved && request.status === "accepted") {
    return (
      <Button variant={variant} size={size} disabled>
        <Check aria-hidden />
        {t("reserved")}
      </Button>
    );
  }
  if (request?.status === "accepted") {
    return (
      <Button variant={variant} size={size} href={`/messages/${crewThreadId(stay.id)}`}>
        {t("accepted")}
      </Button>
    );
  }
  // Closed beats a pending request – there's nothing left to wait for.
  if (stay.status === "closed") {
    return (
      <Button variant={variant} size={size} disabled>
        {t("closed")}
      </Button>
    );
  }
  // Done (or past its end date): nothing to join any more.
  if (stay.status === "completed" || (today !== "" && stay.endDate < today)) {
    return (
      <Button variant={variant} size={size} disabled>
        {t("ended")}
      </Button>
    );
  }
  // Invite link: the reserved spot is theirs to take – no request, no waiting for the host.
  if (invited) {
    return (
      <Button variant={variant} size={size} onClick={onJoinInvite} data-preview-action>
        {t("join")}
      </Button>
    );
  }
  if (request?.status === "invited") {
    return (
      <div className="flex gap-2 *:flex-1">
        <Button variant={variant} size={size} onClick={() => onRespond(true)}>
          {t("acceptInvite")}
        </Button>
        <Button variant={outline} size={size} onClick={() => onRespond(false)}>
          {t("declineInvite")}
        </Button>
      </div>
    );
  }
  // Asked, waiting for the host: the strip says so (its notice) – the button is the one thing to do meanwhile: write to the host.
  if (request?.status === "pending") {
    return (
      <Button variant={outline} size={size} onClick={onMessageHost}>
        {t("messageWhileWaiting")}
      </Button>
    );
  }
  // The waitlist: a spot offered to you, your request, your place.
  if (waitlist.offer) {
    return (
      <Button variant={variant} size={size} onClick={waitlist.offer.onTake} data-preview-action>
        {waitlist.offer.pay ? t("payForSpot") : t("takeSpot")}
      </Button>
    );
  }
  if (request?.status === "waitlist_requested") {
    return (
      <Button variant={variant} size={size} disabled>
        <Check aria-hidden />
        {t("waitlistRequested")}
      </Button>
    );
  }
  if (request?.status === "waitlisted") {
    return (
      <Button variant={variant} size={size} disabled>
        {t("waitlisted", { position: waitlist.position ?? 1 })}
      </Button>
    );
  }
  // Declined or expired: the same calm words – never which of the two.
  if (didntWorkOut(request)) {
    return (
      <Button variant={variant} size={size} disabled>
        {t("declined")}
      </Button>
    );
  }
  // Before the launch (prelaunch): "Join the waitlist" instead of any request. The beta: "Reserve a spot" while one is free.
  if (phaseAction?.kind === "waitlist") {
    return (
      <Button variant={variant} size={size} onClick={phaseAction.onClick} data-preview-action>
        {t("phaseWaitlist")}
      </Button>
    );
  }
  if (phaseAction?.kind === "reserve" && spotsLeft > 0 && stay.acceptingRequests) {
    return (
      <Button variant={variant} size={size} onClick={phaseAction.onClick} data-preview-action>
        {t("reserve")}
      </Button>
    );
  }
  // Every spot is taken: the waitlist, while it has room.
  if (spotsLeft === 0 && waitlist.can) {
    return (
      <Button variant={variant} size={size} onClick={waitlist.onJoin} data-preview-action>
        {t("waitlist")}
      </Button>
    );
  }
  if (spotsLeft === 0) {
    return (
      <Button variant={variant} size={size} disabled>
        {t("full")}
      </Button>
    );
  }
  // The host closed requests: no new request, but you can still reach the host.
  if (!stay.acceptingRequests) {
    return (
      <Button variant={variant} size={size} onClick={onMessageHost}>
        {t("crewSet")}
      </Button>
    );
  }
  if (verifiedOnly) {
    return (
      <Button variant={variant} size={size} disabled>
        {tVerifyCta("verifiedOnlyCta")}
      </Button>
    );
  }
  // An audience House the profile doesn't fit: the same button, not pressable – the line above it says why.
  if (audienceBlocked) {
    return (
      <Button variant={variant} size={size} disabled>
        {t("join")}
      </Button>
    );
  }
  // The page's one primary: "Request to join". Every free spot already asked for: the waitlist beside it, secondary.
  const join = (
    <Button variant={variant} size={size} onClick={onRequest} data-preview-action>
      {t("join")}
    </Button>
  );
  if (waitlist.can && withSecondary) {
    return (
      <>
        {join}
        <Button variant={outline} size={size} onClick={waitlist.onJoin} data-preview-action>
          {t("waitlist")}
        </Button>
      </>
    );
  }
  return join;
}

/** The confirmation stays this long, then the window closes by itself. */
const REQUEST_SENT_MS = 2400;

interface RequestSheetProps {
  /** A request for a place on the waitlist (full House) */
  waitlist?: boolean;
  stay: Stay;
  photo?: string;
  open: boolean;
  hostName: string;
  loggedIn: boolean;
  /** `sent` tells the parent whether a request went out. */
  onClose: (sent: boolean) => void;
  /** Sends the request as `userId`; false when it can't be sent (e.g. it's the user's own House). `period`: the flowing House's room and dates. */
  onSend: (message: string, userId: string, period?: { roomId: string; from: string; to: string }) => boolean;
  /** The flowing House: a free window picked on the room timeline */
  period?: { roomId: string; from: string; to: string } | null;
  /** Preview: the sheet works, but sending only shows this note (no login step, nothing sent) */
  blockedNote?: string;
}

type RequestStep = "message" | "login" | "code" | "sent";
const REQUEST_STEPS: readonly RequestStep[] = ["message", "login", "code", "sent"];

/**
 * One fixed-size modal, three steps sliding horizontally: message → (logged out) login → sent.
 * The message lives here, so going back from the login step – or closing mid-way – never loses it.
 */
/** A request's note for the host: at most this many characters. */
const NOTE_MAX = 300;

function RequestSheet({ waitlist = false, stay, photo, open, hostName, loggedIn, onClose, onSend, blockedNote, period }: RequestSheetProps) {
  const t = useTranslations("request");
  const tAge = useTranslations("age");
  const store = useStore();
  const { currentUserId } = store;
  const me = store.users.find((u) => u.id === currentUserId);
  const [message, setMessage] = useState("");
  const [step, setStep] = useState<RequestStep>("message");
  const [blocked, setBlocked] = useState(false);
  // 18+: the date of birth is asked here the first time (progressive profile); under 18, a friendly no – nothing is sent.
  const [birth, setBirth] = useState("");
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const tooYoung = (iso: string) => ageOn(iso, today) < MIN_AGE;
  const refused = Boolean(me?.birthDate && tooYoung(me.birthDate));
  const [refusedNow, setRefusedNow] = useState(false);
  // The community guidelines before the first request (and after a new version): a step of its own, then the request goes out.
  const versions = useConsentVersions();
  const [codeFor, setCodeFor] = useState<{ userId: string; state: "none" | "outdated" } | null>(null);
  const codeTitle = useCodeTitle("guestCode", codeFor?.state ?? "none");
  // The flowing House (CLAUDE.md "Fließendes House"): dates of one's own inside a free window, the rules checked, the price by the days.
  const rooms = useRooms(stay);
  const flowing = Boolean(stay.rooms && stay.rooms.length > 0);
  const firstWindow = freeRoomWindows(stay, rooms).find((w) => daysBetween(w.from, w.to) >= HOUSE_RULES.minStayDays);
  const [from, setFrom] = useState(period?.from ?? firstWindow?.from ?? stay.startDate);
  const [to, setTo] = useState(period?.to ?? firstWindow?.to ?? stay.endDate);
  const roomId = roomFor(stay, rooms, from, to) ?? period?.roomId ?? null;
  const problems = flowing ? checkRoomStay(stay, rooms, { roomId: roomId ?? "", from, to }) : [];
  // Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen"): the free rooms with their price – a wish room, or any free one.
  const [wishRoom, setWishRoom] = useState<string | null>(null);

  function send(userId: string, agreed = false) {
    const user = store.users.find((u) => u.id === userId);
    const date = user?.birthDate || birth;
    // Logged in just now and no date of birth yet: back to the form, which asks for it.
    if (!date) return setStep("message");
    if (tooYoung(date)) {
      setRefusedNow(true);
      return setStep("message");
    }
    if (!user?.birthDate) store.updateCurrentUser({ birthDate: date });
    const code = agreed ? null : codeNeeded(user, "guestCode", versions);
    if (code) {
      setCodeFor({ userId, state: code });
      return setStep("code");
    }
    if (onSend(message, userId, flowing && roomId ? { roomId, from, to } : wishRoom ? { roomId: wishRoom, from: stay.startDate, to: stay.endDate } : undefined)) setStep("sent");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (blockedNote) return setBlocked(true);
    // The flowing House: only dates that keep the rules (a calm line says which).
    if (flowing && problems.length > 0) return;
    if (loggedIn && currentUserId) send(currentUserId);
    else setStep("login");
  }

  function close() {
    const sent = step === "sent";
    if (!sent) setStep("message");
    onClose(sent);
  }

  const index = REQUEST_STEPS.indexOf(step);

  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (step !== "sent") return;
    const timer = setTimeout(() => closeRef.current(), REQUEST_SENT_MS);
    return () => clearTimeout(timer);
  }, [step]);

  return (
    <Sheet
      open={open}
      onClose={close}
      title={step === "code" ? codeTitle : t(step === "login" ? "steps.login" : waitlist ? "steps.waitlist" : "steps.message")}
      subtitle={step === "login" ? t("loginSubtitle", { name: hostName }) : undefined}
      onBack={step === "login" || step === "code" ? () => setStep("message") : undefined}
      // Phones: the full height, the head fixed, "Send" at the bottom over the keyboard (PHONE_FOOTER).
      fullOnPhone
    >
      {/* Horizontal track: each step is one full-width pane; inactive panes are inert. 4px of air at the sides for the field's focus ring. */}
      <div className="-mx-1 overflow-x-clip px-1 max-md:flex max-md:flex-[1_0_auto] max-md:flex-col">
        <div
          className="flex items-stretch gap-2 transition-transform duration-250 ease-out motion-reduce:transition-none max-md:flex-[1_0_auto]"
          style={{ transform: `translateX(calc(${index} * (-100% - 8px)))` }}
        >
          <Pane active={step === "message"}>
            {refused || refusedNow ? (
              <div className="flex flex-col gap-3 py-2">
                <p className="text-h3 text-ink">{tAge("tooYoungTitle")}</p>
                <p className="text-body text-muted">{tAge("tooYoungText")}</p>
                <ModalFooter>
                  <Button variant="secondary" onClick={close}>
                    {tAge("close")}
                  </Button>
                </ModalFooter>
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-5 max-md:flex max-md:flex-1 max-md:flex-col">
              <RequestSummary stay={stay} photo={photo} />
              {flowing && <RequestPeriod stay={stay} from={from} to={to} onFrom={setFrom} onTo={setTo} roomLabel={rooms.find((r) => r.id === roomId)?.label ?? null} problems={problems} />}
              {!flowing && <WishRoom stay={stay} value={wishRoom} onChange={setWishRoom} />}
              {!loggedIn && (
                <p className="flex items-center gap-2 text-small text-muted">
                  <Lock className="size-3.5 shrink-0" aria-hidden />
                  {t("loginNote")}
                </p>
              )}
              <div>
                {/* An optional note for the host (300 characters) – it shows with the request in the host's list. */}
                <label htmlFor="request-note" className="mb-2 flex items-baseline justify-between gap-3 text-small font-semibold text-ink">
                  {t("noteLabel", { name: hostName })}
                  <span className="font-normal tabular-nums text-muted">{t("noteCounter", { count: message.length, max: NOTE_MAX })}</span>
                </label>
                <textarea
                  id="request-note"
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, NOTE_MAX))}
                  // Grows with what's written (no inner scrolling) and stays in view while typing – above the sticky foot on phones.
                  onInput={(e) => growAndShow(e.currentTarget)}
                  onFocus={(e) => {
                    const el = e.currentTarget;
                    window.setTimeout(() => growAndShow(el), 320);
                  }}
                  maxLength={NOTE_MAX}
                  rows={4}
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="sentences"
                  enterKeyHint="enter"
                  placeholder={t("notePlaceholder", { name: hostName })}
                  className={cn(formTextarea, "min-h-30 overflow-hidden max-md:scroll-mb-32")}
                />
                <p className="mt-2 text-small text-muted">{waitlist ? t("waitlistNote", { name: hostName }) : t("optionalNote")}</p>
              </div>
              {loggedIn && me && !me.birthDate && (
                <FormField label={tAge("label")} helper={tAge("helper")}>
                  <input type="date" required autoComplete="bday" value={birth} max={today} onChange={(e) => setBirth(e.target.value)} className={formInput} />
                </FormField>
              )}
              {blocked && blockedNote && (
                <p role="alert" className="text-body text-ink">
                  {blockedNote}
                </p>
              )}
              <ModalFooter onCancel={close} className={PHONE_FOOTER}>
                <Button type="submit" size="md" className="max-md:bg-(--brand-action-fill) max-md:text-on-signal max-md:hover:bg-(--brand-action-fill-hover)">
                  {loggedIn ? t("send") : t("continue")}
                </Button>
              </ModalFooter>
            </form>
            )}
          </Pane>

          <Pane active={step === "login"}>
            {/* Mounted only on this step, so the provider picker always starts fresh. */}
            {step === "login" && <AuthOptions onSuccess={(id) => send(id)} />}
          </Pane>

          <Pane active={step === "code"}>
            {step === "code" && codeFor && <CodeAgreement kind="guestCode" state={codeFor.state} onCancel={() => setStep("message")} onDone={() => send(codeFor.userId, true)} />}
          </Pane>

          <Pane active={step === "sent"}>
            <div role="status" className="flex h-full flex-col items-center justify-center gap-4 text-center">
              {step === "sent" && (
                <>
                  <span className="flex size-14 items-center justify-center rounded-full bg-ink/6 text-ink motion-safe:animate-check-in">
                    <Check className="size-7" strokeWidth={2.5} aria-hidden />
                  </span>
                  <p className="max-w-sm text-body-lg font-semibold text-ink">{t(waitlist ? "waitlistSentTo" : "sentTo", { name: hostName })}</p>
                </>
              )}
            </div>
          </Pane>
        </div>
      </div>
    </Sheet>
  );
}

function Pane({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    // Phones: as tall as the sheet's body, so the form's foot sits at its bottom.
    <div aria-hidden={!active} inert={!active} className="w-full shrink-0 max-md:flex max-md:flex-col">
      {children}
    </div>
  );
}

/** The request's note: as tall as its text (from its 4 rows up), and in view while typing – nearest, so it never jumps. */
function growAndShow(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 2}px`;
  el.scrollIntoView({ block: "nearest" });
}

/** "The place": the listing's Place preview – the link to the place (Open a House) or the booked place's link; nothing without one. */
function ThePlace({ stay }: { stay: Stay }) {
  const t = useTranslations("house.model");
  const url = stay.listing?.url ?? stay.accommodationLink;
  if (!url) return null;
  const stored = stay.linkPreview && (stay.listing?.url ?? stay.accommodationLink) ? { title: stay.linkPreview.title, imageUrl: stay.linkPreview.imageUrl, domain: stay.linkPreview.domain } : null;
  return (
    <section aria-labelledby="the-place" data-the-place className="flex flex-col gap-3">
      <h2 id="the-place" className="text-subhead text-ink">
        {t("thePlace")}
      </h2>
      <PlacePreview url={url} preview={stored} where={{ city: stay.city, region: stay.region }} lifestyle={lifestyleOf(stay)} fallbackTitle={stay.listing?.title} />
    </section>
  );
}
