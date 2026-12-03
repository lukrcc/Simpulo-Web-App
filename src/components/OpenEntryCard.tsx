"use client";

// An entry into Open a House at the right moment (CLAUDE.md "Einstiege in Open a House"): a card, never a pop-up – at most one per screen –,
// a quiet full-width card with its words left and the one action right. Never between House cards in a feed (CLAUDE.md "Explore-Feed nur
// Houses").
// The link carries ?entry= (config/open-house-entries.ts), so Admin › Analyse › Einstiege sees which entry brings Houses.
import { HousePlus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui/ActionButton";
import { withEntry, type OpenEntry } from "@/config/open-house-entries";
import { cn } from "@/lib/utils";

type CardEntry = "fullHouse" | "declined" | "chatNext";

export function OpenEntryCard({ entry, href, className }: { entry: CardEntry; /** The /create link with its start values */ href: string; className?: string }) {
  const t = useTranslations(`openEntries.${entry}`);
  const to = withEntry(href, entry satisfies OpenEntry);
  return (
    <section data-open-entry={entry} className={cn("flex flex-wrap items-center gap-x-6 gap-y-4 rounded-(--card-radius) bg-surface p-6", className)}>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--fill) text-ink">
        <HousePlus className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-h3 text-ink">{t("title")}</p>
        <p className="mt-1 text-body text-muted">{t("text")}</p>
      </div>
      <Link href={to} data-preview-action className={buttonStyles("brand", "md")}>
        {t("action")}
      </Link>
    </section>
  );
}
