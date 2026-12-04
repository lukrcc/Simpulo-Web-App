"use client";

import { useTranslations } from "next-intl";
import { ArrowUpRight, Check } from "lucide-react";
import type { MouseEvent } from "react";
import { BrandApp, BrandMark, SOCIAL_ICONS } from "@/components/ui/socialIcons";
import { MAX_SOCIAL_LINKS, platformOfLink, socialHandle, socialUrl } from "@/lib/socialLinks";
import { MoreMenu } from "@/components/ui/MoreMenu";
import type { SocialLink, User } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A handle longer than this is cut with "…". */
const MAX_HANDLE = 18;
const shortHandle = (handle: string) => (handle.length > MAX_HANDLE ? `${handle.slice(0, MAX_HANDLE - 1)}…` : handle);

const FULL = {
  /** On the page and light panels: a 1px edge ink 10 % */
  light: "border border-ink/10 text-ink hover:bg-ink/5",
  /** On Ember: a cream 8 % surface, cream text */
  dark: "bg-ink/8 text-ink hover:bg-ink/14",
  /** On a photo (the profile's photo card): dark glass, white text – the same in both modes */
  image: "bg-shade/40 text-on-image backdrop-blur-md hover:bg-shade/55",
} as const;

/** Monochrome (chat, lists): ink 60 % on light ground, cream 70 % on dark – hover full. No socials on House cards. */
const ICONS = {
  light: "bg-ink/6 text-ink/60 hover:bg-ink/10 hover:text-ink",
  dark: "bg-ink/8 text-ink/70 hover:bg-ink/14 hover:text-ink",
} as const;

/**
 * A person's social links, everywhere the same (at most 4, in the order saved on the profile; each opens in a new tab):
 * - `full` (the profile's head, the host column of the House page): capsules 36px – the mark 16px + the handle (14px, at most 18 characters,
 *   then "…"; a website its domain without protocol and www). Light: a 1px edge ink 10 %; on Ember: cream 8 %, cream text. They wrap.
 * - `icons` (cards, lists, crew, chat): only the marks, 32px circles; tooltip and label "{Platform} · {handle}".
 * - `rows` (the profile's About & Find me): rows of 48px – the mark in its own colour in a white 36px circle, the handle (or domain), ↗.
 * Never the platform's name as text. `nested`: inside a card's link – buttons that open the link instead of anchors (no link in a link).
 */
export function SocialLinks({
  user,
  variant = "full",
  tone = "light",
  nested = false,
  max = MAX_SOCIAL_LINKS,
  large = false,
  dense = false,
  skip = 0,
  className,
}: {
  /** 40px – capsules and circles on one line (the profile's head, CLAUDE.md "Profile ohne vertikales Scrollen") */
  dense?: boolean;
  /** Leave out the first links (the profile: 3 capsules, the rest as circles) */
  skip?: number;
  /** `full` at 44px with body text and a "+n" capsule for the rest (the profile's head – CLAUDE.md "Profile-Kopf: ruhiges Raster") */
  large?: boolean;
  user: Pick<User, "socials">;
  /** At most this many (the House page's head: 2 – the rest are on the profile) */
  max?: number;
  /** "marks": the marks alone in their own colours, 20px, no circle (the House page's host tile – the handle as the tooltip) */
  variant?: "full" | "icons" | "rows" | "marks" | "circles" | "apps" | "appsSmall";
  tone?: "light" | "dark" | "image";
  nested?: boolean;
  className?: string;
}) {
  const t = useTranslations("common.ui.socialRow");
  const links = (user.socials ?? []).slice(0, Math.min(max, MAX_SOCIAL_LINKS)).slice(skip);
  if (links.length === 0) return null;
  const label = (link: SocialLink) => `${SOCIAL_ICONS[link.platform].brand ?? t("website")} · ${socialHandle(link)}`;

  if (variant === "rows") {
    return (
      <ul className={cn("flex flex-col", className)}>
        {links.map((link) => {
          return (
            <li key={`${link.platform}-${link.value}`}>
              <a href={socialUrl(link)} target="_blank" rel="noopener" aria-label={label(link)} className="group -mx-2 flex h-12 items-center gap-3 rounded-xl px-2 text-ink transition-colors duration-150 hover:bg-ink/5">
                {/* The mark in its own colour: a white circle 36px, a 1px edge ink 6 %, the mark 20px. */}
                <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/6 bg-plate">
                  <BrandMark platform={link.platform} className="size-5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-body">{socialHandle(link)}</span>
                <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted transition-colors group-hover:text-ink" />
              </a>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", variant === "full" ? "flex-wrap" : "shrink-0", className)}>
      {links.map((link) => {
        const { icon: Icon } = SOCIAL_ICONS[link.platform];
        const full = variant === "full";
        const circles = variant === "circles";
        const apps = variant === "apps" || variant === "appsSmall";
        const small = variant === "appsSmall";
        const marks = variant === "marks" || circles;
        const style = apps
          ? // The profile's stage: each link an app icon – a rounded square 44px in the brand's colour (BrandApp), lifts a little on hover.
            cn("press flex shrink-0 overflow-hidden transition-transform duration-150 hover:-translate-y-px", small ? "size-8 rounded-[9px]" : "size-11 rounded-[12px]")
          : circles
          ? // The profile's stage: well clickable – each mark in its own colour in a 44px circle (plate, 1px ink 8 %), the handle as tooltip.
            cn("press flex shrink-0 items-center justify-center rounded-full border border-ink/8 bg-plate transition-colors duration-150 hover:border-ink/20", dense ? "size-10" : "size-11")
          : marks
          ? "press flex size-6 shrink-0 items-center justify-center rounded-md transition-opacity duration-150 hover:opacity-75"
          : full
          ? cn("press inline-flex max-w-full shrink-0 items-center gap-2 rounded-full transition-colors duration-150", large ? "h-11 px-4" : dense ? "h-10 px-4" : "h-9 px-3.5", FULL[tone])
          : cn("press flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150", ICONS[tone === "image" ? "dark" : tone]);
        const body = (
          <>
            {/* With its handle (`full`: the House page's host column, profiles) the mark in its own colour, in a small white circle; the icon
                rows (chat, lists) monochrome. */}
            {apps ? (
              <BrandApp platform={link.platform} small={small} className="flex size-full items-center justify-center" />
            ) : marks ? (
              <BrandMark platform={link.platform} className={circles ? "size-5.5" : "size-5"} />
            ) : full ? (
              <span className={cn("relative -ml-1.5 flex shrink-0 items-center justify-center rounded-full bg-plate", large ? "size-7" : "size-6")}>
                <BrandMark platform={link.platform} className={large ? "size-4" : "size-3.5"} />
              </span>
            ) : (
              <Icon className="size-4 shrink-0" color="currentColor" />
            )}
            {full && <span className={cn("truncate", large ? "text-body" : "text-nav")}>{shortHandle(socialHandle(link))}</span>}
            {full && link.connected && <Check aria-hidden data-connected className="size-3.5 shrink-0" strokeWidth={2.5} />}
          </>
        );
        const key = `${link.platform}-${link.value}`;
        // A capsule shows its handle: the label adds the platform for screen readers; no tooltip on a button with text.
        const aria = label(link);
        if (nested) {
          return (
            <button
              key={key}
              type="button"
              aria-label={aria}
              onClick={(e: MouseEvent) => {
                e.preventDefault();
                e.stopPropagation();
                window.open(socialUrl(link), "_blank", "noopener");
              }}
              className={style}
            >
              {body}
            </button>
          );
        }
        return (
          <a key={key} href={socialUrl(link)} target="_blank" rel="noopener" aria-label={aria} onClick={(e) => e.stopPropagation()} className={style}>
            {body}
          </a>
        );
      })}
      {/* More than shown (`large`): one "+n" capsule of the same size. */}
      {large && (user.socials?.length ?? 0) > links.length && (
        <span className={cn("inline-flex h-11 items-center rounded-full px-4 text-body", FULL[tone])}>+{(user.socials?.length ?? 0) - links.length}</span>
      )}
    </div>
  );
}

/** On the photo card: at most this many circles, the rest behind "···". */
const PHOTO_SOCIALS = 4;
/** A circle on a photo: the photo buttons' dark glass (white marks stay readable on any photo), a fine ring on keyboard focus. */
const PHOTO_CIRCLE = "inline-flex size-8 items-center justify-center rounded-full bg-shade/30 text-on-image backdrop-blur-md transition-colors duration-150 hover:bg-shade/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-image/70";

/**
 * The profile's links on its photo card (CLAUDE.md "Profil – Social-Links auf der Foto-Karte"): bottom right, on the line "{country} · Hosts
 * {n} Houses" – a 32px glass circle per link, the white monochrome mark 16px (the platform, also recognised from a pasted URL; else the globe),
 * 8px apart, at most 4 (more: "···"). Hover a little lighter and the handle or domain as the tooltip; a click opens it in a new tab; the label
 * "{Platform} · {handle}". No links: nothing.
 */
export function PhotoSocials({ user, className }: { user: Pick<User, "socials">; className?: string }) {
  const t = useTranslations("common.ui.socialRow");
  const links = user.socials ?? [];
  if (links.length === 0) return null;
  const overflow = links.length > PHOTO_SOCIALS;
  const shown = overflow ? links.slice(0, PHOTO_SOCIALS - 1) : links;
  const nameOf = (link: SocialLink) => SOCIAL_ICONS[platformOfLink(link)].brand ?? t("website");
  return (
    <ul data-preview-part="links" data-photo-socials className={cn("pointer-events-auto flex shrink-0 items-center gap-2", className)}>
      {shown.map((link) => {
        const platform = platformOfLink(link);
        const Icon = SOCIAL_ICONS[platform].icon;
        return (
          <li key={`${link.platform}-${link.value}`}>
            <a href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${socialHandle(link)}`} data-tooltip={socialHandle(link)} className={PHOTO_CIRCLE}>
              <Icon className="size-4" color="currentColor" />
            </a>
          </li>
        );
      })}
      {overflow && (
        <li>
          <MoreMenu
            label={t("more")}
            buttonClassName={PHOTO_CIRCLE}
            items={links.slice(PHOTO_SOCIALS - 1).map((link) => ({ label: `${nameOf(link)} · ${socialHandle(link)}`, onSelect: () => window.open(socialUrl(link), "_blank", "noopener,noreferrer") }))}
          />
        </li>
      )}
    </ul>
  );
}

/**
 * The profile's links as round buttons on a light card (CLAUDE.md "Profil – Center als Standard", the About card): 44px circles filled neutral,
 * the mark 20px in the text colour, hover a little lighter and the handle or domain as the tooltip; a click opens it in a new tab; at most 4.
 */
export function SocialCircles({ user, className, brand = false }: { user: Pick<User, "socials">; className?: string; /** The marks in their brands' own colours (Instagram's gradient, YouTube red …; the website neutral) */ brand?: boolean }) {
  const t = useTranslations("common.ui.socialRow");
  const links = (user.socials ?? []).slice(0, MAX_SOCIAL_LINKS);
  if (links.length === 0) return null;
  return (
    <ul data-preview-part="links" data-social-circles className={cn("flex flex-wrap items-center gap-2", className)}>
      {links.map((link) => {
        const platform = platformOfLink(link);
        const Icon = SOCIAL_ICONS[platform].icon;
        return (
          <li key={`${link.platform}-${link.value}`}>
            <a
              href={socialUrl(link)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${SOCIAL_ICONS[platform].brand ?? t("website")} · ${socialHandle(link)}`}
              data-tooltip={socialHandle(link)}
              className="inline-flex size-11 items-center justify-center rounded-full bg-(--fill) text-ink transition-opacity duration-150 hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
            >
              {brand ? <BrandMark platform={platform} className="size-5" /> : <Icon className="size-5" color="currentColor" />}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
