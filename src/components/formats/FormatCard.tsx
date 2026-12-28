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
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { CardTab } from "@/components/ui/CardTab";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { findUser, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function FormatCard({ format }: { format: CommunityFormat }) {
  const t = useTranslations("formats");
  const tIdeas = useTranslations("houseIdeas");
  const taxonName = useTaxonName();
  const store = useStore();
  const creator = findUser(store, format.hostId);
  const typed = format.image.kind === "type";
  // The creator in the card's cutout, like a House card's host (CLAUDE.md "Explore – Bewährte Ideas").
  return (
    <NotchedCard className="aspect-4/5 w-full" clipClassName={cn("rounded-(--card-radius)", typed ? "ground-dark" : "bg-(--fill)")} tabKey={format.id} tab={creator ? <CardTab host={creator} /> : null}>
    <article data-format-card={format.id} className="relative isolate flex h-full flex-col justify-end p-5">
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
          <div className="mb-auto pt-(--card-tab-h)">
            <p className="text-small font-semibold text-muted">{format.place}</p>
            <p className="mt-2 line-clamp-4 text-h1 text-ink [text-wrap:balance]">{format.title}</p>
          </div>
        </>
      )}
      <div className={cn("flex flex-col gap-1", !typed && "text-on-image")}>
        {!typed && <p className="line-clamp-2 text-card-title">{format.title}</p>}
        {/* Like every card (CLAUDE.md "House-Karten entschlackt"): ONE chip – who it's for – and plain text "Idea" / "✓ ran 3×" (the creator is in the tab). */}
        <p className={cn("flex min-w-0 items-center gap-2 text-small", typed ? "text-muted" : "text-on-image/85")}>
          <span data-card-audience className={cn("min-w-0 truncate rounded-full px-2 py-0.5 font-semibold [text-shadow:none]", typed ? "bg-(--fill) text-ink" : "bg-on-image/18 text-on-image")}>{taxonName(format.category)}</span>
          <span className="shrink-0 whitespace-nowrap">{format.runs > 0 ? t("ran", { count: format.runs }) : tIdeas("badge")}</span>
        </p>
        {/* Who it comes from (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): the original host's first name. */}
        {creator && <p data-idea-author className={cn("truncate text-small", typed ? "text-muted" : "text-on-image/80")}>{t("ideaBy", { name: creator.name.split(" ")[0] })}</p>}
        <Link href={runFormatHref(format.id)} data-run-format className={cn(buttonStyles(typed ? "cream" : "secondary", "sm"), "mt-3 self-start")}>
          {t("startFrom")}
        </Link>
      </div>
    </article>
    </NotchedCard>
  );
}
