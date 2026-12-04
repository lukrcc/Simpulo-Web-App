"use client";

// The links under the dark profile capsule (CLAUDE.md "Profilkopf als dunkle Kapsel"). Your own: each link a capsule – a dark circle on the
// left with the mark almost filling it, the handle beside it; in edit mode an × on each; at the end always "+ Add social", which opens a small
// panel right under it (no full screen, no blur): Instagram · TikTok · YouTube · LinkedIn · X · Custom link → the handle or URL → Enter adds
// it. A custom link shows its site's favicon (fetched by our server, /api/favicon), else the globe. Someone else's: only the dark circles.
import { Link2, Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { BrandMark, SOCIAL_ICONS } from "@/components/ui/socialIcons";
import { useSaveProfile } from "@/components/profile/ProfileEditor";
import { HANDLE_PREFIX, MAX_SOCIAL_LINKS, SOCIAL_GROUPS, detectSocial, platformOfLink, socialHandle, socialUrl } from "@/lib/socialLinks";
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

/** The bare mark (CLAUDE.md "Social-Links ohne Capsule"): the original logo in its brand colour, no circle; a custom link its favicon. */
function BareMark({ link, className }: { link: SocialLink; className: string }) {
  const platform = platformOfLink(link);
  return platform === "website" && link.platform === "website" ? <Favicon url={link.value} className={cn(className, "text-ink")} /> : <BrandMark platform={platform} className={className} />;
}

export function ProfileSocials({ user, isMe, editing }: { user: User; isMe: boolean; editing: boolean }) {
  const t = useTranslations("profile.inline");
  const tSite = useTranslations("common.ui.socialRow");
  const links = user.socials ?? [];
  const nameOf = (link: SocialLink) => SOCIAL_ICONS[platformOfLink(link)].brand ?? tSite("website");
  if (!isMe) {
    if (links.length === 0) return null;
    // Someone else's: only the logos (28px), 32px apart, centred.
    return (
      <ul data-profile-socials aria-label={t("socialsLabel")} className="flex flex-wrap items-center justify-center gap-3 pt-6">
        {links.map((link) => (
          <li key={`${link.platform}-${link.value}`}>
            <a href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${socialHandle(link)}`} data-tooltip={socialHandle(link)} className="grid size-11 place-items-center rounded-full bg-surface shadow-(--shadow-xs) transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)">
              <BareMark link={link} className="size-[22px]" />
            </a>
          </li>
        ))}
      </ul>
    );
  }
  return <OwnSocials user={user} editing={editing} nameOf={nameOf} />;
}

/**
 * Your own links as white capsules again (CLAUDE.md "Profilkopf als dunkler Streifen"): the logo in its circle (brand colour) and the handle,
 * centred, wrapping centred, 24px under the band; "+ Add social" a dashed capsule. Editing: an × in each.
 */
function OwnSocials({ user, editing, nameOf }: { user: User; editing: boolean; nameOf: (l: SocialLink) => string }) {
  const t = useTranslations("profile.inline");
  const save = useSaveProfile();
  const links = user.socials ?? [];
  const [open, setOpen] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const canAdd = links.length < MAX_SOCIAL_LINKS;
  const capsule = "inline-flex h-11 max-w-full items-center gap-2.5 rounded-full bg-surface pl-1 text-body text-ink shadow-(--shadow-xs)";
  return (
    <div data-profile-socials className="relative flex flex-wrap items-center justify-center gap-3 pt-6">
      {links.map((link) => {
        const handle = socialHandle(link);
        const mark = (
          <span aria-hidden className={cn(CIRCLE, "size-9")}>
            <BareMark link={link} className="size-5" />
          </span>
        );
        return editing ? (
          <span key={`${link.platform}-${link.value}`} className={cn(capsule, "pr-1.5")}>
            {mark}
            <span className="max-w-[180px] truncate">{handle}</span>
            <button type="button" onClick={() => save({ socials: links.filter((l) => l !== link) })} aria-label={t("removeLink", { platform: nameOf(link) })} className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-ink/8 hover:text-ink">
              <X aria-hidden className="size-4" />
            </button>
          </span>
        ) : (
          <a key={`${link.platform}-${link.value}`} href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${handle}`} className={cn(capsule, "pr-4 transition-transform duration-150 hover:scale-[1.02]")}>
            {mark}
            <span className="max-w-[180px] truncate">{handle}</span>
          </a>
        );
      })}
      {canAdd && (
        <button ref={addRef} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-dashed border-ink/25 px-4 text-body text-muted transition-colors duration-150 hover:border-ink/40 hover:text-ink">
          <Plus aria-hidden className="size-4" />
          {t("addSocial")}
        </button>
      )}
      {open && canAdd && <AddPanel links={links} anchor={addRef} onClose={() => setOpen(false)} onAdd={(link) => save({ socials: [...links, link].slice(0, MAX_SOCIAL_LINKS) })} />}
    </div>
  );
}

/**
 * The choice (CLAUDE.md "Add-social-Panel kompakt"): anchored to "+ Add social", centred under it – above it when there's no room below;
 * about 360px, no inner scrolling. On top one field "Paste a link or @handle": a pasted URL finds its platform (domain → platform, path →
 * handle) and shows its logo in the field; an unknown domain is a custom link with its favicon; Enter adds it. Under it every platform as a
 * logo (40px circles, brand colours, 6 a row; the name as the tooltip) – a click puts its prefix in the field (tiktok.com/@) and focuses it;
 * one already added is greyed out. Escape or a click outside closes.
 */
function AddPanel({ links, anchor, onAdd, onClose }: { links: SocialLink[]; anchor: RefObject<HTMLElement | null>; onAdd: (link: SocialLink) => void; onClose: () => void }) {
  const t = useTranslations("profile.inline");
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<SocialPlatform | null>(null);
  const [value, setValue] = useState("");
  const [style, setStyle] = useState<CSSProperties>({ visibility: "hidden" });
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panel.current?.contains(target) || anchor.current?.contains(target)) return;
      latestClose.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latestClose.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [anchor]);
  // Centred under the button; above it when the window has no room below. Re-placed on resize and scroll.
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const p = panel.current;
      if (!a || !p) return;
      const w = p.offsetWidth;
      const h = p.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const left = Math.min(Math.max(8, a.left + a.width / 2 - w / 2), vw - w - 8);
      const below = a.bottom + 8 + h <= window.innerHeight - 8;
      setStyle({ position: "fixed", left, top: below ? a.bottom + 8 : Math.max(8, a.top - 8 - h) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);
  const taken = (p: SocialPlatform) => links.some((l) => l.platform === p);
  const label = (p: SocialPlatform) => (p === "website" ? t("customLink") : (SOCIAL_ICONS[p].brand ?? p));
  const found = detectSocial(value, picked);
  const shown = found?.platform ?? picked;
  const add = () => {
    if (!found || taken(found.platform)) return;
    onAdd(found);
    onClose();
  };
  const pick = (p: SocialPlatform) => {
    setPicked(p);
    setValue(p === "website" ? "https://" : HANDLE_PREFIX[p]);
    requestAnimationFrame(() => {
      const el = input.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };
  const all = SOCIAL_GROUPS.flatMap((g) => g.platforms);
  return createPortal(
    <div ref={panel} data-add-social style={style} className="z-50 flex w-[min(360px,calc(100vw-16px))] flex-col gap-3 rounded-3xl border border-line bg-(--panel-solid) p-4 text-ink shadow-(--panel-solid-shadow) backdrop-blur-[8px]">
      <label className="flex h-11 min-w-0 items-center gap-2 rounded-full bg-(--fill) pl-1.5 pr-4">
        <span aria-hidden className={cn(CIRCLE, "size-8")}>
          {shown === "website" && found ? <Favicon url={found.value} className="size-[18px] text-ink" /> : shown ? <BrandMark platform={shown} className="size-[18px]" /> : <Link2 className="size-4 text-muted" />}
        </span>
        <input
          ref={input}
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={t("pasteLink")}
          aria-label={t("pasteLink")}
          autoCapitalize="none"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
        />
      </label>
      <div role="group" aria-label={t("socialsLabel")} className="grid grid-cols-6 justify-items-center gap-2">
        {all.map((p) => (
          <button key={p} type="button" disabled={taken(p)} onClick={() => pick(p)} aria-label={label(p)} data-tooltip={label(p)} className={cn(CIRCLE, "size-10 transition-transform duration-150 hover:scale-105 disabled:cursor-default disabled:opacity-30 disabled:hover:scale-100", picked === p && "ring-2 ring-(--text)")}>
            <BrandMark platform={p} className="size-5" />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
