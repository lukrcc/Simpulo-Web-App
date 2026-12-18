import type { ReactElement } from "react";
import { cardCoverOf } from "@/lib/covers/getHouseCover";
import { guestPrice } from "./pricing";
import { tEn } from "@/lib/i18n/translate";
/* eslint-disable @next/next/no-img-element -- next/og renders plain <img>, not next/image */
// Share cards (Open Graph / X), 1200×630, rendered on the server with next/og: the House's cover left, its facts right, the wordmark.
import { COLORS } from "./colors";
import type { Stay, User } from "./types";
import { housePhotos } from "./utils";
import { photoPublic } from "@/config/privacy";
import { CATEGORY_COLOR, TAXON_ICON } from "@/lib/data/taxonomy";
import { initialsOf, mainCategoryOf, mosaicLayout, mosaicPeople } from "@/lib/mosaic";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * An image as a data URI – null when missing or unreachable. Local files (/mock/…) are read from public/ and turned into JPEG (the renderer
 * doesn't take WebP); `width` keeps avatars small.
 */
export async function loadOgImage(url: string | undefined, width?: number): Promise<string | null> {
  if (!url) return null;
  try {
    if (url.startsWith("/")) {
      const { readFile } = await import("node:fs/promises");
      const { default: sharp } = await import("sharp");
      const file = await readFile(`${process.cwd()}/public${url}`);
      const image = sharp(file);
      return `data:image/jpeg;base64,${(await (width ? image.resize(width, width, { fit: "cover" }) : image).jpeg({ quality: 82 }).toBuffer()).toString("base64")}`;
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** The logo in a share card: the wordmark "simpulo." with its orange dot, `size` px. */
export function OgLogo({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", fontSize: size, fontWeight: 700, letterSpacing: -size * 0.03, color: COLORS.ink }}>
      simpulo<span style={{ color: COLORS.accent }}>.</span>
    </div>
  );
}

const money = (amount: number, currency: string) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

/** "€480 pp", "€560 pp est.", "Price set with crew" – in the House's currency (the card has no viewer); one number, lib/pricing.ts. */
export function ogPrice(stay: Pick<Stay, "accommodationStatus" | "pricePerPerson" | "budgetPerPerson" | "currency" | "priceCap">): string {
  const price = guestPrice(stay);
  if (!price) return tEn("og.priceTbd");
  return `${money(price.amount, stay.currency)}${price.max ? `–${money(price.max, stay.currency)}` : ""} pp${price.estimated ? ` ${tEn("common.estimated")}` : ""}`;
}

/** "Feb 12 – 26" – stored dates are calendar dates, so in UTC. */
export function ogDates(start: string, end: string): string {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).formatRange(new Date(start), new Date(end));
}

/**
 * The pictures a card needs, loaded in parallel: the cover and the host's face. Share cards are public – guests' faces never show there
 * (CLAUDE.md "Privatsphäre der Profile": logged out, only the number of the crew), the host is public.
 */
export async function ogPictures(stay: Stay, crew: User[]): Promise<{ cover: string | null; faces: string[] }> {
  const host = crew.find((u) => u.id === stay.hostId);
  const [found, ...faces] = await Promise.all([loadOgImage(housePhotos(stay)[0]), ...(host ? [loadOgImage(host.photos[0], 96)] : [])]);
  // No cover (or it can't be read): the place's picture (public/destinations/<city>.jpg) – never an empty block if there is one.
  const slug = stay.city?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const cover = found ?? (slug ? await loadOgImage(`/destinations/${slug}.jpg`) : null);
  return { cover, faces: faces.filter((f): f is string => Boolean(f)) };
}


/** A hex colour mixed toward another (the renderer has no color-mix). */
function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The House's mosaic for the share card (CLAUDE.md "House-Titelbilder als Mosaik der Crew"), 520 × 630: the same fields as the cards
 * (lib/mosaic.ts). The share card is public – the logged-out rules: a photo only for people who turned "Show my photo only to signed-in
 * members" off, everyone else their initials on the category colour; free fields a soft gradient in it, the largest with "+N spots" (an idea:
 * "Be the first").
 */
/** The share card's picture (CLAUDE.md "Karten: ein großes Foto"): the House's cover, 520 × 630, like the cards – no mosaic, no category colour. */
export async function ogCover(stay: Stay): Promise<ReactElement | undefined> {
  const cover = cardCoverOf(stay);
  const src = cover ? await loadOgImage(cover.src, 800) : null;
  if (!src) return undefined;
  const pos = cover?.focal ? `${cover.focal.x}% ${cover.focal.y}%` : "50% 50%";
  return <img src={src} alt="" width={520} height={630} style={{ display: "flex", width: 520, height: 630, objectFit: "cover", objectPosition: pos }} />;
}

export async function ogMosaic(stay: Stay, crew: User[]): Promise<ReactElement> {
  const W = 520;
  const H = 630;
  const category = mainCategoryOf(stay);
  const { soft, ink } = CATEGORY_COLOR[category];
  const deep = mixHex(soft, ink, 0.3);
  const rects = mosaicLayout(stay.spotsTotal);
  // The same order as the cards (mosaicPeople): the big field never the host.
  const people = mosaicPeople(stay, crew, stay.isExample ? 0 : stay.spotsFilled, rects.length);
  const photos = await Promise.all(people.map((u) => (u && photoPublic(u) ? loadOgImage(u.photos[0], 400) : Promise.resolve(null))));
  const free = people.filter((p) => p === undefined).length;
  let big = -1;
  rects.forEach((r, i) => {
    if (people[i] !== undefined) return;
    if (big < 0 || r.w * r.h > rects[big].w * rects[big].h) big = i;
  });
  const Icon = TAXON_ICON[category];
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, background: COLORS.bg }}>
      {rects.map((r, i) => {
        const left = (r.x / 100) * W + 1;
        const top = (r.y / 100) * H + 1;
        const w = (r.w / 100) * W - 2;
        const h = (r.h / 100) * H - 2;
        const person = people[i];
        const photo = photos[i];
        const side = Math.min(w, h);
        const box = { display: "flex", position: "absolute" as const, left, top, width: w, height: h, alignItems: "center", justifyContent: "center" };
        if (photo) return <img key={i} src={photo} alt="" width={w} height={h} style={{ ...box, objectFit: "cover", objectPosition: "50% 22%" }} />;
        if (person !== undefined)
          return (
            <div key={i} style={{ ...box, background: soft, color: ink, fontSize: side * 0.32, fontWeight: 700 }}>
              {person ? initialsOf(person.name) : ""}
            </div>
          );
        return (
          <div key={i} style={{ ...box, flexDirection: "column", backgroundImage: `linear-gradient(${120 + ((i * 37) % 100)}deg, ${soft}, ${deep})`, color: ink }}>
            {i === big ? (
              <>
                <Icon width={side * 0.2} height={side * 0.2} color={ink} strokeWidth={1.75} />
                <div style={{ display: "flex", marginTop: 10, fontSize: Math.max(22, side * 0.1), fontWeight: 700 }}>{stay.isExample ? tEn("houseMosaic.beFirst") : tEn("houseMosaic.spots", { count: free })}</div>
              </>
            ) : (
              <div style={{ display: "flex", fontSize: side * 0.22, opacity: 0.45 }}>+</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Cover left; eyebrow, title, a line, a strong line, the crew; the logo bottom right. Warm surfaces, no white. */
export function OgCard({ cover, mosaic, eyebrow, title, line, strong, faces, crewLine }: { cover: string | null; /** The House's crew mosaic in place of the cover */ mosaic?: ReactElement; eyebrow?: string; title: string; line?: string; strong?: string; faces?: string[]; crewLine?: string }) {
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", background: COLORS.bg, color: COLORS.ink }}>
      <div style={{ display: "flex", width: 520, height: 630, background: COLORS.surface }}>
        {mosaic ?? (cover && <img src={cover} alt="" width={520} height={630} style={{ width: 520, height: 630, objectFit: "cover" }} />)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: 680, height: 630, padding: "60px 64px 48px" }}>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center" }}>
          {eyebrow && <div style={{ display: "flex", fontSize: 22, fontWeight: 600, letterSpacing: 2, textTransform: "uppercase", color: COLORS.muted }}>{eyebrow}</div>}
          <div style={{ display: "flex", marginTop: eyebrow ? 16 : 0, fontSize: 60, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
          {line && <div style={{ display: "flex", marginTop: 22, fontSize: 30, color: COLORS.muted }}>{line}</div>}
          {strong && <div style={{ display: "flex", marginTop: 14, fontSize: 34, fontWeight: 700 }}>{strong}</div>}
          {(faces?.length || crewLine) && (
            <div style={{ display: "flex", alignItems: "center", marginTop: 30 }}>
              {faces?.map((src, i) => (
                <img key={src} src={src} alt="" width={52} height={52} style={{ width: 52, height: 52, borderRadius: 26, objectFit: "cover", border: `3px solid ${COLORS.bg}`, marginLeft: i === 0 ? 0 : -14 }} />
              ))}
              {crewLine && <div style={{ display: "flex", marginLeft: faces?.length ? 16 : 0, fontSize: 28, color: COLORS.muted }}>{crewLine}</div>}
            </div>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <OgLogo size={34} />
        </div>
      </div>
    </div>
  );
}
