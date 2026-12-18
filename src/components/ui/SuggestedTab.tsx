import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Simpulo's orange "o" (the wordmark's last letter) as a small mark – a ring in --accent, sized to the text. */
export function SimpuloO({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" width={size} height={size} className={cn("shrink-0 text-(--accent)", className)}>
      <circle cx="10" cy="10" r="6.75" fill="none" stroke="currentColor" strokeWidth="3.5" />
    </svg>
  );
}

/** A Suggested House's notch (CLAUDE.md "Suggested Houses"): the orange "o" + "Suggested" – where a real House shows its host. */
export function SuggestedTabContent() {
  const t = useTranslations("suggested");
  return (
    <>
      <SimpuloO size={22} className="size-[22px]" />
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{t("label")}</span>
    </>
  );
}

/** An idea's notch ("Ideas for you", CLAUDE.md "Explore – Ideas for you"): only words – "N interested", nobody yet "Be the first". */
export function IdeaTabContent({ ids, count }: { ids: readonly string[]; count: number }) {
  const t = useTranslations("houseIdeas");
  void ids;
  return (
    <>
      {/* No faces on an idea (CLAUDE.md "Karten: ein großes Foto"): only the words. */}
      <span aria-hidden className="shrink-0 text-nav text-(--accent)">✦</span>
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{count > 0 ? t("interested", { count }) : t("beFirst")}</span>
    </>
  );
}
