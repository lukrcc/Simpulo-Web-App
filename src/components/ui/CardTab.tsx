import { profileHref } from "@/lib/privacy";
import { FoundingBadge } from "@/components/ui/FoundingBadge";
import { isFoundingHost } from "@/lib/founding";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { VerifiedBadge } from "./VerifiedBadge";
import type { CSSProperties, ReactNode } from "react";
import type { User } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { PersonPhoto } from "./PersonPhoto";

interface CardTabProps {
  /** The host – not on a Place's card (`location`) */
  host?: Pick<User, "id" | "name" | "photos" | "verified" | "foundingHost" | "foundingHostNo">;
  /** Must match what's behind the card, so the tab reads as cut out of it. */
  bg?: string;
  /** Instead of the first name, e.g. "You" on your own House */
  label?: string;
  /** Optional extra after the name, e.g. dates on featured cards */
  suffix?: string;
  className?: string;
  /** Classes for the avatar + name, e.g. to fade them in while the tab background stays put */
  contentClassName?: string;
  /** Makes avatar + name a link to the host's profile (cards are links themselves, so off by default). */
  linked?: boolean;
  /** On the House page: its name in the transition from the card */
  style?: CSSProperties;
  /** An example House: the label alone – no face, no name, no check, no link */
  anonymous?: boolean;
  /** A Simpulo Place's card (CLAUDE.md "Places für Nutzer"): a location pin and the area instead of the host – no person, no link */
  location?: string;
  /** Own content instead of host or location (a Place's card: its empty spots and "Room for n") */
  content?: ReactNode;
}

// Inverted corners: page colour everywhere except a 20px quarter circle at the bottom-right, which lets the
// card show through – a continuous concave curve next to the tab. Written out twice because Tailwind only
// generates classes it can find literally in the source.
export const cornerRight =
  "before:absolute before:left-full before:top-0 before:size-5 before:content-[''] before:bg-[radial-gradient(circle_at_100%_100%,transparent_19.5px,var(--tab-bg)_20px)]";
export const cornerBelow =
  "after:absolute after:left-0 after:top-full after:size-5 after:content-[''] after:bg-[radial-gradient(circle_at_100%_100%,transparent_19.5px,var(--tab-bg)_20px)]";

/**
 * Host tab in the top-left notch of a card. The card cuts the notch out of itself (useNotchClip – one clip path around
 * the tab), so the tab has no background of its own: it sits on the page. Until that clip is measured (server render,
 * before hydration) it still paints the page colour plus two inverted corners – right of it along the top edge, below
 * it along the left edge – over a rounded-tl-none card; globals.css drops them once the card is `data-notch="ready"`.
 */
export function CardTab({ host, bg = "var(--bg)", label, suffix, className, contentClassName, linked: linkedProp = false, style, anonymous = false, location, content: own }: CardTabProps) {
  const linked = linkedProp && !anonymous && !location;
  const t = useTranslations("common.ui.cardTab");
  // A long name truncates – the tab stays clear of the card's buttons.
  const content = own ? (
    <span className={cn("flex min-w-0 items-center gap-2", contentClassName)}>{own}</span>
  ) : location ? (
    <span className={cn("flex min-w-0 items-center gap-1.5", contentClassName)}>
      <MapPin aria-hidden className="size-4 shrink-0 text-ink" strokeWidth={2} />
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{location}</span>
    </span>
  ) : !host ? null : (
    <span className={cn("flex min-w-0 items-center gap-2", contentClassName)}>
      {!anonymous && <PersonPhoto src={host.photos[0]} alt={host.name} size={26} className="size-[26px] shrink-0" />}
      <span className="flex min-w-0 items-center gap-1 whitespace-nowrap text-nav text-ink">
        <span className="min-w-0 truncate">{label ?? firstName(host)}</span>
        {host.verified && !label && !anonymous && <VerifiedBadge size={14} className="shrink-0" />}
        {/* One of the first hosts (lib/founding.ts) – the mark alone in the notch, its words in the tooltip. */}
        {isFoundingHost(host) && !label && !anonymous && <FoundingBadge size={14} />}
        {suffix && <span className="shrink-0 font-normal text-muted">· {suffix}</span>}
      </span>
    </span>
  );

  return (
    <div
      aria-hidden={!linked}
      data-card-tab
      style={{ "--tab-bg": bg, ...style } as CSSProperties}
      className={cn(
        "card-tab pointer-events-none absolute left-0 top-0 z-10 flex h-10 items-center rounded-br-[20px] bg-(--tab-bg) py-1.5 pl-4 pr-3.5",
        // Clear of the share + save buttons top-right (and the concave corner beside the tab).
        "max-w-[calc(100%-7rem)]",
        cornerRight,
        cornerBelow,
        className,
      )}
    >
      {linked && host ? (
        <Link href={profileHref(host.id)} aria-label={t("profile", { name: host.name })} className="pointer-events-auto min-w-0 rounded-full hover:opacity-80">
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}
