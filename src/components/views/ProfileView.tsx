"use client";

import { buttonStyles } from "@/components/ui/ActionButton";
import { HousesRow, ProfileMainCard } from "@/components/profile/ProfileCards";
import { ProfileSocials } from "@/components/profile/ProfileSocials";
import { SpotlightRow } from "@/components/people/Suggestions";
import { PeopleContent } from "@/components/views/YourPeople";
import { CapsuleEditor, EditProgress } from "@/components/profile/ProfileEditor";
import { setProfileEditing, useProfileEditing, useProfileJustSaved } from "@/lib/profileEdit";
import { canSee, hostsPublicly, locationLabel, photoHiddenFor, userByProfileId, viewAsContext, viewContextOf, visibleHostedHouses, type ViewContext } from "@/lib/privacy";
import { useDevSetting } from "@/lib/devSettings";
import { currentHouseOf } from "@/lib/metrics/profile";
import { placeShortOf } from "@/lib/shortName";
import { BackButton } from "@/components/ui/BackButton";
import { publicName } from "@/config/privacy";
import { Check, Settings as SettingsIcon, Eye, Lock, MoreHorizontal, Pencil, SearchX, UserX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { use, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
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
import { canInvite } from "@/lib/invites";
import { profileViewFor, type ProfileView as ProfileVisibility } from "@/lib/profilePrivacy";
import { getCurrentUser, isBlocked, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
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
  // Your own profile: edit mode in place (CLAUDE.md "Profil final") – /profile?edit=1, switched by the capsule "Edit" / "Done".
  const editMode = useProfileEditing();
  const editing = isMe && !preview && editMode;
  useEffect(() => {
    if (!isMe || preview) return;
    if (new URLSearchParams(window.location.search).get("edit") === "1") setProfileEditing(true);
    return () => setProfileEditing(false);
  }, [isMe, preview]);
  const startEditing = () => setProfileEditing(true);
  // CLAUDE.md "Profil ohne Header": from 744px no page header on a profile (own and someone else's) – html[data-app-layout] (globals.css).
  useEffect(() => {
    if (preview) return;
    const root = document.documentElement;
    root.dataset.appLayout = "profile";
    return () => {
      if (root.dataset.appLayout === "profile") delete root.dataset.appLayout;
    };
  }, [preview]);
  const justSaved = useProfileJustSaved();
  const tInline = useTranslations("profile.inline");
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
            onEdit={isMe && !preview ? startEditing : undefined}
      part="head"
      split
      bare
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
      onEdit={isMe && !preview ? startEditing : undefined}
      part="body"
      split
      rowCols={2}
      bare
    />
  );
  const avatar = (
    <ProfileMainCard user={user} isMe={isMe} viewerId={viewerId} today={today} photo={photos[0]} nowIn={nowIn} ctx={ctx} preview={preview} onOpenPhoto={() => onOpenPhoto(0)} onOpenBio={() => setBioOpen(true)} part="avatar" split bare />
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
      {/* CLAUDE.md "Profile ohne vertikales Scrollen": between --page-gutter, 32px under the header bar – left the avatar 120px and beside it
          (24px) name ✓ ⇪, the bio, the links (someone else's: Message · Plan a House together · "···", "✦ You're both …"); right (about 40 %,
          top-aligned with the avatar) the white box "Good to know". Under it over the full width Your people (own) or their Houses. From
          1100px one screen from 800px of height: the row's foot 24px over the tab bar. */}
      {/* CLAUDE.md "Profil final": the page scrolls (the no-scroll rule is lifted) – the head, then Your people (own) or their Houses. */}
      <div data-profile-page={preview ? undefined : ""} data-editing={editing || undefined} className={cn("flex flex-col gap-(--section-gap)", !preview && "pt-8 md:pt-12")}>
        {editing && <EditProgress me={user} />}
        {/* CLAUDE.md "Eigenes Profil als scrollbare Seite": the head as ONE card over the content's full width – left the avatar 120px, name ✓
            and the About line, right in the same card "Good to know"; the links under it; own: Spotlight and Your people, others: Houses. */}
        {/* CLAUDE.md "Profilkopf als dunkle Kapsel": the head as a dark capsule (the graphite of Your houses' dark band) over the content's
            width, about 240px high, its radius half the height; the avatar (height − 2 × padding) sits exactly in the left rounding. Beside
            it name ✓ and About (3 lines), the right half "Good to know" without a heading; the right padding keeps the rounding off the
            text. Own: a pencil top right – it switches the capsule into editing ("Done", autosave with "Saved ✓"). Phones: a rounded card. */}
        <section
          data-profile-capsule
          aria-label={tv("aboutTitle", { name: firstName(user) })}
          className={cn(
            "ground-dark relative text-ink",
            editing
              ? // Editing (CLAUDE.md "Profilkopf – Stift auf der Kante"): a card, radius 32, the full width – everything without scrolling.
                "rounded-[32px] p-6 md:p-8"
              : // The capsule: as wide as its content (at most the content's width), the radius half its height; the right padding just
                // keeps the rounding off the text.
                "grid gap-6 rounded-(--card-radius) p-6 md:min-h-60 md:w-fit md:max-w-full md:self-center md:grid-cols-[192px_minmax(0,max-content)] md:items-start md:gap-x-10 md:rounded-[120px] md:pr-12 split:grid-cols-[192px_minmax(0,max-content)_minmax(0,max-content)]",
          )}
        >
          {editing ? (
            <CapsuleEditor me={user} />
          ) : (
            <>
              <div className="self-start">{avatar}</div>
              <div className="min-w-0 md:max-w-[440px]">{head}</div>
              <div className="min-w-0 md:col-start-2 md:max-w-[460px] split:col-start-3 split:row-start-1">{body}</div>
            </>
          )}
          {/* The pencil on the capsule's top edge (its centre on the edge), right just before the rounding starts: a light round button 44px
              with a shadow; editing it becomes the ✓ (Done) in the same place, "Saved" beside it for a moment. */}
          {isMe && !preview && (
            <div className="absolute right-6 top-0 flex -translate-y-1/2 items-center gap-2 md:right-[120px]">
              {editing && justSaved && (
                <span role="status" className="rounded-full bg-(--stage-bg) px-2.5 py-1 text-small text-muted">
                  {tInline("savedShort")}
                </span>
              )}
              <button
                type="button"
                onClick={editing ? () => setProfileEditing(false) : startEditing}
                aria-label={editing ? tInline("done") : tInline("editProfile")}
                data-profile-pencil
                className="grid size-11 place-items-center rounded-full bg-plate text-(--stage-bg) shadow-(--shadow-md) transition-[transform,box-shadow] duration-150 ease-out hover:scale-[1.08] hover:shadow-(--shadow-float) motion-reduce:transition-none motion-reduce:hover:scale-100"
              >
                {editing ? <Check aria-hidden className="size-5" strokeWidth={2.5} /> : <Pencil aria-hidden className="size-[18px]" />}
              </button>
            </div>
          )}
        </section>
        {!preview && <ProfileSocials user={user} isMe={isMe} editing={editing} />}
        {!preview &&
          (isMe ? (
            today && (
              <>
                <SpotlightRow me={user.id} today={today} />
                <PeopleContent />
              </>
            )
          ) : (
            canSee(store, user, "numbers", ctx) && <HousesRow user={user} today={today} />
          ))}
      </div>
      {/* The header bar's middle stays empty on Profile (CLAUDE.md "Profile: Kopfleiste leer"). Your own: Edit · Settings in the glass capsule
          beside the tab bar from 744px; phones keep them under the cards. */}
      {!preview && isMe && <ProfileActions user={user} isMe previewing={previewing} viewerId={viewerId} today={today} className="mt-4 justify-center md:hidden" />}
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
/** The same in the header bar: 36px (--header-pill-h), filled with the raised surface. */
// In the bar --surface means the dark grounds' cream 6 % (the header scope): the raised surface of the page instead (white / #1C1C1E).
const ROUND_BAR = "inline-flex size-8 items-center justify-center rounded-full bg-(--glass-float-solid) text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80 [&_svg]:size-4";


/**
 * Top right of the right column. Your own: the capsule "Edit profile", "···" (Preview as others see it · Share profile – a host page only)
 * and the gear to /settings – all filled, one height. Someone else's: the capsule "Message" (the crew chat of your most recent shared House –
 * no free direct chats, DIRECT_MESSAGE_POLICY) and "···" (Save · Share (hosts) · Invite to a House (your people, a House with room) · Report ·
 * Block).
 */
function ProfileActions({ user, isMe, previewing, viewerId, today, className, bar = false }: { user: User; isMe: boolean; previewing: boolean; viewerId: string | null; today: string; /** "Center": the row centred under the photo */ className?: string; /** In the header bar: 36px, like the bar's capsules */ bar?: boolean }) {
  const ROUND = bar ? ROUND_BAR : ROUND_PAGE;
  const t = useTranslations("profile");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const guard = usePreviewGuard();
  const showToast = useToast();
  const [sharing, setSharing] = useState(false);
  const invite = useInviteToHouse(user, viewerId, previewing, today);
  const hosts = hostsPublicly(store, user.id);
  if (isMe) {
    // Phones only (from 744px the glass capsule beside the tab bar – PageActionCapsule): the gear. Editing is the pencil in the capsule.
    return (
      <div className={cn("flex items-center gap-2", className ?? "justify-end")}>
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

