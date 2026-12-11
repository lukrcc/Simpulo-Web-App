"use client";

// "+ Go somewhere" (CLAUDE.md "Go somewhere"): the orange capsule next to the search capsule on /houses. A click opens a glass panel right
// under it – the filter panels' material, no blur or scrim over the page – with two rows of the same size: "Find people to go with" (/go,
// the intent) and "Open a House" (the existing flow; before the launch "Apply to host"). Click outside or Escape closes.
import { ChevronRight, Plus, Users, HousePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useDismiss } from "@/components/explore/Filters";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { headerActionPlus, headerActionStyles } from "@/components/ui/ActionButton";
import { useStore } from "@/lib/store";

const ROW = "flex items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

export function GoSomewhereButton() {
  const t = useTranslations("explore.go");
  const id = useId();
  const store = useStore();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const openEntry = useOpenHouseEntry();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), rootRef, buttonRef, panelRef);

  return (
    <div ref={rootRef} className="relative">
      <button ref={buttonRef} type="button" aria-expanded={open} aria-controls={`${id}-panel`} onClick={() => setOpen((o) => !o)} className={headerActionStyles}>
        <span aria-hidden className={headerActionPlus}>
          <Plus strokeWidth={2.5} />
        </span>
        <span className="text-(--text)!">{t("capsule")}</span>
      </button>
      {open && (
        <div
          ref={panelRef}
          id={`${id}-panel`}
          role="dialog"
          aria-label={t("panelLabel")}
          data-go-panel
          className="material-panel absolute right-0 top-full mt-2 flex w-[min(360px,calc(100vw-32px))] flex-col gap-1 rounded-3xl p-2"
        >
          <Link href="/go" onClick={() => setOpen(false)} className={ROW}>
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-(--chip-bg) text-ink">
              <Users className="size-5" strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-semibold text-ink">{t("findTitle")}</span>
              <span className="text-small text-muted">{t("findLine")}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
          </Link>
          <Link
            href={openEntry.href}
            className={ROW}
            // Signed out: the sign-in sheet first, then on to Open a House (CLAUDE.md "Nicht eingeloggte Besucher").
            onClick={(e) => {
              setOpen(false);
              if (store.currentUserId) return;
              e.preventDefault();
              requireAuth(() => router.push(openEntry.href), { reason: "open" });
            }}
          >
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-(--chip-bg) text-ink">
              <HousePlus className="size-5" strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-semibold text-ink">{openEntry.allowed ? t("openTitle") : openEntry.label}</span>
              <span className="text-small text-muted">{t("openLine")}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
          </Link>
        </div>
      )}
    </div>
  );
}
