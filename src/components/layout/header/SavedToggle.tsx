"use client";

// The ♡ beside the header's search on Houses (CLAUDE.md "Inhalte umziehen", "Saved-Herz als runder Button"): a round glass button as high as
// the capsule (same material and shadow), the count as an orange badge outside its top-right edge, active dark with a white filled heart; the
// number of saved Houses; a click turns the filter "Saved" on or off (?saved=1 – the normal layout, only the saved ones). Visitors: the login first,
// then the filter. Route hooks only here, under the header's own Suspense boundary.
import { Heart } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function SavedToggle() {
  const t = useTranslations("explore");
  const store = useStore();
  const requireAuth = useRequireAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const onHouses = pathname === "/" || pathname === "/houses";
  const on = onHouses && params.get("saved") === "1";
  const toggle = () => {
    const next = new URLSearchParams(onHouses ? params.toString() : "");
    if (on) next.delete("saved");
    else next.set("saved", "1");
    const q = next.toString();
    router.push(`/houses${q ? `?${q}` : ""}`, { scroll: false });
  };
  return (
    <button
      type="button"
      data-saved-toggle
      aria-pressed={on}
      aria-label={on ? t("savedToggleOn") : t("savedToggle")}
      data-tooltip={t("savedToggle")}
      onClick={() => (store.currentUserId ? toggle() : requireAuth(toggle, { reason: "save" }))}
      className={cn(
        "material float-press relative grid size-(--float-height) shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)",
        on ? "text-(--on-dark)!" : "text-(--text)!",
      )}
    >
      <Heart aria-hidden className={cn("size-5 md:size-[18px]", on && "fill-current")} strokeWidth={2} />
    </button>
  );
}
