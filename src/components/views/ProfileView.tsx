"use client";

import { AboutCard, EditPencil, HousesCard, ProfileSmallCards, YouAndCard } from "@/components/profile/ProfileCards";
import { EditSectionSheet } from "@/components/views/EditProfile";
import { getProfileVisibility, hostsPublicly, photoHiddenFor, userByProfileId, visibleHostedHouses } from "@/lib/privacy";
import { currentHouseOf } from "@/lib/metrics/profile";
import { placeShortOf } from "@/lib/shortName";
import { BackButton } from "@/components/ui/BackButton";
import { publicName } from "@/config/privacy";
import { Settings as SettingsIcon, Eye, Lock, MoreHorizontal, SearchX, UserX, Users } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { use, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { useInForLine } from "@/components/InFor";
import { HeroPhotos } from "@/components/HeroBand";
import { CardTab } from "@/components/ui/CardTab";
import { ConfirmLine } from "@/components/people/ConfirmLivedWith";
import { CardArrow, CardIcon } from "@/components/ui/CardIcon";
import { useRouter } from "next/navigation";
import { useNotchClip } from "@/components/ui/notch";
import { crewThreadId } from "@/lib/links";
import { InviteSheet } from "@/components/InviteSheet";
import { Container } from "@/components/layout/Container";
import { PreviewProvider, usePreviewGuard } from "@/components/PreviewMode";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { ShareSheet } from "@/components/share/ShareSheet";
import { SocialLinks } from "@/components/SocialLinks";
import { createPortal } from "react-dom";
import { usePageSlot } from "@/lib/headerSlot";
import { PhotoLightbox } from "@/components/stay/PhotoLightbox";
import { Button } from "@/components/ui/ActionButton";
import { grouped, MoreMenu, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { openGetHelp } from "@/lib/support/feedback";
import { EmptyState } from "@/components/ui/EmptyState";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { MoreList } from "@/components/views/MoreList";
import { PROFILE_SECTIONS, sectionDone, type ProfileSectionKey } from "@/config/profile-sections";
import { useFormat } from "@/i18n/format";
import { visibleInForOf } from "@/lib/inFor";
import { canInvite } from "@/lib/invites";
import { profileViewFor, type ProfileView as ProfileVisibility } from "@/lib/profilePrivacy";
import { getCurrentUser, isBlocked, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { friendsOf, livedTogether, livedWithPeople, yourPeople } from "@/lib/yourPeople";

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
  const { photos } = user;
  // How much of the profile this viewer gets (lib/privacy.ts): private – nothing (logged out not even the first name); basic – first name,
  // photo, interests; host and full – the profile (lists of people only as numbers for anyone but the owner).
  const visibility = isMe ? "full" : getProfileVisibility(store, user, viewerId);
  if (visibility === "private") return <PrivateProfile user={user} showName={viewerId !== null} />;
  if (visibility === "basic") return <BasicProfile user={user} view={view} />;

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
      <ProfileBento user={user} isMe={isMe} previewing={previewing} view={view} viewerId={viewerId} today={today} onOpenPhoto={(index) => photos.length > 0 && setPhotoIndex(index)} />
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
function ProfileBento({ user, isMe, previewing, view, viewerId, today, onOpenPhoto, preview = false }: BentoProps) {
  const tBack = useTranslations("common");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const photos = (!preview && photoHiddenFor(store, user, viewerId) ? [] : user.photos).slice(0, PHOTOS_SHOWN);
  const houses = preview ? [] : visibleHouses(view, user.id, today);
  // "Now in …": only from a House they're in right now – and only when this viewer may see that House; else their country.
  const current = currentHouseOf(store, user.id, today);
  const nowIn = current && (isMe || houses.some((s) => s.id === current.id) || view.upcoming.some((s) => s.id === current.id)) ? placeShortOf(current) : null;
  const [bioOpen, setBioOpen] = useState(false);
  // Your own profile: the pencil on a card opens that part's editor in a window (CLAUDE.md "Profil im Raster von Your houses").
  const [editing, setEditing] = useState<ProfileSectionKey | null>(null);
  const tGrid = useTranslations("profile.grid");
  const photoFrameRef = useRef<HTMLElement>(null);
  const photoClipRef = useRef<HTMLDivElement>(null);
  useNotchClip(photoFrameRef, photoClipRef, user.id);
  // The first screen (CLAUDE.md "Profil – final"): the top row and the numbers fit between the bar and the tab bar – no scrolling on desktop
  // (the row keeps a minimum; only very small windows scroll).
  const screen = "split:h-[calc(100dvh-var(--header-h)-var(--band-h)-var(--section-gap)-var(--tabbar-safe))]";
  return (
    // The page grid (CLAUDE.md "Seitenraster"): the full width between --page-gutter, the same top as Your houses; no room under the first screen.
    <div data-profile-bento className={cn("page-grid", preview ? "py-6" : "pt-(--section-gap) max-split:pb-16")}>
      <div className="mb-4 md:hidden">
        <BackButton fallback="/" label={tBack("back")} />
      </div>
      <div data-first-screen className={cn("flex flex-col gap-6 md:gap-(--card-gap)", !preview && cn(screen, "split:min-h-fit split:pb-(--card-gap)"))}>
        {/* One layout (CLAUDE.md "Profil – final"), a 3-column grid: About (1) · the photo card upright (2) · Your people (3), all as high as the
            row; the actions in the bar's middle; phones and tablets one column, the photo first. */}
        {/* The row's height comes from the screen, never from the cards' content (one row of minmax(0, 1fr)): a card that's too full drops lines
            (About: Hosts, then Speaks) instead of making the page scroll. */}
        {/* Your houses' grid (CLAUDE.md "Profil im Raster von Your houses"): the photo card (1) · About (2) · Your people or "You & {Name}"
            (3) · Houses (4), all as high as the row; under them four small cards. No scrolling on desktop (the row takes what's left). */}
        <div className={cn("grid gap-6 md:grid-cols-2 md:gap-(--card-gap) split:grid-cols-4 split:grid-rows-1 split:items-stretch", preview ? "split:h-[560px]" : "split:min-h-80 split:flex-1")}>
          <div className="group relative flex min-h-0 flex-col gap-(--card-gap)">
            {/* The photo card: Up next's card – the notch with the face and the first name, the photos swipeable with dots; at the foot
                "Now in {place}" and the links as capsules (the mark in its colour + the handle, three at most, the rest "+n"). */}
            <section ref={photoFrameRef} data-notch="pending" aria-labelledby="profile-name" data-preview-part="photos" className="relative aspect-[4/5] w-full md:aspect-auto md:min-h-[420px] split:min-h-0 split:flex-1">
              <h1 id="profile-name" className="sr-only">
                {publicName(user, viewerId)}
              </h1>
              <div ref={photoClipRef} data-notch-clip className="relative h-full w-full overflow-hidden rounded-(--card-radius) rounded-tl-none bg-surface-2">
                <HeroPhotos photos={photos} onOpen={preview ? undefined : onOpenPhoto} />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-linear-to-t from-shade/75 via-shade/35 to-transparent px-5 pb-10 pt-20">
                  <p data-preview-part="basics" className="truncate text-body text-on-image/90">
                    {nowIn ? tv("nowInHouse", { place: nowIn }) : user.country}
                  </p>
                  {(user.socials?.length ?? 0) > 0 && (
                    <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                      <SocialLinks user={user} variant="full" tone="image" max={3} />
                      {(user.socials?.length ?? 0) > 3 && <span className="text-small font-semibold text-on-image/85">+{(user.socials?.length ?? 0) - 3}</span>}
                    </div>
                  )}
                </div>
              </div>
              <CardTab host={user} className="max-w-[calc(100%-64px)]" />
              {isMe && !preview && <EditPencil onEdit={() => setEditing("photos")} label={tGrid("editPhotos")} />}
            </section>
            {/* Below 1100px the bar has no middle: the actions under the photo, centred. */}
            {!preview && <ProfileActions user={user} isMe={isMe} previewing={previewing} viewerId={viewerId} today={today} className="justify-center split:hidden" />}
          </div>
          <AboutCard user={user} isMe={isMe} viewerId={viewerId} today={today} onEdit={isMe && !preview ? setEditing : undefined} onOpenBio={() => setBioOpen(true)} />
          <div className="flex min-h-0 flex-col">
            {preview ? null : isMe ? <PeopleCard user={user} today={today} /> : <YouAndCard user={user} viewerId={viewerId} today={today} />}
          </div>
          <div className="flex min-h-0 flex-col">{!preview && <HousesCard user={user} isMe={isMe} view={view} today={today} />}</div>
        </div>
        {!preview && <ProfileSmallCards user={user} isMe={isMe} today={today} onEdit={isMe ? setEditing : undefined} />}
      </div>
      {!preview && <ProfileBarActions user={user} isMe={isMe} previewing={previewing} viewerId={viewerId} today={today} />}
      {isMe && !preview && <EditSectionSheet me={user} section={editing} onClose={() => setEditing(null)} />}
      <Sheet open={bioOpen} onClose={() => setBioOpen(false)} title={tv("aboutTitle", { name: firstName(user) })}>
        <p className="whitespace-pre-line text-body-lg text-ink">{user.bio}</p>
      </Sheet>
    </div>
  );
}

/** At most this many photos on the card. */
const PHOTOS_SHOWN = 4;

/** The round buttons beside "Edit profile" / "Message": the same height (40px), filled with the raised surface. */
const ROUND_PAGE = "inline-flex size-10 items-center justify-center rounded-full bg-surface text-ink transition-colors duration-150 hover:bg-surface/70";
const PILL_PAGE = "inline-flex h-10 items-center rounded-full bg-surface px-5 text-body font-semibold text-ink transition-colors duration-150 hover:bg-surface/70";
/** The same in the header bar: 36px (--header-pill-h), filled with the raised surface. */
// In the bar --surface means the dark grounds' cream 6 % (the header scope): the raised surface of the page instead (white / #1C1C1E).
const ROUND_BAR = "inline-flex size-8 items-center justify-center rounded-full bg-(--glass-float-solid) text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80 [&_svg]:size-4";
const PILL_BAR = "inline-flex h-8 items-center rounded-full bg-(--glass-float-solid) px-3.5 text-nav font-medium text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80";

/**
 * The profile's actions in the bar's MIDDLE (CLAUDE.md "Profil – final"), where Explore has its views – your own: "Edit profile" (with its dot),
 * "···", the gear; someone else's: "Message" and "···". 32px, filled one step above the page (white / #1C1C1E), 14px. From 1100px (the bar's
 * middle), portalled into its page slot; "Open a House" stays alone on the right.
 */
function ProfileBarActions(props: { user: User; isMe: boolean; previewing: boolean; viewerId: string | null; today: string }) {
  const slot = usePageSlot();
  return slot ? createPortal(<ProfileActions {...props} bar className="justify-center" />, slot) : null;
}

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
  const tFooter = useTranslations("footer");
  const tSettings = useTranslations("settings.ui");
  const [sharing, setSharing] = useState(false);
  const invite = useInviteToHouse(user, viewerId, previewing, today);
  const hosts = hostsPublicly(store, user.id);
  const openSections = isMe ? PROFILE_SECTIONS.filter((sec) => sec.progress !== false && !sectionDone(sec.key, user, today)) : [];
  if (isMe) {
    // Signed in there's no footer (CLAUDE.md "Öffentliche House-Seite im Karten-Stil"): help and the legal pages in a group of their own.
    const items: MoreMenuItem[] = grouped(
      [{ label: tv("previewAsOthers"), href: "/profile?preview=1" }, ...(hosts ? [{ label: tv("shareProfile"), onSelect: () => setSharing(true) }] : [])],
      [
        { label: tSettings("general.help"), onSelect: () => openGetHelp() },
        { label: tFooter("links.reportContent"), href: "/report-content" },
        { label: tFooter("links.impressum"), href: "/impressum" },
        { label: tFooter("links.privacy"), href: "/privacy" },
        { label: tFooter("links.terms"), href: "/terms" },
        { label: tFooter("links.cookies"), href: "/cookies" },
      ],
    );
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
        <MoreMenu items={items} label={tv("options")} buttonClassName={ROUND} />
        <Link href="/settings" aria-label={tv("settingsLink")} className={ROUND}>
          <SettingsIcon className="size-5" aria-hidden strokeWidth={1.75} />
        </Link>
        {hosts && <ShareSheet target={{ kind: "profile", user }} open={sharing} onClose={() => setSharing(false)} />}
      </div>
    );
  }
  const saved = viewerId ? (settingsOf(store.users.find((u) => u.id === viewerId)).savedPeopleIds ?? []).includes(user.id) : false;
  const toggleSave = () =>
    guard(() => {
      store.toggleSavedPerson(user.id);
      showToast(saved ? tv("unsavedToast", { name: firstName(user) }) : tv("savedToast", { name: firstName(user) }));
    });
  // The crew chat of the most recent House you both were in.
  const shared = viewerId
    ? store.stays
        .filter((stay) => (stay.hostId === viewerId || isCrewMember(store, stay, viewerId)) && (stay.hostId === user.id || isCrewMember(store, stay, user.id)))
        .toSorted((a, b) => b.startDate.localeCompare(a.startDate))[0]
    : undefined;
  const extra: MoreMenuItem[] = [
    ...(viewerId ? [{ label: saved ? tv("unsave") : tv("save"), onSelect: toggleSave }] : []),
    ...(hosts ? [{ label: t("share"), onSelect: () => setSharing(true) }] : []),
    ...(invite.item ? [invite.item] : []),
  ];
  return (
    <div className={cn("flex items-center gap-2", className ?? "justify-end")}>
      {shared && !previewing && (
        <Link href={`/messages/${crewThreadId(shared.id)}`} className={PILL}>
          {tv("message")}
        </Link>
      )}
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

/** Faces on the Your people card. */
const PEOPLE_FACES = 6;
/** Lines of people on the Your people card. */
const PEOPLE_LINES = 4;

const CARD = "rounded-(--card-radius) bg-surface p-6";



/**
 * Your people, right (CLAUDE.md "Profil – final"): the whole card leads to /people (↗, the press); on top the faces and "{n} people · {m}
 * friends", the confirmation line with its own "Confirm" (it doesn't follow the card), up to 4 people – the face 28px, the name left, their
 * place right in grey ("Tbilisi", a plan "→ Barcelona · Jun"). No "See all", no Nearby here (its data stays).
 */
function PeopleCard({ user, today }: { user: User; today: string }) {
  const tv = useTranslations("profile.view");
  const store = useStore();
  const router = useRouter();
  const line = useInForLine();
  const people = [...new Map([...livedWithPeople(store, user.id), ...friendsOf(store, user.id)].map((u) => [u.id, u])).values()];
  const friends = friendsOf(store, user.id).length;
  const rows = people
    .flatMap((person) => {
      const current = currentHouseOf(store, person.id, today);
      if (current) return [{ person, place: placeShortOf(current) }];
      const wish = visibleInForOf(store.inFor, person.id, today, { isMe: false, together: livedTogether(store, user.id, person.id) })[0];
      return wish ? [{ person, place: `→ ${line(wish)}` }] : [];
    })
    .slice(0, PEOPLE_LINES);
  const go = () => router.push("/people");
  return (
    <section
      role="link"
      tabIndex={0}
      aria-labelledby="profile-people"
      data-people-compact
      onClick={go}
      onKeyDown={(e) => e.key === "Enter" && go()}
      className={cn(CARD, "card-link flex h-full min-h-0 cursor-pointer flex-col gap-4 overflow-hidden")}
    >
      <CardArrow />
      <h2 id="profile-people" className="flex items-center gap-2.5 pr-5 text-body font-semibold text-ink">
        <CardIcon icon={Users} tone="pink" />
        {tv("yourPeople")}
      </h2>
      <span className="flex items-center gap-3">
        {people.length > 0 && (
          <span className="flex shrink-0 -space-x-2">
            {people.slice(0, PEOPLE_FACES).map((person) => (
              <PersonPhoto key={person.id} src={person.photos[0]} alt="" size={28} className="size-7 ring-2 ring-surface" />
            ))}
          </span>
        )}
        <span className="truncate text-small text-muted">{people.length > 0 ? tv("peopleAndFriends", { people: people.length, friends }) : tv("peopleNone")}</span>
      </span>
      <ConfirmLine />
      <ul className="flex min-h-0 flex-col gap-2.5">
        {rows.map(({ person, place }) => (
          <li key={person.id} className="flex min-w-0 items-center gap-3 text-body">
            <PersonPhoto src={person.photos[0]} alt="" size={28} className="size-7 shrink-0" />
            <span className="min-w-0 flex-1 truncate font-medium text-ink">{firstName(person)}</span>
            <span className="min-w-0 max-w-[55%] truncate text-small text-muted">{place}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}






/**
 * Signed in, no shared House (lib/privacy.ts "basic"): first name, photo and interests – and the numbers, never the people. No bio, no
 * links, no Houses as a guest, no last name.
 */
function BasicProfile({ user, view }: { user: User; view: ProfileVisibility }) {
  const tv = useTranslations("profile.view");
  const f = useFormat();
  return (
    <Container page className="flex flex-col items-center pb-(--space-section) pt-8 text-center">
      <PersonPhoto src={user.photos[0]} alt={publicName(user, null)} size={160} className="size-40 rounded-full" />
      <h1 className="mt-6 text-name text-ink">{publicName(user, null)}</h1>
      {(user.interests ?? []).length > 0 && (
        <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label={tv("interestsLabel")}>
          {(user.interests ?? []).map((v) => (
            <li key={v} className="rounded-full border border-ink/12 px-3 py-1 text-small text-ink">
              {f.vibe(v)}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-body text-muted">{tv("basicNumbers", { houses: view.housesCount, people: view.livedWith.length })}</p>
      <p className="mt-2 max-w-[44ch] text-small text-muted">{tv("basicNote")}</p>
    </Container>
  );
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
  return <ProfileBento user={user} isMe={false} previewing view={view} viewerId={null} today={today} onOpenPhoto={() => undefined} preview hideAge={hideAge} />;
}
