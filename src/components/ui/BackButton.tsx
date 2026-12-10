"use client";

import { ArrowLeft, ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { iconButtonStyles } from "@/components/ui/IconButton";
import { useIsStandalone } from "@/lib/install";
import { cn } from "@/lib/utils";

/** Is there a page of ours to go back to? (A freshly launched installed app has none.) */
function canGoBack(): boolean {
  const navigation = (window as Window & { navigation?: { canGoBack?: boolean } }).navigation;
  if (typeof navigation?.canGoBack === "boolean") return navigation.canGoBack;
  return window.history.length > 1 && document.referrer.startsWith(window.location.origin);
}

/**
 * The way back on a sub-page: history.back() when there's a page of ours to return to, otherwise the sensible parent (`fallback`). The
 * installed app has no browser back button – this is its back (CLAUDE.md "App auf dem Telefon").
 */
export function useBack(fallback: string) {
  const router = useRouter();
  return (e?: MouseEvent) => {
    if (canGoBack()) {
      e?.preventDefault();
      router.back();
    } else if (!e) router.push(fallback);
  };
}

/**
 * The arrow left in a page's head (House page, profile): in the installed app always, in a browser tab only on phones (`phones`), where the
 * browser's own back is out of reach; on desktop tabs the browser has one.
 */
export function BackButton({ fallback, label, phones = true, className }: { fallback: string; label: string; phones?: boolean; className?: string }) {
  const standalone = useIsStandalone();
  const back = useBack(fallback);
  if (!standalone && !phones) return null;
  return (
    <Link href={fallback} onClick={back} aria-label={label} className={cn(iconButtonStyles("sm"), "-ml-2 shrink-0", !standalone && "md:hidden", className)}>
      <ArrowLeft className="size-5" aria-hidden />
    </Link>
  );
}

/** A text link back to the parent ("‹ Your houses", "‹ Settings"): history.back() when it can, the link otherwise. */
export function BackLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const back = useBack(href);
  return (
    <Link href={href} onClick={back} className={className}>
      {children}
    </Link>
  );
}

/**
 * "‹ Back" on a sub-page (CLAUDE.md "Zurück-Navigation einheitlich"): small, grey, darker on hover, top left on --page-gutter. history.back()
 * when the page before is ours; otherwise (a direct link, from outside) the matching tab page (`fallback`). Tab pages have none.
 */
export function BackText({ fallback, className }: { fallback: string; className?: string }) {
  const t = useTranslations("common");
  const back = useBack(fallback);
  return (
    <Link href={fallback} onClick={back} data-back-text className={cn("-ml-1 inline-flex h-8 w-fit items-center gap-0.5 text-small text-muted transition-colors duration-150 hover:text-ink", className)}>
      <ChevronLeft aria-hidden className="size-4" />
      {t("back")}
    </Link>
  );
}

/**
 * The round back button (CLAUDE.md "Ortsseite – Kapsel oben"): the header capsules' glass (`.material`), 48px – as high as they are – with an
 * arrow; history.back() when there's a page of ours behind, the parent otherwise. On every width (pages without a browser-bar back too).
 */
export function BackCircle({ fallback, label, className }: { fallback: string; label: string; className?: string }) {
  const back = useBack(fallback);
  return (
    <Link href={fallback} onClick={back} aria-label={label} className={cn("material grid size-12 shrink-0 place-items-center rounded-full text-ink transition-transform duration-150 hover:scale-[0.97]", className)}>
      <ArrowLeft className="size-5" aria-hidden />
    </Link>
  );
}
