"use client";

// The cover picker (CLAUDE.md "Cover-Bilder"): Open a House's "Cover" step and "Start this House". Search terms from the city and up to two
// tags as removable chips, an own search field; a grid of 8 (Unsplash, from /api/covers/search – the key stays on the server), the first
// picked; "More" the next page. "Upload your own" (jpg/png/webp, at most 8 MB, kept locally in the mock). A pick from Unsplash is reported
// (/api/covers/track). An error or the limit: the city's fallback pictures and a small line. Unsplash pictures are linked, never copied.
import { Check, ImagePlus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Img } from "@/components/ui/Img";
import type { CoverOption, HouseCover } from "@/lib/data/coverFallbacks";
import { cn } from "@/lib/utils";

const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];
const UPLOAD_MAX_BYTES = 8 * 1024 * 1024;

/** Unsplash's referral parameters on every link to them (their guidelines). */
export const withUnsplashUtm = (url: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=simpulo&utm_medium=referral`;
export const UNSPLASH_HOME = "https://unsplash.com/";

const coverOf = (o: CoverOption, fallback: boolean): HouseCover =>
  fallback || !o.photographerName
    ? { source: "fallback", url: o.url, smallUrl: o.smallUrl }
    : { source: "unsplash", url: o.url, smallUrl: o.smallUrl, photographerName: o.photographerName, photographerUrl: o.photographerUrl, unsplashId: o.id };

function track(cover: HouseCover) {
  if (cover.source !== "unsplash" || !cover.unsplashId) return;
  void fetch("/api/covers/track", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: cover.unsplashId }) }).catch(() => {});
}

export function CoverPicker({ city, tags = [], value, onChange, autoPick = true, className }: { city: string; tags?: readonly string[]; value: HouseCover | null; onChange: (cover: HouseCover) => void; /** Pick the first result when nothing is picked yet (off when the House already has a picture) */ autoPick?: boolean; className?: string }) {
  const t = useTranslations("coverPicker");
  const [chips, setChips] = useState<string[]>(() => [city, ...tags.slice(0, 2)].map((s) => s.trim()).filter(Boolean));
  const [custom, setCustom] = useState("");
  const [typed, setTyped] = useState("");
  const query = [...chips, custom].filter(Boolean).join(" ") || city || "home";
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<CoverOption[]>([]);
  const [fallback, setFallback] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const picked = useRef(value !== null || !autoPick);
  const fileRef = useRef<HTMLInputElement>(null);

  // A new search starts at page 1; "More" appends the next page.
  useEffect(() => {
    let live = true;
    const run = async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/covers/search?${new URLSearchParams({ q: query, page: String(page) })}`);
        const data = (await response.json()) as { results: CoverOption[]; hasMore: boolean; fallback: boolean };
        if (!live) return;
        setResults((prev) => (page === 1 ? data.results : [...prev, ...data.results.filter((r) => !prev.some((p) => p.id === r.id))]));
        setHasMore(data.hasMore);
        setFallback(data.fallback);
        // The first one picked, if nothing is yet.
        if (!picked.current && data.results[0]) {
          picked.current = true;
          const first = coverOf(data.results[0], data.fallback);
          onChange(first);
          track(first);
        }
      } catch {
        if (live) setFallback(true);
      } finally {
        if (live) setLoading(false);
      }
    };
    void run();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onChange is the caller's setter
  }, [query, page]);

  const pick = (o: CoverOption) => {
    const cover = coverOf(o, fallback);
    picked.current = true;
    onChange(cover);
    track(cover);
  };
  const search = () => {
    setCustom(typed.trim());
    setPage(1);
  };
  const upload = (file: File | undefined) => {
    setUploadError(null);
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) return setUploadError(t("uploadType"));
    if (file.size > UPLOAD_MAX_BYTES) return setUploadError(t("uploadSize"));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      picked.current = true;
      onChange({ source: "upload", url: reader.result, smallUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div data-cover-picker className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <span key={chip} className="inline-flex h-8 items-center gap-1 rounded-full bg-(--chip-bg) pl-3 pr-1 text-small text-ink">
            {chip}
            <button
              type="button"
              aria-label={t("removeTerm", { term: chip })}
              onClick={() => {
                setChips((cs) => cs.filter((c) => c !== chip));
                setPage(1);
              }}
              className="grid size-6 place-items-center rounded-full hover:bg-ink/10"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ))}
        <label className="flex h-8 min-w-40 flex-1 items-center gap-2 rounded-full bg-(--chip-bg) px-3">
          <Search aria-hidden className="size-3.5 text-muted" />
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())}
            onBlur={search}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
          />
        </label>
      </div>
      <p className="text-small text-muted">{t("hint")}</p>
      {fallback && <p className="text-small text-muted">{t("fallback", { city: city || t("yourCity") })}</p>}
      <div role="radiogroup" aria-label={t("label")} aria-busy={loading} className="grid grid-cols-4 gap-2">
        {results.map((o) => {
          const on = value?.url === o.url;
          return (
            <button key={o.id} type="button" role="radio" aria-checked={on} aria-label={o.alt} onClick={() => pick(o)} className={cn("relative aspect-3/4 overflow-hidden rounded-xl bg-(--fill) outline-offset-2", on && "outline-2 outline-(--text)")}>
              <Img src={o.smallUrl} alt="" fill sizes="120px" className="object-cover" />
              {on && (
                <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-(--text) text-(--text-inverse)">
                  <Check aria-hidden className="size-3" strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
        {loading && results.length === 0 && Array.from({ length: 8 }, (_, i) => <span key={i} aria-hidden className="aspect-3/4 animate-pulse rounded-xl bg-(--fill) motion-reduce:animate-none" />)}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {hasMore && (
          <button type="button" onClick={() => setPage((p) => p + 1)} disabled={loading} className="text-small font-semibold text-ink underline-offset-4 hover:underline">
            {t("more")}
          </button>
        )}
        <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 text-small font-semibold text-ink underline-offset-4 hover:underline">
          <ImagePlus aria-hidden className="size-4" />
          {t("upload")}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {uploadError && <p className="text-small text-danger">{uploadError}</p>}
      {value?.source === "upload" && (
        <div className="relative aspect-video w-full max-w-xs overflow-hidden rounded-xl bg-(--fill)">
          <Img src={value.url} alt="" fill sizes="320px" className="object-cover" />
        </div>
      )}
      {value?.source === "unsplash" && <CoverCredit cover={value} />}
    </div>
  );
}

/** "Photo by NAME on Unsplash" – both linked, with Unsplash's referral parameters (CLAUDE.md "Cover-Bilder"). */
export function CoverCredit({ cover, className }: { cover: HouseCover; className?: string }) {
  const t = useTranslations("coverPicker");
  if (cover.source !== "unsplash" || !cover.photographerName) return null;
  const link = "underline underline-offset-2 hover:text-ink";
  return (
    <p data-cover-credit className={cn("text-caption text-muted", className)}>
      {t.rich("credit", {
        name: cover.photographerName,
        who: (chunks) =>
          cover.photographerUrl ? (
            <a href={withUnsplashUtm(cover.photographerUrl)} target="_blank" rel="noopener noreferrer" className={link}>
              {chunks}
            </a>
          ) : (
            chunks
          ),
        unsplash: (chunks) => (
          <a href={withUnsplashUtm(UNSPLASH_HOME)} target="_blank" rel="noopener noreferrer" className={link}>
            {chunks}
          </a>
        ),
      })}
    </p>
  );
}
