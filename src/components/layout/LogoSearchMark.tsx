"use client";

// The search capsule's wordmark (CLAUDE.md "Logo-Varianten"), switchable in the Dev menu › Testing (lib/devSettings: logoVariant,
// searchLabel; outside dev the defaults B + sans):
// · A – "simpulo" bold + the orange dot (the original logo) · B – "simpulo" bold, its last "o" orange, no dot
//   (no handle – the "o" stays a plain "o" in every state, CLAUDE.md "Logo-Lupe ohne Griff").
// · The label after it: none · "search" in the app's type (regular, the secondary grey, a little smaller, 6px apart) · "search" in a calm
//   script (Caveat, self-hosted by next/font, the same grey, optically as big as the sans one).
// 16.5px (text-logo-xs): the x-height ≈ 18 % above "Find my people". The letters follow the text colour (white on the open capsule).
import { useTranslations } from "next-intl";
import { useDevSetting } from "@/lib/devSettings";
import { cn } from "@/lib/utils";

export function LogoSearchMark({ className }: { className?: string }) {
  const t = useTranslations("explore.capsule");
  const variant = useDevSetting("logoVariant");
  const label = useDevSetting("searchLabel");
  return (
    <span className={cn("inline-flex items-baseline whitespace-nowrap", className)}>
      <span className="text-ink text-logo-xs">
        {variant === "a" ? (
          <>
            simpulo<span className="text-(--accent)">.</span>
          </>
        ) : (
          <>
            simpul
            <span className="text-(--accent)">o</span>
          </>
        )}
      </span>
      {label === "sans" && <span className="ml-1.5 text-nav text-muted" style={{ fontWeight: 400 }}>{t("searchWord")}</span>}
      {label === "script" && <span className="ml-1.5 font-(family-name:--font-script) text-h3 leading-none text-muted" style={{ fontWeight: 400 }}>{t("searchWord")}</span>}
    </span>
  );
}
