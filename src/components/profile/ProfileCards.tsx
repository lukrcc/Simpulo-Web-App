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
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import type { ProfileSectionKey } from "@/config/profile-sections";
import { consentsOf } from "@/lib/consent";
import { completedStaysOf } from "@/lib/metrics/profile";
import { findUser, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { friendsOf, livedWithPeople, peopleCounts } from "@/lib/yourPeople";
import { cn, countryFlag, firstName } from "@/lib/utils";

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
    <button type="button" onClick={onClick} className="inline-flex w-fit items-center gap-1.5 text-small font-medium text-muted hover:text-ink">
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
export function ProfileMainCard({ user, isMe, viewerId, today, photo, nowIn, ctx, bare = false, part, preview = false, onOpenPhoto, onOpenBio, onEdit, onFilter, onShare, actions }: { user: User; isMe: boolean; viewerId: string | null; today: string; photo?: string; nowIn: string | null; /** Who looks – each part asks canSee (lib/privacy.ts) */ ctx: ViewContext; /** No card: free on the page's tone, top-aligned – the head, 40px, the bio, 24px the living rows, 24px "Looking for" (CLAUDE.md "Profile Feinschliff") */ bare?: boolean; /** Only the head (avatar, name, numbers, socials, actions – the dark band) or only the body (shared, bio, living rows in 3 columns, Looking for) – CLAUDE.md "Profile neu angeordnet" */ part?: "head" | "body"; preview?: boolean; onOpenPhoto: () => void; onOpenBio: () => void; onEdit?: (s: ProfileSectionKey) => void; onFilter?: (f: PeopleFilter) => void; /** A public host page: the share symbol beside the name */ onShare?: () => void; actions?: ReactNode }) {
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
  const since = consentsOf(user).findLast((c) => c.kind === "terms")?.at;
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
  const number = (text: string, f?: PeopleFilter) =>
    onFilter && f ? (
      <button type="button" onClick={() => onFilter(f)} className="font-semibold text-ink underline-offset-4 hover:underline">
        {text}
      </button>
    ) : (
      <span className="text-ink">{text}</span>
    );
  const headPart = (
      <div className={cn("flex flex-col gap-6 md:flex-row", bare ? "md:items-center md:gap-10" : "md:items-start")}>
        <button type="button" onClick={onOpenPhoto} disabled={!photo || preview} aria-label={t("openPhoto", { name: firstName(user) })} data-preview-part="photos" className="shrink-0 self-start rounded-full transition-transform duration-150 enabled:hover:scale-[0.98] md:self-auto">
          <PersonPhoto src={photo} alt="" size={240} className={bare ? "size-40 md:size-60" : "size-[120px]"} />
        </button>
        <div className={cn("flex min-w-0 flex-col", bare ? "gap-2.5" : "gap-1.5")}>
          <p className="flex items-center gap-2 text-h1 text-ink">
            <span className="truncate">{firstName(user)}</span>
            {isVerified(user) && <BadgeCheck aria-label={t("verified")} className="size-6 shrink-0 text-accent" />}
            {onShare && (
              <button type="button" onClick={onShare} aria-label={t("shareProfile")} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
                <Share aria-hidden className="size-[18px]" />
              </button>
            )}
          </p>
          {/* "Now in {place} · Been to {flags}" – the flags from the Houses, not editable. */}
          <p className="flex flex-wrap items-center gap-x-2 text-body text-muted">
            {nowIn && <span>{t("nowIn", { place: nowIn })}</span>}
            {nowIn && countries.length > 0 && <span aria-hidden>·</span>}
            {countries.length > 0 && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  {t("beenTo")}
                  <span className="text-body" aria-label={countries.join(", ")} title={countries.join(", ")}>
                    {countries.map(countryFlag).join(" ")}
                  </span>
                </span>
              </>
            )}
          </p>
          {see("numbers") && <p data-profile-numbers className="flex flex-wrap items-center gap-x-2 text-body text-muted">
            {number(t("numHouses", { count: houses.length }))}
            <span aria-hidden>·</span>
            {number(t("numLived", { count: counts.lived }), "lived")}
            <span aria-hidden>·</span>
            {number(t("numFriends", { count: counts.friends }), "friends")}
          </p>}
          {since && <p className="text-small text-muted">{t("memberSince", { date: new Date(since).toLocaleDateString("en", { month: "short", year: "numeric" }) })}</p>}
          {socials.length > 0 && <SocialLinks user={user} variant="full" max={3} tone={part === "head" ? "image" : "light"} className="mt-1 flex-nowrap" />}
          {/* Someone else's: Message · Plan a House together · "···" under the details (never squeezing the name). */}
          {actions && <div className="mt-2">{actions}</div>}
        </div>
      </div>
  );
  const bodyPart = (
    <>
      {/* "You both speak German · both night owls" – a language reads with "You both", the rest with "You're both" when it comes first. */}
      {shared.length > 0 && (
        <p data-living-shared className="text-body font-semibold text-ink">
          {sharedSpeaks ? tl("youBoth", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") }) : tl("youreBothFirst", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") })}
        </p>
      )}
      {user.bio && see("bio") ? (
        <button type="button" onClick={onOpenBio} className="block max-w-[680px] text-left">
          <span data-bio className="line-clamp-3 whitespace-pre-line text-body-lg text-ink">{user.bio}</span>
        </button>
      ) : (
        own && <AddLine label={t("addBio")} onClick={() => onEdit?.("about")} />
      )}
      {rows.length > 0 ? (
        <ul data-living-rows className={cn("grid gap-x-8 gap-y-2.5", part === "body" ? "grid-cols-2 md:grid-cols-3" : "max-w-[720px] grid-cols-2")}>
          {rows.map((r) => (
            <li key={r.key} className="flex min-w-0 items-center gap-2.5 text-body text-ink">
              <span aria-hidden className="w-5 shrink-0 text-center">
                {r.emoji}
              </span>
              <span className="truncate">{r.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        own && <AddLine label={t("addLivingStyle")} onClick={() => onEdit?.("vibe")} />
      )}
      {looking.length > 0 ? (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="mr-1 text-small text-muted">{t("lookingFor")}</span>
          {looking.slice(0, 5).map((w) => (
            <span key={w} className="rounded-full bg-(--fill) px-3 py-1 text-small text-ink">
              {w}
            </span>
          ))}
        </div>
      ) : (
        own && <AddLine label={t("addLookingFor")} onClick={() => onEdit?.("about")} />
      )}
    </>
  );
  if (part === "head")
    return (
      <div aria-labelledby="profile-name" data-profile-card data-preview-part="basics" className="group">
        {headPart}
      </div>
    );
  if (part === "body") return <section aria-label={t("aboutLabel", { name: firstName(user) })} data-profile-body className="flex flex-col gap-6">{bodyPart}</section>;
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
export function PeopleRow({ user, isMe, viewerId, filter, onFilter }: { user: User; isMe: boolean; viewerId: string | null; filter: PeopleFilter; onFilter: (f: PeopleFilter) => void }) {
  const t = useTranslations("profile.grid");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const removed = new Set(settingsOf(user).removedPeopleIds ?? []);
  const keep = (u: User) => !removed.has(u.id) && !u.deletedAt;
  let people: User[];
  if (isMe) {
    const lived = livedWithPeople(store, user.id).filter(keep);
    const friends = friendsOf(store, user.id).filter(keep);
    people = filter === "lived" ? lived : filter === "friends" ? friends : [...new Map([...lived, ...friends].map((u) => [u.id, u])).values()];
  } else {
    const theirs = new Set([...livedWithPeople(store, user.id), ...friendsOf(store, user.id)].map((u) => u.id));
    const friendIds = new Set(friendsOf(store, user.id).map((u) => u.id));
    people = viewerId ? [...livedWithPeople(store, viewerId), ...friendsOf(store, viewerId)].filter((u, i, all) => u.id !== user.id && theirs.has(u.id) && all.findIndex((x) => x.id === u.id) === i && appearsOnProfiles(u, friendIds.has(u.id) ? "friend" : "livedWith")) : [];
  }
  const title = isMe ? tv("yourPeople") : t("youAnd", { name: firstName(user) });
  return (
    <section aria-labelledby="people-row-title" data-people-row>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="people-row-title" className="text-row text-ink">
          {title}
        </h2>
        {isMe && (
          <div role="tablist" aria-label={title} className="flex flex-wrap gap-1.5">
            {(["all", "lived", "friends"] as const).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => onFilter(f)} className={cn("press h-9 rounded-full px-4 text-body font-medium transition-colors duration-150", filter === f ? "bg-ink text-inverse" : "bg-(--fill) text-ink hover:bg-ink/8")}>
                {t(`filter.${f}`)}
              </button>
            ))}
          </div>
        )}
      </div>
      {people.length === 0 ? (
        <p className="mt-4 text-body text-muted">{isMe ? t("peopleEmpty") : t("nothingInCommon")}</p>
      ) : (
        <Shelf variant="flat" hoverArrows top="mt-4">
          {people.map((person) => (
            <div key={person.id} className="w-28 shrink-0">
              <Link href={profileHref(person.id)} className="flex flex-col items-start gap-2 text-left transition-[filter] duration-150 hover:brightness-90">
                <PersonPhoto src={person.photos[0]} alt="" size={96} className="size-24" />
                <span className="w-full truncate text-body font-medium text-ink">{firstName(person)}</span>
                <span className="-mt-1.5 w-full truncate text-small text-muted">{person.country}</span>
              </Link>
            </div>
          ))}
        </Shelf>
      )}
    </section>
  );
}

