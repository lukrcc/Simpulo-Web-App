"use client";

// The links under the dark profile capsule (CLAUDE.md "Profilkopf als dunkle Kapsel"). Your own: each link a capsule – a dark circle on the
// left with the mark almost filling it, the handle beside it; in edit mode an × on each; at the end always "+ Add social", which opens a small
// panel right under it (no full screen, no blur): Instagram · TikTok · YouTube · LinkedIn · X · Custom link → the handle or URL → Enter adds
// it. A custom link shows its site's favicon (fetched by our server, /api/favicon), else the globe. Someone else's: only the dark circles.
import { ArrowUpRight, Check, Link2, Plus, X } from "lucide-react";
import { Anchored } from "@/components/ui/Anchored";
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
  const tSite = useTranslations("common.ui.socialRow");
  const links = user.socials ?? [];
  const nameOf = (link: SocialLink) => SOCIAL_ICONS[platformOfLink(link)].brand ?? tSite("website");
  // Editing (under the band): the capsules with their ×, wrapping as before.
  if (isMe && editing) return <OwnSocials user={user} editing nameOf={nameOf} />;
  if (!isMe && links.length === 0) return null;
  return <SocialRow user={user} isMe={isMe} nameOf={nameOf} />;
}

const GAP = 8;
const CIRCLE_W = 36;

/**
 * The links in the profile band, always ONE line as wide as the name/bio column (CLAUDE.md "Social-Links im Profilstreifen skalierbar"),
 * stepped by the room (ResizeObserver): a) all fit with their handles → capsules logo + handle (your own profile only); b) else only the
 * logo circles 36px, the handle as the tooltip; c) not even those → as many logos as fit, then a capsule "+n" – a small panel with every
 * link (logo + handle ↗). "+ Add social" (your own) always at the end and counted in. The band's height never changes.
 */
function SocialRow({ user, isMe, nameOf }: { user: User; isMe: boolean; nameOf: (l: SocialLink) => string }) {
  const t = useTranslations("profile.inline");
  const save = useSaveProfile();
  const links = user.socials ?? [];
  const canAdd = isMe && links.length < MAX_SOCIAL_LINKS;
  const rowRef = useRef<HTMLDivElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  const addMeasure = useRef<HTMLSpanElement>(null);
  const plusMeasure = useRef<HTMLSpanElement>(null);
  const [layout, setLayout] = useState<{ full: boolean; shown: number }>({ full: false, shown: links.length });
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      const room = row.clientWidth;
      const add = canAdd ? (addMeasure.current?.offsetWidth ?? 0) + (links.length ? GAP : 0) : 0;
      if (isMe && (fullRef.current?.offsetWidth ?? Infinity) <= room) return setLayout({ full: true, shown: links.length });
      const circles = (n: number) => (n > 0 ? n * CIRCLE_W + (n - 1) * GAP : 0);
      if (circles(links.length) + add <= room) return setLayout({ full: false, shown: links.length });
      const plus = (plusMeasure.current?.offsetWidth ?? 48) + GAP;
      let n = links.length - 1;
      while (n > 0 && circles(n) + plus + add > room) n--;
      setLayout({ full: false, shown: Math.max(0, n) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    return () => ro.disconnect();
  }, [links.length, canAdd, isMe]);

  const [addOpen, setAddOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const isFresh = (link: SocialLink) => fresh === `${link.platform}-${link.value}`;
  const addRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const capsule = "inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink/8 pl-1.5 pr-4 text-body text-ink transition-colors duration-150 hover:bg-ink/14";
  const mark = (link: SocialLink, size: "sm" | "md") => (
    <span aria-hidden className={cn(CIRCLE, size === "sm" ? "size-7" : "size-9")}>
      <BareMark link={link} className={size === "sm" ? "size-4" : "size-[18px]"} />
    </span>
  );
  const fullCapsule = (link: SocialLink, measureOnly = false) => {
    const handle = socialHandle(link);
    return measureOnly ? (
      <span key={`${link.platform}-${link.value}`} className={capsule}>
        {mark(link, "sm")}
        <span className="whitespace-nowrap">{handle}</span>
      </span>
    ) : (
      <a key={`${link.platform}-${link.value}`} href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${handle}`} className={cn(capsule, isFresh(link) && "social-new")}>
        {mark(link, "sm")}
        <span className="whitespace-nowrap">{handle}</span>
      </a>
    );
  };
  const addButton = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-ink/30 px-4 text-body text-muted transition-colors duration-150 hover:border-ink/50 hover:text-ink";
  const plusButton = "inline-flex h-9 shrink-0 items-center rounded-full bg-ink/8 px-3.5 text-body font-semibold text-ink tabular-nums transition-colors duration-150 hover:bg-ink/14";
  const shown = layout.full ? links : links.slice(0, layout.shown);
  const hidden = layout.full ? [] : links.slice(layout.shown);
  return (
    <div className="relative min-w-0">
      {/* Invisible measures: the full row (capsules + add), "+ Add social", a "+n" capsule. */}
      <div aria-hidden className="pointer-events-none invisible absolute left-0 top-0 flex w-max gap-2" inert>
        <div ref={fullRef} className="flex w-max gap-2">
          {links.map((l) => fullCapsule(l, true))}
          {canAdd && (
            <span className={addButton}>
              <Plus className="size-4" />
              {t("addSocial")}
            </span>
          )}
        </div>
        <span ref={addMeasure} className={addButton}>
          <Plus className="size-4" />
          {t("addSocial")}
        </span>
        <span ref={plusMeasure} className={plusButton}>
          +{links.length}
        </span>
      </div>
      <div ref={rowRef} data-profile-socials data-social-stage={layout.full ? "full" : hidden.length ? "more" : "logos"} aria-label={t("socialsLabel")} className="flex h-10 min-w-0 flex-nowrap items-center gap-2 overflow-hidden">
        {layout.full
          ? shown.map((l) => fullCapsule(l))
          : shown.map((link) => (
              <a key={`${link.platform}-${link.value}`} href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${socialHandle(link)}`} data-tooltip={socialHandle(link)} className={cn(isFresh(link) && "social-new", "shrink-0 rounded-full transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)")}>
                {mark(link, "md")}
              </a>
            ))}
        {hidden.length > 0 && (
          <button ref={moreRef} type="button" aria-expanded={moreOpen} aria-label={t("moreLinks", { count: hidden.length })} onClick={() => setMoreOpen((o) => !o)} className={plusButton}>
            +{hidden.length}
          </button>
        )}
        {canAdd && (
          <button ref={addRef} type="button" onClick={() => setAddOpen((o) => !o)} aria-expanded={addOpen} className={addButton}>
            <Plus aria-hidden className="size-4" />
            {t("addSocial")}
          </button>
        )}
      </div>
      {moreOpen && <MoreLinks links={links} nameOf={nameOf} anchor={moreRef} onClose={() => setMoreOpen(false)} />}
      {addOpen && canAdd && (
        <AddPanel
          links={links}
          anchor={addRef}
          onClose={() => setAddOpen(false)}
          onAdd={(link) => {
            save({ socials: [...links, link].slice(0, MAX_SOCIAL_LINKS) });
            // The new link fades in with a short glow (600ms).
            setFresh(`${link.platform}-${link.value}`);
            setTimeout(() => setFresh(null), 700);
          }}
        />
      )}
    </div>
  );
}

/** "+n": a small glass panel under it with every link – logo, handle, ↗. Escape or a click outside closes. */
function MoreLinks({ links, nameOf, anchor, onClose }: { links: SocialLink[]; nameOf: (l: SocialLink) => string; anchor: RefObject<HTMLButtonElement | null>; onClose: () => void }) {
  const t = useTranslations("profile.inline");
  const panel = useRef<HTMLDivElement>(null);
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
  return (
    <Anchored anchor={anchor} ref={panel} align="start" width={280} className="z-50">
      <ul role="dialog" aria-label={t("socialsLabel")} className="flex w-70 flex-col rounded-3xl border border-line bg-(--panel-solid) p-2 text-ink shadow-(--panel-solid-shadow) backdrop-blur-[8px]">
        {links.map((link) => (
          <li key={`${link.platform}-${link.value}`}>
            <a href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${socialHandle(link)}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors duration-150 hover:bg-ink/5">
              <span aria-hidden className={cn(CIRCLE, "size-8")}>
                <BareMark link={link} className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1 truncate text-body text-ink">{socialHandle(link)}</span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted" />
            </a>
          </li>
        ))}
      </ul>
    </Anchored>
  );
}

/**
 * Your own links IN the dark band (CLAUDE.md "Profilstreifen zentriert, Socials im Streifen"): right under the bio, left-aligned with name and
 * bio – a capsule of the light text at 8 % (hover 14 %), light text, the logo in its brand colour in a white 28px circle, the handle; "+ Add
 * social" dashed and light. Editing: an × in each.
 */
function OwnSocials({ user, editing, nameOf }: { user: User; editing: boolean; nameOf: (l: SocialLink) => string }) {
  const t = useTranslations("profile.inline");
  const save = useSaveProfile();
  const links = user.socials ?? [];
  const [open, setOpen] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const canAdd = links.length < MAX_SOCIAL_LINKS;
  const capsule = "inline-flex h-10 max-w-full items-center gap-2 rounded-full bg-ink/8 pl-1.5 text-body text-ink transition-colors duration-150 hover:bg-ink/14";
  return (
    <div data-profile-socials className="relative flex flex-wrap items-center gap-2">
      {links.map((link) => {
        const handle = socialHandle(link);
        const mark = (
          <span aria-hidden className={cn(CIRCLE, "size-7")}>
            <BareMark link={link} className="size-4" />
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
          <a key={`${link.platform}-${link.value}`} href={socialUrl(link)} target="_blank" rel="noopener noreferrer" aria-label={`${nameOf(link)} · ${handle}`} className={cn(capsule, "pr-4")}>
            {mark}
            <span className="max-w-[180px] truncate">{handle}</span>
          </a>
        );
      })}
      {canAdd && (
        <button ref={addRef} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-dashed border-ink/30 px-4 text-body text-muted transition-colors duration-150 hover:border-ink/50 hover:text-ink">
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
  // Validation (CLAUDE.md "Add-social-Panel – Bestätigen-Button"): a handle without spaces, a known platform or a valid URL; not one already
  // added. A short red line under the field once something was typed beyond the platform's prefix.
  const typed = value.trim();
  const onlyPrefix = typed === "" || typed === "https://" || (picked !== null && picked !== "website" && typed === HANDLE_PREFIX[picked].trim());
  const spaces = /\s/.test(typed);
  const found = spaces ? null : detectSocial(value, picked);
  const shown = found?.platform ?? picked;
  const valid = Boolean(found && !taken(found.platform));
  const error = onlyPrefix ? null : spaces ? t("addError.spaces") : !found ? t("addError.invalid") : taken(found.platform) ? t("addError.taken") : null;
  const add = () => {
    if (!found || !valid) return;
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
      <div className="flex flex-col gap-1">
      <label className="flex h-11 min-w-0 items-center gap-2 rounded-full bg-(--fill) pl-1.5 pr-1.5">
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
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "add-social-error" : undefined}
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
        />
        {/* The visible confirm: greyed out and not clickable while empty or invalid, the accent orange once valid; Enter still works. */}
        <button type="button" onClick={add} disabled={!valid} className={cn("inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-small font-semibold transition-colors duration-150", valid ? "bg-(--brand-action-fill) text-on-signal hover:bg-(--brand-action-fill-hover)" : "cursor-default bg-ink/8 text-muted")}>
          <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
          {t("addConfirm")}
        </button>
      </label>
      {error && (
        <p id="add-social-error" role="alert" className="px-3 text-small text-danger">
          {error}
        </p>
      )}
      </div>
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
