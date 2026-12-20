"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useShare } from "@/components/share/ShareCardSheet";
import { useShareCards } from "@/components/share/shareCards";
import { REFERRAL_CAP, REFERRAL_SHARE } from "@/config/referral";
import { referralCreditOf } from "@/lib/referral";
import { useFormat } from "@/i18n/format";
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
 * "Connect in person" (CLAUDE.md "Your people statt Friends") – formerly "Invite friends" – as a sheet (CLAUDE.md "Netzwerk im Profil"): a title, one sentence, your link to Simpulo – `/?ref={you}&src=friend`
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
  const tc = useTranslations("shareCards");
  const f = useFormat();
  const cards = useShareCards();
  const friendShare = useShare(me ? cards.friend() : null);
  const store = useStore();

  useEffect(() => {
    if (pathname !== "/profile" && pathname !== "/you") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("invite") !== "1") return;
    url.searchParams.delete("invite");
    window.history.replaceState(window.history.state, "", url);
    openInviteFriends();
  }, [pathname]);

  if (!me) return null;
  const credit = referralCreditOf(store, me.id, new Date().toISOString().slice(0, 10));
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
      {/* The large QR code: whoever scans it (signed in, or after signing in) and you are connected both ways – met_in_person. */}
      <div className="mt-6 flex justify-center">
        <SimpuloQR url={link} size={240} />
      </div>
      <p className="mt-8 text-small text-muted">{t("orShare")}</p>
      <div className="mt-2 flex items-center gap-2">
        <input
          readOnly
          value={link}
          aria-label={t("linkLabel")}
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 min-w-0 flex-1 truncate rounded-full bg-(--fill) px-5 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
        />
        <Button variant="secondary" size="sm" onClick={copy}>
          {t("copy")}
        </Button>
        {canShare && (
          <Button variant="tertiary" size="sm" onClick={share}>
            {t("share")}
          </Button>
        )}
      </div>
      {/* The friend card (CLAUDE.md "Teilen aus der App"): the same link as a picture; both get REFERRAL_CREDIT when the friend joins (mock). */}
      <div className="mt-8 flex flex-col gap-3 rounded-(--card-radius) bg-(--group-bg) p-4">
        <p className="text-body text-ink">{tc("friendBoth", { share: `${Math.round(REFERRAL_SHARE * 100)} %`, cap: f.price(REFERRAL_CAP, "EUR") })}</p>
        {hydrated && credit.available > 0 && <p className="text-small text-muted">{tc("credit", { credit: f.price(credit.available, "EUR") })}</p>}
        <div>
          <Button size="sm" onClick={friendShare.share}>
            {tc("friendCard")}
          </Button>
        </div>
      </div>
      {friendShare.sheet}
    </Sheet>
  );
}
