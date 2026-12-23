"use client";

// The profile as ONE card (CLAUDE.md "Profil als Karte", "Profil als Pop-up"): in the app a pop-up over the current page – no navigation,
// the URL never changes (useProfileModal, components/profile/ProfileModal.tsx); /u/[userId] only for links from outside (centred, top bar). A dark band on top (96px), the avatar
// (112px) overlapping it by half with a ring in the card's colour, beside it name ✓, the languages with flags and – someone else's – a round
// message button; then the bio, the links, "🏠 X Houses · Y people lived with" (counted, never typed) and "Good to know". Your own: a pencil in
// the band switches the SAME card into editing (the URL stays, the pop-up stays open, the card grows to 560px). What a viewer gets: canSee
// per field (lib/privacy.ts).
import { BadgeCheck, Camera, CirclePlus, HelpCircle, MessageCircle, MoreHorizontal, Pencil, Plus, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useFormat } from "@/i18n/format";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { use, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { buttonStyles } from "@/components/ui/ActionButton";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SocialLinks } from "@/components/SocialLinks";
import { useToast } from "@/components/ui/Toast";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useLivingRows } from "@/components/profile/livingRows";
import { IntoChips, IntoSkillsView, SkillsField } from "@/components/profile/IntoSkills";
import type { IntoKey } from "@/lib/crewProfile";
import { LIVING_EMOJI, livingOf, livingToVibe } from "@/config/living";
import { publicName } from "@/config/privacy";
import { useDevSetting } from "@/lib/devSettings";
import { crewThreadId } from "@/lib/links";
import { profileMetrics } from "@/lib/metrics/profile";
import { canSee, profilePhotoFor, userByProfileId, viewAsContext, viewContextOf, type ViewContext } from "@/lib/privacy";
import { isValidHandle, isValidWebsite, normalizeSocialValue } from "@/lib/socialLinks";
import { isBlocked, isCrewMember, useStore } from "@/lib/store";
import { InviteToHousePanel } from "@/components/people/InviteToHousePanel";
import { useProfileModal, useProfileOrigin } from "@/components/profile/ProfileModal";
import { sayHiDraft } from "@/components/stay/ArcBefore";
import { inviteHref } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { useFormatLocale } from "@/i18n/formatLocale";
import { getProfileActions, invitableHouses, personPlans, relationOf, sharedPeople, type ProfileAction } from "@/lib/profile";
import { shortNameOf } from "@/lib/shortName";
import type { Living, SocialLink, SocialPlatform, User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn, firstName, LANGUAGES, languageFlag } from "@/lib/utils";
import { userAccentOf } from "@/lib/stageTint";

/** The bio's limit in the editor; "more" on the card from about two lines. */
export const BIO_MAX = 140;
const LONG_BIO = 110;
const LOOKING_MAX = 80;
const WORK_MAX = 60;
/** The languages offered first (the editor's suggestions). */
const COMMON_LANGUAGES = ["English", "German", "Spanish", "French", "Portuguese", "Italian", "Dutch", "Indonesian"];
/** The platforms "+ Add social" offers. */
const SOCIAL_CHOICES: readonly SocialPlatform[] = ["instagram", "tiktok", "youtube", "linkedin", "website"];
/** "Good to know" in the editor: one choice per group (the old flexible rhythm stays readable, it's just not offered). */
const CHOICES = {
  rhythm: ["early", "night"],
  social: ["quiet", "balanced", "social"],
  order: ["tidy", "relaxed"],
  cooking: ["cook", "sometimes", "out"],
  smoking: ["no", "yes"],
} as const;
type ChoiceField = keyof typeof CHOICES;
/** "Add 3 to get better matches" goes away from this many answers. */
const GOOD_TO_KNOW_NUDGE = 3;

const BAND_ROUND = "grid size-9 place-items-center rounded-full text-ink opacity-85 transition-[opacity,background-color] duration-150 hover:bg-ink/8 hover:opacity-100 focus-visible:bg-ink/8 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
/** The editor's limits (CLAUDE.md "Profil als Karte"): at most this many languages and links – the add buttons grey out with "Max 5". */
export const LANGUAGES_MAX = 5;
export const LINKS_MAX = 5;
const EYEBROW = "text-nav font-semibold text-muted";

/**
 * /u/[userId] – only for links from outside (CLAUDE.md "Profil als Pop-up"): the card centred under the top bar, its X goes home (Explore).
 * Inside the app nothing links here – profiles open as the pop-up (useProfileModal). The URL holds the profile id, never the account id.
 * `?edit=1` (old links to /profile?edit=1): your own opens straight in editing – read after mount.
 */
export function ProfileCardPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const router = useRouter();
  const store = useStore();
  const user = userByProfileId(store.users.filter((u) => !u.deletedAt), userId);
  const isMe = Boolean(user && user.id === store.currentUserId);
  const [editParam, setEditParam] = useState(false);
  useEffect(() => {
    // The address is the browser's value – read once after mount (CLAUDE.md "Hydration").
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEditParam(new URLSearchParams(window.location.search).get("edit") === "1");
  }, []);
  return <ProfileCardShell key={editParam && isMe ? "edit" : "view"} user={user} isMe={isMe} startEditing={editParam && isMe} onClose={() => router.push("/")} />;
}

/**
 * The card with its editing state – the one shell for the pop-up (`modal`) and the page. Closing (X, Escape, the backdrop) with unsaved
 * changes first asks "Discard changes?" in the card. The pop-up: dimmed and blurred behind (ModalOverlay), scroll locked, focus inside,
 * phones a sheet from below. While editing the card grows to 560px – soft, 220ms; "reduce motion": at once.
 */
export function ProfileCardShell({ user, isMe, startEditing = false, onClose, modal = false }: { user: User | undefined; isMe: boolean; startEditing?: boolean; onClose: () => void; modal?: boolean }) {
  const [editing, setEditing] = useState(startEditing);
  // The card grows with its content – its height follows the measured content softly (200ms; "reduce motion": at once). First render: auto.
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const requestClose = () => (editing && dirty ? setConfirming(true) : onClose());
  const stopEditing = () => {
    setEditing(false);
    setDirty(false);
    setConfirming(false);
  };
  const card = (
    <ProfileCard
      user={user}
      isMe={isMe}
      editing={editing}
      onEdit={() => setEditing(true)}
      onEditDone={stopEditing}
      onDirty={() => setDirty(true)}
      onClose={requestClose}
      confirm={
        confirming ? (
          <DiscardNote
            onKeep={() => setConfirming(false)}
            onDiscard={() => {
              stopEditing();
              onClose();
            }}
          />
        ) : null
      }
      footerClass={modal ? "bottom-0" : "bottom-(--tabbar-safe)"}
    />
  );
  // One width (CLAUDE.md "House-Seite + Profil-Popup"): about 640px, view and edit alike.
  const width = "md:w-[640px]";
  // At most 90vh: above it only the part under the band scrolls (ProfileCard) – the band with avatar, name, ✎ and × stays.
  const sized = (
    <div style={height === null ? undefined : { height }} className="overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none">
      <div ref={innerRef}>{card}</div>
    </div>
  );
  if (!modal)
    return (
      <div className="page-grid flex justify-center py-(--section-gap)">
        <div className={cn("w-full max-w-[calc(100vw-2*var(--page-gutter))] overflow-clip rounded-(--card-radius) shadow-(--shadow-lift-soft) transition-[width] duration-[220ms] ease-out motion-reduce:transition-none", width)}>{sized}</div>
      </div>
    );
  return (
    <ModalOverlay
      open
      onClose={requestClose}
      labelledBy="profile-card-name"
      panelClassName={cn("w-full overflow-hidden rounded-t-[28px] transition-[width] duration-[220ms] ease-out motion-reduce:transition-none md:max-w-[calc(100vw-48px)] md:rounded-(--card-radius)", width)}
    >
      {sized}
    </ModalOverlay>
  );
}

/** "Discard changes?" – inline in the card, never a browser dialog. */
function DiscardNote({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const t = useTranslations("profile.card.editing");
  return (
    <div role="alertdialog" aria-label={t("discard")} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-(--fill) px-4 py-3">
      <p className="text-body font-semibold text-ink">{t("discard")}</p>
      <div className="flex gap-2">
        <button type="button" onClick={onKeep} className={buttonStyles("tertiary", "sm")}>
          {t("keepEditing")}
        </button>
        <button type="button" onClick={onDiscard} className={buttonStyles("primary", "sm", "min-w-0")}>
          {t("discardYes")}
        </button>
      </div>
    </div>
  );
}

interface CardProps {
  user: User | undefined;
  isMe: boolean;
  editing?: boolean;
  onEdit?: () => void;
  onEditDone?: () => void;
  onDirty?: () => void;
  onClose?: () => void;
  /** "Discard changes?" while closing with unsaved changes */
  confirm?: ReactNode;
  /** Where the editor's Cancel · Save stick: the pop-up's foot, or above the tab bar on the own page */
  footerClass?: string;
}

export function ProfileCard({ user, isMe, editing = false, onEdit, onEditDone, onDirty, onClose, confirm, footerClass = "bottom-0" }: CardProps) {
  const t = useTranslations("profile.card");
  const store = useStore();
  const viewAs = useDevSetting("viewAs");
  const now = useNow();
  const [bioOpen, setBioOpen] = useState(false);
  const viewerId = store.currentUserId;
  const ctx: ViewContext = !user ? "anonymous" : isMe ? "self" : (viewAsContext(viewAs) ?? viewContextOf(store, user.id, viewerId));
  // Hooks first, always (CLAUDE.md "Hydration"): the rows even when nothing of them is shown. The languages stand under the name.
  const rows = useLivingRows(user ?? PLACEHOLDER, ctx, { languages: false });

  const band = (name?: ReactNode) => (
    <div className="relative h-14 shrink-0 bg-surface">
      {/* The name in the band (white), right of the avatar, at the band's foot. */}
      {name && <div className="absolute bottom-3 left-[152px] right-4 md:left-[156px]">{name}</div>}
      <div className="absolute right-3 top-3 flex items-center gap-1">
        {isMe && !editing && onEdit && (
          <button type="button" onClick={onEdit} aria-label={t("edit")} className={BAND_ROUND}>
            <Pencil aria-hidden className="size-5" />
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} aria-label={t("close")} className={BAND_ROUND}>
            <X aria-hidden className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
  // Not there, blocked or private: one quiet line under the band (nobody is ever browsed).
  const note = (text: string) => (
    <article className="bg-surface">
      {band()}
      <p id="profile-card-name" className="px-6 py-7 text-body-lg text-ink">
        {text}
      </p>
    </article>
  );
  if (!user) return note(t("notFound"));
  if (isBlocked(store, user.id)) return note(t("blocked", { name: firstName(user) }));
  if (!canSee(store, user, "firstName", ctx)) return note(t("privateTitle"));

  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  // Counted from completed Houses (host or crew) – never typed: Y = different people, without yourself.
  const metrics = today && canSee(store, user, "numbers", ctx) ? profileMetrics(store, user, today) : null;
  const trust = metrics && (
    <p data-profile-trust className="text-small text-muted">
      <span aria-hidden className="mr-1.5">
        {metrics.houses > 0 ? "🏠" : "✨"}
      </span>
      {metrics.houses > 0 ? t("trust", { houses: metrics.houses, people: metrics.livedWith }) : t("newHere")}
    </p>
  );

  if (editing && isMe)
    return (
      <article aria-labelledby="profile-card-name" className="flex max-h-[90vh] flex-col bg-surface">
        {band()}
        <ProfileEditForm user={user} trust={trust} onDone={() => onEditDone?.()} onDirty={() => onDirty?.()} confirm={confirm} footerClass={footerClass} />
      </article>
    );

  const see = (field: Parameters<typeof canSee>[2]) => canSee(store, user, field, ctx);
  const photo = profilePhotoFor(store, user, viewerId, ctx);
  const bio = see("bio") ? user.bio : "";
  const longBio = Boolean(bio && (bio.length > LONG_BIO || bio.includes("\n")));
  const socials = see("socials") && (user.socials ?? []).length > 0;
  const languages = see("living") ? user.languages : [];

  const country = see("location") || see("living") ? user.country : "";
  return (
    // All at a glance (CLAUDE.md "House-Seite + Profil-Popup"): fits 1280×800 without scrolling; only windows under 700px high scroll.
    <article aria-labelledby="profile-card-name" data-profile-card-new className="flex max-h-[90vh] flex-col overflow-y-auto bg-surface">
      {/* The compact head on the pop-up's own surface (no dark band): avatar ~72px, name + verified (in the text colour), country · languages
          and the links as small chips; ✎ and × top right. */}
      <header data-profile-head style={headWash(userAccentOf(user))} className="flex shrink-0 items-start gap-4 px-6 pb-4 pt-5">
        <PersonPhoto src={photo} alt="" name={user.name} size={72} className="size-[72px] shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="profile-card-name" className="flex min-w-0 items-center gap-1.5 text-h3 text-ink">
            <span className="truncate">{publicName(user, viewerId)}</span>
            {user.idVerified === true && see("verified") && (
              <span tabIndex={0} role="img" aria-label={t("idVerified")} data-tooltip-info={t("idVerified")} className="inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)">
                <BadgeCheck aria-hidden className="size-5 text-ink" />
              </span>
            )}
          </h2>
          {(country || languages.length > 0) && (
            <p className="text-small text-muted">
              {country}
              {country && languages.length > 0 && " · "}
              {languages.map((l, i) => (
                <span key={l} className="whitespace-nowrap">
                  {i > 0 && ", "}
                  <span aria-hidden>{languageFlag(l)} </span>
                  {l}
                </span>
              ))}
            </p>
          )}
          {/* Who they are on Simpulo (CLAUDE.md "Profil-Popup: Aktionen nach Kontext"): their coming Houses, the experience, whom you both know. */}
          {today && <ProfileHeadFacts user={user} today={today} />}
          {trust}
          {socials && <SocialLinks user={user} variant="full" tone="light" className="mt-1 [&_a]:h-7 [&_a]:text-caption" />}
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-1">
          {isMe && onEdit && (
            <button type="button" onClick={onEdit} aria-label={t("edit")} className={BAND_ROUND}>
              <Pencil aria-hidden className="size-5" />
            </button>
          )}
          {onClose && (
            <button type="button" onClick={onClose} aria-label={t("close")} className={BAND_ROUND}>
              <X aria-hidden className="size-5" />
            </button>
          )}
        </div>
      </header>
      <div className="flex flex-col gap-4 px-6 pb-6">
        {/* Two columns: About + the counts left, Into + Can share right. */}
        {/* Without About, Into and Can share take the left column – one column, no empty half (CLAUDE.md "Profil-Popup: Aktionen aufgeräumt"). */}
        <div className={cn("grid gap-4", bio && "md:grid-cols-2 md:gap-6")}>
          <div className={cn("flex min-w-0 flex-col gap-3", !bio && "hidden")}>
            {bio && (
              <section aria-labelledby="profile-card-about">
                <h3 id="profile-card-about" className={EYEBROW}>
                  {t("sections.about")}
                </h3>
                <p className="mt-1.5 text-body text-ink">
                  <span className={cn("whitespace-pre-line", !bioOpen && "line-clamp-3")}>{bio}</span>
                  {longBio && (
                    <button type="button" onClick={() => setBioOpen((o) => !o)} aria-expanded={bioOpen} className="font-semibold text-ink underline-offset-4 hover:underline">
                      {bioOpen ? t("less") : t("more")}
                    </button>
                  )}
                </p>
              </section>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-3 [&_ul]:mt-1.5 [&_li]:h-7">
            {/* Interests and skills (CLAUDE.md "Interessen, Skills, Crew-Art"): only what is filled in. */}
            {canSee(store, user, "bio", ctx) && <IntoSkillsView into={user.into} skills={user.canShare} eyebrow={EYEBROW} />}
          </div>
        </div>
        {rows.length > 0 && (
          <section aria-labelledby="profile-card-gtk">
            <h3 id="profile-card-gtk" className={EYEBROW}>
              {t("sections.goodToKnow")}
            </h3>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 md:grid-cols-3">
              {rows.map((r) => (
                <li key={r.key} className="flex min-w-0 items-center gap-1.5 text-small text-ink">
                  <span aria-hidden className="w-4 shrink-0 text-center text-caption">
                    {r.emoji}
                  </span>
                  <span className="truncate" title={r.text}>
                    {r.text}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {/* Memories (CLAUDE.md "Andenken-Gruppenfoto"): the group photos this person confirmed – only those of Houses the viewer lived in too. */}
        <ProfileMemories user={user} />
        {/* Someone else's card: the actions follow where it opened and what you are to each other (CLAUDE.md "Profil-Popup: Aktionen nach
            Kontext") – no saving people, no "Open a new House with …" for strangers. */}
        {!isMe && today && <ProfileActions user={user} today={today} />}
      </div>
    </article>
  );
}

/** The person to lay the hooks on while there's none (the hooks run before the early returns). */
const PLACEHOLDER = { id: "", name: "", photos: [], languages: [] } as unknown as User;

/**
 * "Message" (the action row's left third): the crew chat of the latest House you both were in, else a direct chat (Lived with and Friends straight away, anyone
 * else a request); logged out first the sign-in.
 */
function ProfileMemories({ user }: { user: User }) {
  const tg = useTranslations("groupPhoto");
  const store = useStore();
  const f = useFormat();
  const stays = store.stays.filter((s) => s.groupPhoto?.confirmed.includes(user.id) && isCrewMember(store, s, store.currentUserId)).toSorted((a, b) => b.startDate.localeCompare(a.startDate));
  if (stays.length === 0) return null;
  return (
    <section aria-labelledby="profile-card-memories" data-profile-memories>
      <h3 id="profile-card-memories" className={EYEBROW}>
        {tg("memories")}
      </h3>
      <ul className="mt-2.5 grid grid-cols-2 gap-2">
        {stays.slice(0, 4).map((s) => (
          <li key={s.id}>
            <Link href={`/houses/${s.id}`} className="block overflow-hidden rounded-xl bg-(--group-bg)">
              {/* eslint-disable-next-line @next/next/no-img-element -- the crew's own photo (a data URL in the mock) */}
              <img src={s.groupPhoto!.src} alt={tg("alt", { place: s.location?.city || s.city })} className="aspect-[4/3] w-full object-cover" />
              <span className="block truncate px-2 py-1.5 text-small text-muted">{[s.location?.city || s.city, f.stayDates(s)].join(" · ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Mar" of a "YYYY-MM…" day. */
function useMonthShort(): (iso: string) => string {
  const locale = useFormatLocale();
  return (iso) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 7)}-15T00:00:00Z`));
}

/**
 * The head's facts: the person's current and coming Houses ("Hosting Surf Bali · Mar", "In IRL Bangkok · Feb" – at most 2, then "+n", each
 * to the House page; a House they host is public, one they're a guest in only for its own crew, their crew mates and friends) and whom you
 * both know ("You both know Lena +1" – only when there's someone).
 */
function ProfileHeadFacts({ user, today }: { user: User; today: string }) {
  const t = useTranslations("profile.card");
  const store = useStore();
  const month = useMonthShort();
  const me = store.currentUserId;
  const close = useProfileModal().closeProfile;
  const relation = relationOf(store, me, user.id);
  const plans = personPlans(store, user.id, today).filter(({ stay, role }) => role === "host" || me === user.id || relation !== "stranger" || (me && (stay.hostId === me || isCrewMember(store, stay, me))));
  const shared = sharedPeople(store, me, user.id);
  return (
    <>
      {plans.length > 0 && (
        <p data-profile-plans className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-small text-ink">
          {plans.slice(0, 2).map(({ stay, role }, i) => (
            <span key={stay.id} className="inline-flex min-w-0 items-center gap-1.5">
              {i > 0 && <span aria-hidden className="text-muted">·</span>}
              <Link href={`/house/${stay.slug}`} onClick={close} className="truncate font-semibold underline-offset-4 hover:underline">
                {t(role === "host" ? "planHost" : "planMember", { house: shortNameOf(stay), month: month(stay.startDate) })}
              </Link>
            </span>
          ))}
          {plans.length > 2 && <span className="text-muted">{t("plansMore", { count: plans.length - 2 })}</span>}
        </p>
      )}
      {shared.length > 0 && (
        <p data-profile-shared className="text-small text-muted">
          {t("bothKnow", {
            names: shared.length > 2 ? t("bothKnowMore", { names: shared.slice(0, 2).map(firstName).join(", "), count: shared.length - 2 }) : shared.map(firstName).join(" & "),
          })}
        </p>
      )}
    </>
  );
}

const ACTION_BASE = "inline-flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-body font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
const SECONDARY = cn(ACTION_BASE, "bg-(--fill) text-ink hover:bg-[color-mix(in_oklab,var(--fill)_88%,var(--text))]");

/** The head's soft wash (CLAUDE.md "Profil-Popup: Aktionen aufgeräumt"): the profile photo's colour fading into the card – dezent, light and dark the same mix. */
function headWash(accent: string | undefined): CSSProperties | undefined {
  if (!accent) return undefined;
  return { backgroundImage: `linear-gradient(to bottom, color-mix(in oklab, ${accent} 18%, var(--surface)), var(--surface))` };
}

/** How many actions show as buttons (CLAUDE.md "Profil-Popup: Aktionen aufgeräumt"); the rest go into the "⋯" menu. */
const VISIBLE_ACTIONS = 2;

/**
 * The card's actions, decided by getProfileActions (lib/profile) – the first one is the primary (CLAUDE.md "Profil-Popup: Aktionen
 * aufgeräumt"): at most two buttons in ONE row, the same height and width (half each; one left – full width); any further action in a small
 * "⋯" menu at the row's end, opening upward inside the card (the pop-up sits over every page layer, a portal menu would be under it).
 */
function ProfileActions({ user, today }: { user: User; today: string }) {
  const t = useTranslations("profile.card");
  const store = useStore();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const origin = useProfileOrigin();
  const { closeProfile } = useProfileModal();
  const month = useMonthShort();
  const message = useMessagePerson(user);
  const anchor = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [inviting, setInviting] = useState(false);
  const [more, setMore] = useState(false);
  const me = store.currentUserId;
  const actions = getProfileActions(me, user.id, origin.context, store, today);
  if (actions.length === 0) return null;
  const fits = invitableHouses(store, me, user.id, today).map(({ stay, city, month: m }) => ({ stay, reason: t("fits", { city, month: month(m) }) }));
  const houseId = origin.context.kind === "house" ? origin.context.stayId : null;
  const stay = houseId ? store.stays.find((s) => s.id === houseId) : undefined;

  const run: Record<ProfileAction, () => void> = {
    requestToJoin: () => {
      closeProfile();
      origin.onJoin?.();
    },
    askQuestion: () =>
      requireAuth(
        () => {
          if (!stay) return;
          const id = store.openDirectThread(stay.id, user.id);
          if (!id) return;
          sayHiDraft(id, t("askDraft", { name: firstName(user), house: shortNameOf(stay) }));
          closeProfile();
          router.push(`/messages/${id}`);
        },
        { reason: "message" },
      ),
    inviteToHouse: () => setInviting((o) => !o),
    startTogether: () => requireAuth(() => router.push(withEntry(inviteHref(user.id), "planWith")), { reason: "open" }),
    message,
  };
  const icon: Record<ProfileAction, ReactNode> = {
    requestToJoin: <CirclePlus aria-hidden className="size-4 shrink-0" />,
    askQuestion: <HelpCircle aria-hidden className="size-4 shrink-0" />,
    inviteToHouse: <UserPlus aria-hidden className="size-4 shrink-0" />,
    startTogether: <Plus aria-hidden className="size-4 shrink-0" />,
    message: <MessageCircle aria-hidden className="size-4 shrink-0" />,
  };
  // "Invite to my House" in Find people; next to "Start a House together" (crew mates, friends) just "Invite".
  const label = (a: ProfileAction) => (a === "inviteToHouse" ? (origin.context.kind === "findPeople" ? t("inviteToMine") : t("invite")) : a === "message" ? t("messageShort") : t(a));
  const shown = actions.slice(0, VISIBLE_ACTIONS);
  const rest = actions.slice(VISIBLE_ACTIONS);
  // The invite panel hangs at its own button – or at "⋯" when the invite sits in the menu.
  const inviteAnchor = rest.includes("inviteToHouse") ? moreRef : anchor;
  return (
    <div data-profile-actions className={cn("relative grid gap-2", rest.length > 0 ? (shown.length > 1 ? "grid-cols-[1fr_1fr_auto]" : "grid-cols-[1fr_auto]") : shown.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
      {shown.map((a, i) => (
        <button
          key={a}
          ref={a === "inviteToHouse" ? anchor : undefined}
          type="button"
          onClick={run[a]}
          aria-expanded={a === "inviteToHouse" ? inviting : undefined}
          aria-label={a === "message" ? t("message", { name: firstName(user) }) : undefined}
          className={i === 0 ? cn(ACTION_BASE, "bg-(--action-bg) text-(--action-text) hover:bg-(--action-hover)") : SECONDARY}
        >
          {icon[a]}
          <span className="truncate">{label(a)}</span>
        </button>
      ))}
      {rest.length > 0 && (
        <button ref={moreRef} type="button" onClick={() => setMore((o) => !o)} aria-expanded={more} aria-haspopup="menu" aria-label={t("moreActions")} className={cn(SECONDARY, "w-11 px-0")}>
          <MoreHorizontal aria-hidden className="size-5" />
        </button>
      )}
      {more && (
        <div role="menu" className="absolute bottom-full right-0 z-10 mb-2 flex min-w-56 flex-col rounded-2xl bg-(--surface-elevated) p-1.5 shadow-(--shadow-md)">
          {rest.map((a) => (
            <button
              key={a}
              type="button"
              role="menuitem"
              onClick={() => {
                setMore(false);
                run[a]();
              }}
              className="flex h-11 items-center gap-2.5 rounded-xl px-3 text-left text-body text-ink hover:bg-ink/6"
            >
              {icon[a]}
              {label(a)}
            </button>
          ))}
        </div>
      )}
      {inviting && <InviteToHousePanel user={user} today={today} anchor={inviteAnchor} layer="z-[80]" fits={fits} onClose={() => setInviting(false)} />}
    </div>
  );
}

/** "Message": the crew chat of the last House you shared, else a direct chat (after sign-in). */
function useMessagePerson(user: User) {
  const store = useStore();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  return () =>
    requireAuth(
      () => {
        const me = store.currentUserId;
        if (!me) return;
        const shared = store.stays
          .filter((s) => (s.hostId === me || isCrewMember(store, s, me)) && (s.hostId === user.id || isCrewMember(store, s, user.id)))
          .toSorted((a, b) => b.startDate.localeCompare(a.startDate))[0];
        if (shared) return router.push(`/messages/${crewThreadId(shared.id)}`);
        const id = store.openPersonThread(user.id);
        if (id) router.push(`/messages?id=${id}`);
      },
      { reason: "message" },
    );
}

/* ───────────────────────── Editing ───────────────────────── */

interface Draft {
  photo: string | undefined;
  name: string;
  languages: string[];
  bio: string;
  socials: SocialLink[];
  living: Living;
  lookingFor: string;
  into: IntoKey[];
  canShare: string[];
}

/**
 * Editing in the card (CLAUDE.md "Profil als Karte"): photo (a click on the avatar, a local preview – no upload), first name, languages
 * (at least one), bio (at most 140), links, "Good to know" (all optional). Required: photo, first name, a language, the bio – Save stays off
 * until they're there, the missing ones are marked. Save writes into the own user's mock state (store.updateCurrentUser).
 */
function ProfileEditForm({ user, trust, onDone, onDirty, confirm, footerClass }: { user: User; trust: ReactNode; onDone: () => void; onDirty: () => void; confirm: ReactNode; footerClass: string }) {
  const t = useTranslations("profile.card");
  const te = useTranslations("profile.card.editing");
  const tl = useTranslations("profile.living");
  const tc = useTranslations("crewProfile");
  const store = useStore();
  const showToast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const living = livingOf(user);
  const [draft, setDraft] = useState<Draft>(() => ({
    photo: user.photos[0],
    name: user.name,
    languages: user.languages,
    bio: user.bio ?? "",
    socials: user.socials ?? [],
    living,
    lookingFor: user.lookingFor?.[0] ?? "",
    into: user.into ?? [],
    canShare: user.canShare ?? [],
  }));
  const [langQuery, setLangQuery] = useState("");
  const [adding, setAdding] = useState<SocialPlatform | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [socialValue, setSocialValue] = useState("");
  const [socialError, setSocialError] = useState(false);

  const update = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    onDirty();
  };
  const setLiving = (patch: Partial<Living>) => update({ living: { ...draft.living, ...patch } });

  const missing = [
    !draft.photo && t("sections.photo"),
    !draft.name.trim() && t("sections.name"),
    draft.languages.length === 0 && t("sections.languages"),
    !draft.bio.trim() && t("sections.about"),
  ].filter((x): x is string => Boolean(x));
  const bioTooLong = draft.bio.length > BIO_MAX;
  const canSave = missing.length === 0 && !bioTooLong;
  const answers = (Object.keys(CHOICES) as ChoiceField[]).filter((f) => draft.living[f]).length + (draft.living.workText?.trim() ? 1 : 0) + (draft.lookingFor.trim() ? 1 : 0);

  const pickPhoto = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    // Local only (mock): the picture as a data URL – no upload backend.
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" && update({ photo: reader.result });
    reader.readAsDataURL(file);
  };
  const addSocial = () => {
    if (!adding) return;
    const value = normalizeSocialValue(adding, socialValue);
    const ok = adding === "website" ? isValidWebsite(value) : isValidHandle(value);
    if (!ok) return setSocialError(true);
    update({ socials: [...draft.socials.filter((s) => !(s.platform === adding && s.value === value)), { platform: adding, value }] });
    setAdding(null);
    setSocialValue("");
    setSocialError(false);
  };
  const save = () => {
    if (!canSave) return;
    const nextLiving: Living = { ...draft.living, workText: draft.living.workText?.trim() || undefined };
    store.updateCurrentUser({
      name: draft.name.trim(),
      photos: draft.photo ? [draft.photo, ...user.photos.filter((p) => p !== draft.photo).slice(1)] : user.photos,
      languages: draft.languages,
      bio: draft.bio.trim(),
      socials: draft.socials,
      living: nextLiving,
      houseVibe: livingToVibe(nextLiving, user.houseVibe),
      lookingFor: draft.lookingFor.trim() ? [draft.lookingFor.trim()] : [],
      into: draft.into,
      canShare: draft.canShare,
    });
    showToast(te("saved"));
    onDone();
  };

  const langsFull = draft.languages.length >= LANGUAGES_MAX;
  const linksFull = draft.socials.length >= LINKS_MAX;
  const query = langQuery.trim().toLowerCase();
  const langOptions = (query ? LANGUAGES.map((l) => l.name).filter((n) => n.toLowerCase().includes(query)) : COMMON_LANGUAGES).filter((n) => !draft.languages.includes(n)).slice(0, 8);
  const req = (missingNow: boolean) => missingNow && <span className="ml-2 normal-case tracking-normal text-danger">{te("required")}</span>;
  const field = "h-11 w-full rounded-full bg-(--fill) px-4 text-body text-ink outline-none placeholder:text-muted focus-visible:ring-[1.5px] focus-visible:ring-ink";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Photo + name – the head that stays: the avatar opens the file picker (a preview right here), the name under the band. */}
      <div className="relative z-10 -mt-14 flex shrink-0 gap-4 px-6 md:px-7">
        <button type="button" onClick={() => fileRef.current?.click()} aria-label={draft.photo ? te("changePhoto") : te("addPhoto")} className={cn("group relative shrink-0 rounded-full ring-4 ring-surface", !draft.photo && "outline-2 outline-danger")}>
          <PersonPhoto src={draft.photo} alt="" name={draft.name || user.name} size={112} className="size-28" />
          <span aria-hidden className="absolute inset-0 grid place-items-center rounded-full bg-shade/35 text-on-image opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100">
            <Camera className="size-6" />
          </span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => pickPhoto(e.target.files?.[0])} />
        <label className="min-w-0 flex-1 pt-[64px]">
          <span id="profile-card-name" className={EYEBROW}>
            {t("sections.name")}
            {req(!draft.name.trim())}
          </span>
          <input value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder={te("namePlaceholder")} maxLength={40} className={cn(field, "mt-1.5")} aria-invalid={!draft.name.trim() || undefined} />
        </label>
      </div>
      {/* Above 90vh only this part scrolls. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 md:px-7">
      {!draft.photo && <p className="mt-2 text-small text-danger">{te("addPhoto")}</p>}

      <div className="mt-7 flex flex-col gap-7 pb-6">
        {/* Languages – at least one. */}
        <section aria-labelledby="edit-languages">
          <h3 id="edit-languages" className={EYEBROW}>
            {t("sections.languages")}
            {req(draft.languages.length === 0)}
          </h3>
          {draft.languages.length > 0 && (
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {draft.languages.map((l, i) => (
                <li key={`${user.id}-${i}`}>
                  <PanelCapsule on onClick={() => update({ languages: draft.languages.filter((x) => x !== l) })} aria-label={te("remove", { name: l })}>
                    {languageFlag(l)} {l} <X aria-hidden className="size-3.5" />
                  </PanelCapsule>
                </li>
              ))}
            </ul>
          )}
          <input value={langQuery} onChange={(e) => setLangQuery(e.target.value)} placeholder={te("languagesSearch")} aria-label={te("languagesSearch")} disabled={langsFull} className={cn(field, "mt-3 disabled:opacity-50")} />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {langsFull && <p className="text-small text-muted">{te("max", { count: LANGUAGES_MAX })}</p>}
            {langOptions.map((l) => (
              <PanelCapsule
                key={l}
                disabled={langsFull}
                className="disabled:cursor-not-allowed disabled:opacity-45"
                onClick={() => {
                  update({ languages: [...draft.languages, l] });
                  setLangQuery("");
                }}
              >
                <Plus aria-hidden className="size-3.5" /> {l}
              </PanelCapsule>
            ))}
            {query && langOptions.length === 0 && <p className="text-small text-muted">{te("noLanguage")}</p>}
          </div>
          {draft.languages.length === 0 && <p className="mt-2 text-small text-danger">{te("languagesHint")}</p>}
        </section>

        {/* Bio – at most 140, with three openers to tap. */}
        <section aria-labelledby="edit-bio">
          <div className="flex items-baseline justify-between gap-3">
            <h3 id="edit-bio" className={EYEBROW}>
              {t("sections.about")}
              {req(!draft.bio.trim())}
            </h3>
            <span className={cn("text-small tabular-nums", bioTooLong ? "text-danger" : "text-muted")}>{te("bioCount", { count: draft.bio.length, max: BIO_MAX })}</span>
          </div>
          <textarea
            value={draft.bio}
            onChange={(e) => update({ bio: e.target.value.length > BIO_MAX && e.target.value.length > draft.bio.length ? draft.bio : e.target.value })}
            placeholder={te("bioPlaceholder")}
            rows={3}
            aria-labelledby="edit-bio"
            aria-invalid={!draft.bio.trim() || bioTooLong || undefined}
            className="mt-2 w-full resize-none rounded-[20px] bg-(--fill) px-4 py-3 text-body text-ink outline-none placeholder:text-muted focus-visible:ring-[1.5px] focus-visible:ring-ink"
          />
          <p className="mt-2 text-small text-muted">{te("bioIdeas")}</p>
          <div className="mt-2 flex flex-col gap-1.5">
            {(["a", "b", "c"] as const).map((k) => (
              <button key={k} type="button" onClick={() => update({ bio: te(`bioExamples.${k}`) })} className="w-fit rounded-2xl bg-(--fill) px-3 py-2 text-left text-small text-ink transition-colors duration-150 hover:bg-ink/10">
                {te(`bioExamples.${k}`)}
              </button>
            ))}
          </div>
        </section>

        {/* Links: pills with ×, "+ Add social" – a handle or a valid link. */}
        <section aria-labelledby="edit-links">
          <h3 id="edit-links" className={EYEBROW}>
            {t("sections.links")}
            <span className="ml-2 normal-case tracking-normal">{te("optional")}</span>
          </h3>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {draft.socials.map((s) => (
              <li key={`${s.platform}-${s.value}`}>
                <PanelCapsule on onClick={() => update({ socials: draft.socials.filter((x) => x !== s) })} aria-label={te("remove", { name: s.value })}>
                  <span className="max-w-[220px] truncate">{s.platform === "website" ? s.value.replace(/^https?:\/\/(www\.)?/, "") : `@${s.value}`}</span>
                  <X aria-hidden className="size-3.5" />
                </PanelCapsule>
              </li>
            ))}
            <li>
              <PanelCapsule onClick={() => setPickOpen((o) => !o)} aria-expanded={pickOpen} disabled={linksFull} className="disabled:cursor-not-allowed disabled:opacity-45">
                <Plus aria-hidden className="size-3.5" /> {te("addSocial")}
              </PanelCapsule>
            </li>
            {linksFull && <li className="self-center text-small text-muted">{te("max", { count: LINKS_MAX })}</li>}
          </ul>
          {pickOpen && !linksFull && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SOCIAL_CHOICES.map((p) => (
                <PanelCapsule
                  key={p}
                  on={adding === p}
                  onClick={() => {
                    setAdding(p);
                    setSocialError(false);
                  }}
                >
                  {te(`socialNames.${p as "instagram"}`)}
                </PanelCapsule>
              ))}
            </div>
          )}
          {pickOpen && adding && !linksFull && (
            <div className="mt-2.5 flex gap-2">
              <input
                value={socialValue}
                onChange={(e) => {
                  setSocialValue(e.target.value);
                  setSocialError(false);
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSocial())}
                placeholder={adding === "website" ? te("websitePlaceholder") : te("socialPlaceholder")}
                aria-label={te(`socialNames.${adding as "instagram"}`)}
                aria-invalid={socialError || undefined}
                inputMode={adding === "website" ? "url" : "text"}
                className={field}
              />
              <button type="button" onClick={addSocial} disabled={!socialValue.trim()} className={buttonStyles("secondary", "md", "min-w-0 shrink-0")}>
                {te("socialAdd")}
              </button>
            </div>
          )}
          {socialError && <p className="mt-1.5 text-small text-danger">{te("socialInvalid")}</p>}
        </section>

        {/* The trust line: counted, never typed. */}
        {trust && (
          <div>
            {trust}
            <p className="mt-0.5 text-small text-muted">{t("trustHint")}</p>
          </div>
        )}

        {/* Interests and skills – optional, tapping instead of typing (skills: free short chips). */}
        <section aria-labelledby="edit-into">
          <h3 id="edit-into" className={EYEBROW}>
            {tc("editInto")}
            <span className="ml-2 normal-case tracking-normal">{te("optional")}</span>
          </h3>
          <p className="mt-1.5 text-small text-muted">{tc("editIntoHint")}</p>
          <IntoChips value={draft.into} onChange={(into) => update({ into })} className="mt-3" />
        </section>
        <section aria-labelledby="edit-skills">
          <h3 id="edit-skills" className={EYEBROW}>
            {tc("editSkills")}
            <span className="ml-2 normal-case tracking-normal">{te("optional")}</span>
          </h3>
          <p className="mb-3 mt-1.5 text-small text-muted">{tc("editSkillsHint")}</p>
          <SkillsField value={draft.canShare} onChange={(canShare) => update({ canShare })} />
        </section>

        {/* Good to know – all optional, one choice per group. */}
        <section aria-labelledby="edit-gtk">
          <h3 id="edit-gtk" className={EYEBROW}>
            {t("sections.goodToKnow")}
            <span className="ml-2 normal-case tracking-normal">{te("optional")}</span>
          </h3>
          {answers < GOOD_TO_KNOW_NUDGE && <p className="mt-1.5 text-small text-ink">{te("goodToKnowHint")}</p>}
          <div className="mt-3 flex flex-col gap-4">
            {(Object.keys(CHOICES) as ChoiceField[]).map((f) => (
              <fieldset key={f} className="min-w-0">
                <legend className="mb-2 text-small text-muted">{tl(`fields.${f}`)}</legend>
                <div role="radiogroup" aria-label={tl(`fields.${f}`)} className="flex flex-wrap gap-2">
                  {CHOICES[f].map((v) => {
                    const on = draft.living[f] === v;
                    return (
                      <PanelCapsule key={v} role="radio" aria-checked={on} on={on} onClick={() => setLiving({ [f]: on ? undefined : v })}>
                        {(LIVING_EMOJI[f] as Record<string, string>)[v]} {tl(`${f}.${v}` as Parameters<typeof tl>[0])}
                      </PanelCapsule>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <label className="min-w-0">
              <span className="mb-2 block text-small text-muted">{tl("fields.work")}</span>
              <input value={draft.living.workText ?? ""} onChange={(e) => setLiving({ workText: e.target.value })} maxLength={WORK_MAX} placeholder={te("workPlaceholder")} className={field} />
              <span className="mt-2 flex flex-wrap gap-2">
                {(["a", "b", "c", "d"] as const).map((k) => (
                  <PanelCapsule key={k} on={draft.living.workText === te(`workSuggestions.${k}`)} onClick={() => setLiving({ workText: te(`workSuggestions.${k}`) })}>
                    {te(`workSuggestions.${k}`)}
                  </PanelCapsule>
                ))}
              </span>
            </label>
            <label className="min-w-0">
              <span className="mb-2 flex items-baseline justify-between text-small text-muted">
                {te("lookingFor")}
                <span className="tabular-nums">{te("bioCount", { count: draft.lookingFor.length, max: LOOKING_MAX })}</span>
              </span>
              <input value={draft.lookingFor} onChange={(e) => update({ lookingFor: e.target.value })} maxLength={LOOKING_MAX} placeholder={te("lookingForPlaceholder")} className={field} />
            </label>
          </div>
        </section>
      </div>
      </div>

      {/* Cancel · Save – the card's foot, always in view; Save off until the required fields are there. */}
      <div className={cn("flex shrink-0 flex-col gap-3 bg-surface px-6 pb-5 pt-3 md:px-7", footerClass === "bottom-0" ? undefined : "max-md:pb-[calc(var(--tabbar-safe)+12px)]")}>
        {confirm}
        {missing.length > 0 && <p className="text-small text-danger">{te("missing", { list: missing.join(" · ") })}</p>}
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onDone} className={buttonStyles("tertiary", "md", "-ml-4")}>
            {te("cancel")}
          </button>
          <button type="button" onClick={save} disabled={!canSave} className={buttonStyles("primary", "md", "min-w-[140px]")}>
            {te("save")}
          </button>
        </div>
      </div>
    </div>
  );
}
