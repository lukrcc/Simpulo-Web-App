"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Sheet } from "@/components/ui/Sheet";
import { SimpuloQR } from "@/components/SimpuloQR";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { closeInviteFriends, openInviteFriends, useInviteFriendsOpen } from "@/lib/inviteFriends";
import { simpuloInviteLink } from "@/lib/links";
import { getCurrentUser, useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

/**
 * "Invite friends" as a sheet (CLAUDE.md "Netzwerk im Profil"): a title, one sentence, your link to Simpulo – `/?ref={you}&src=friend`
 * (lib/links.ts) – as a filled capsule field, "Copy link" (graphite) and "Share" (the system's share sheet, where there is one). Mounted once
 * in AppShell; opened with openInviteFriends(). /profile?invite=1 (where the old page /invite leads) opens it once and drops the parameter.
 */
export function InviteFriendsSheet() {
  const t = useTranslations("inviteFriends");
  const open = useInviteFriendsOpen();
  const me = getCurrentUser(useStore());
  const showToast = useToast();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const canShare = hydrated && typeof navigator.share === "function";

  useEffect(() => {
    if (pathname !== "/profile") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("invite") !== "1") return;
    url.searchParams.delete("invite");
    window.history.replaceState(window.history.state, "", url);
    openInviteFriends();
  }, [pathname]);

  if (!me) return null;
  const link = simpuloInviteLink(me.id);
  const copy = async () => {
    try {
      await copyText(link);
      showToast(t("copied"));
    } catch {
      // no clipboard – the link is in the field to select
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "Simpulo", text: t("shareText"), url: link });
    } catch {
      // closed the share sheet
    }
  };
  return (
    <Sheet open={open} onClose={closeInviteFriends} title={t("title")}>
      <p className="text-body text-muted">{t("text")}</p>
      <input
        readOnly
        value={link}
        aria-label={t("linkLabel")}
        onFocus={(e) => e.currentTarget.select()}
        className="mt-6 h-11 w-full truncate rounded-full bg-(--fill) px-5 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
      />
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="primary" onClick={copy}>
          {t("copy")}
        </Button>
        {canShare && (
          <Button variant="secondary" onClick={share}>
            {t("share")}
          </Button>
        )}
      </div>
      {/* In person: "Scan to connect" – the same link as a QR code; whoever scans and joins (or is signed in) becomes your friend. */}
      <div className="mt-8 flex flex-col items-center gap-3">
        <SimpuloQR url={link} size={180} />
        <p className="text-small text-muted">{t("scan")}</p>
      </div>
    </Sheet>
  );
}
