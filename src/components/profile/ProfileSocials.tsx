"use client";

// The links under the dark profile capsule (CLAUDE.md "Profilkopf als dunkle Kapsel"). Your own: each link a capsule – a dark circle on the
// left with the mark almost filling it, the handle beside it; in edit mode an × on each; at the end always "+ Add social", which opens a small
// panel right under it (no full screen, no blur): Instagram · TikTok · YouTube · LinkedIn · X · Custom link → the handle or URL → Enter adds
// it. A custom link shows its site's favicon (fetched by our server, /api/favicon), else the globe. Someone else's: only the dark circles.
import { Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { BrandMark, SOCIAL_ICONS } from "@/components/ui/socialIcons";
import { useSaveProfile } from "@/components/profile/ProfileEditor";
import { HANDLE_PREFIX, MAX_SOCIAL_LINKS, SOCIAL_GROUPS, isValidHandle, isValidWebsite, normalizeSocialValue, platformOfLink, socialHandle, socialUrl } from "@/lib/socialLinks";
import type { SocialLink, SocialPlatform, User } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A white circle with the original logo in its brand colour (CLAUDE.md "Social-Links mit Original-Logos"); a fine edge on the white page. */
const CIRCLE = "grid shrink-0 place-items-center overflow-hidden rounded-full bg-plate ring-1 ring-ink/8";

/** A custom link's favicon through our server; a 404 (or none) falls back to the globe. */
function Favicon({ url, className }: { url: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  let domain = "";
  try {
    domain = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // no domain – the globe
  }
  const Globe = SOCIAL_ICONS.website.icon;
  if (!domain || failed) return <Globe aria-hidden className={className} color="currentColor" />;
  // eslint-disable-next-line @next/next/no-img-element -- a tiny proxied icon; next/image would need every domain configured
  return <img src={`/api/favicon?domain=${encodeURIComponent(domain)}`} alt="" onError={() => setFailed(true)} className={cn("rounded-sm bg-white object-contain p-0.5", className)} />;
}

/** The mark of a link in its white circle: the original logo in its brand colour; a custom link its favicon, else the globe. */
function Mark({ link, size }: { link: SocialLink; size: "sm" | "md" }) {
  const platform = platformOfLink(link);
  const mark = size === "md" ? "size-[22px]" : "size-[18px]";
  return (
    <span aria-hidden className={cn(CIRCLE, size === "md" ? "size-10" : "size-8")}>
      {platform === "website" && link.platform === "website" ? <Favicon url={link.value} className={cn(mark, "text-(--stage-bg)")} /> : <BrandMark platform={platform} className={mark} />}
    </span>
  );
}

export function ProfileSocials({ user, isMe, editing }: { user: User; isMe: boolean; editing: boolean }) {
  const t = useTranslations("profile.inline");
  const tSite = useTranslations("common.ui.socialRow");
  const links = user.socials ?? [];
  const nameOf = (link: SocialLink) => SOCIAL_ICONS[platformOfLink(link)].brand ?? tSite("website");
  if (!isMe) {
    if (links.length === 0) return null;
    return (
      <ul data-profile-socials aria-label={t("socialsLabel")} className="-mt-4 flex flex-wrap items-center gap-2">
        {links.map((link) => (
          <li key={`${link.platform}-${link.value}`}>
            <a href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${socialHandle(link)}`} data-tooltip={socialHandle(link)} className="block rounded-full transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)">
              <Mark link={link} size="md" />
            </a>
          </li>
        ))}
      </ul>
    );
  }
  return <OwnSocials user={user} editing={editing} nameOf={nameOf} />;
}

function OwnSocials({ user, editing, nameOf }: { user: User; editing: boolean; nameOf: (l: SocialLink) => string }) {
  const t = useTranslations("profile.inline");
  const save = useSaveProfile();
  const links = user.socials ?? [];
  const [open, setOpen] = useState(false);
  const canAdd = links.length < MAX_SOCIAL_LINKS;
  const capsule = "inline-flex h-11 max-w-full items-center gap-2.5 rounded-full bg-surface pl-0.5 text-body text-ink";
  return (
    <div data-profile-socials className="relative -mt-4 flex flex-wrap items-center gap-2">
      {links.map((link) => {
        const handle = socialHandle(link);
        return editing ? (
          <span key={`${link.platform}-${link.value}`} className={cn(capsule, "pr-1.5")}>
            <Mark link={link} size="md" />
            <span className="max-w-[180px] truncate">{handle}</span>
            <button type="button" onClick={() => save({ socials: links.filter((l) => l !== link) })} aria-label={t("removeLink", { platform: nameOf(link) })} className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-ink/8 hover:text-ink">
              <X aria-hidden className="size-4" />
            </button>
          </span>
        ) : (
          <a key={`${link.platform}-${link.value}`} href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${handle}`} className={cn(capsule, "pr-4 transition-colors duration-150 hover:bg-surface/70")}>
            <Mark link={link} size="md" />
            <span className="max-w-[180px] truncate">{handle}</span>
          </a>
        );
      })}
      {canAdd && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-dashed border-ink/25 px-4 text-body text-muted transition-colors duration-150 hover:border-ink/40 hover:text-ink">
          <Plus aria-hidden className="size-4" />
          {t("addSocial")}
        </button>
      )}
      {open && canAdd && <AddPanel links={links} onClose={() => setOpen(false)} onAdd={(link) => save({ socials: [...links, link].slice(0, MAX_SOCIAL_LINKS) })} />}
    </div>
  );
}

/**
 * The choice under the button (CLAUDE.md "Social-Links mit Original-Logos"): the Explore filter panel's glass (half see-through, the blur only
 * in the panel, radius 24) – a search on top, then the groups with their coloured logos (Social · Work · Creative · Travel & Sport · Other);
 * a platform already added is greyed out. Picking one shows the field with its prefix (tiktok.com/@); Enter adds it. Escape or a click outside
 * closes.
 */
function AddPanel({ links, onAdd, onClose }: { links: SocialLink[]; onAdd: (link: SocialLink) => void; onClose: () => void }) {
  const t = useTranslations("profile.inline");
  const panel = useRef<HTMLDivElement>(null);
  const [platform, setPlatform] = useState<SocialPlatform | null>(null);
  const [query, setQuery] = useState("");
  const [value, setValue] = useState("");
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node) && !(e.target as Element).closest?.("[aria-expanded]")) latestClose.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latestClose.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  const taken = (p: SocialPlatform) => links.some((l) => l.platform === p);
  const label = (p: SocialPlatform) => (p === "website" ? t("customLink") : (SOCIAL_ICONS[p].brand ?? p));
  const q = query.trim().toLowerCase();
  const groups = SOCIAL_GROUPS.map((g) => ({ ...g, platforms: g.platforms.filter((p) => !q || label(p).toLowerCase().includes(q)) })).filter((g) => g.platforms.length > 0);
  const clean = platform ? normalizeSocialValue(platform, value) : "";
  const valid = Boolean(platform && clean && (platform === "website" ? isValidWebsite(clean) : isValidHandle(clean)));
  const add = () => {
    if (!platform || !valid) return;
    onAdd({ platform, value: clean });
    onClose();
  };
  return (
    <div ref={panel} data-add-social className="absolute left-0 top-full z-30 mt-2 flex w-[min(460px,calc(100vw-2*var(--page-margin)))] flex-col gap-3 rounded-3xl border border-line bg-(--panel-solid) p-4 text-ink shadow-(--panel-solid-shadow) backdrop-blur-[8px]">
      {platform ? (
        <>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPlatform(null)} className="text-small text-muted hover:text-ink">
              ‹ {t("allPlatforms")}
            </button>
          </div>
          <label className="flex h-11 min-w-0 items-center gap-2 rounded-full bg-(--fill) pl-1.5 pr-4">
            <span aria-hidden className={cn(CIRCLE, "size-8")}>
              <BrandMark platform={platform} className="size-[18px]" />
            </span>
            {platform !== "website" && <span className="shrink-0 text-body text-muted">{HANDLE_PREFIX[platform]}</span>}
            <input
              key={platform}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              placeholder={platform === "website" ? "https://…" : t("handle")}
              aria-label={platform === "website" ? t("linkUrl") : t("handle")}
              autoCapitalize="none"
              spellCheck={false}
              inputMode={platform === "website" ? "url" : undefined}
              className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
            />
          </label>
          <p className="text-small text-muted">{t("enterToAdd")}</p>
        </>
      ) : (
        <>
          <label className="flex h-10 items-center gap-2 rounded-full bg-(--fill) px-4">
            <Search aria-hidden className="size-4 text-muted" />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlatforms")} aria-label={t("searchPlatforms")} className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted" />
          </label>
          <div className="flex max-h-[360px] flex-col gap-3 overflow-y-auto">
            {groups.map((g) => (
              <section key={g.key}>
                <h3 className="mb-1.5 text-small text-muted">{t(`groups.${g.key}`)}</h3>
                <div className="grid grid-cols-2 gap-1">
                  {g.platforms.map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={taken(p)}
                      onClick={() => setPlatform(p)}
                      className="flex h-10 items-center gap-2.5 rounded-xl px-2 text-left text-body text-ink transition-colors hover:bg-ink/5 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <span aria-hidden className={cn(CIRCLE, "size-7")}>
                        <BrandMark platform={p} className="size-4" />
                      </span>
                      <span className="truncate">{label(p)}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
