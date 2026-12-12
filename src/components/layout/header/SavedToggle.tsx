"use client";

// The ♡ beside the header's search on Houses (CLAUDE.md "Inhalte umziehen", "Saved-Herz als runder Button"): a round glass button as high as
// the capsule (same material and shadow), the count as an orange badge outside its top-right edge, active dark with a white filled heart; the
// number of saved Houses; a click turns the filter "Saved" on or off (?saved=1 – the normal layout, only the saved ones). Visitors: the login first,
// then the filter. Route hooks only here, under the header's own Suspense boundary.
import { Heart } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { getCurrentUser, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function SavedToggle() {
  const t = useTranslations("explore");
  const store = useStore();
  const me = getCurrentUser(store);
  const requireAuth = useRequireAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const onHouses = pathname === "/" || pathname === "/houses";
  const on = onHouses && params.get("saved") === "1";
  const count = me?.savedStayIds?.length ?? 0;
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
        "material relative grid size-(--float-height) shrink-0 place-items-center rounded-full transition-[scale,background-color] duration-150 hover:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) motion-reduce:hover:scale-100",
        on ? "text-(--on-dark)!" : "text-(--text)!",
      )}
    >
      <Heart aria-hidden className={cn("size-5 md:size-[18px]", on && "fill-current")} strokeWidth={2} />
      {count > 0 && (
        // Outside the circle's top-right edge, never over the heart: 16px, orange, a 2px white ring (CLAUDE.md "Saved-Herz als runder Button").
        <span aria-hidden className="absolute -right-1.5 -top-1.5 md:right-auto md:left-[calc(100%-0.1464*var(--float-height))] md:top-[calc(0.1464*var(--float-height))] md:-translate-x-1/2 md:-translate-y-1/2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-(--brand-action-fill) md:bg-(--accent) px-1 text-badge font-semibold leading-none tabular-nums text-on-signal shadow-[0_0_0_2px_var(--plate)] md:shadow-none">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}
