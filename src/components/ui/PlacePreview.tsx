"use client";

// "Link preview" / "Place preview" (CLAUDE.md "Link-Vorschauen in beide Richtungen"): the one card for every link in Simpulo – a chat message's
// first URL, and a listing link – House page "The place", Open a House
// › "Link to the place", the chat's place proposal. The image in a fixed 16:10 (object-fit cover, the card radius), under it the title (one
// line), the domain grey, right "View ↗" (a new tab). Without a picture: an area photo from the library for the House's place, labelled.
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, type ReactNode } from "react";
import { AreaPhotoLabel } from "@/components/HouseCard";
import { Img } from "@/components/ui/Img";
import { librarySuggestions, useImageLibrary } from "@/lib/imageLibrary";
import { useLinkPreview, type PlacePreviewData } from "@/lib/useLinkPreview";
import type { Lifestyle } from "@/config/house-model";
import { cn } from "@/lib/utils";

export function PlacePreview({
  url,
  preview: given,
  where,
  lifestyle = "",
  fallbackTitle,
  footer,
  className,
  onPreview,
}: {
  url: string;
  /** Known already (stored on the House or the chat card) – else it's read */
  preview?: PlacePreviewData | null;
  /** The House's place, for the area photo when the listing has none */
  where?: { city?: string; region?: string };
  lifestyle?: Lifestyle | "";
  fallbackTitle?: string;
  /** Under the card (Open a House: "Use as cover") */
  footer?: ReactNode;
  className?: string;
  /** The preview once read (Open a House stores it with the House) */
  onPreview?: (preview: PlacePreviewData) => void;
}) {
  const t = useTranslations("house.model");
  const read = useLinkPreview(given ? null : url, fallbackTitle);
  const preview = given ?? read;
  const library = useImageLibrary();
  const area = !preview?.imageUrl && where ? librarySuggestions(library, where, lifestyle)[0] : undefined;
  // Tell the caller once per preview read (not on every render).
  const key = preview ? `${preview.title}|${preview.imageUrl}|${preview.domain}` : "";
  const report = useEffectEvent(() => preview && onPreview?.(preview));
  useEffect(() => {
    if (key) report();
  }, [key]);
  const image = preview?.imageUrl || area?.src;
  return (
    <div data-place-preview className={cn("flex flex-col gap-2", className)}>
      <a href={url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-(--card-radius) bg-(--surface)">
        <span className="relative block aspect-16/10 bg-ink/6">
          {image && <Img src={image} alt="" fill sizes="(min-width: 744px) 560px, 100vw" className="object-cover" />}
          {/* No picture and no House around it: the domain's symbol (its first letter in a circle) on the grey area. */}
          {preview && !image && (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-(--surface) text-h3 text-ink uppercase">
                {preview.domain.replace(/^www\./, "").charAt(0) || "·"}
              </span>
              <span className="max-w-[80%] truncate text-small text-muted">{preview.domain}</span>
            </span>
          )}
          {!preview?.imageUrl && area && <AreaPhotoLabel className="absolute bottom-3 left-3" />}
          {!preview && <span className="absolute inset-0 animate-pulse bg-ink/4" aria-hidden />}
        </span>
        <span className="flex items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-semibold text-ink">{preview?.title ?? fallbackTitle ?? ""}</span>
            {/* The fallback's title is the domain – then said once. */}
            {preview?.domain && preview.domain !== (preview.title ?? fallbackTitle) && <span className="block truncate text-small text-muted">{preview.domain}</span>}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-small font-semibold text-ink group-hover:underline">
            {t("view")}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </span>
        </span>
      </a>
      {footer}
    </div>
  );
}

/** Any link in Simpulo (a chat message's first URL): the same card – without a picture, the domain's symbol on grey. */
export const LinkPreview = PlacePreview;
