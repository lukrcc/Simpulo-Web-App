import { SiBehance, SiBehanceHex, SiDribbble, SiDribbbleHex, SiGithub, SiGithubHex, SiInstagram, SiKick, SiSoundcloud, SiSoundcloudHex, SiSpotify, SiSpotifyHex, SiStrava, SiStravaHex, SiSubstack, SiSubstackHex, SiThreads, SiThreadsHex, SiTiktok, SiTwitch, SiVimeo, SiVimeoHex, SiX, SiYoutube } from "@icons-pack/react-simple-icons";
import { Footprints, Globe } from "lucide-react";
import { useId, useState, type ComponentType, type ReactNode } from "react";
import type { SocialPlatform } from "@/lib/types";

type IconProps = { className?: string; color?: string };

/**
 * LinkedIn's mark, drawn here (Simple Icons no longer carries it): a rounded square with "in" cut out – solid, 24 × 24, in the text's
 * colour like the other marks.
 */
function LinkedInMark({ className, color = "currentColor" }: IconProps) {
  // Only letters and digits: url(#…) breaks on the colons and guillemets useId may produce.
  const mask = `m${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <mask id={mask}>
        <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="#fff" />
        <circle cx="7.3" cy="7.2" r="1.6" fill="#000" />
        <rect x="5.9" y="9.6" width="2.8" height="8.6" fill="#000" />
        <path d="M10.6 9.6h2.7v1.3c.5-.9 1.6-1.5 2.9-1.5 2.2 0 3.3 1.3 3.3 3.8v5h-2.8v-4.5c0-1.2-.5-1.9-1.5-1.9s-1.8.7-1.8 2v4.4h-2.8z" fill="#000" />
      </mask>
      <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill={color} mask={`url(#${mask})`} />
    </svg>
  );
}

/** lucide's globe at the line weight that matches the solid marks at 16px. */
function WebsiteMark({ className, color = "currentColor" }: IconProps) {
  return <Globe className={className} color={color} strokeWidth={2} aria-hidden />;
}

/** Polarsteps isn't in Simple Icons: a footprint in its red, drawn with lucide (no original logo). */
function PolarstepsMark({ className, color = "currentColor" }: IconProps) {
  return <Footprints className={className} color={color} strokeWidth={2.25} aria-hidden />;
}

/**
 * Each platform's mark, all on the same 24 × 24 box: brand marks from Simple Icons (@icons-pack/react-simple-icons), LinkedIn drawn here,
 * lucide's globe for a website – its name (null: the website, translated where shown; only for labels and tooltips, never as text beside the
 * mark) and its colour. Monochrome (currentColor) on photos and in small icon rows; in their own colour via `BrandMark`.
 */
export const SOCIAL_ICONS: Record<SocialPlatform, { icon: ComponentType<IconProps>; brand: string | null; color: string }> = {
  instagram: { icon: SiInstagram, brand: "Instagram", color: "instagram" },
  tiktok: { icon: SiTiktok, brand: "TikTok", color: "#000000" },
  youtube: { icon: SiYoutube, brand: "YouTube", color: "#FF0000" },
  twitch: { icon: SiTwitch, brand: "Twitch", color: "#9146FF" },
  kick: { icon: SiKick, brand: "Kick", color: "#53FC18" },
  x: { icon: SiX, brand: "X", color: "#000000" },
  linkedin: { icon: LinkedInMark, brand: "LinkedIn", color: "#0A66C2" },
  website: { icon: WebsiteMark, brand: null, color: "#221E1B" },
  threads: { icon: SiThreads, brand: "Threads", color: SiThreadsHex },
  github: { icon: SiGithub, brand: "GitHub", color: SiGithubHex },
  behance: { icon: SiBehance, brand: "Behance", color: SiBehanceHex },
  dribbble: { icon: SiDribbble, brand: "Dribbble", color: SiDribbbleHex },
  vimeo: { icon: SiVimeo, brand: "Vimeo", color: SiVimeoHex },
  substack: { icon: SiSubstack, brand: "Substack", color: SiSubstackHex },
  soundcloud: { icon: SiSoundcloud, brand: "SoundCloud", color: SiSoundcloudHex },
  spotify: { icon: SiSpotify, brand: "Spotify", color: SiSpotifyHex },
  polarsteps: { icon: PolarstepsMark, brand: "Polarsteps", color: "#F2545B" },
  strava: { icon: SiStrava, brand: "Strava", color: SiStravaHex },
};

/**
 * A mark in its own colour (`color`: the brand's; Instagram its gradient) – for the light places that have the room: the profile's
 * "Find me" rows and the host column of the House page, each in a white circle. On photos (cards) the marks stay white and monochrome.
 */
export function BrandMark({ platform, className }: { platform: SocialPlatform; className?: string }) {
  const gradient = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { icon: Icon, color } = SOCIAL_ICONS[platform];
  if (color !== "instagram") return <Icon className={className} color={color} />;
  return (
    <>
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={gradient} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FEDA75" />
            <stop offset="30%" stopColor="#FA7E1E" />
            <stop offset="55%" stopColor="#D62976" />
            <stop offset="80%" stopColor="#962FBF" />
            <stop offset="100%" stopColor="#4F5BD5" />
          </linearGradient>
        </defs>
      </svg>
      <Icon className={className} color={`url(#${gradient})`} />
    </>
  );
}

/** The app icons' grounds (brand colours – a brand mark, like the marks above): Instagram its gradient, the website neutral. */
const APP_GROUND: Record<SocialPlatform, string> = {
  instagram: "linear-gradient(45deg, #FEDA75 0%, #FA7E1E 25%, #D62976 50%, #962FBF 75%, #4F5BD5 100%)",
  tiktok: "#000000",
  youtube: "#FF0000",
  twitch: "#9146FF",
  kick: "#53FC18",
  x: "#000000",
  linkedin: "#0A66C2",
  website: "var(--surface-2)",
  threads: SiThreadsHex,
  github: SiGithubHex,
  behance: SiBehanceHex,
  dribbble: SiDribbbleHex,
  vimeo: SiVimeoHex,
  substack: SiSubstackHex,
  soundcloud: SiSoundcloudHex,
  spotify: SiSpotifyHex,
  polarsteps: "#F2545B",
  strava: SiStravaHex,
};
/** The glyph on it: white, but dark on Kick's light green and on the neutral website ground. */
const APP_GLYPH: Partial<Record<SocialPlatform, string>> = { kick: "#000000", website: "var(--text)" };

/**
 * A link as an app icon (the profile's stage): a rounded square in the brand's own colour (Instagram its gradient, TikTok black, YouTube
 * red, the website neutral), the mark white on it. No white circle.
 */
export function BrandApp({ platform, small = false, className }: { platform: SocialPlatform; small?: boolean; className?: string }) {
  const { icon: Icon } = SOCIAL_ICONS[platform];
  return (
    <span aria-hidden className={className} style={{ background: APP_GROUND[platform] }}>
      <Icon className={small ? "size-4" : "size-5.5"} color={APP_GLYPH[platform] ?? "#FFFFFF"} />
    </span>
  );
}

/**
 * A custom link's / website's mark (CLAUDE.md "Social-Fallback-Icon"): the site's favicon through our server (/api/favicon); when it doesn't
 * load (onError) or comes back empty (no domain, or a blank 0–1px image), the globe in the plate's ink (--plate-ink) – the white circle
 * around it stays (`circle`: draws its own white circle when the caller has none). The one place every social row reads.
 */
export function FaviconMark({ url, className, circle = false, fallback }: { url: string; className?: string; circle?: boolean; /** Shown when no domain or the icon fails (default: the globe) */ fallback?: ReactNode }) {
  const [failed, setFailed] = useState(false);
  let domain = "";
  try {
    domain = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // no domain – the globe
  }
  const mark =
    !domain || failed ? (
      fallback ?? <Globe aria-hidden className={["text-plate-ink", className].filter(Boolean).join(" ")} strokeWidth={2} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element -- a tiny proxied icon; next/image would need every domain configured
      <img
        src={`/api/favicon?domain=${encodeURIComponent(domain)}`}
        alt=""
        onError={() => setFailed(true)}
        onLoad={(e) => e.currentTarget.naturalWidth <= 1 && setFailed(true)}
        className={["rounded-sm bg-plate object-contain p-0.5", className].filter(Boolean).join(" ")}
      />
    );
  return circle ? <span className="grid shrink-0 place-items-center rounded-full bg-plate p-1 ring-1 ring-ink/8">{mark}</span> : mark;
}
