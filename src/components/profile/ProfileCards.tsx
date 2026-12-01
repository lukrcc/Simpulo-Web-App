"use client";

// The profile in Your houses' grid (CLAUDE.md "Profil im Raster von Your houses"): the cards beside the photo card and the small cards
// under them – About (2), Your people / "You & {Name}" (3, in ProfileView), Houses (4); Lived with · Friends · Trust · Next. Your own profile:
// a small pencil top right on hover where a card isn't a link – it opens that part's editor in a window (EditSectionSheet).
import { BadgeCheck, CalendarDays, Compass, Home, Languages, Pencil, Plus, ShieldCheck, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { InForSheet, useInForLine } from "@/components/InFor";
import { CardArrow, CardIcon } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import type { ProfileSectionKey } from "@/config/profile-sections";
import { HOUSE_VIBE_SCALES, hasVibe } from "@/config/houseVibe";
import { consentsOf } from "@/lib/consent";
import { activeInForOf, inForPlaceName, visibleInForOf, type InFor } from "@/lib/inFor";
import { createHrefOf } from "@/components/create/model";
import { useMonthName } from "@/components/explore/SearchFields";
import { withEntry } from "@/config/open-house-entries";
import { placeById } from "@/lib/data/places";
import { completedStaysOf } from "@/lib/metrics/profile";
import { inCommonWith, type ProfileView as ProfileVisibility } from "@/lib/profilePrivacy";
import { visibleHostedHouses } from "@/lib/privacy";
import { placeShortOf } from "@/lib/shortName";
import { findUser, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { friendsOf, livedTogether, livedWithPeople } from "@/lib/yourPeople";
import { cn, countryFlag, firstName, housePhotos } from "@/lib/utils";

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

function Label({ children }: { children: ReactNode }) {
  return <span className="text-small text-muted">{children}</span>;
}

/** About (column 2): bio, Looking for, Living style, Speaks, Been to (flags). Empty parts: "Add … +" on your own, hidden on others'. */
export function AboutCard({ user, isMe, viewerId, today, onEdit, onOpenBio }: { user: User; isMe: boolean; viewerId: string | null; today: string; onEdit?: (s: ProfileSectionKey) => void; onOpenBio: () => void }) {
  const t = useTranslations("profile.grid");
  const tVibe = useTranslations("profile.vibe");
  const store = useStore();
  const vibe = hasVibe(user.houseVibe) ? user.houseVibe : undefined;
  const mine = !isMe && viewerId ? findUser(store, viewerId)?.houseVibe : undefined;
  const living = vibe ? HOUSE_VIBE_SCALES.flatMap(({ key }) => (vibe[key] ? [{ key, word: tVibe(`${key}.${vibe[key]}`), strong: mine?.[key] === vibe[key] }] : [])) : [];
  const looking = user.lookingFor ?? [];
  const countries = [...new Set(completedStaysOf(store, user.id, today).map((s) => s.location.country).filter(Boolean))] as string[];
  const edit = (s: ProfileSectionKey) => onEdit?.(s);
  const own = Boolean(isMe && onEdit);
  const caps = (words: { key: string; word: string; strong?: boolean }[]) => (
    <ul className="mt-1.5 flex flex-wrap gap-1.5">
      {words.slice(0, 3).map((w) => (
        <li key={w.key} className={cn("rounded-full bg-(--fill) px-3 py-1 text-small text-muted", w.strong && "font-semibold text-ink")}>
          {w.word}
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label={t("about")} data-about-card className={cn(CARD, "group flex min-h-0 flex-col gap-4 overflow-hidden")}>
      {own && <EditPencil onEdit={() => edit("about")} label={t("editAbout")} />}
      <Label>{t("about")}</Label>
      {user.bio ? (
        <button type="button" onClick={onOpenBio} className="block text-left">
          <span data-bio className="line-clamp-4 whitespace-pre-line text-body text-ink">{user.bio}</span>
        </button>
      ) : (
        own && <AddLine label={t("addBio")} onClick={() => edit("about")} />
      )}
      {looking.length > 0 ? (
        <div>
          <Label>{t("lookingFor")}</Label>
          {caps(looking.map((word) => ({ key: word, word })))}
        </div>
      ) : (
        own && <AddLine label={t("addLookingFor")} onClick={() => edit("about")} />
      )}
      {living.length > 0 ? (
        <div>
          <Label>{t("livingStyle")}</Label>
          {caps(living)}
        </div>
      ) : (
        own && <AddLine label={t("addLivingStyle")} onClick={() => edit("vibe")} />
      )}
      {user.languages.length > 0 ? (
        <p className="flex items-baseline gap-3 text-body text-ink">
          <span className="w-16 shrink-0 text-small text-muted">{t("speaks")}</span>
          <span className="min-w-0">{user.languages.join(", ")}</span>
        </p>
      ) : (
        own && <AddLine label={t("addLanguages")} onClick={() => edit("about")} />
      )}
      {countries.length > 0 && (
        <p className="flex items-baseline gap-3 text-body text-ink">
          <span className="w-16 shrink-0 text-small text-muted">{t("beenTo")}</span>
          <span className="min-w-0 text-body-lg tracking-normal" title={countries.join(", ")} aria-label={countries.join(", ")}>
            {countries.map(countryFlag).join(" ")}
          </span>
        </p>
      )}
    </section>
  );
}

/** "You & {Name}" (someone else's profile, column 3): people you share, Houses you shared, languages you share – or "Nothing in common yet". */
export function YouAndCard({ user, viewerId, today }: { user: User; viewerId: string | null; today: string }) {
  const t = useTranslations("profile.grid");
  const store = useStore();
  const theirs = new Set([...livedWithPeople(store, user.id), ...friendsOf(store, user.id)].map((u) => u.id));
  const people = viewerId ? [...livedWithPeople(store, viewerId), ...friendsOf(store, viewerId)].filter((u, i, all) => u.id !== user.id && theirs.has(u.id) && all.findIndex((x) => x.id === u.id) === i) : [];
  const inIt = (s: Stay, id: string) => s.hostId === id || store.joinRequests.some((r) => r.stayId === s.id && r.userId === id && r.status === "accepted");
  const houses = viewerId ? store.stays.filter((s) => !s.isExample && inIt(s, user.id) && inIt(s, viewerId)) : [];
  const languages = inCommonWith(store, user, viewerId, today).languages;
  const nothing = people.length === 0 && houses.length === 0 && languages.length === 0;
  return (
    <section aria-label={t("youAnd", { name: firstName(user) })} className={cn(CARD, "flex h-full min-h-0 flex-col gap-4 overflow-hidden")}>
      <h2 className="flex items-center gap-2.5 text-body font-semibold text-ink">
        <CardIcon icon={Users} tone="pink" />
        {t("youAnd", { name: firstName(user) })}
      </h2>
      {nothing && <p className="text-body text-muted">{t("nothingInCommon")}</p>}
      {people.length > 0 && (
        <div>
          <Label>{t("sharedPeople", { count: people.length })}</Label>
          <span className="mt-2 flex -space-x-2">
            {people.slice(0, 6).map((p) => (
              <PersonPhoto key={p.id} src={p.photos[0]} alt={firstName(p)} size={32} className="size-8 ring-2 ring-surface" />
            ))}
          </span>
        </div>
      )}
      {houses.length > 0 && (
        <div>
          <Label>{t("sharedHouses", { count: houses.length })}</Label>
          <ul className="mt-1.5 flex flex-col gap-1 text-body text-ink">
            {houses.slice(0, 3).map((s) => (
              <li key={s.id} className="truncate">
                {s.shortName ?? s.title}
              </li>
            ))}
          </ul>
        </div>
      )}
      {languages.length > 0 && (
        <div>
          <Label>{t("sharedLanguages")}</Label>
          <p className="mt-1 flex items-center gap-1.5 text-body text-ink">
            <Languages aria-hidden className="size-4 text-muted" />
            {languages.join(", ")}
          </p>
        </div>
      )}
    </section>
  );
}

/**
 * Houses (column 4): up to 4 House photos with a label (lived in / hosted), the head "{n} lived in · {m} hosted"; a click: the list of this
 * person's Houses (public – never Your houses). Past Houses show no dates to others (CLAUDE.md "Privatsphäre Profil").
 */
export function HousesCard({ user, isMe, view, today }: { user: User; isMe: boolean; view: ProfileVisibility; today: string }) {
  const t = useTranslations("profile.grid");
  const store = useStore();
  const [open, setOpen] = useState(false);
  const lived = completedStaysOf(store, user.id, today);
  const hosted = [...new Map([...visibleHostedHouses(view, user.id, today), ...lived.filter((s) => s.hostId === user.id)].map((s) => [s.id, s])).values()];
  const livedIn = lived.filter((s) => s.hostId !== user.id);
  const items = [...hosted.map((s) => ({ s, kind: "hosted" as const })), ...livedIn.map((s) => ({ s, kind: "livedIn" as const }))];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={items.length === 0} className={cn(CARD, "card-link flex h-full min-h-0 flex-col gap-4 overflow-hidden text-left disabled:cursor-default")}>
        {items.length > 0 && <CardArrow />}
        <span className="flex items-center gap-2.5 pr-5 text-body font-semibold text-ink">
          <CardIcon icon={Home} tone="orange" />
          {t("houses")}
        </span>
        <span className="text-small text-muted">{t("housesHead", { lived: livedIn.length, hosted: hosted.length })}</span>
        {items.length > 0 ? (
          <span className="grid min-h-0 flex-1 grid-cols-2 gap-2">
            {items.slice(0, 4).map(({ s, kind }) => {
              const photo = housePhotos(s)[0];
              return (
                <span key={s.id} className="relative min-h-20 overflow-hidden rounded-xl bg-ink/6">
                  {photo && <Img src={photo} alt="" fill sizes="160px" className="object-cover" />}
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-shade/45 px-2 py-0.5 text-small text-on-image backdrop-blur-md">{t(kind)}</span>
                </span>
              );
            })}
          </span>
        ) : (
          <span className="text-body text-muted">{isMe ? t("housesNoneMe") : t("housesNone")}</span>
        )}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("housesOf", { name: firstName(user) })}>
        <ul className="flex flex-col gap-3 pb-2">
          {items.map(({ s, kind }) => {
            const photo = housePhotos(s)[0];
            return (
              <li key={s.id}>
                <Link href={`/house/${s.slug}`} className="flex items-center gap-3 rounded-xl p-1 hover:bg-ink/4">
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-ink/6">{photo && <Img src={photo} alt="" fill sizes="48px" className="object-cover" />}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-body font-semibold text-ink">{s.title}</span>
                    <span className="block truncate text-small text-muted">
                      {t(kind)} · {placeShortOf(s)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}

const SMALL = "relative flex min-w-0 flex-col rounded-(--card-radius) bg-surface px-5 py-4";

/** A small card: a link when it leads somewhere (↗), else a plain card. */
function SmallCard({ href, children }: { href?: string; children: ReactNode }) {
  return href ? (
    <Link href={href} className={cn(SMALL, "card-link")}>
      {children}
      <CardArrow />
    </Link>
  ) : (
    <div className={cn(SMALL, "group")}>{children}</div>
  );
}

/** Faces only of people who allow it ("Show me on profiles", User.privacy.showOnProfiles). */
const shownOnProfiles = (u: User) => u.privacy?.showOnProfiles !== false;

/** The small cards under the top row: Lived with · Friends · Trust · Next. */
export function ProfileSmallCards({ user, isMe, today, onEdit }: { user: User; isMe: boolean; today: string; onEdit?: (s: ProfileSectionKey) => void }) {
  const t = useTranslations("profile.grid");
  const store = useStore();
  const line = useInForLine();
  const [adding, setAdding] = useState(false);
  const lived = livedWithPeople(store, user.id);
  const friends = friendsOf(store, user.id);
  const houses = completedStaysOf(store, user.id, today);
  const cancelled = store.stays.filter((s) => s.hostId === user.id && s.cancelledAt).length;
  const since = consentsOf(user).findLast((c) => c.kind === "terms")?.at;
  const together = Boolean(store.currentUserId && livedTogether(store, store.currentUserId, user.id));
  const next = (isMe ? activeInForOf(store.inFor, user.id, today) : visibleInForOf(store.inFor, user.id, today, { isMe, together }))[0];
  const faces = (people: User[]) => (
    <span className="mt-2 flex -space-x-2">
      {people.filter(shownOnProfiles).slice(0, 5).map((p) => (
        <PersonPhoto key={p.id} src={p.photos[0]} alt={firstName(p)} size={24} className="size-6 ring-2 ring-surface" />
      ))}
    </span>
  );
  const head = (icon: typeof Users, tone: "pink" | "blue" | "green" | "indigo", title: string) => (
    <span className="flex min-w-0 items-center gap-2.5 pr-6">
      <CardIcon icon={icon} tone={tone} />
      <span className="truncate text-body font-medium text-ink">{title}</span>
    </span>
  );
  return (
    <div data-profile-small className="grid grid-cols-2 gap-(--card-gap) md:grid-cols-4">
      <SmallCard href={isMe ? "/people" : undefined}>
        {head(Users, "pink", t("livedWith"))}
        <span className="mt-2 flex items-center gap-3">
          <span className="text-h2 tabular-nums text-ink">{lived.length}</span>
          {faces(lived)}
        </span>
      </SmallCard>
      <SmallCard href={isMe ? "/people?tab=friends" : undefined}>
        {head(UserPlus, "blue", t("friends"))}
        <span className="mt-2 flex items-center gap-3">
          <span className="text-h2 tabular-nums text-ink">{friends.length}</span>
          {faces(friends)}
        </span>
      </SmallCard>
      <div className={cn(SMALL, "group")}>
        {isMe && onEdit && <EditPencil onEdit={() => onEdit("verify")} label={t("editTrust")} />}
        {head(ShieldCheck, "green", t("trust"))}
        <ul className="mt-2 flex flex-col gap-1 text-small text-ink">
          <li className="flex items-center gap-1.5">
            <BadgeCheck aria-hidden className={cn("size-3.5", user.verified ? "text-accent" : "text-muted")} />
            {user.verified ? t("verified") : t("notVerified")}
          </li>
          {since && (
            <li className="flex items-center gap-1.5 text-muted">
              <CalendarDays aria-hidden className="size-3.5" />
              {t("memberSince", { date: new Date(since).toLocaleDateString("en", { month: "short", year: "numeric" }) })}
            </li>
          )}
          {houses.length > 0 && <li className="text-muted">{cancelled === 0 ? t("noCancellations", { count: houses.length }) : t("housesDone", { count: houses.length })}</li>}
        </ul>
      </div>
      <div className={cn(SMALL, "group")}>
        {isMe && onEdit && <EditPencil onEdit={() => setAdding(true)} label={t("editNext")} />}
        {head(Compass, "indigo", t("next"))}
        {next ? (
          <>
            <span className="mt-2 truncate text-body text-ink">{line(next)}</span>
            {/* Own profile with a place and a month: "Open a House in {place} for {month}?" (CLAUDE.md "Einstiege in Open a House" h). */}
            {isMe && <NextHouseLine next={next} today={today} />}
          </>
        ) : isMe ? (
          <span className="mt-2">
            <AddLine label={t("addNext")} onClick={() => setAdding(true)} />
          </span>
        ) : (
          <span className="mt-2 text-body text-muted">{t("nextNone")}</span>
        )}
        {isMe && <InForSheet open={adding} onClose={() => setAdding(false)} />}
      </div>
    </div>
  );
}

/** Profile › Next with a place and a month: one quiet line into Open a House with both filled in. */
function NextHouseLine({ next, today }: { next: InFor; today: string }) {
  const t = useTranslations("openEntries");
  const monthName = useMonthName();
  const place = placeById(next.placeId);
  const month = next.monthTo >= today.slice(0, 7) ? (next.monthFrom >= today.slice(0, 7) ? next.monthFrom : today.slice(0, 7)) : null;
  if (!place || !month) return null;
  return (
    <Link
      href={withEntry(createHrefOf({ place, month, category: next.categories[0] ?? null }), "profileNext")}
      data-open-entry="profileNext"
      className="mt-1 truncate text-small font-semibold text-ink underline-offset-4 hover:underline"
    >
      {t("profileNext", { place: inForPlaceName(next), month: monthName(month, "bare") })}
    </Link>
  );
}
