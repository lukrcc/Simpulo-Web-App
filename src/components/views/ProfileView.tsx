"use client";

import { buttonStyles } from "@/components/ui/ActionButton";
import { PeopleRow, ProfileMainCard } from "@/components/profile/ProfileCards";
import { EditSectionSheet } from "@/components/views/EditProfile";
import { canSee, hostsPublicly, locationLabel, photoHiddenFor, userByProfileId, viewAsContext, viewContextOf, visibleHostedHouses, type ViewContext } from "@/lib/privacy";
import { useDevSetting } from "@/lib/devSettings";
import { currentHouseOf } from "@/lib/metrics/profile";
import { placeShortOf } from "@/lib/shortName";
import { BackButton } from "@/components/ui/BackButton";
import { publicName } from "@/config/privacy";
import { Settings as SettingsIcon, Eye, Lock, MoreHorizontal, SearchX, UserX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { use, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { crewThreadId } from "@/lib/links";
import { InviteSheet } from "@/components/InviteSheet";
import { Container } from "@/components/layout/Container";
import { PreviewProvider, usePreviewGuard } from "@/components/PreviewMode";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { ShareSheet } from "@/components/share/ShareSheet";
import { PhotoLightbox } from "@/components/stay/PhotoLightbox";
import { Button } from "@/components/ui/ActionButton";
import { type MoreMenuItem } from "@/components/ui/MoreMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { MoreList } from "@/components/views/MoreList";
import { PROFILE_SECTIONS, sectionDone, type ProfileSectionKey } from "@/config/profile-sections";
import { canInvite } from "@/lib/invites";
import { profileViewFor, type ProfileView as ProfileVisibility } from "@/lib/profilePrivacy";
import { getCurrentUser, isBlocked, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { consentsOf } from "@/lib/consent";
import { cn, firstName } from "@/lib/utils";
import { yourPeople } from "@/lib/yourPeople";

export function MyProfile() {
  const t = useTranslations("profile");
  return (
    // Logged out: the prompt, plus the "More" links (install guide, legal) that otherwise live on the profile.
    <RequireLogin title={t("loginTitle")} after={<MoreList />}>
      <MyProfileContent />
    </RequireLogin>
  );
}

function MyProfileContent() {
  const me = getCurrentUser(useStore());
  return me ? <ProfileView user={me} isMe /> : null;
}

export function PublicProfile({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const t = useTranslations("profile");
  const store = useStore();
  // The URL holds the profile id (lib/privacy.ts), never the account id.
  const user = userByProfileId(store.users, userId);

  if (!user) {
    return (
      <Container page width="narrow">
        <EmptyState
          icon={SearchX}
          title={t("notFound")}
          action={
            <Button variant="primary" href="/">
              {t("explore")}
            </Button>
          }
        />
      </Container>
    );
  }

  if (isBlocked(store, user.id)) return <BlockedProfile user={user} />;

  return <ProfileView user={user} isMe={user.id === store.currentUserId} />;
}

/** Someone you blocked: no profile, just the way back. */
function BlockedProfile({ user }: { user: User }) {
  const t = useTranslations("safety.blockedProfile");
  const { unblockUser } = useStore();
  const showToast = useToast();
  const name = firstName(user);
  return (
    <Container page width="narrow">
      <EmptyState
        icon={UserX}
        title={t("title", { name })}
        description={t("description")}
        action={
          <Button
            variant="primary"
            onClick={() => {
              unblockUser(user.id);
              showToast(t("unblocked", { name }));
            }}
          >
            {t("unblock")}
          </Button>
        }
      />
    </Container>
  );
}

/**
 * A person's page as one bento grid on one screen (from 1100px: 12 columns, 2 rows, 16px apart, as high as the window allows – 640 to 820px –
 * no scrolling). Row 1: Photo (3) · Identity, Ember (6) · Now (3). Row 2: About (3) · Vibe (3) · Find me (3) · People & places (3). The tiles
 * lie right on the page (two levels at most, no tile in a tile). What's in them: src/lib/profilePrivacy.ts.
 * Own profile: "Preview" renders the stranger's page, a slim line above the grid says so.
 */
function ProfileView({ user, isMe }: { user: User; isMe: boolean }) {
  // "Preview as others see it" comes from the own profile's button and Edit profile as /profile?preview=1 – read once in the browser.
  const previewParam = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("preview") === "1", () => false);
  const [preview, setPreview] = useState(false);
  const [paramRead, setParamRead] = useState(false);
  if (previewParam && !paramRead) {
    setParamRead(true);
    setPreview(true);
  }
  const previewing = isMe && preview;
  const exit = () => {
    setPreview(false);
    if (window.location.search.includes("preview")) window.history.replaceState(window.history.state, "", window.location.pathname);
  };
  return (
    <PreviewProvider active={previewing}>
      <ProfileBody user={user} isMe={isMe && !previewing} previewing={previewing} onExitPreview={exit} />
    </PreviewProvider>
  );
}
const noSubscribe = () => () => {};

interface ProfileBodyProps {
  user: User;
  isMe: boolean;
  /** Rendering as a stranger: no viewer, nothing private */
  previewing: boolean;
  onExitPreview: () => void;
}

function ProfileBody({ user, isMe, previewing, onExitPreview }: ProfileBodyProps) {
  const tPreview = useTranslations("common.ui.preview");
  const store = useStore();
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const viewerId = previewing ? null : store.currentUserId;
  const view = profileViewFor(store, user, viewerId, today);
  // ONE profile picture (CLAUDE.md "Profile luftiger"): the face – no swiping, a click shows it large.
  const photos = user.photos.slice(0, 1);
  // How much of the profile this viewer gets (CLAUDE.md "Sichtbarkeit aller Profil-Angaben"): one context – self, the same House, a friend,
  // Lived with, a host reviewing their request, signed in, logged out – and canSee per field (lib/privacy.ts). Dev: "View as" overrides it.
  const viewAs = useDevSetting("viewAs");
  const ctx: ViewContext = isMe ? "self" : (viewAsContext(viewAs) ?? viewContextOf(store, user.id, viewerId));
  // No reason to see this person (a guest, no tie, no request): "This profile is private" – nobody can be browsed.
  if (!canSee(store, user, "firstName", ctx)) return <PrivateProfile user={user} showName={false} />;

  return (
    <>
      {/* The preview: one line right under the header, sticky there (never cut, never over the content's start). */}
      {previewing && (
        <p role="status" className="sticky top-(--header-total) z-30 flex h-11 items-center justify-center gap-3 border-b border-line bg-surface px-4 text-small text-ink">
          <Eye aria-hidden className="size-4 shrink-0 text-muted" />
          <span className="truncate">{tPreview("profile")}</span>
          <button type="button" onClick={onExitPreview} className="shrink-0 font-semibold underline underline-offset-2 hover:text-muted">
            {tPreview("exit")}
          </button>
        </p>
      )}
      <ProfileBento user={user} isMe={isMe} previewing={previewing} view={view} viewerId={viewerId} today={today} ctx={ctx} onOpenPhoto={(index) => photos.length > 0 && setPhotoIndex(index)} />
      <PhotoLightbox photos={photos} index={photoIndex} onIndexChange={setPhotoIndex} onClose={() => setPhotoIndex(null)} alt={user.name} />
    </>
  );
}

/** A section's heading under the stage: like the House page's section heads (text-subhead) – the window's edge cuts under it, never text. */

interface BentoProps {
  user: User;
  isMe: boolean;
  previewing: boolean;
  view: ProfileVisibility;
  viewerId: string | null;
  today: string;
  onOpenPhoto: (index: number) => void;
  /** Edit profile's live preview: no actions, quiet placeholders, every part marked (data-preview-part); a fixed height */
  preview?: boolean;
  /** Edit profile: no date of birth yet – no age */
  hideAge?: boolean;
  /** Who looks (lib/privacy.ts canSee) */
  ctx: ViewContext;
}

/** Edit profile, opened on one section (?section=…) – the profile page itself edits nothing (CLAUDE.md "Profil neu geordnet"). */
const editHref = (section: ProfileSectionKey) => `/settings/profile?section=${section}`;

/**
 * A person's page (CLAUDE.md "Profil neu geordnet"): one centred column, at most 1100px, two columns from 744px – left the photo card (~40 %,
 * the Explore card's look, larger: radius 24, 4:5, the carousel's dots, a soft dark shade at its foot with the name large and "{country} ·
 * Hosts {n} Houses" in white – the age only with "Show my age"), right the rest: top right the actions, then (your own, incomplete) the slim
 * white line "Add {n} more to complete your profile ›", the bio, the vibe words grey in one line, the links as capsules, the numbers as a
 * white group and Your people as a white group of two rows. No pencils and nothing edited in place: Edit profile does it all.
 */
function ProfileBento({ user, isMe, previewing, view, viewerId, today, ctx, onOpenPhoto, preview = false }: BentoProps) {
  const tBack = useTranslations("common");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const photos = (!canSee(store, user, "photo", ctx) || (!preview && photoHiddenFor(store, user, viewerId)) ? [] : user.photos).slice(0, PHOTOS_SHOWN);
  const houses = preview ? [] : visibleHouses(view, user.id, today);
  // "Now in …": only from a House they're in right now – and only when this viewer may see that House; else their country.
  const current = currentHouseOf(store, user.id, today);
  const cityNow = current && (isMe || houses.some((s) => s.id === current.id) || view.upcoming.some((s) => s.id === current.id)) ? placeShortOf(current) : null;
  // Where they are: only for close ties, as the person allows (city · country · hidden); others see no place at all.
  const nowIn = canSee(store, user, "location", ctx) ? locationLabel(user, ctx, cityNow) : null;
  const [bioOpen, setBioOpen] = useState(false);
  // Your own profile: the pencil on a card opens that part's editor in a window (CLAUDE.md "Profil im Raster von Your houses").
  const [editing, setEditing] = useState<ProfileSectionKey | null>(null);
  const [sharing, setSharing] = useState(false);
  // CLAUDE.md "Profile neu angeordnet": the head in the dark band on top (the same as "For your next trip", full width), under it on the page
  // tone the bio, the living rows in 3 columns and "Looking for", then "Your people" (or "You & {Name}") as a sideways row. The page scrolls.
  const head = (
    <ProfileMainCard
            user={user}
            isMe={isMe}
            viewerId={viewerId}
            today={today}
            photo={photos[0]}
            nowIn={nowIn}
            ctx={ctx}
            preview={preview}
            onOpenPhoto={() => onOpenPhoto(0)}
            onOpenBio={() => setBioOpen(true)}
            onEdit={isMe && !preview ? setEditing : undefined}
      part="head"
      bare
      onShare={!preview && hostsPublicly(store, user.id) ? () => setSharing(true) : undefined}
      actions={
        !isMe && !preview && viewerId ? (
          <div className="flex items-center gap-2">
            <ProfileCardActions user={user} viewerId={viewerId} previewing={previewing} />
            {/* Save · Invite to a House · Report · Block. */}
            <ProfileActions user={user} isMe={false} previewing={previewing} viewerId={viewerId} today={today} />
          </div>
        ) : null
      }
    />
  );
  const body = (
    <ProfileMainCard
      user={user}
      isMe={isMe}
      viewerId={viewerId}
      today={today}
      photo={photos[0]}
      nowIn={nowIn}
      ctx={ctx}
      preview={preview}
      onOpenPhoto={() => onOpenPhoto(0)}
      onOpenBio={() => setBioOpen(true)}
      onEdit={isMe && !preview ? setEditing : undefined}
      part="body"
      rowCols={2}
      bare
    />
  );
  const since = consentsOf(user).findLast((c) => c.kind === "terms")?.at;
  const avatar = (
    <ProfileMainCard user={user} isMe={isMe} viewerId={viewerId} today={today} photo={photos[0]} nowIn={nowIn} ctx={ctx} preview={preview} onOpenPhoto={() => onOpenPhoto(0)} onOpenBio={() => setBioOpen(true)} part="avatar" bare />
  );
  return (
    // The page grid (CLAUDE.md "Seitenraster"). From 1100px the page is one screen: the capsule on top, the free space under it, and
    // "Your people" with its bottom edge 24px above the tab bar (CLAUDE.md "Profilkopf als Kapsel").
    <div
      data-profile-bento
      className={cn(
        "page-grid flex flex-col gap-(--section-gap)",
        preview ? "py-6" : "max-split:pb-16",
      )}
    >
      <h1 id="profile-name" className="sr-only">
        {publicName(user, viewerId)}
      </h1>
      {!preview && (
        <div className="md:hidden">
          <BackButton fallback="/" label={tBack("back")} />
        </div>
      )}
      {/* The head as a capsule (CLAUDE.md "Profilkopf als Kapsel"): flat graphite, left a semicircle (radius = half its height) with the
          avatar centred in it, from the page edge to the right window edge (square there – it runs out of the picture). Inside: left the
          name, "Now in", the links and the numbers; right, top-aligned with the name, the bio, the living rows and "Looking for". */}
      {/* From 1100px one screen (CLAUDE.md "Profile: Kopfleiste im Seitenton"): the capsule's top = the page margin from the window's top
          (the header bar wears the page tone, the logo is hidden here – it stands on the capsule's arc); capsule → "Your people" and the row →
          tab bar share the rest equally, at least 32px (two growing spacers – the first 12px larger, the tab bar floats 12px above --tabbar-safe). */}
      <div
        data-profile-page={preview ? undefined : ""}
        className={cn("flex flex-col gap-(--section-gap)", !preview && "pt-(--section-gap) split:min-h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))] split:gap-0 split:pt-[calc(var(--page-gutter)-var(--header-total))]")}
      >
      <section
        data-profile-capsule
        aria-label={tv("aboutTitle", { name: firstName(user) })}
        className={cn(
          // Avatar 280px + 2 × 24px = 328px high; the avatar's centre = the left semicircle's centre (24 + 140 = 328 / 2).
          "ground-dark relative flex flex-col gap-6 rounded-(--card-radius) p-6 md:min-h-[328px] md:pl-[calc(var(--cap-h,328px)/2-140px)] md:flex-row md:items-center md:gap-10 md:rounded-l-full",
          // Column B ends --page-gutter before the window edge.
          preview ? "md:rounded-r-(--card-radius)" : "md:rounded-r-none md:[margin-right:calc(-1*max(var(--page-gutter),(100vw-1600px)/2))] md:pr-(--page-gutter)",
        )}
      >
        {/* "simpulo. · member since {year}" along the capsule's upper left arc – between the avatar and the edge (only here). */}
        {!preview && <ArcLettering year={since ? new Date(since).getFullYear() : null} />}
        {avatar}
        {/* Two columns, 64px apart, no line: A (name … numbers) and B (bio, living rows, Looking for) – top edges and bottom edges level. */}
        <div className="grid min-w-0 flex-1 gap-8 md:self-stretch split:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] split:gap-x-16">
          {head}
          {body}
        </div>
      </section>
      {!preview && <div aria-hidden className="hidden split:block split:min-h-11 split:shrink-0 split:grow split:basis-3" />}
      {!preview && (isMe || canSee(store, user, "sharedPeople", ctx)) && <PeopleRow user={user} isMe={isMe} viewerId={viewerId} today={today} />}
      {!preview && <div aria-hidden className="hidden split:block split:min-h-8 split:shrink-0 split:grow split:basis-0" />}
      </div>
      {/* The header bar's middle stays empty on Profile (CLAUDE.md "Profile: Kopfleiste leer"). Your own: Edit · Settings in the glass capsule
          beside the tab bar from 744px; phones keep them under the cards. */}
      {!preview && isMe && <ProfileActions user={user} isMe previewing={previewing} viewerId={viewerId} today={today} className="mt-4 justify-center md:hidden" />}
      {isMe && !preview && <EditSectionSheet me={user} section={editing} onClose={() => setEditing(null)} />}
      {/* "Share profile" – the share symbol beside the name (a public host page only). */}
      {!preview && hostsPublicly(store, user.id) && <ShareSheet target={{ kind: "profile", user }} open={sharing} onClose={() => setSharing(false)} />}
      <Sheet open={bioOpen} onClose={() => setBioOpen(false)} title={tv("aboutTitle", { name: firstName(user) })}>
        <p className="whitespace-pre-line text-body-lg text-ink">{user.bio}</p>
      </Sheet>
    </div>
  );
}

/**
 * Someone else's profile, in the main card: "Message" (the crew chat of the latest House you both were in – there are no free direct chats)
 * and "Plan a House together" (Open a House with them picked, their "In for" place and month when they share one).
 */
function ProfileCardActions({ user, viewerId, previewing }: { user: User; viewerId: string; previewing: boolean }) {
  const tv = useTranslations("profile.view");
  const store = useStore();
  const router = useRouter();
  // Message: the crew chat of the latest House you both were in; else a direct chat (Lived with, Friends straight away; anyone else a request).
  const shared = store.stays
    .filter((stay) => (stay.hostId === viewerId || isCrewMember(store, stay, viewerId)) && (stay.hostId === user.id || isCrewMember(store, stay, user.id)))
    .toSorted((a, b) => b.startDate.localeCompare(a.startDate))[0];
  if (previewing) return null;
  const message = () => {
    if (shared) return router.push(`/messages/${crewThreadId(shared.id)}`);
    const id = store.openPersonThread(user.id);
    if (id) router.push(`/messages?id=${id}`);
  };
  // "Plan a House together" – the same as in the chat's "+": the direct chat opens with the card's form (CLAUDE.md "Direktnachrichten").
  const plan = () => {
    const id = store.openPersonThread(user.id);
    if (!id) return;
    try {
      sessionStorage.setItem(`simpulo:plan:${id}`, "1");
    } catch {
      // the form simply doesn't open by itself
    }
    router.push(`/messages?id=${id}`);
  };
  return (
    <div data-profile-card-actions className="flex flex-wrap gap-2">
      <button type="button" onClick={message} className={buttonStyles("secondary", "sm")}>
        {tv("message")}
      </button>
      <button type="button" onClick={plan} className={buttonStyles("primary", "sm")}>
        {tv("planTogether")}
      </button>
    </div>
  );
}

/** At most this many photos on the card. */
const PHOTOS_SHOWN = 1;

/** The round buttons beside "Edit profile" / "Message": the same height (40px), filled with the raised surface. */
const ROUND_PAGE = "inline-flex size-10 items-center justify-center rounded-full bg-surface text-ink transition-colors duration-150 hover:bg-surface/70";
const PILL_PAGE = "inline-flex h-10 items-center rounded-full bg-surface px-5 text-body font-semibold text-ink transition-colors duration-150 hover:bg-surface/70";
/** The same in the header bar: 36px (--header-pill-h), filled with the raised surface. */
// In the bar --surface means the dark grounds' cream 6 % (the header scope): the raised surface of the page instead (white / #1C1C1E).
const ROUND_BAR = "inline-flex size-8 items-center justify-center rounded-full bg-(--glass-float-solid) text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80 [&_svg]:size-4";
const PILL_BAR = "inline-flex h-8 items-center rounded-full bg-(--glass-float-solid) px-3.5 text-nav font-medium text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80";


/**
 * Top right of the right column. Your own: the capsule "Edit profile", "···" (Preview as others see it · Share profile – a host page only)
 * and the gear to /settings – all filled, one height. Someone else's: the capsule "Message" (the crew chat of your most recent shared House –
 * no free direct chats, DIRECT_MESSAGE_POLICY) and "···" (Save · Share (hosts) · Invite to a House (your people, a House with room) · Report ·
 * Block).
 */
function ProfileActions({ user, isMe, previewing, viewerId, today, className, bar = false }: { user: User; isMe: boolean; previewing: boolean; viewerId: string | null; today: string; /** "Center": the row centred under the photo */ className?: string; /** In the header bar: 36px, like the bar's capsules */ bar?: boolean }) {
  const PILL = bar ? PILL_BAR : PILL_PAGE;
  const ROUND = bar ? ROUND_BAR : ROUND_PAGE;
  const t = useTranslations("profile");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const guard = usePreviewGuard();
  const showToast = useToast();
  const [sharing, setSharing] = useState(false);
  const invite = useInviteToHouse(user, viewerId, previewing, today);
  const hosts = hostsPublicly(store, user.id);
  const openSections = isMe ? PROFILE_SECTIONS.filter((sec) => sec.progress !== false && !sectionDone(sec.key, user, today)) : [];
  if (isMe) {
    // Phones only (from 744px the glass capsule beside the tab bar – PageActionCapsule): "Edit profile" and the gear. Help and the legal pages
    // live in Settings › About; "Preview as others see it" is gone (CLAUDE.md "Profile: Kopfleiste leer").
    return (
      <div className={cn("flex items-center gap-2", className ?? "justify-end")}>
        {/* Not complete yet: a small dot in the accent colour at the capsule's top right; the tooltip says how much is left. */}
        <Link
          href={openSections[0] ? editHref(openSections[0].key) : "/settings/profile"}
          className={cn(PILL, "relative")}
          data-tooltip-info={openSections.length > 0 ? tv("completeMore", { count: openSections.length }) : undefined}
        >
          {t("editProfile")}
          {openSections.length > 0 && <span data-incomplete-dot className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-(--brand-action) ring-2 ring-(--bg)" />}
        </Link>
        <Link href="/settings" aria-label={tv("settingsLink")} className={ROUND}>
          <SettingsIcon className="size-5" aria-hidden strokeWidth={1.75} />
        </Link>
      </div>
    );
  }
  const saved = viewerId ? (settingsOf(store.users.find((u) => u.id === viewerId)).savedPeopleIds ?? []).includes(user.id) : false;
  const toggleSave = () =>
    guard(() => {
      store.toggleSavedPerson(user.id);
      showToast(saved ? tv("unsavedToast", { name: firstName(user) }) : tv("savedToast", { name: firstName(user) }));
    });
  const extra: MoreMenuItem[] = [
    ...(viewerId ? [{ label: saved ? tv("unsave") : tv("save"), onSelect: toggleSave }] : []),
    ...(hosts ? [{ label: t("share"), onSelect: () => setSharing(true) }] : []),
    ...(invite.item ? [invite.item] : []),
  ];
  return (
    <div className={cn("flex items-center gap-2", className ?? "justify-end")}>
      {previewing ? (
        <button type="button" onClick={() => guard(() => undefined)} aria-label={tv("options")} className={ROUND}>
          <MoreHorizontal className="size-5" aria-hidden />
        </button>
      ) : (
        <SafetyMenu target={{ kind: "user", id: user.id }} user={user} extraItems={extra} buttonClassName={ROUND} />
      )}
      {invite.sheet}
      {hosts && <ShareSheet target={{ kind: "profile", user }} open={sharing} onClose={() => setSharing(false)} />}
    </div>
  );
}


/** Someone else's profile, one of your people with a House of yours that has room: "Invite to a House" as an entry of "···", and its sheet. */
function useInviteToHouse(user: User, viewerId: string | null, previewing: boolean, today: string): { item: MoreMenuItem | null; sheet: ReactNode } {
  const tv = useTranslations("profile.view");
  const store = useStore();
  const guard = usePreviewGuard();
  const [inviting, setInviting] = useState(false);
  const yours = viewerId ? yourPeople(store, viewerId).some((p) => p.user.id === user.id) : false;
  const mineOpen =
    yours && viewerId && !previewing
      ? store.stays
          .filter((s) => canInvite(store, s, viewerId, today) && !store.joinRequests.some((r) => r.stayId === s.id && r.userId === user.id && ["invited", "pending", "accepted", "waitlisted", "waitlist_requested"].includes(r.status)))
          .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
      : [];
  if (mineOpen.length === 0) return { item: null, sheet: null };
  return {
    item: { label: tv("inviteToHouse"), onSelect: () => guard(() => setInviting(true)) },
    sheet: <InviteSheet houses={mineOpen} open={inviting} onClose={() => setInviting(false)} preselect={[user.id]} />,
  };
}

/**
 * The Houses on the stage's right column, by date: the hosted ones this viewer may see (lib/privacy.ts visibleHostedHouses – the same count
 * as "Hosts {n} Houses") and the ones they're going to that this viewer may see (lib/profilePrivacy.ts).
 */
function visibleHouses(view: ProfileVisibility, userId: string, today: string): Stay[] {
  return [...new Set([...visibleHostedHouses(view, userId, today), ...view.upcoming.filter((s) => s.endDate >= today)])].toSorted((a, b) => a.startDate.localeCompare(b.startDate));
}











/** A private profile: "This profile is private" – signed in with the first name, logged out not even that. Nothing else. */
function PrivateProfile({ user, showName = true }: { user: User; showName?: boolean }) {
  const t = useTranslations("profile.view");
  return (
    <Container page className="flex min-h-[calc(100dvh-var(--header-total)-var(--space-section))] flex-col items-center justify-center pb-(--space-section) text-center">
      <span aria-hidden className="flex size-24 items-center justify-center rounded-full bg-ink/6 text-muted">
        <Lock className="size-7" />
      </span>
      <h1 className="mt-6 text-h1 text-ink">{showName ? publicName(user, null) : t("privateTitle")}</h1>
      <p className="mt-2 text-body-lg text-muted">{t("private")}</p>
    </Container>
  );
}

/* ───────────────────────── Edit profile's preview ───────────────────────── */

/**
 * The public profile's bento, as others (logged out) see it, for Edit profile's live preview: no actions, quiet placeholders for what's empty,
 * every part marked `data-preview-part` (photos, basics, vibe, about, links, verify) so the open section can be ringed; a fixed height of
 * 640px. Not clickable – the caller makes it inert.
 */
export function ProfilePreviewBody({ user, hideAge }: { user: User; hideAge: boolean }) {
  const store = useStore();
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const view = profileViewFor(store, user, null, today);
  // As a housemate sees it (CLAUDE.md "Sichtbarkeit aller Profil-Angaben"): the whole profile, without what's only for yourself.
  return <ProfileBento user={user} isMe={false} previewing view={view} viewerId={null} today={today} ctx="sameHouseCrew" onOpenPhoto={() => undefined} preview hideAge={hideAge} />;
}

/**
 * The lettering on the capsule's upper left arc (CLAUDE.md "Profilkopf als Kapsel"): "simpulo" + the orange dot + " · member since {year}",
 * 12px, letter-spaced, light secondary – an SVG textPath on a circle with the semicircle's centre (164, 164), between avatar (r 140) and edge
 * (r 164). From 744px only (the phone card has no semicircle).
 */
function ArcLettering({ year }: { year: number | null }) {
  const t = useTranslations("profile.grid");
  const ref = useRef<SVGSVGElement>(null);
  // The capsule's real height (taller content makes it taller): it sets --cap-h, the capsule's left padding follows, so the avatar's
  // centre stays the semicircle's centre (left padding = height / 2 − 140).
  const [h, setH] = useState(328);
  useEffect(() => {
    const cap = ref.current?.parentElement;
    if (!cap) return;
    const ro = new ResizeObserver(() => {
      const next = Math.round(cap.getBoundingClientRect().height);
      cap.style.setProperty("--cap-h", `${next}px`);
      setH(next);
    });
    ro.observe(cap);
    return () => ro.disconnect();
  }, []);
  const c = h / 2;
  // In the middle of the ring between avatar (r 140) and edge (r h/2), a little inward – the letters stand outward of the baseline.
  const r = (140 + c) / 2 - 4;
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(c - r * Math.cos(a)).toFixed(1)} ${(c - r * Math.sin(a)).toFixed(1)}`;
  };
  return (
    <svg ref={ref} aria-hidden viewBox={`0 0 ${h} ${h}`} style={{ width: h, height: h }} className="pointer-events-none absolute left-0 top-0 hidden md:block">
      <defs>
        <path id="profile-arc" d={`M ${at(-28)} A ${r} ${r} 0 0 1 ${at(112)}`} fill="none" />
      </defs>
      <text className="fill-(--text-muted) text-eyebrow">
        <textPath href="#profile-arc">
          simpulo<tspan className="fill-(--signal)">.</tspan>
          {year ? ` · ${t("memberSinceYear", { year })}` : ""}
        </textPath>
      </text>
    </svg>
  );
}
