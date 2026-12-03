"use client";

// The one way to read a listing link's preview (CLAUDE.md "Link-Vorschau für Unterkunfts-Links"): real links through the server's Open Graph
// read (/api/link-preview – 5 s, cached a day, only metadata and the image URL; TODO(firebase): the Cloud Function) – in dev too; the
// demo through the simulated preview. An invalid or blocked page – or none in time – falls back: no image, the domain as
// the title. Pure reading – nothing is stored here.
import { useEffect, useState } from "react";
import type { OgPreview } from "@/app/api/link-preview/route";
import { APP_MODE, USES_MOCK_DATA } from "@/lib/appMode";
import { previewForUrl } from "@/lib/data";
import { linkDomain } from "@/lib/links";

export interface PlacePreviewData {
  title: string;
  /** "" without a picture */
  imageUrl: string;
  domain: string;
  description?: string;
  siteName?: string;
}

/** Pages that never give a preview (they hide it behind a login) – the mock simulates them as blocked. */
const BLOCKED = ["facebook.com", "instagram.com", "tiktok.com"];
const CLIENT_TIMEOUT_MS = 5000;

export const isHttpUrl = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};

/** The fallback: the domain as the title, no picture. */
export const fallbackPreview = (url: string, title?: string): PlacePreviewData => ({ title: title || linkDomain(url), imageUrl: "", domain: linkDomain(url) });

/** The preview of a URL; null while it loads (real links), never for the mock. */
export function useLinkPreview(url: string | null | undefined, fallbackTitle?: string): PlacePreviewData | null {
  // Dev reads every link for real through the server route (the mock's links are realistic URLs – CLAUDE.md "Öffentliche House-Seite im
  // Karten-Stil"); only the demo keeps the simulated preview (no outside calls there).
  const mock = APP_MODE === "demo";
  const valid = Boolean(url && isHttpUrl(url));
  const [fetched, setFetched] = useState<{ url: string; preview: OgPreview | null } | null>(null);
  useEffect(() => {
    if (mock || !valid || !url) return;
    let live = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { preview: null }))
      .then((data: { preview: OgPreview | null }) => live && setFetched({ url, preview: data.preview }))
      .catch(() => live && setFetched({ url, preview: null }))
      .finally(() => window.clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [url, mock, valid]);
  if (!url || !valid) return null;
  if (mock) {
    if (BLOCKED.some((d) => linkDomain(url).endsWith(d))) return fallbackPreview(url, fallbackTitle);
    const p = previewForUrl(url, fallbackTitle);
    return { title: p.title, imageUrl: p.imageUrl, domain: p.domain };
  }
  if (fetched?.url !== url) return null;
  const p = fetched.preview;
  const read = p ? { title: p.title || fallbackTitle || linkDomain(url), imageUrl: p.imageUrl, domain: linkDomain(url), description: p.description, siteName: p.siteName } : fallbackPreview(url, fallbackTitle);
  // Mock data (dev): the mock's links are made up, a real read finds no picture – the mock's place photo instead (CLAUDE.md "Messages: …
  // dunkel": every link with a fitting picture; the letter only when none is given).
  if (USES_MOCK_DATA && !read.imageUrl) return { ...read, imageUrl: previewForUrl(url, fallbackTitle).imageUrl };
  return read;
}
