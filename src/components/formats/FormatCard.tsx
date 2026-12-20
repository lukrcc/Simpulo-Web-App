"use client";

// A community format's card (CLAUDE.md "Community-Formate"): the Explore card's size (4:5, card radius). The picture in its order – an approved
// photo of the original season, an idea picture of the same category, else a typographic card: a dark surface, the title big, the place, a
// fine dot pattern (an SVG pattern – no colour gradient, no orange). Below: "Format by <Host> · N seasons" and "Run this".
import Link from "next/link";
import { useTranslations } from "next-intl";
import { shadeOf } from "@/components/HouseCard";
import { buttonStyles } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { runFormatHref, type CommunityFormat } from "@/lib/formats";
import { useFormatCredit } from "./useFormatCredit";
import { cn } from "@/lib/utils";

export function FormatCard({ format }: { format: CommunityFormat }) {
  const t = useTranslations("formats");
  const credit = useFormatCredit();
  const typed = format.image.kind === "type";
  return (
    <article data-format-card={format.id} className={cn("relative isolate flex aspect-4/5 flex-col justify-end overflow-hidden rounded-(--card-radius) p-5", typed ? "ground-dark" : "bg-(--fill)")}>
      {format.image.kind !== "type" ? (
        <>
          <Img src={format.image.src} alt="" fill sizes="(min-width: 1280px) 25vw, (min-width: 744px) 40vw, 85vw" className="-z-10 object-cover" />
          <span aria-hidden className="absolute inset-0 -z-10" style={{ background: shadeOf() }} />
        </>
      ) : (
        <>
          <svg aria-hidden className="absolute inset-0 -z-10 size-full text-(--text) opacity-10">
            <defs>
              <pattern id={`dots-${format.id}`} width="14" height="14" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#dots-${format.id})`} />
          </svg>
          <div className="mb-auto pt-2">
            <p className="text-small font-semibold text-muted">{format.place}</p>
            <p className="mt-2 line-clamp-4 text-h1 text-ink [text-wrap:balance]">{format.title}</p>
          </div>
        </>
      )}
      <div className={cn("flex flex-col gap-1", !typed && "text-on-image")}>
        {!typed && <p className="line-clamp-2 text-card-title">{format.title}</p>}
        <p className={cn("text-small", typed ? "text-muted" : "text-on-image/85")}>{credit(format.hostId, format.seasons)}</p>
        <Link href={runFormatHref(format.id)} data-run-format className={cn(buttonStyles(typed ? "cream" : "secondary", "sm"), "mt-3 self-start")}>
          {t("runThis")}
        </Link>
      </div>
    </article>
  );
}
