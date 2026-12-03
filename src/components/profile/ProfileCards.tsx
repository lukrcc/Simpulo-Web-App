"use client";

// The profile around one question (CLAUDE.md "Profil: Wie ist es, mit dieser Person zu wohnen?"): beside the photo card "Living with {name}"
// (2–3) and Your people / "You & {Name}" (4, in ProfileView); the second row "Known for" (1–2) and "On the road" (3–4). Your own profile:
// a small pencil top right on hover – it opens that part's editor in a window (EditSectionSheet).
import { BadgeCheck, Pencil, Plus, Share } from "lucide-react";
import Link from "next/link";
import { appearsOnProfiles, canSee, profileHref, type ProfileField, type ViewContext } from "@/lib/privacy";
import { settingsOf } from "@/lib/store";
import { SocialLinks } from "@/components/SocialLinks";
import { LANGUAGES_EMOJI, LIVING_EMOJI, LIVING_FIELDS, livingOf } from "@/config/living";
import { isVerified } from "@/lib/verification";
import { useTranslations } from "next-intl";
import { type ReactNode } from "react";
import { Shelf } from "@/components/ui/Shelf";
import { openInviteFriends } from "@/lib/inviteFriends";
import { activeInForOf } from "@/lib/inFor";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import type { ProfileSectionKey } from "@/config/profile-sections";
import { completedStaysOf } from "@/lib/metrics/profile";
import { findUser, livedWithFor, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { friendsOf, livedWithPeople, peopleCounts } from "@/lib/yourPeople";
import { cn, firstName } from "@/lib/utils";

export const CARD = "relative rounded-(--card-radius) bg-surface p-6";

/** Your own profile: the pencil top right, on hover (always on touch); it opens that part's editor. */
export function EditPencil({ onEdit, label }: { onEdit: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={label}
      className="absolute right-3 top-3 z-10 inline-flex size-8 items-center justify-center rounded-full text-muted opacity-0 transition-opacity duration-150 hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
    >
      <Pencil aria-hidden className="size-3.5" />
    </button>
  );
}

/** "Add … +" on your own profile where a part is still empty (others don't see the line). */
function AddLine({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex w-fit items-center gap-1.5 text-body text-muted hover:text-ink">
      {label}
      <Plus aria-hidden className="size-3.5" />
    </button>
  );
}
/**
 * The person in ONE card (columns 1–3, CLAUDE.md "Profil: Kreis-Avatar und eine Karte"): the head – the face as a 120px circle (a click
 * opens it large), name + Verified, "Now in {place}", "{a} Houses · {b} lived with · {c} friends" (your own: lived with / friends filter the
 * list on the right) –, the bio, the living rows with their symbols in two columns, "Looking for" as capsules, and the foot: Been to (flags
 * from the Houses, not editable) · the links (mark + handle, three at most) · "Member since {month year}". Someone else's: what you share
 * ("You both speak German · both night owls") and "Message" / "Plan a House together" (`actions`).
 */
export type PeopleFilter = "all" | "lived" | "friends";
export function ProfileMainCard({ user, isMe, viewerId, today, photo, nowIn, ctx, bare = false, part, rowCols = 3, preview = false, onOpenPhoto, onOpenBio, onEdit, onShare, actions }: { user: User; isMe: boolean; viewerId: string | null; today: string; photo?: string; nowIn: string | null; /** Who looks – each part asks canSee (lib/privacy.ts) */ ctx: ViewContext; /** No card: free on the page's tone, top-aligned – the head, 40px, the bio, 24px the living rows, 24px "Looking for" (CLAUDE.md "Profile Feinschliff") */ bare?: boolean; /** Only the head (avatar, name, numbers, socials, actions – the dark band) or only the body (shared, bio, living rows in 3 columns, Looking for) – CLAUDE.md "Profile neu angeordnet" */ part?: "avatar" | "head" | "body"; /** The living rows' columns in the body (the dark head's right side: 2) */ rowCols?: 2 | 3; preview?: boolean; onOpenPhoto: () => void; onOpenBio: () => void; onEdit?: (s: ProfileSectionKey) => void; onFilter?: (f: PeopleFilter) => void; /** A public host page: the share symbol beside the name */ onShare?: () => void; actions?: ReactNode }) {
  const t = useTranslations("profile.grid");
  const tl = useTranslations("profile.living");
  const store = useStore();
  const word = (key: string) => tl(key as Parameters<typeof tl>[0]);
  const living = livingOf(user);
  const viewer = !isMe && viewerId ? findUser(store, viewerId) : undefined;
  const mine = viewer ? livingOf(viewer) : undefined;
  const houses = completedStaysOf(store, user.id, today);
  const counts = peopleCounts(store, user.id);
  const countries = canSee(store, user, "beenTo", ctx) ? ([...new Set(houses.map((s) => s.location.country).filter(Boolean))] as string[]) : [];
  // Private until a decision needs it (CLAUDE.md "Sichtbarkeit aller Profil-Angaben"): every part asks canSee.
  const see = (field: ProfileField) => canSee(store, user, field, ctx);
  const socials = see("socials") ? (user.socials ?? []) : [];
  const own = Boolean(isMe && onEdit);
  const rows: { key: string; emoji: string; text: string }[] = !canSee(store, user, "living", ctx) ? [] : [
    ...LIVING_FIELDS.flatMap((field) => {
      const value = living[field];
      if (!value) return [];
      const emoji = (LIVING_EMOJI[field] as Record<string, string>)[value];
      const text = field === "work" && value !== "off" ? tl("work.line", { hours: word(`work.${value}`), tz: living.workTz ?? "" }).trim() : word(`${field}.${value}`);
      return [{ key: field, emoji, text }];
    }),
    ...(user.languages.length ? [{ key: "languages", emoji: LANGUAGES_EMOJI, text: user.languages.join(", ") }] : []),
  ];
  // What you share – a shared language first (English aside), then the answers that say something.
  const shared = mine
    ? [
        ...user.languages.filter((l) => viewer?.languages.includes(l) && l !== "English").slice(0, 1).map((l) => tl("both.speak", { language: l })),
        living.rhythm && living.rhythm !== "flexible" && living.rhythm === mine.rhythm ? tl(`both.${living.rhythm}`) : null,
        living.order === "tidy" && mine.order === "tidy" ? tl("both.tidy") : null,
        living.social && living.social !== "balanced" && living.social === mine.social ? tl(`both.${living.social}`) : null,
        living.cooking === "cook" && mine.cooking === "cook" ? tl("both.cook") : null,
      ].filter((x): x is string => Boolean(x))
    : [];
  const sharedSpeaks = Boolean(shared[0] && user.languages.some((l) => shared[0] === tl("both.speak", { language: l })));
  const looking = user.lookingFor ?? [];
  // The head's type (CLAUDE.md "Profilkopf als Kapsel"): only three text sizes – the name (text-h1), the numbers (text-row) and the body
  // text (text-body, also the living rows, "Looking for", the bio, the labels) – and ONE capsule size (the social links, 44px). Nothing else.
  const avatarPart = (
    <button type="button" onClick={onOpenPhoto} disabled={!photo || preview} aria-label={t("openPhoto", { name: firstName(user) })} data-preview-part="photos" className="shrink-0 self-start rounded-full transition-transform duration-150 enabled:hover:scale-[0.98] md:self-center">
      <PersonPhoto src={photo} alt="" size={240} className="size-40 md:size-[220px]" />
    </button>
  );
  const stats: { key: string; value: number; label: string }[] = see("numbers")
    ? [
        { key: "houses", value: houses.length, label: t("stat.houses", { count: houses.length }) },
        { key: "lived", value: counts.lived, label: t("stat.lived") },
        { key: "friends", value: counts.friends, label: t("stat.friends", { count: counts.friends }) },
        ...(countries.length > 0 ? [{ key: "countries", value: countries.length, label: t("stat.countries", { count: countries.length }) }] : []),
      ]
    : [];
  const headPart = (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="flex items-center gap-2 text-h1 text-ink">
        <span className="truncate">{firstName(user)}</span>
        {isVerified(user) && <BadgeCheck aria-label={t("verified")} className="size-6 shrink-0 text-accent" />}
        {onShare && (
          <button type="button" onClick={onShare} aria-label={t("shareProfile")} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
            <Share aria-hidden className="size-[18px]" />
          </button>
        )}
      </p>
      {nowIn && <p className="-mt-2 text-body text-muted">{t("nowIn", { place: nowIn })}</p>}
      {socials.length > 0 && <SocialLinks user={user} variant="full" max={3} large tone="image" />}
      {/* The numbers as blocks: the number large, the label under it – not clickable, no hover. */}
      {stats.length > 0 && (
        <dl data-profile-numbers className="flex flex-wrap gap-x-8 gap-y-3">
          {stats.map((s) => (
            <div key={s.key} className="flex flex-col-reverse">
              <dt className="text-body text-muted">{s.label}</dt>
              <dd className="text-row tabular-nums text-ink">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {/* Someone else's: Message · Plan a House together · "···" under the details (never squeezing the name). */}
      {actions && <div>{actions}</div>}
    </div>
  );
  // "Looking for a, b and c" – a sentence in the living rows' style, at most 3, lowercase inside it (the data stays for recommendations).
  const lookingList = new Intl.ListFormat("en", { type: "conjunction" }).format(looking.slice(0, 3).map((w) => w.charAt(0).toLowerCase() + w.slice(1)));
  const longBio = Boolean(user.bio && (user.bio.length > 110 || user.bio.includes("\n")));
  const bodyPart = (
    <>
      {/* "You both speak German · both night owls" – a language reads with "You both", the rest with "You're both" when it comes first. */}
      {shared.length > 0 && (
        <p data-living-shared className="text-body font-semibold text-ink">
          {sharedSpeaks ? tl("youBoth", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") }) : tl("youreBothFirst", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") })}
        </p>
      )}
      {user.bio && see("bio") ? (
        <p className="max-w-[680px] text-body text-ink">
          <span data-bio className="line-clamp-2 whitespace-pre-line">{user.bio}</span>
          {longBio && (
            <button type="button" onClick={onOpenBio} className="font-semibold text-ink underline-offset-4 hover:underline">
              {t("more")}
            </button>
          )}
        </p>
      ) : (
        own && <AddLine label={t("addBio")} onClick={() => onEdit?.("about")} />
      )}
      {rows.length > 0 || looking.length > 0 ? (
        <ul data-living-rows className={cn("grid gap-x-8 gap-y-2.5", rowCols === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2")}>
          {rows.map((r) => (
            <li key={r.key} className="flex min-w-0 items-center gap-2.5 text-body text-ink">
              <span aria-hidden className="w-5 shrink-0 text-center">
                {r.emoji}
              </span>
              <span className="truncate">{r.text}</span>
            </li>
          ))}
          {looking.length > 0 && (
            <li data-looking-for className="col-span-full flex min-w-0 items-start gap-2.5 text-body text-ink">
              <span aria-hidden className="w-5 shrink-0 text-center">
                🔎
              </span>
              <span>{t("lookingLine", { list: lookingList })}</span>
            </li>
          )}
        </ul>
      ) : null}
      {rows.length === 0 && own && <AddLine label={t("addLivingStyle")} onClick={() => onEdit?.("vibe")} />}
      {looking.length === 0 && own && <AddLine label={t("addLookingFor")} onClick={() => onEdit?.("about")} />}
    </>
  );
  if (part === "avatar") return avatarPart;
  if (part === "head")
    return (
      <div aria-labelledby="profile-name" data-profile-card data-preview-part="basics" className="group min-w-0">
        {headPart}
      </div>
    );
  if (part === "body") return <section aria-label={t("aboutLabel", { name: firstName(user) })} data-profile-body className="flex min-w-0 flex-col gap-5">{bodyPart}</section>;
  return (
    <section aria-labelledby="profile-name" data-profile-card data-preview-part="basics" className={cn(bare ? "flex min-h-0 flex-col gap-6 [&>*:nth-child(2)]:mt-4" : cn(CARD, "flex min-h-0 flex-col gap-5 p-8"), "group")}>
      {headPart}
      {bodyPart}
    </section>
  );
}

/**
 * "Your people" as a sideways row (CLAUDE.md "Profile neu angeordnet"): a heading like "Going", the filter capsules All · Lived with · Friends
 * beside it, under it the people as a row to swipe (the House rows' carousel – ui/Shelf): a circle 96px, the name, the country; a click opens
 * their profile. No card around it. Someone else's profile: "You & {Name}" – only the people you both know (as each of them allows).
 */
/** The row shows at most this many people (then "See all"). */
const PEOPLE_ROW_MAX = 12;
export function PeopleRow({ user, isMe, viewerId, filter, onFilter, today }: { user: User; isMe: boolean; viewerId: string | null; filter: PeopleFilter; onFilter: (f: PeopleFilter) => void; today: string }) {
  const t = useTranslations("profile.grid");
  const tv = useTranslations("profile.view");
  const tr = useTranslations("common.ui.rows");
  const store = useStore();
  const removed = new Set(settingsOf(user).removedPeopleIds ?? []);
  const keep = (u: User) => !removed.has(u.id) && !u.deletedAt;
  let people: User[];
  if (isMe) {
    const lived = livedWithPeople(store, user.id).filter(keep);
    const friends = friendsOf(store, user.id).filter(keep);
    const list = filter === "lived" ? lived : filter === "friends" ? friends : [...new Map([...lived, ...friends].map((u) => [u.id, u])).values()];
    // The order (CLAUDE.md "Profile ohne Seiten-Scrollen"): the same "Next" place as you first, then the latest lived with, then friends.
    const mine = new Set(activeInForOf(store.inFor, user.id, today).map((x) => x.placeId));
    const sameNext = (u: User) => activeInForOf(store.inFor, u.id, today).some((x) => mine.has(x.placeId));
    const lastTogether = new Map(livedWithFor(store, user.id).map((e) => [e.user.id, e.endedAt]));
    people = list.toSorted((a, b) => Number(sameNext(b)) - Number(sameNext(a)) || (lastTogether.get(b.id) ?? "").localeCompare(lastTogether.get(a.id) ?? ""));
  } else {
    const theirs = new Set([...livedWithPeople(store, user.id), ...friendsOf(store, user.id)].map((u) => u.id));
    const friendIds = new Set(friendsOf(store, user.id).map((u) => u.id));
    people = viewerId ? [...livedWithPeople(store, viewerId), ...friendsOf(store, viewerId)].filter((u, i, all) => u.id !== user.id && theirs.has(u.id) && all.findIndex((x) => x.id === u.id) === i && appearsOnProfiles(u, friendIds.has(u.id) ? "friend" : "livedWith")) : [];
  }
  // A preview: at most PEOPLE_ROW_MAX; "See all →" opens Your people (list, search, filters). Only people you're connected with – no suggestions.
  const shown = people.slice(0, PEOPLE_ROW_MAX);
  const title = isMe ? tv("yourPeople") : t("youAnd", { name: firstName(user) });
  return (
    <section aria-labelledby="people-row-title" data-people-row>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="people-row-title" className="text-row text-ink">
          {title}
        </h2>
        {isMe && (
          <div className="flex flex-wrap items-center gap-1.5">
            <div role="tablist" aria-label={title} className="flex flex-wrap gap-1.5">
              {(["all", "lived", "friends"] as const).map((f) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => onFilter(f)} className={cn("press h-9 rounded-full px-4 text-body font-medium transition-colors duration-150", filter === f ? "bg-ink text-inverse" : "bg-(--fill) text-ink hover:bg-ink/8")}>
                  {t(`filter.${f}`)}
                </button>
              ))}
            </div>
            <Link href={filter === "friends" ? "/people?tab=friends" : "/people"} className="ml-3 inline-flex items-center gap-1.5 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
              {tr("seeAll")} →
            </Link>
          </div>
        )}
      </div>
      {!isMe && people.length === 0 ? (
        <p className="mt-4 text-body text-muted">{t("nothingInCommon")}</p>
      ) : (
        <Shelf variant="flat" hoverArrows top="mt-4">
          {/* Your own: "Invite" first – the window with your link, Copy/Share and the QR code "Scan to connect". */}
          {isMe && (
            <div className="w-32 shrink-0">
              <button type="button" onClick={openInviteFriends} data-people-invite className="flex flex-col items-start gap-2 text-left transition-[filter] duration-150 hover:brightness-90">
                <span className="grid size-30 place-items-center rounded-full bg-(--fill) text-ink">
                  <Plus aria-hidden className="size-7" strokeWidth={1.75} />
                </span>
                <span className="w-full truncate text-body font-medium text-ink">{t("invite")}</span>
                <span className="-mt-1.5 w-full truncate text-small text-muted">{t("inviteLine")}</span>
              </button>
            </div>
          )}
          {shown.map((person) => (
            <div key={person.id} className="w-28 shrink-0">
              <Link href={profileHref(person.id)} className="flex flex-col items-start gap-2 text-left transition-[filter] duration-150 hover:brightness-90">
                <PersonPhoto src={person.photos[0]} alt="" size={120} className="size-30" />
                <span className="w-full truncate text-body font-medium text-ink">{firstName(person)}</span>
                <span className="-mt-1.5 w-full truncate text-small text-muted">{person.country}</span>
              </Link>
            </div>
          ))}
        </Shelf>
      )}
      {isMe && people.length === 0 && <p className="mt-2 text-small text-muted">{t("peopleEmpty")}</p>}
    </section>
  );
}

