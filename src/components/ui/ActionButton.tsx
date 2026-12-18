import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "soft" | "onImage" | "cream" | "creamOutline" | "brand" | "danger" | "graphite";
/** md 44px, the standard · sm 36px · lg 48px (a list's "Show more"). */
export type ButtonSize = "md" | "sm" | "lg";

// Every colour from the ground's tokens (src/styles/tokens.css): on the light floor the primary is ink with cream words, on a stage or a dark
// floor cream with ink words – the same classes.
const primaryLook =
  "bg-(--action-bg) text-(--action-text) shadow-(--edge-highlight) hover:-translate-y-px hover:bg-(--action-hover) hover:shadow-[var(--edge-highlight),var(--shadow-lift)] disabled:translate-y-0 disabled:bg-(--action-disabled-bg) disabled:text-(--action-disabled-text) disabled:opacity-(--action-disabled-opacity) disabled:shadow-none";
const variants: Record<ButtonVariant, string> = {
  primary: primaryLook,
  // Light floor: a raised warm white; on a dark ground a 1px cream 25 % outline (--secondary-*).
  secondary: "border border-(--secondary-edge) bg-(--secondary-bg) text-ink shadow-(--secondary-shadow) hover:-translate-y-px hover:bg-(--secondary-hover) disabled:translate-y-0 disabled:border-transparent disabled:bg-ink/10 disabled:text-muted disabled:shadow-none",
  tertiary: "text-ink hover:bg-ink/6 disabled:text-muted disabled:hover:bg-transparent",
  // A filled quiet surface, no black: "Filters" and a list's "Show more" – there for the taking, never the main action.
  soft: "bg-ink/7 text-ink hover:bg-ink/12 disabled:cursor-default disabled:bg-ink/10 disabled:text-muted",
  // On a photo, and only there.
  onImage: "on-image",
  // The stage's main action – the primary itself (on a stage it is cream with ink words by the tokens).
  cream: primaryLook,
  // The stage's other actions: a 1px outline in the words' colour at 25 %.
  creamOutline: "border border-ink/25 text-ink hover:-translate-y-px hover:bg-ink/6 disabled:translate-y-0 disabled:text-ink/50",
  // "Join in": the one orange button of an area (the House page's strip) – the action orange's deep step with white words (4.7 : 1).
  brand: "bg-(--brand-action-fill) text-on-signal shadow-(--edge-highlight) hover:-translate-y-px hover:bg-(--brand-action-fill-hover) hover:shadow-[var(--edge-highlight),var(--shadow-lift)] disabled:translate-y-0 disabled:bg-ink/10 disabled:text-muted disabled:shadow-none",
  // The header panels' main action ("Show N houses", CLAUDE.md "Kopfleisten-Panels einheitlich"): graphite – white words on the light glass,
  // near-black on light grey on the dark (--panel-action-*). No orange.
  graphite: "bg-(--panel-action-bg) text-(--panel-action-text) hover:bg-(--panel-action-bg-hover) disabled:bg-ink/10 disabled:text-muted",
  // Only for what can't be undone (Delete account): a deep red with white words (--danger-fill, 5.4 : 1), the same in light and dark.
  danger: "bg-(--danger-fill) text-on-signal shadow-(--edge-highlight) hover:-translate-y-px hover:bg-(--danger-fill-hover) disabled:translate-y-0 disabled:bg-ink/10 disabled:text-muted disabled:shadow-none",
};

const sizes: Record<ButtonSize, string> = { md: "h-11 px-5", sm: "h-9 px-4", lg: "h-12 px-6" };
/** The page\'s one main action: as wide as its words, never narrower than 200px. */
const primaryMd = "h-11 min-w-[200px] px-7";
/** Tertiary lines up with the text beside it: pull it out by this. */
const tertiarySizes: Record<ButtonSize, string> = { md: "h-11 px-4", sm: "h-9 px-4", lg: "h-12 px-5" };

/** Icon-only buttons: a circle of the size's height. */
const iconSizes: Record<ButtonSize, string> = { md: "size-11", sm: "size-9", lg: "size-12" };

/** The one button system, three ranks: primary (ink, one per area), secondary (raised warm white), tertiary (nothing until hovered). */
export function buttonStyles(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string, icon = false): string {
  return cn(
    "press inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-body font-semibold transition-colors disabled:cursor-not-allowed [&_svg]:size-4",
    variants[variant],
    icon ? iconSizes[size] : variant === "tertiary" ? tertiarySizes[size] : variant === "primary" && size === "md" ? primaryMd : sizes[size],
    className,
  );
}

type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icon only: a circle (give it an aria-label) */
  icon?: boolean;
  className?: string;
  children: ReactNode;
} & (
  | ({ href: string; external?: boolean } & { "aria-label"?: string })
  | ({ href?: undefined; external?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
);

/** A <button>, or a link with `href` (`external`: a new tab) – styled by buttonStyles. */
export function Button({ variant = "primary", size = "md", icon = false, className, children, ...props }: ButtonProps) {
  const style = buttonStyles(variant, size, className, icon);
  if (props.href !== undefined) {
    const { href, external, ...rest } = props;
    return external ? (
      <a href={href} target="_blank" rel="noopener" className={style} {...rest}>
        {children}
      </a>
    ) : (
      <Link href={href} className={style} {...rest}>
        {children}
      </Link>
    );
  }
  const { href: _href, external: _external, type = "button", ...rest } = props;
  void _href;
  void _external;
  return (
    <button type={type} className={style} {...rest}>
      {children}
    </button>
  );
}

/**
 * "Open a House" in the header (CLAUDE.md "Open a House: Hover und Einstiege"): at rest words only; on hover and keyboard focus the capsule's
 * ground (the secondary fill, fully round, the capsule's padding – always there, so nothing moves) and the house symbol gains its "+"
 * (fade 150ms, HeaderOpenIcon). No underline. Product and admin.
 */
export const headerActionStyles = cn(
  // "+ Open a House" in the header (CLAUDE.md "Open a House-Kapsel wie die Such-Kapsel"): its own capsule in the search capsule's style – the
  // tab bar's glass (.glass-float) and shadow, the search capsule's height (the tab bar's, --bar-h 44px), fully round. Inside: an orange circle (36px) with a white plus,
  // then the words in the text colour, bold like "simpulo" – set explicitly (!) so no global link or header colour wins. Hover scale 0.98 and
  // the ground a touch greyer. Dark: the same dark glass, the words light, the circle stays orange.
  "material group/open inline-flex h-(--bar-h) shrink-0 cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-full p-1 pr-5 text-nav font-bold text-(--text)! no-underline [text-shadow:none] transition-[scale,background-color] duration-150 ease-out hover:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) motion-reduce:transition-none motion-reduce:hover:scale-100",
);
/** "+ Open a House here" and the like outside the header: the same light capsule with the orange circle, a little smaller (36px). */
export const openHouseCapsule =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-(--glass-float-solid) py-1 pl-1 pr-3.5 text-nav font-semibold text-(--text)! no-underline [text-shadow:none] shadow-(--shadow-xs) transition-[scale,background-color] duration-150 ease-out hover:scale-[0.98] hover:bg-[color-mix(in_oklab,var(--glass-float-solid)_93%,var(--text))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) motion-reduce:hover:scale-100";
/** The orange circle with the white plus at the start of "Open a House". */
export const headerActionPlus = "flex size-9 shrink-0 items-center justify-center rounded-full bg-(--brand-action) text-on-signal [&_svg]:size-4";
