"use client";

import { FoundingBadge } from "@/components/ui/FoundingBadge";
import { isFoundingHost } from "@/lib/founding";
import { getProfileVisibility, hostsPublicly, photoHiddenFor, userByProfileId, visibleHostedHouses } from "@/lib/privacy";
import { completedStaysOf, currentHouseOf, profileMetrics } from "@/lib/metrics/profile";
import { placeShortOf, shortNameOf } from "@/lib/shortName";
import { BackButton } from "@/components/ui/BackButton";
import { publicName } from "@/config/privacy";
import { Settings as SettingsIcon, Bookmark, Eye, HelpCircle, Lock, MoreHorizontal, Pencil, Plus, SearchX, UserX, Home, Users, Globe } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { use, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { InForSheet, useInForLine } from "@/components/InFor";
import { HeroPhotos } from "@/components/HeroBand";
import { CardTab } from "@/components/ui/CardTab";
import { ConfirmLine } from "@/components/people/ConfirmLivedWith";
import { CountriesSheet } from "@/components/people/CountriesSheet";
import { CardArrow, CardIcon } from "@/components/ui/CardIcon";
import { useRouter } from "next/navigation";
import { useNotchClip } from "@/components/ui/notch";
import { StatsGroup, type StatsGroupBlock } from "@/components/StatsGroup";
import { crewThreadId } from "@/lib/links";
import { InviteSheet } from "@/components/InviteSheet";
import { Container } from "@/components/layout/Container";
import { PreviewProvider, usePreviewGuard } from "@/components/PreviewMode";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { ShareSheet } from "@/components/share/ShareSheet";
import { SocialCircles } from "@/components/SocialLinks";
import { createPortal } from "react-dom";
import { usePageSlot } from "@/lib/headerSlot";
import { PhotoLightbox } from "@/components/stay/PhotoLightbox";
import { Button } from "@/components/ui/ActionButton";
import { MoreMenu, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { MoreList } from "@/components/views/MoreList";
import { HOUSE_VIBE_SCALES, hasVibe } from "@/config/houseVibe";
import { PROFILE_SECTIONS, sectionDone, type ProfileSectionKey } from "@/config/profile-sections";
import { useFormat } from "@/i18n/format";
import { cityPlaceIdOf } from "@/lib/data/places";
import { placeImageOf } from "@/config/place-images";
import { activeInForOf, visibleInForOf } from "@/lib/inFor";
import { canInvite } from "@/lib/invites";
import { profileViewFor, type ProfileView as ProfileVisibility } from "@/lib/profilePrivacy";
import { findUser, getCurrentUser, isBlocked, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, firstName, housePhotos } from "@/lib/utils";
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
  const hosted = preview ? 0 : visibleHostedHouses(view, user.id, today).length;
  // "Now in …": only from a House they're in right now – and only when this viewer may see that House; else their country.
  const current = currentHouseOf(store, user.id, today);
  const nowIn = current && (isMe || houses.some((s) => s.id === current.id) || view.upcoming.some((s) => s.id === current.id)) ? placeShortOf(current) : null;
  const [bioOpen, setBioOpen] = useState(false);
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
        <div className={cn("grid gap-6 md:gap-(--card-gap) split:grid-cols-3 split:grid-rows-1 split:items-stretch", preview ? "split:h-[560px]" : "split:min-h-80 split:flex-1")}>
          <div className="flex min-h-0 flex-col gap-(--card-gap) split:col-start-2 split:row-start-1">
            {/* The photo card: the notch of Your houses' hero card (CardTab + useNotchClip) with the face and the first name; on the shade only
                "Now in {place}" (else the country). */}
            <section ref={photoFrameRef} data-notch="pending" aria-labelledby="profile-name" data-preview-part="photos" className="relative aspect-[4/5] w-full split:aspect-auto split:min-h-0 split:flex-1">
              <h1 id="profile-name" className="sr-only">
                {publicName(user, viewerId)}
              </h1>
              <div ref={photoClipRef} data-notch-clip className="relative h-full w-full overflow-hidden rounded-(--card-radius) rounded-tl-none bg-surface-2">
                <HeroPhotos photos={photos} onOpen={preview ? undefined : onOpenPhoto} />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-shade/70 via-shade/30 to-transparent px-6 pb-12 pt-20">
                  <p data-preview-part="basics" className="truncate text-body text-on-image/90">
                    {nowIn ? tv("nowInHouse", { place: nowIn }) : user.country}
                  </p>
                </div>
              </div>
              <CardTab host={user} className="max-w-[calc(100%-64px)]" />
            </section>
            {/* Below 1100px the bar has no middle: the actions under the photo, centred. */}
            {!preview && <ProfileActions user={user} isMe={isMe} previewing={previewing} viewerId={viewerId} today={today} className="justify-center split:hidden" />}
          </div>
          <AboutCard user={user} isMe={isMe} viewerId={viewerId} hosted={hosted} today={today} preview={preview} onOpenBio={() => setBioOpen(true)} />
          <div className="flex min-h-0 flex-col split:col-start-3 split:row-start-1">
            {isMe && !preview ? <PeopleCard user={user} today={today} /> : !preview && <SharedPeople user={user} viewerId={viewerId} />}
          </div>
        </div>
        {!preview && <ProfileStats user={user} isMe={isMe} today={today} view={view} />}
      </div>
      {!preview && <ProfileBarActions user={user} isMe={isMe} previewing={previewing} viewerId={viewerId} today={today} />}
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
  const [sharing, setSharing] = useState(false);
  const invite = useInviteToHouse(user, viewerId, previewing, today);
  const hosts = hostsPublicly(store, user.id);
  const openSections = isMe ? PROFILE_SECTIONS.filter((sec) => sec.progress !== false && !sectionDone(sec.key, user, today)) : [];
  if (isMe) {
    const items: MoreMenuItem[] = [{ label: tv("previewAsOthers"), href: "/profile?preview=1" }, ...(hosts ? [{ label: tv("shareProfile"), onSelect: () => setSharing(true) }] : [])];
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

/**
 * The numbers as a white group (components/StatsGroup.tsx): Houses · Lived with · Countries · Friends (your own) – a large number, the label,
 * a grey line ("1 to confirm"); someone else's: the first three, no goals. Your own blocks lead to /your-houses, the confirmation, /people
 * and /invite.
 */
function ProfileStats({ user, isMe, today, view }: { user: User; isMe: boolean; today: string; view: ProfileVisibility }) {
  const tv = useTranslations("profile.view");
  const store = useStore();
  const [countriesOpen, setCountriesOpen] = useState(false);
  const m = profileMetrics(store, user, today);
  const lived = completedStaysOf(store, user.id, today);
  const toConfirm = isMe ? view.toConfirm.filter((e) => !isBlocked(store, e.user.id)) : [];
  const countries = [...new Set(lived.map((s) => s.location.country).filter(Boolean))];
  const countryLine = countries.length > 3 ? `${countries.slice(0, 3).join(", ")} ${tv("statMore", { count: countries.length - 3 })}` : countries.join(", ");
  const blocks: StatsGroupBlock[] = [
    { key: "houses", icon: Home, tone: "orange", label: tv("statHouses"), value: String(m.houses), line: lived[0] ? shortNameOf(lived[0]) : undefined, href: isMe ? "/your-houses#row-livedIn" : undefined },
    {
      key: "livedWith",
      icon: Users,
      tone: "pink",
      label: tv("statLivedWith"),
      value: String(m.livedWith),
      line: toConfirm.length > 0 ? tv("statToConfirm", { count: toConfirm.length }) : undefined,
      // Your people, Lived with (the confirmation is a line there and on the Your people card – no window any more).
      ...(isMe ? { href: "/people" } : {}),
    },
    // Countries: a small window – the countries with their flags and Houses (CountriesSheet).
    { key: "countries", icon: Globe, tone: "indigo", label: tv("statCountries"), value: String(m.countries), line: countryLine || undefined, ...(isMe && countries.length > 0 ? { onClick: () => setCountriesOpen(true) } : {}) },
  ];
  return (
    <>
      {/* Four cards of their own, --card-gap apart (the card piece, CLAUDE.md "Seitenraster"). */}
      <StatsGroup blocks={blocks} separate className="split:grid-cols-3" />
      {isMe && <CountriesSheet user={user} today={today} open={countriesOpen} onClose={() => setCountriesOpen(false)} />}
    </>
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

/** One label / value line of the About card ("Speaks", "Next", "Hosts"). */
function InfoRow({ label, children, ...rest }: { label: string; children: ReactNode; "data-row"?: string }) {
  return (
    <div className="flex items-baseline gap-3 text-body" {...rest}>
      <dt className="w-16 shrink-0 text-small text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-ink">{children}</dd>
    </div>
  );
}

/** Small grey capsules (Looking for, Living style): at most three. */
function SmallCaps({ label, words }: { label: string; words: Array<{ key: string; word: string; strong?: boolean }> }) {
  if (words.length === 0) return null;
  return (
    <div>
      <span className="text-small text-muted">{label}</span>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {words.slice(0, 3).map((w) => (
          <li key={w.key} className={cn("rounded-full bg-(--fill) px-3 py-1 text-small text-muted", w.strong && "font-semibold text-ink")}>
            {w.word}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The About card, left (CLAUDE.md "Profil – final"), top to bottom: "About" and the bio in at most 3 lines (a click: the whole text), "Looking
 * for" (at most 3 capsules, User.lookingFor), "Living style" (at most 3), the lines Speaks · Next · Hosts, and at the foot the links in their
 * brands' colours. When it doesn't fit the row: Hosts goes first, then Speaks.
 */
function AboutCard({ user, isMe, viewerId, hosted, today, preview, onOpenBio }: { user: User; isMe: boolean; viewerId: string | null; hosted: number; today: string; preview: boolean; onOpenBio: () => void }) {
  const tv = useTranslations("profile.view");
  const tVibe = useTranslations("profile.vibe");
  const store = useStore();
  const line = useInForLine();
  const [adding, setAdding] = useState(false);
  const vibe = hasVibe(user.houseVibe) ? user.houseVibe : undefined;
  const mine = !isMe && viewerId ? findUser(store, viewerId)?.houseVibe : undefined;
  const living = vibe ? HOUSE_VIBE_SCALES.flatMap(({ key }) => (vibe[key] ? [{ key, word: tVibe(`${key}.${vibe[key]}`), strong: mine?.[key] === vibe[key] }] : [])) : [];
  const looking = (user.lookingFor ?? []).map((word) => ({ key: word, word }));
  const next = inForFor(store, user.id, today, isMe)[0];
  // Fit: drop Hosts, then Speaks, while the card's content is taller than the card (measured; again on every resize).
  const ref = useRef<HTMLElement>(null);
  const [drop, setDrop] = useState(0);
  useLayoutEffect(() => {
    const card = ref.current;
    if (!card || preview) return;
    const check = () => setDrop((d) => (card.scrollHeight > card.clientHeight + 1 && d < 2 ? d + 1 : d));
    check();
    const reset = () => setDrop(0);
    const ro = new ResizeObserver(reset);
    ro.observe(card);
    return () => ro.disconnect();
  }, [preview]);
  useLayoutEffect(() => {
    const card = ref.current;
    if (card && !preview && card.scrollHeight > card.clientHeight + 1 && drop < 2) setDrop(drop + 1);
  }, [drop, preview]);
  return (
    <section ref={ref} aria-label={tv("aboutLabel")} data-about-card className={cn(CARD, "flex min-h-0 flex-col gap-4 overflow-hidden split:col-start-1 split:row-start-1")}>
      <span className="text-small text-muted">{tv("aboutLabel")}</span>
      {isFoundingHost(user) && <FoundingBadge label className="text-ink" />}
      <div data-preview-part="about">
        {user.bio ? (
          <button type="button" onClick={onOpenBio} className="block text-left">
            <span data-bio className="line-clamp-3 whitespace-pre-line text-body text-ink">{user.bio}</span>
          </button>
        ) : (
          preview && <p className="text-body text-muted">{tv("aboutAdd")}</p>
        )}
      </div>
      <SmallCaps label={tv("lookingFor")} words={looking} />
      <div data-preview-part="vibe">
        <SmallCaps label={tv("livingStyle")} words={living} />
      </div>
      <dl className="flex flex-col gap-2">
        {drop < 2 && user.languages.length > 0 && (
          <InfoRow label={tv("speaksLabel")} data-row="speaks">
            {user.languages.join(", ")}
          </InfoRow>
        )}
        {(next || isMe) && !preview && (
          <InfoRow label={tv("next")} data-row="next">
            {next ? (
              <span className="flex items-center gap-1.5">
                <span className="truncate">{line(next)}</span>
                {isMe && (
                  <button type="button" onClick={() => setAdding(true)} aria-label={tv("inForEdit")} className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink">
                    <Pencil aria-hidden className="size-3.5" />
                  </button>
                )}
              </span>
            ) : (
              <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 text-ink hover:opacity-70">
                {tv("inForAdd")}
                <Plus aria-hidden className="size-4" />
              </button>
            )}
          </InfoRow>
        )}
        {drop < 1 && hosted > 0 && (
          <InfoRow label={tv("hostsLabel")} data-row="hosts">
            {tv("housesCount", { count: hosted })}
          </InfoRow>
        )}
      </dl>
      <SocialCircles user={user} brand className="mt-auto" />
      {isMe && <InForSheet open={adding} onClose={() => setAdding(false)} />}
    </section>
  );
}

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
 * Someone else's profile: only who you both lived with, and how many people are in their network (their lists stay theirs – CLAUDE.md
 * "Privatsphäre der Profile").
 */
function SharedPeople({ user, viewerId }: { user: User; viewerId: string | null }) {
  const tv = useTranslations("profile.view");
  const store = useStore();
  const livedWith = livedWithPeople(store, user.id);
  const friends = friendsOf(store, user.id);
  const theirs = new Set(livedWith.map((u) => u.id));
  const known = viewerId ? livedWithPeople(store, viewerId).filter((u) => u.id !== user.id && theirs.has(u.id)) : [];
  const total = new Set([...livedWith, ...friends].map((u) => u.id)).size;
  if (known.length === 0 && total === 0) return null;
  const knownLine =
    known.length === 0
      ? null
      : known.length === 1
        ? tv("bothLivedOne", { name: firstName(known[0]) })
        : known.length === 2
          ? tv("bothLivedTwo", { a: firstName(known[0]), b: firstName(known[1]) })
          : tv("bothLivedMore", { name: firstName(known[0]), count: known.length - 1 });
  return (
    <section aria-label={tv("yourPeople")} className={cn(CARD, "h-full")}>
      {knownLine && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex shrink-0 -space-x-2">
            {known.slice(0, PEOPLE_FACES).map((person) => (
              <PersonPhoto key={person.id} src={person.photos[0]} alt="" size={32} className="size-8 ring-2 ring-surface" />
            ))}
          </span>
          <p className="text-body text-ink">{knownLine}</p>
        </div>
      )}
      {total > 0 && <p className={cn("text-small text-muted", knownLine && "mt-2")}>{tv("peopleTotal", { count: total })}</p>}
    </section>
  );
}

/** At most this many places with a photo (small, on the stage), then "+N". */
const PLACES_SHOWN = 3;

/** Whether "Places" has anything for this viewer: lived-in places or active "I'm in for". */
function hasPlaces(store: Parameters<typeof livedTogether>[0] & { inFor: Parameters<typeof activeInForOf>[0]; currentUserId: string | null }, view: ProfileVisibility, userId: string, today: string, isMe: boolean) {
  return view.places.length > 0 || inForFor(store, userId, today, isMe).length > 0;
}

/** "I'm in for" only between Your people (lib/inFor.ts visibleInForOf): yourself, or someone you both chose. */
function inForFor(store: Parameters<typeof livedTogether>[0] & { inFor: Parameters<typeof activeInForOf>[0]; currentUserId: string | null }, userId: string, today: string, isMe: boolean) {
  const together = Boolean(store.currentUserId && livedTogether(store, store.currentUserId, userId));
  return visibleInForOf(store.inFor, userId, today, { isMe, together });
}

/**
 * Places: where they lived (past Houses), each with a photo – from a House at that place (the one they lived in, else any House there), else
 * the place's own (config/place-images.ts), else a calm surface with the name; a place opens Explore filtered on it. Under them where
 * they're "in for" as capsules ("Lisbon · March"). Your own: the heading edits "I'm in for".
 */
function PlacesSection({ user, isMe, view, today }: { user: User; isMe: boolean; view: ProfileVisibility; today: string }) {
  const tv = useTranslations("profile.view");
  const store = useStore();
  const lineOf = useInForLine();
  const coverOf = (stay: Stay | undefined) => (stay ? housePhotos(stay, findUser(store, stay.hostId))[0] : undefined);
  const lived = view.places.map(({ city, stay }) => {
    const placeId = cityPlaceIdOf(city) ?? null;
    return { key: city, name: city, placeId, image: coverOf(stay) ?? (placeId ? placeImageOf(placeId) : null) ?? null };
  });
  const inFor = inForFor(store, user.id, today, isMe);
  if (lived.length === 0 && inFor.length === 0 && !isMe) return null;
  return (
    <section aria-labelledby="col-places" className="min-w-0">
      <h2 id="col-places" className="mb-2.5 text-eyebrow uppercase text-ink/60">
        {isMe ? (
          <Link href={editHref("inFor")} className="underline-offset-4 hover:underline">
            {tv("placesLabel")}
          </Link>
        ) : (
          tv("placesLabel")
        )}
      </h2>
      {lived.length > 0 && (
        <ul className="grid grid-cols-3 gap-x-2.5">
          {lived.slice(0, PLACES_SHOWN).map((place) => {
            const body = (
              <>
                <span className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl bg-surface-2 px-2 text-center">
                  {place.image ? <Img src={place.image} alt="" fill sizes="110px" className="object-cover" /> : <span className="line-clamp-2 text-small font-semibold text-ink/70">{place.name}</span>}
                </span>
                <span className="mt-1 block truncate text-small text-ink">{place.name}</span>
              </>
            );
            return (
              <li key={place.key} className="min-w-0">
                {place.placeId ? (
                  <Link href={`/explore?place=${encodeURIComponent(place.placeId)}`} className="block">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
      {lived.length > PLACES_SHOWN && <p className="mt-2 text-small text-muted">+{lived.length - PLACES_SHOWN}</p>}
      {/* Where they're in for, as capsules: "Lisbon · March". */}
      {inFor.length > 0 && (
        <ul className={cn("flex flex-wrap gap-2", lived.length > 0 && "mt-3")} aria-label={tv("inForLabel")}>
          {inFor.map((signal) => (
            <li key={signal.id} className="inline-flex h-8 items-center rounded-full border border-ink/12 px-3 text-small font-medium text-ink">
              {lineOf(signal)}
            </li>
          ))}
        </ul>
      )}
      {lived.length === 0 && inFor.length === 0 && (
        <Link href={editHref("inFor")} className="inline-block text-body font-semibold text-ink underline-offset-4 hover:underline">
          {tv("placesAdd")}
        </Link>
      )}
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
