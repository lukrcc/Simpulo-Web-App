import { useTranslations } from "next-intl";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { findUser, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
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

/** An idea's notch ("Ideas for you", CLAUDE.md "Explore – Ideas for you"): who's in – up to three faces + "N interested", nobody yet "Be the first". */
export function IdeaTabContent({ ids, count }: { ids: readonly string[]; count: number }) {
  const t = useTranslations("houseIdeas");
  const store = useStore();
  const faces = ids.map((id) => findUser(store, id)).filter((u): u is User => u !== undefined).slice(0, 3);
  return (
    <>
      {faces.length > 0 ? (
        <span aria-hidden className="flex shrink-0 -space-x-1.5">
          {faces.map((u) => (
            <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={22} className="size-[22px] rounded-full ring-2 ring-(--bg)" />
          ))}
        </span>
      ) : (
        <span aria-hidden className="shrink-0 text-nav text-(--accent)">✦</span>
      )}
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{count > 0 ? t("interested", { count }) : t("beFirst")}</span>
    </>
  );
}
