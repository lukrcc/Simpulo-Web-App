"use client";

// The profile as a visiting card (CLAUDE.md "Profil-Popup als Visitenkarte"): ONE component for everywhere a profile opens. About 1.6 : 1,
// two sides – a click / tap turns it (3D flip, 400ms; "reduce motion": a plain swap without turning).
//   Front: the photo left (~1/3, rounded), right name ✓, "Job · Country · DE EN", the bio (2 lines), at most 3 interest chips, at the foot
//          "x Houses · x crew · knows …". Simpulo's ring small top right – the only orange.
//   Back (dark; light mode black): "Living with {name}", two columns – rhythm, tidiness, work hours, cooking, mood, "Shares: …" – and the
//          next House at the foot ("Hosting Quiet Bali · Mar").
// Only line icons (lucide), no emojis. What a viewer may see: canSee per field (lib/privacy.ts). The buttons stand UNDER the card, never in it.
import { BadgeCheck, ChefHat, Clock, HandHeart, House, Laptop, RotateCw, Sparkles, SunMoon, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type KeyboardEvent } from "react";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import { useIntoName } from "@/components/profile/IntoSkills";
import { useLivingRows } from "@/components/profile/livingRows";
import { useProfileModal } from "@/components/profile/ProfileModal";
import { publicName } from "@/config/privacy";
import { INTO_ICON, isInto } from "@/lib/crewProfile";
import { profileMetrics } from "@/lib/metrics/profile";
import { canSee, profilePhotoFor, type ViewContext } from "@/lib/privacy";
import { personPlans, relationOf, sharedPeople } from "@/lib/profile";
import { shortNameOf } from "@/lib/shortName";
import { isCrewMember, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { cn, firstName, languageCode } from "@/lib/utils";
import { useFormatLocale } from "@/i18n/formatLocale";

/** At most this many interest chips on the front. */
const CHIPS_MAX = 3;
/** The back's rows in this order – smoking stays in the editor only. */
const BACK_FIELDS = ["rhythm", "order", "work", "cooking", "social"] as const;
const BACK_ICON: Record<(typeof BACK_FIELDS)[number], LucideIcon> = { rhythm: SunMoon, order: Sparkles, work: Laptop, cooking: ChefHat, social: Users };

/** Both sides share one grid cell – the card is as tall as the taller side, never under 1.6 : 1. */
const FACE = "[grid-area:card] min-h-min min-w-0 rounded-(--card-radius) [backface-visibility:hidden]";

export function ProfileCard({ user, ctx, today }: { user: User; ctx: ViewContext; today: string | null }) {
  const t = useTranslations("profile.card");
  const tv = useTranslations("profile.card.visit");
  const store = useStore();
  const intoName = useIntoName();
  const rows = useLivingRows(user, ctx, { languages: false });
  const locale = useFormatLocale();
  const closeProfile = useProfileModal().closeProfile;
  const [flipped, setFlipped] = useState(false);
  const me = store.currentUserId;
  const see = (field: Parameters<typeof canSee>[2]) => canSee(store, user, field, ctx);
  const turn = () => setFlipped((f) => !f);
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    turn();
  };

  // ── Front ──
  const photo = profilePhotoFor(store, user, me, ctx);
  const country = see("location") || see("living") ? user.country : "";
  const codes = see("living") ? user.languages.map((l) => (languageCode(l) ?? l.slice(0, 2)).toUpperCase()) : [];
  const line = [see("bio") ? user.proTitle : "", country, codes.join(" ")].filter(Boolean).join(" · ");
  const bio = see("bio") ? user.bio : "";
  const chips = see("bio") ? (user.into ?? []).filter(isInto).slice(0, CHIPS_MAX) : [];
  const metrics = today && see("numbers") ? profileMetrics(store, user, today) : null;
  const shared = sharedPeople(store, me, user.id);
  const knows = shared.length > 2 ? tv("knowsMore", { names: shared.slice(0, 2).map(firstName).join(", "), count: shared.length - 2 }) : shared.map(firstName).join(" & ");
  const foot = [
    metrics ? (metrics.houses > 0 ? tv("facts", { houses: metrics.houses, crew: metrics.livedWith }) : t("newHere")) : "",
    knows ? tv("knows", { names: knows }) : "",
  ].filter(Boolean).join(" · ");

  // ── Back ──
  const back = BACK_FIELDS.flatMap((field) => {
    const row = rows.find((r) => r.key === field);
    return row ? [{ key: field, Icon: BACK_ICON[field], label: tv(`labels.${field}`), text: row.text }] : [];
  });
  const shares = see("bio") ? (user.canShare ?? []) : [];
  // The next House – a hosted one is public, one they're a guest in only for its crew, their crew mates and friends.
  const relation = relationOf(store, me, user.id);
  const next = today
    ? personPlans(store, user.id, today).find(({ stay, role }) => role === "host" || me === user.id || relation !== "stranger" || (me && (stay.hostId === me || isCrewMember(store, stay, me))))
    : undefined;
  const month = (iso: string) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 7)}-15T00:00:00Z`));
  const name = firstName(user);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={tv(flipped ? "showFront" : "showBack", { name })}
      onClick={turn}
      onKeyDown={onKey}
      data-profile-visit-card
      data-flipped={flipped || undefined}
      className="group/card cursor-pointer rounded-(--card-radius) outline-none [perspective:1400px] focus-visible:ring-2 focus-visible:ring-(--focus-ring) focus-visible:ring-offset-2"
    >
      <div
        className={cn(
          "grid min-h-0 [grid-template-areas:'card'] [transform-style:preserve-3d] transition-transform duration-[400ms] ease-out motion-reduce:transition-none motion-reduce:[transform:none]",
          flipped && "[transform:rotateY(180deg)]",
        )}
      >
        {/* Front */}
        <article
          aria-hidden={flipped}
          data-card-front
          className={cn(FACE, "flex md:aspect-[1.6/1] gap-4 bg-(--surface-raised) p-4 shadow-(--depth-shadow) ring-1 ring-(--depth-edge) md:gap-5 md:p-5", flipped && "motion-reduce:invisible")}
        >
          <span className="w-1/3 shrink-0 overflow-hidden rounded-[calc(var(--card-radius)*0.7)] bg-(--fill)">
            <PersonPhoto src={photo} alt="" name={user.name} size={240} className="size-full! rounded-none! object-cover object-top text-h1!" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-start justify-between gap-2">
              <h2 id="profile-card-name" className="flex min-w-0 items-center gap-1.5 text-h3 text-ink">
                <span className="truncate">{publicName(user, me)}</span>
                {user.idVerified === true && see("verified") && <BadgeCheck role="img" aria-label={t("idVerified")} className="size-5 shrink-0 text-ink" />}
              </h2>
              <SimpuloO size={16} className="mt-1 text-signal" />
            </div>
            {line && <p className="truncate text-small text-muted">{line}</p>}
            {bio && <p className="line-clamp-2 text-body text-ink">{bio}</p>}
            {chips.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {chips.map((k) => {
                  const Icon = INTO_ICON[k];
                  return (
                    <li key={`${user.id}-${k}`} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-(--fill) px-2.5 text-small font-medium text-ink">
                      <Icon aria-hidden className="size-3.5 text-muted" strokeWidth={1.75} />
                      {intoName(k)}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-auto flex items-end justify-between gap-2 pt-1">
              {foot ? <p data-profile-trust className="min-w-0 text-small text-muted">{foot}</p> : <span />}
              <RotateCw aria-hidden className="size-4 shrink-0 text-muted opacity-60 transition-opacity group-hover/card:opacity-100" strokeWidth={1.75} />
            </div>
          </div>
        </article>

        {/* Back – dark (light mode black) */}
        <article
          aria-hidden={!flipped}
          data-card-back
          className={cn(FACE, "ground-dark flex flex-col gap-3 p-5 [transform:rotateY(180deg)] motion-reduce:[transform:none]", !flipped && "motion-reduce:invisible")}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-h3 text-ink">{tv("livingWith", { name })}</h3>
            <SimpuloO size={16} className="mt-1 text-signal" />
          </div>
          {back.length > 0 || shares.length > 0 ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {back.map(({ key, Icon, label, text }) => (
                <div key={`${user.id}-${key}`} className="flex min-w-0 items-start gap-2">
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <dt className="text-small text-muted">{label}</dt>
                    <dd className="truncate text-body text-ink" title={text}>
                      {text}
                    </dd>
                  </div>
                </div>
              ))}
              {shares.length > 0 && (
                <div className="flex min-w-0 items-start gap-2">
                  <HandHeart aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <dt className="text-small text-muted">{tv("labels.shares")}</dt>
                    <dd className="truncate text-body text-ink" title={shares.join(", ")}>
                      {shares.join(", ")}
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-body text-muted">{tv("nothingYet")}</p>
          )}
          <div className="mt-auto flex items-end justify-between gap-2">
            {next ? (
              <Link
                href={`/house/${next.stay.slug}`}
                onClick={(e) => {
                  e.stopPropagation();
                  closeProfile();
                }}
                tabIndex={flipped ? 0 : -1}
                className="inline-flex min-w-0 items-center gap-2 text-small font-semibold text-ink underline-offset-4 hover:underline"
              >
                <House aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{t(next.role === "host" ? "planHost" : "planMember", { house: shortNameOf(next.stay), month: month(next.stay.startDate) })}</span>
              </Link>
            ) : (
              <p className="inline-flex items-center gap-2 text-small text-muted">
                <Clock aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
                {tv("noNext")}
              </p>
            )}
            <RotateCw aria-hidden className="size-4 shrink-0 text-muted opacity-60 transition-opacity group-hover/card:opacity-100" strokeWidth={1.75} />
          </div>
        </article>
      </div>
    </div>
  );
}
