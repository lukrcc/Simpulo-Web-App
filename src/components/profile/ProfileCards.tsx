"use client";

// The profile around one question (CLAUDE.md "Profil: Wie ist es, mit dieser Person zu wohnen?"): beside the photo card "Living with {name}"
// (2–3) and Your people / "You & {Name}" (4, in ProfileView); the second row "Known for" (1–2) and "On the road" (3–4). Your own profile:
// a small pencil top right on hover – it opens that part's editor in a window (EditSectionSheet).
import { BadgeCheck, HousePlus, Pencil, Plus, Share } from "lucide-react";
import { canSee, type ProfileField, type ViewContext } from "@/lib/privacy";
import { SocialLinks } from "@/components/SocialLinks";
import { LANGUAGES_EMOJI, LIVING_EMOJI, LIVING_FIELDS, livingOf } from "@/config/living";
import { isVerified } from "@/lib/verification";
import { useTranslations } from "next-intl";
import { useRef, type ReactNode } from "react";
import { Shelf } from "@/components/ui/Shelf";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import type { ProfileSectionKey } from "@/config/profile-sections";
import { profileHousesOf } from "@/lib/metrics/profile";
import { CardStatusChip, HouseCard as ExploreHouseCard } from "@/components/HouseCard";
import { NextStepCard } from "@/components/yourhouses/NextStepCard";
import { usePlanTogether } from "@/components/people/InviteToHousePanel";
import { inviteHref } from "@/components/create/model";
import { findUser, getCrew, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { NextPlan } from "./NextPlan";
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
export function ProfileMainCard({ user, isMe, viewerId, photo, nowIn, ctx, bare = false, part, rowCols = 3, centered = false, split = false, onOpenBio, onEdit, onShare, actions, nameExtra }: { user: User; isMe: boolean; viewerId: string | null; today: string; photo?: string; nowIn: string | null; /** Who looks – each part asks canSee (lib/privacy.ts) */ ctx: ViewContext; /** No card: free on the page's tone, top-aligned – the head, 40px, the bio, 24px the living rows, 24px "Looking for" (CLAUDE.md "Profile Feinschliff") */ bare?: boolean; /** Only the head (avatar, name, numbers, socials, actions – the dark band) or only the body (shared, bio, living rows in 3 columns, Looking for) – CLAUDE.md "Profile neu angeordnet" */ part?: "avatar" | "head" | "body"; /** The living rows' columns in the body (the dark head's right side: 2) */ rowCols?: 2 | 3; /** The calm centred profile (CLAUDE.md "Profile als ruhige, mittige Karte"): everything centred, the avatar 160px, the links in colour */ centered?: boolean; /** The head row (CLAUDE.md "Profile ohne vertikales Scrollen"): avatar 120px, name, bio, links on one line; the body as the box "Good to know" */ split?: boolean; preview?: boolean; onOpenPhoto: () => void; onOpenBio: () => void; onEdit?: (s: ProfileSectionKey) => void; onFilter?: (f: PeopleFilter) => void; /** A public host page: the share symbol beside the name */ onShare?: () => void; actions?: ReactNode; /** Beside the name (your own: the pencil) */ nameExtra?: ReactNode }) {
  const t = useTranslations("profile.grid");
  const tl = useTranslations("profile.living");
  const store = useStore();
  const word = (key: string) => tl(key as Parameters<typeof tl>[0]);
  const living = livingOf(user);
  const viewer = !isMe && viewerId ? findUser(store, viewerId) : undefined;
  const mine = viewer ? livingOf(viewer) : undefined;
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
  // Not clickable (CLAUDE.md "Your people statt Friends").
  const avatarPart = (
    <div data-preview-part="photos" className={cn("shrink-0 rounded-full", centered ? "self-center" : split ? "self-start" : "self-start md:self-center")}>
      <PersonPhoto src={photo} alt={t("openPhoto", { name: firstName(user) })} size={split ? 192 : centered ? 160 : 280} className={split ? "size-30 md:size-48" : centered ? "size-40" : "size-40 md:size-[280px]"} />
    </div>
  );
  const headPart = (
    <div className={cn("flex min-w-0 flex-col gap-4", centered && "items-center text-center")}>
      <p className={cn("flex items-center gap-2 text-h1 text-ink", centered && "justify-center")}>
        <span className="truncate">{firstName(user)}</span>
        {isVerified(user) && <BadgeCheck aria-label={t("verified")} className="size-6 shrink-0 text-accent" />}
        {onShare && (
          <button type="button" onClick={onShare} aria-label={t("shareProfile")} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
            <Share aria-hidden className="size-[18px]" />
          </button>
        )}
      </p>
      {nowIn && <p className="-mt-2 text-body text-muted">{t("nowIn", { place: nowIn })}</p>}
      {/* "Next: Bali · March" – the next intent (CLAUDE.md "Intent im Profil + Sichtbarkeit"). */}
      <NextPlan user={user} isMe={isMe} className="-mt-2" />
      {socials.length > 0 && <SocialLinks user={user} variant="full" max={3} large tone={centered ? "light" : "image"} className={centered ? "justify-center" : undefined} />}
      {/* Someone else's: Message · Plan a House together · "···" under the details (never squeezing the name). */}
      {actions && <div className={centered ? "flex justify-center" : undefined}>{actions}</div>}
    </div>
  );
  // "Looking for a, b and c" – a sentence in the living rows' style, at most 3, lowercase inside it (the data stays for recommendations).
  const lookingList = new Intl.ListFormat("en", { type: "conjunction" }).format(looking.slice(0, 3).map((w) => w.charAt(0).toLowerCase() + w.slice(1)));
  const longBio = Boolean(user.bio && (user.bio.length > 160 || user.bio.includes("\n")));
  const bodyPart = (
    <>
      {/* "You both speak German · both night owls" – a language reads with "You both", the rest with "You're both" when it comes first. */}
      {shared.length > 0 && (
        <p data-living-shared className={cn("text-body font-semibold text-ink", centered && "text-center")}>
          {sharedSpeaks ? tl("youBoth", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") }) : tl("youreBothFirst", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") })}
        </p>
      )}
      {user.bio && see("bio") ? (
        <p className={cn("max-w-[680px] text-body text-ink", centered && "mx-auto text-center")}>
          <span data-bio className={cn("whitespace-pre-line", centered ? "line-clamp-3" : "line-clamp-2")}>{user.bio}</span>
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
        <ul data-living-rows className={cn("grid gap-x-8 gap-y-2.5", centered ? "mx-auto w-fit grid-cols-2 md:grid-cols-3" : rowCols === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2")}>
          {rows.map((r) => (
            <li key={r.key} className="flex min-w-0 items-center gap-2.5 text-body text-ink">
              <span aria-hidden className="w-5 shrink-0 text-center">
                {r.emoji}
              </span>
              <span className="truncate">{r.text}</span>
            </li>
          ))}
          {looking.length > 0 && (
            <li data-looking-for className={cn("col-span-full flex min-w-0 items-start gap-2.5 text-body text-ink", centered && "justify-center")}>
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
  // CLAUDE.md "Profile ohne vertikales Scrollen": the head beside the avatar – name ✓ ⇪, the bio (2 lines), the links on one line (up to 3 as
  // capsules with their mark and handle, from the 4th only 40px circles, the handle as tooltip), someone else's actions and "✦ You're both …";
  // the body as the white box "Good to know" (the living rows in 2 columns incl. languages, then "Looking for").
  if (split && part === "head")
    return (
      <div aria-labelledby="profile-name" data-profile-card data-preview-part="basics" className="group flex min-w-0 flex-col gap-3">
        <p className="flex items-center gap-2 text-h1 text-ink">
          <span className="truncate">{firstName(user)}</span>
          {isVerified(user) && <BadgeCheck aria-label={t("verified")} className="size-6 shrink-0 text-accent" />}
          {nameExtra}
        </p>
        <NextPlan user={user} isMe={isMe} className="-mt-1" />
        {user.bio && see("bio") ? (
          <p className="max-w-[680px] text-body text-ink">
            <span data-bio className="line-clamp-3 whitespace-pre-line">{user.bio}</span>
            {longBio && (
              <button type="button" onClick={onOpenBio} className="font-semibold text-ink underline-offset-4 hover:underline">
                {t("more")}
              </button>
            )}
          </p>
        ) : (
          own && <AddLine label={t("addBio")} onClick={() => onEdit?.("about")} />
        )}
        {actions && <div className="mt-1">{actions}</div>}
        {shared.length > 0 && (
          <p data-living-shared className="text-body text-ink">
            <span aria-hidden className="mr-1.5 text-muted">✦</span>
            {sharedSpeaks ? tl("youBoth", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") }) : tl("youreBothFirst", { list: [shared[0], ...shared.slice(1).map((x) => `${tl("bothWord")} ${x}`)].join(" · ") })}
          </p>
        )}
      </div>
    );
  if (split && part === "body")
    return (
      // Inside the one profile card (CLAUDE.md "Eigenes Profil als scrollbare Seite") – no box of its own.
      // As high as the avatar from 1100px: the title at its top, "Looking for" at its foot, the rows spread evenly between (CLAUDE.md
      // "Profilkapsel – Kanten und Ausrichtung").
      <section aria-labelledby="good-to-know" data-profile-body data-good-to-know className="flex h-full min-w-0 flex-col justify-between gap-3">
        {/* A small grey title, its top flush with the name (CLAUDE.md "Profilkopf – Stift auf der Kante"). */}
        <h2 id="good-to-know" className="text-small text-muted">
          {t("goodToKnow")}
        </h2>
        {rows.length > 0 && (
          <ul data-living-rows className="grid flex-1 grid-cols-2 content-evenly gap-x-6 gap-y-2.5">
            {rows.map((r) => (
              <li key={r.key} className="flex min-w-0 items-center gap-2.5 text-body text-ink">
                <span aria-hidden className="w-5 shrink-0 text-center">
                  {r.emoji}
                </span>
                <span className="truncate">{r.text}</span>
              </li>
            ))}
          </ul>
        )}
        {looking.length > 0 && (
          <p data-looking-for className="flex min-w-0 items-start gap-2.5 text-body text-ink">
            <span aria-hidden className="w-5 shrink-0 text-center">
              🔎
            </span>
            <span>{t("lookingLine", { list: lookingList })}</span>
          </p>
        )}
        {rows.length === 0 && own && <AddLine label={t("addLivingStyle")} onClick={() => onEdit?.("vibe")} />}
        {looking.length === 0 && own && <AddLine label={t("addLookingFor")} onClick={() => onEdit?.("about")} />}
      </section>
    );
  if (part === "head")
    return (
      <div aria-labelledby="profile-name" data-profile-card data-preview-part="basics" className="group min-w-0">
        {headPart}
      </div>
    );
  if (part === "body") return <section aria-label={t("aboutLabel", { name: firstName(user) })} data-profile-body className="flex min-w-0 flex-col gap-6">{bodyPart}</section>;
  return (
    <section aria-labelledby="profile-name" data-profile-card data-preview-part="basics" className={cn(bare ? "flex min-h-0 flex-col gap-6 [&>*:nth-child(2)]:mt-4" : cn(CARD, "flex min-h-0 flex-col gap-5 p-8"), "group")}>
      {headPart}
      {bodyPart}
    </section>
  );
}

/**
 * Someone else's profile, under the dark head (CLAUDE.md "Profilkopf komplett dunkel"): "Houses" as a sideways row like Your people – each a
 * cover card 120px high (radius 16), under it the name and "{hub} · {year}", hosted ones with a small house badge. No count, no housemates;
 * a click opens nothing. No Houses: "New on Simpulo" with an orange dot.
 */
export function HousesRow({ user, today }: { user: User; today: string }) {
  const t = useTranslations("profile.grid");
  const store = useStore();
  const houses = profileHousesOf(store, user, today);
  return (
    <section aria-labelledby="houses-row-title" data-houses-row data-people-row>
      <h2 id="houses-row-title" className="text-row text-ink">
        {t("houses")}
      </h2>
      {/* CLAUDE.md "Fremdes Profil – Houses als Explore-Karten": exactly the Explore card (notch with the host, photo, title, dates · place),
          price and spots replaced by one dark-glass badge "Lived here" / "Hosted"; a past House opens in the archive (?archive=1). None: one
          next-step card "Be {name}'s first House" (Plan a House together). Sideways, the arrows on the picture's middle. */}
      <Shelf variant="flat" hoverArrows top="mt-4">
        {houses.length === 0 ? (
          <div className="yh-slide shrink-0">
            <FirstHouseCard user={user} today={today} />
          </div>
        ) : (
          houses.map((stay) => (
            <div key={stay.id} className="yh-slide shrink-0">
              <ExploreHouseCard
                variant="shelf"
                footer="archive"
                stay={stay}
                host={findUser(store, stay.hostId)}
                crew={getCrew(store, stay)}
                href={stay.endDate < today ? `/house/${stay.slug}?archive=1` : undefined}
                status={<CardStatusChip>{stay.hostId === user.id ? t("houseHosted") : t("houseLivedHere")}</CardStatusChip>}
              />
            </div>
          ))
        )}
      </Shelf>
    </section>
  );
}

/** No Houses yet: one next-step card (simpulo●) – 🏠+, "New on Simpulo", "Be {name}'s first House" – it opens "Plan a House together". */
function FirstHouseCard({ user, today }: { user: User; today: string }) {
  const t = useTranslations("profile.grid");
  const anchor = useRef<HTMLDivElement>(null);
  const plan = usePlanTogether(user, today, anchor);
  return (
    <div ref={anchor}>
      <NextStepCard
        row="firstHouse"
        href={inviteHref(user.id)}
        icon={HousePlus}
        title={t("covers.new")}
        line={t("firstHouse", { name: firstName(user) })}
        onClick={(e) => {
          e.preventDefault();
          plan.start();
        }}
      />
      {plan.panel}
    </div>
  );
}
