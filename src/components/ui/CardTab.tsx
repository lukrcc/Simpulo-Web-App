import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { FoundingBadge } from "@/components/ui/FoundingBadge";
import { isFoundingHost } from "@/lib/founding";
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
  /** Instead of the first name, e.g. "You" on your own House */
  label?: string;
  /** Optional extra after the name, e.g. dates on featured cards */
  suffix?: string;
  className?: string;
  /** Classes for the avatar + name, e.g. to fade them in while the tab background stays put */
  contentClassName?: string;
  /** Name + Verified only – the House mosaic already shows the host's face (CLAUDE.md "House-Titelbilder als Mosaik der Crew") */
  noAvatar?: boolean;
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

/**
 * Host tab in the top-left notch of a card. The card cuts the notch out of itself (useNotchClip – a real clip-path; no mask-image since CLAUDE.md "Safari-Speicher"
 * of one path around the tab), so the tab has no background of its own: it sits on the page (CLAUDE.md "Aussparung der House-Karten ist
 * eine echte Maske"). Until the mask is measured (server render, before hydration) the card leaves its top 40px out (globals.css).
 */
export function CardTab({ host, label, suffix, className, contentClassName, linked: linkedProp = false, style, anonymous = false, location, content: own, noAvatar = false }: CardTabProps) {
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
      {!anonymous && !noAvatar && <PersonPhoto src={host.photos[0]} alt={host.name} size={26} className="size-(--card-avatar) shrink-0" />}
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
      style={style}
      className={cn(
        // No ground and no corner pieces (CLAUDE.md "Aussparung der House-Karten ist eine echte Maske"): the card's mask makes the notch, the
        // tab lies straight on the page.
        "card-tab pointer-events-none absolute left-0 top-0 z-10 flex h-(--card-tab-h) items-center py-1.5 pl-(--card-tab-pad) pr-3",
        // Clear of the share + save buttons top-right (and the concave corner beside the tab).
        "max-w-[calc(100%-7rem)]",
        className,
      )}
    >
      {linked && host ? (
        <ProfileTrigger userId={host.id} aria-label={t("profile", { name: host.name })} className="pointer-events-auto min-w-0 rounded-full hover:opacity-80">
          {content}
        </ProfileTrigger>
      ) : (
        content
      )}
    </div>
  );
}
