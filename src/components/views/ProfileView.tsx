"use client";

import { buttonStyles } from "@/components/ui/ActionButton";
import { ProfileMainCard } from "@/components/profile/ProfileCards";
import { ProfileSocials } from "@/components/profile/ProfileSocials";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { useNow } from "@/lib/useNow";
import { DiscoverMore, SpotlightRow } from "@/components/people/Suggestions";
import { YourPeoplePreview } from "@/components/views/PeopleHub";
import { LivedInRow } from "@/components/profile/LivedIn";
import { CapsuleEditor, EditProgress } from "@/components/profile/ProfileEditor";
import { setProfileEditing, useProfileEditing, useProfileJustSaved } from "@/lib/profileEdit";
import { canSee, hostsPublicly, locationLabel, photoHiddenFor, userByProfileId, viewAsContext, viewContextOf, visibleHostedHouses, type ViewContext } from "@/lib/privacy";
import { useDevSetting } from "@/lib/devSettings";
import { currentHouseOf } from "@/lib/metrics/profile";
import { placeShortOf } from "@/lib/shortName";
import { BackText } from "@/components/ui/BackButton";
import { publicName } from "@/config/privacy";
import { Check, Settings as SettingsIcon, Eye, Lock, MoreHorizontal, Pencil, SearchX, UserX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { use, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { crewThreadId } from "@/lib/links";
import { usePlanTogether } from "@/components/people/InviteToHousePanel";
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
import { profileViewFor, type ProfileView as ProfileVisibility } from "@/lib/profilePrivacy";
import { getCurrentUser, isBlocked, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";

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

/**
 * The day comes from the browser's clock (lib/useNow.ts) – never `new Date()` while rendering: with cacheComponents the prerender of /u/[id]
 * reported it ("1 Issue" in the dev overlay). Until the browser has it, the page skeleton (the same the route's Suspense shows).
 */
function ProfileBody(props: ProfileBodyProps) {
  const now = useNow();
  if (now === null) return <PageSkeleton />;
  return <ProfileBodyAt {...props} today={new Date(now).toISOString().slice(0, 10)} />;
}

function ProfileBodyAt({ user, isMe, previewing, onExitPreview, today }: ProfileBodyProps & { today: string }) {
  const tPreview = useTranslations("common.ui.preview");
  const store = useStore();
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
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
      nameExtra={
        isMe && !preview ? (
          // A small pencil right beside the name: no circle, white 60 %, hover 100 %.
          <button type="button" onClick={startEditing} aria-label={tInline("editProfile")} data-profile-pencil className="grid size-8 shrink-0 place-items-center text-ink/60 transition-colors duration-150 hover:text-ink">
            <Pencil aria-hidden className="size-5" />
          </button>
        ) : undefined
      }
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
    <div data-profile-bento className="flex flex-col">
        <section
          data-profile-capsule
          aria-label={tv("aboutTitle", { name: firstName(user) })}
          className="ground-dark relative text-ink"
        >
          {/* CLAUDE.md "Profilkopf als dunkler Streifen": the band over the full window's width from the page's top (no header on the
              profile), the graphite of Your houses' Overview; its content between --page-gutter, 56px above and below the avatar. Editing
              uses the same band (it grows). */}
          {/* Someone else's profile: "‹ Back" top left on --page-gutter (CLAUDE.md "Zurück-Navigation einheitlich"); from outside to Profile.
              Your own is a tab page – none. */}
          {!isMe && !preview && (
            <div className="page-grid relative">
              <BackText fallback="/profile" className="absolute left-(--page-gutter) top-2" />
            </div>
          )}
          <div className={cn("page-grid relative", editing ? "py-10 md:py-14" : "grid gap-6 py-8 md:grid-cols-[192px_minmax(0,1fr)] md:items-center md:gap-x-10 md:py-14 split:grid-cols-[192px_minmax(0,1fr)_minmax(0,1fr)]")}>
          {editing ? (
            <CapsuleEditor me={user} />
          ) : (
            <>
              {/* CLAUDE.md "Profilstreifen zentriert, Socials im Streifen": 56px above and below; avatar, the block name + bio + socials and
                  "Good to know" each vertically centred. */}
              <div className="md:self-center">{avatar}</div>
              <div className="flex min-w-0 flex-col gap-4 md:max-w-[520px] md:self-center">
                {head}
                {!preview && <ProfileSocials user={user} isMe={isMe} editing={false} />}
              </div>
              <div className="min-w-0 md:col-start-2 split:col-start-3 split:row-start-1 split:self-center">{body}</div>
            </>
          )}
          {/* Editing: the ✓ (Done) top right of the card, "Saved" beside it for a moment (CLAUDE.md "Profilkapsel – Kanten und Ausrichtung"). */}
          {isMe && !preview && editing && (
            <div className="absolute right-(--page-gutter) top-4 flex items-center gap-2">
              {justSaved && (
                <span role="status" className="text-small text-muted">
                  {tInline("savedShort")}
                </span>
              )}
              <button type="button" onClick={() => setProfileEditing(false)} aria-label={tInline("done")} data-profile-pencil className="grid size-8 place-items-center text-ink/60 transition-colors duration-150 hover:text-ink">
                <Check aria-hidden className="size-5" strokeWidth={2.5} />
              </button>
            </div>
          )}
          </div>
        </section>
    <div
      className={cn(
        "page-grid flex flex-col gap-(--section-gap)",
        // The Spotlight follows the band with 48px.
        preview ? "py-6" : "pt-12 max-split:pb-16",
      )}
    >
      <h1 id="profile-name" className="sr-only">
        {publicName(user, viewerId)}
      </h1>
      {/* CLAUDE.md "Profile ohne vertikales Scrollen": between --page-gutter, 32px under the header bar – left the avatar 120px and beside it
          (24px) name ✓ ⇪, the bio, the links (someone else's: Message · Plan a House together · "···", "✦ You're both …"); right (about 40 %,
          top-aligned with the avatar) the white box "Good to know". Under it over the full width Your people (own) or their Houses. From
          1100px one screen from 800px of height: the row's foot 24px over the tab bar. */}
      {/* CLAUDE.md "Profil final": the page scrolls (the no-scroll rule is lifted) – the head, then Your people (own) or their Houses. */}
      <div data-profile-page={preview ? undefined : ""} data-editing={editing || undefined} className="flex flex-col gap-(--section-gap)">
        {editing && <EditProgress me={user} />}
        {/* CLAUDE.md "Eigenes Profil als scrollbare Seite": the head as ONE card over the content's full width – left the avatar 120px, name ✓
            and the About line, right in the same card "Good to know"; the links under it; own: Spotlight and Your people, others: Houses. */}
        {/* CLAUDE.md "Profilkopf als dunkle Kapsel": the head as a dark capsule (the graphite of Your houses' dark band) over the content's
            width, about 240px high, its radius half the height; the avatar (height − 2 × padding) sits exactly in the left rounding. Beside
            it name ✓ and About (3 lines), the right half "Good to know" without a heading; the right padding keeps the rounding off the
            text. Own: a pencil top right – it switches the capsule into editing ("Done", autosave with "Saved ✓"). Phones: a rounded card. */}
        {/* Editing: the links with their × right under the band (the band holds the editor). */}
        {!preview && editing && <ProfileSocials user={user} isMe={isMe} editing />}
        {!preview &&
          (isMe ? (
            // CLAUDE.md "Profil – Lived in als Hauskarten": head · Lived in · Your people · Heading your way · Spotlight · People for you.
            today && (
              <>
                <LivedInRow userId={user.id} today={today} isMe />
                <YourPeoplePreview />
                <DiscoverMore me={user.id} today={today} part="heading" />
                <SpotlightRow me={user.id} today={today} />
                <DiscoverMore me={user.id} today={today} part="forYou" />
              </>
            )
          ) : (
            today && canSee(store, user, "numbers", ctx) && <LivedInRow userId={user.id} today={today} isMe={false} />
          ))}
      </div>
      {/* The header bar's middle stays empty on Profile (CLAUDE.md "Profile: Kopfleiste leer"). Your own: Edit · Settings in the glass capsule
          beside the tab bar from 744px; phones keep them under the cards. */}
      {!preview && isMe && <ProfileActions user={user} isMe previewing={previewing} viewerId={viewerId} today={today} className="mt-4 justify-center md:hidden" />}
      <Sheet open={bioOpen} onClose={() => setBioOpen(false)} title={tv("aboutTitle", { name: firstName(user) })}>
        <p className="whitespace-pre-line text-body-lg text-ink">{user.bio}</p>
      </Sheet>
    </div>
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
  const planRef = useRef<HTMLSpanElement>(null);
  const now = useNow();
  const plan = usePlanTogether(user, now === null ? null : new Date(now).toISOString().slice(0, 10), planRef);
  if (previewing) return null;
  const message = () => {
    if (shared) return router.push(`/messages/${crewThreadId(shared.id)}`);
    const id = store.openPersonThread(user.id);
    if (id) router.push(`/messages?id=${id}`);
  };
  // "Plan a House together" (CLAUDE.md "Personen-Aktion Plan a House together"): no open House – straight into Open a House with them;
  // else the small panel under the button.
  return (
    <div data-profile-card-actions className="flex flex-wrap gap-2">
      <button type="button" onClick={message} className={buttonStyles("secondary", "sm")}>
        {tv("message")}
      </button>
      <span ref={planRef} className="inline-flex">
        <button type="button" onClick={plan.start} aria-expanded={plan.open} className={buttonStyles("primary", "sm")}>
          {tv("planTogether")}
        </button>
      </span>
      {plan.panel}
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
function ProfileActions({ user, isMe, previewing, viewerId, className, bar = false }: { user: User; isMe: boolean; previewing: boolean; viewerId: string | null; today: string; /** "Center": the row centred under the photo */ className?: string; /** In the header bar: 36px, like the bar's capsules */ bar?: boolean }) {
  const ROUND = bar ? ROUND_BAR : ROUND_PAGE;
  const t = useTranslations("profile");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const guard = usePreviewGuard();
  const showToast = useToast();
  const [sharing, setSharing] = useState(false);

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
      {hosts && <ShareSheet target={{ kind: "profile", user }} open={sharing} onClose={() => setSharing(false)} />}
    </div>
  );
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
  const now = useNow();
  const today = new Date(now ?? 0).toISOString().slice(0, 10);
  const view = profileViewFor(store, user, null, today);
  // As a housemate sees it (CLAUDE.md "Sichtbarkeit aller Profil-Angaben"): the whole profile, without what's only for yourself.
  return <ProfileBento user={user} isMe={false} previewing view={view} viewerId={null} today={today} ctx="sameHouseCrew" onOpenPhoto={() => undefined} preview hideAge={hideAge} />;
}

