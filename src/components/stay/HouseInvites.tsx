"use client";

import { MailOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { cardClass } from "@/components/ui/Card";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { findUser, useStore } from "@/lib/store";
import type { HouseInvite, Stay } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "Nov 4, 14:30" – when a reservation runs out. */
function useUntil() {
  const f = useFormat();
  return (iso: string) => `${f.day(iso)}, ${f.time(iso)}`;
}

// ─── Guest (House page with ?invite=token) ─────────────────────────────────────

/** Top of the House page while the invite link is valid: who invited you and how long your spot waits. */
export function InviteBanner({ stay, invite }: { stay: Stay; invite: HouseInvite }) {
  const t = useTranslations("house.inviteLink");
  const store = useStore();
  const until = useUntil();
  const host = findUser(store, stay.hostId);
  return (
    <div role="status" className={cn(cardClass, "flex items-center gap-3 text-body")}>
      <MailOpen className="size-5 shrink-0 text-muted" aria-hidden />
      <p className="min-w-0 flex-1 font-medium text-ink">{invite.priority ? t("bannerSearch", { date: until(invite.expiresAt) }) : t("banner", { host: host?.name.split(" ")[0] ?? "", date: until(invite.expiresAt) })}</p>
    </div>
  );
}

/**
 * Joining through the invite: a locked place is paid right here (card form), then the reservation becomes a
 * member; otherwise they join now and pay later with the crew. Opened after login (the page's requireAuth).
 */
export function InviteJoinSheet({ stay, invite, open, onClose }: { stay: Stay; invite: HouseInvite; open: boolean; onClose: () => void }) {
  const t = useTranslations("house.inviteLink");
  return (
    <Sheet open={open} onClose={onClose} title={t("sheetTitle", { title: stay.title })}>
      {open && <InviteJoin stay={stay} invite={invite} onDone={onClose} />}
    </Sheet>
  );
}

function InviteJoin({ stay, invite, onDone }: { stay: Stay; invite: HouseInvite; onDone: () => void }) {
  const t = useTranslations("house.inviteLink");
  const store = useStore();
  const showToast = useToast();
  const [busy, setBusy] = useState(false);
  const host = findUser(store, stay.hostId);
  function finish(result: "joined" | "invalid") {
    if (result === "joined") showToast(t("joinedToast", { title: stay.title }));
    if (result === "invalid") showToast(t("invalid"));
    onDone();
  }

  return (
    <div className="space-y-5">
      <p className="text-small text-muted">{t(invite.priority ? "joinTextSearch" : "joinText", { host: host?.name.split(" ")[0] ?? "" })}</p>
      <Button
        size="md"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          finish(await store.redeemHouseInvite(invite.token));
        }}
        className="w-full"
      >
        {t("joinNow")}
      </Button>
    </div>
  );
}
