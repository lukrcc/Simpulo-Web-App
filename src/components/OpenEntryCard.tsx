"use client";

// An entry into Open a House at the right moment (CLAUDE.md "Einstiege in Open a House"): a card, never a pop-up – at most one per screen.
// `tile`: exactly a House card's size (4:5) in a grid; `band`: a quiet full-width card with its words left and the one action right.
// The link carries ?entry= (config/open-house-entries.ts), so Admin › Analyse › Einstiege sees which entry brings Houses.
import { HousePlus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui/ActionButton";
import { withEntry, type OpenEntry } from "@/config/open-house-entries";
import { cn } from "@/lib/utils";

type CardEntry = "explore" | "fullHouse" | "declined" | "chatNext";

export function OpenEntryCard({ entry, href, variant = "band", className }: { entry: CardEntry; /** The /create link with its start values */ href: string; variant?: "tile" | "band"; className?: string }) {
  const t = useTranslations(`openEntries.${entry}`);
  const to = withEntry(href, entry satisfies OpenEntry);
  if (variant === "tile")
    return (
      <Link
        href={to}
        data-open-entry={entry}
        data-preview-action
        className={cn("flex aspect-4/5 w-full flex-col justify-end gap-3 rounded-(--card-radius) bg-surface p-6 transition-colors duration-150 hover:bg-surface-2", className)}
      >
        <span className="mb-auto flex size-12 items-center justify-center rounded-full bg-(--fill) text-ink">
          <HousePlus className="size-5" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="text-h3 text-ink">{t("title")}</span>
        <span className="text-body text-muted">{t("text")}</span>
        <span className={cn(buttonStyles("brand", "md"), "self-start")}>{t("action")}</span>
      </Link>
    );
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
