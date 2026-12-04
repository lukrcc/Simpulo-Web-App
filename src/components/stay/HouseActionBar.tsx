"use client";

// The House page's booking (CLAUDE.md "Buchen in der Kopfleisten-Mitte"): from 1100px one capsule in the header bar's middle – the header's
// middle is the page's main action (Explore: the search, a House: booking, elsewhere empty). The price per person (click: the currency) ·
// "max …" with ⓘ (the cancellation rules) · "{n} left" · the action of the viewer's state. In the default state "Request to join" opens the
// request panel right under it (RequestPanel) – no modal, no blur of the page. The bar at the bottom is gone (phones keep HouseHero's bar).
import { Info } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { copyHref } from "@/components/create/model";
import { CurrencySheet } from "@/components/layout/CurrencyPicker";
import { buttonStyles } from "@/components/ui/ActionButton";
import { useViewerPrice } from "@/components/ui/PriceLine";
import { usePageSlot } from "@/lib/headerSlot";
import { crewThreadId } from "@/lib/links";
import { crewInOf, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn, openSpots } from "@/lib/utils";
import { RequestPanel, type RequestPanelSend } from "./RequestPanel";

export function HouseActionBar({ stay, cta, onOpenRequest, onSendRequest }: {
  stay: Stay;
  /** The main action of the other states (StayDetail: invite, waitlist, pay, reserve, the host's …) */
  cta: ReactNode;
  /** The plain "Request to join" case: open the panel – after the sign-in, the quick intro and the ID check (StayDetail). Unset: `cta`. */
  onOpenRequest?: (open: () => void) => void;
  onSendRequest?: RequestPanelSend;
}) {
  const t = useTranslations("house.page.bar");
  const tCommon = useTranslations("common");
  const store = useStore();
  const price = useViewerPrice(stay);
  const slot = usePageSlot();
  // Next keeps a left page mounted (hidden) – its portal would stay: only while a House page is the page.
  const pathname = usePathname();
  const [currency, setCurrency] = useState(false);
  const [panel, setPanel] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const me = store.currentUserId;
  const isHost = me === stay.hostId;
  const mine = me ? store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me) : undefined;
  const isIn = !isHost && mine?.status === "accepted";
  const asked = !isHost && (mine?.status === "pending" || mine?.status === "waitlist_requested");
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  const full = !isHost && !isIn && left === 0;

  const middle = isIn ? t("inShort") : asked ? t("sentShort") : full ? t("fullShort") : left > 0 ? t("spotsShort", { count: left }) : null;
  const actions: ReactNode = isIn ? (
    <Link href={`/messages?id=${crewThreadId(stay.id)}`} className={buttonStyles("brand", "sm")}>
      {t("openChat")}
    </Link>
  ) : asked ? (
    <button type="button" onClick={() => store.withdrawRequest(stay.id)} className={buttonStyles("secondary", "sm")}>
      {t("cancel")}
    </button>
  ) : full ? (
    <Link href={copyHref(stay)} className={buttonStyles("brand", "sm")}>
      {t("openNextShort")}
    </Link>
  ) : onOpenRequest && onSendRequest ? (
    <button ref={buttonRef} type="button" aria-expanded={panel} onClick={() => (panel ? setPanel(false) : onOpenRequest(() => setPanel(true)))} className={buttonStyles("brand", "sm")} data-preview-action>
      {t("request")}
    </button>
  ) : (
    cta
  );

  if (!slot || !(pathname.startsWith("/house/") || pathname.startsWith("/h/"))) return null;
  return createPortal(
    <div data-house-booking role="region" aria-label={t("label")} className="header-open-capsule flex h-10 items-center gap-3 rounded-full pl-4 pr-1">
      <span className="flex shrink-0 items-center gap-1.5 text-small text-ink">
        <button type="button" onClick={() => setCurrency(true)} aria-label={t("currency")} className="inline-flex items-baseline gap-1 whitespace-nowrap underline-offset-4 hover:underline">
          <span className="text-body font-semibold tabular-nums">{price.amount ?? price.label}</span>
          {price.amount && <span className="text-muted">{price.estimated ? `${tCommon("pp")} ${tCommon("estimated")}` : tCommon("pp")}</span>}
        </button>
        {price.cap && <span className="whitespace-nowrap text-muted">· {t("max", { price: price.cap })}</span>}
        <Link href="/help#cancellation" aria-label={t("rules")} data-tooltip={t("rules")} className="grid size-6 place-items-center rounded-full text-muted hover:text-ink">
          <Info aria-hidden className="size-3.5" />
        </Link>
      </span>
      {middle && <span className="shrink-0 whitespace-nowrap text-small text-muted">{middle}</span>}
      <span className={cn("flex shrink-0 items-center gap-1.5 [&>*]:h-8 [&>*]:whitespace-nowrap [&>*]:px-3.5 [&>*]:text-small [&_svg]:hidden")}>{actions}</span>
      <CurrencySheet open={currency} onClose={() => setCurrency(false)} />
      {panel && onSendRequest && <RequestPanel stay={stay} anchor={buttonRef} left={left} onSend={onSendRequest} onClose={() => setPanel(false)} />}
    </div>,
    slot,
  );
}
