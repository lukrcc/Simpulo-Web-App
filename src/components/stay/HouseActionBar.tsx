"use client";

// The House page's booking bar (CLAUDE.md "House-Seite: Buchen als Glas-Leiste"): from 1100px a glass bar over the tab bar – the tab bar's
// own glass, radius and shadow, exactly its width and horizontal place (measured from the tab bar itself, never a fixed number), 12px above
// it, always there. One line: the price (click: the currency) with a small ⓘ for the cancellation rules, "{n} spots left", the actions of
// the viewer's state. Replaces the booking card top right and its sticky copy. Without a tab bar (logged out) it sits 12px over the bottom.
import { Info } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { copyHref } from "@/components/create/model";
import { CurrencySheet } from "@/components/layout/CurrencyPicker";
import { buttonStyles } from "@/components/ui/ActionButton";
import { useViewerPrice } from "@/components/ui/PriceLine";
import { crewThreadId } from "@/lib/links";
import { crewInOf, findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn, firstName, openSpots } from "@/lib/utils";
import { useTabBarGeometry } from "@/lib/useTabBarGeometry";

export function HouseActionBar({ stay, cta, secondary }: { stay: Stay; /** The main action of the default state (StayDetail: "Request to join" …) */ cta: ReactNode; /** "Request with friends" */ secondary?: ReactNode }) {
  const t = useTranslations("house.page.bar");
  const tCommon = useTranslations("common");
  const store = useStore();
  const price = useViewerPrice(stay);
  const geo = useTabBarGeometry();
  // Next keeps a left page mounted (hidden) – its portal would stay: only while a House page is the page.
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [currency, setCurrency] = useState(false);
  // The middle never shows "2 s…": full text → short ("2 left") → hidden, measured (the bar is as narrow as the tab bar).
  const middleRef = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<"full" | "short" | "none">("full");
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMounted(true);
      // One more frame, so the fade-in (200ms) starts from opacity 0.
      requestAnimationFrame(() => setShown(true));
    });
    return () => cancelAnimationFrame(id);
  }, []);
  // Without a tab bar (logged out) the footer is the page's last part: it ends above the bar too.
  const noTabBar = mounted && !geo;
  useEffect(() => {
    if (!noTabBar) return;
    const body = document.body;
    const before = body.style.paddingBottom;
    body.style.paddingBottom = "calc(var(--house-bar-h, 0px) + 12px + var(--safe-bottom))";
    return () => {
      body.style.paddingBottom = before;
    };
  }, [noTabBar]);
  // The page keeps room for the bar (the tab bar's room + 12px + the bar): --house-bar-h on <html>, read by the page's foot.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--house-bar-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    const observer = new ResizeObserver(set);
    observer.observe(el);
    set();
    return () => {
      observer.disconnect();
      root.style.removeProperty("--house-bar-h");
    };
  }, [mounted]);

  useEffect(() => {
    const el = middleRef.current;
    if (!el) return;
    const check = () => {
      if (el.scrollWidth <= el.clientWidth) return;
      setFit((f) => (f === "full" ? "short" : "none"));
    };
    const observer = new ResizeObserver(() => {
      setFit("full");
      requestAnimationFrame(check);
    });
    observer.observe(el.parentElement ?? el);
    return () => observer.disconnect();
  }, [mounted]);
  useEffect(() => {
    const el = middleRef.current;
    if (el && el.scrollWidth > el.clientWidth) setFit((f) => (f === "full" ? "short" : "none"));
  }, [fit]);

  const me = store.currentUserId;
  const isHost = me === stay.hostId;
  const mine = me ? store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me) : undefined;
  const isIn = !isHost && mine?.status === "accepted";
  const asked = !isHost && (mine?.status === "pending" || mine?.status === "waitlist_requested");
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  const full = !isHost && !isIn && left === 0;
  const host = findUser(store, stay.hostId);
  const guests = store.joinRequests.filter((r) => r.stayId === stay.id && r.status === "accepted" && r.userId !== stay.hostId).length;
  const paid = store.payments.filter((p) => p.stayId === stay.id && p.status === "paid").length;

  // The middle and the right side by state: in · asked · full · everyone else (the page's own actions).
  const shortMiddle = !isIn && !asked && !full && left > 0 ? t("spotsShort", { count: left }) : null;
  const middle = isIn ? t("youreIn", { paid: Math.min(paid, guests), total: guests }) : asked ? t("waiting", { host: host ? firstName(host) : "" }) : full ? t("full", { total: stay.spotsTotal }) : left > 0 ? t("spotsLeft", { count: left }) : null;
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
      {t("openNext")}
    </Link>
  ) : (
    <>
      {secondary}
      {cta}
    </>
  );

  if (!mounted || !(pathname.startsWith("/house/") || pathname.startsWith("/h/"))) return null;
  const style = geo ? { left: geo.left, width: geo.width, bottom: geo.bottom + 12 } : undefined;
  return createPortal(
    <div
      ref={ref}
      data-house-action-bar
      role="region"
      aria-label={t("label")}
      style={style}
      className={cn(
        // The tab bar's glass (globals.css .glass-bar on the tab bar), its radius and shadow.
        "glass-bar fixed z-40 hidden items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 split:flex",
        "transition-opacity duration-200 ease-out motion-reduce:transition-none",
        !geo && "inset-x-0 bottom-[calc(12px+var(--safe-bottom))] mx-auto w-[min(560px,calc(100%-32px))]",
        shown ? "opacity-100" : "opacity-0",
      )}
    >
      <span className="flex min-w-0 shrink-0 items-center gap-1.5 text-small">
        <button type="button" onClick={() => setCurrency(true)} aria-label={t("currency")} className="inline-flex items-baseline gap-1 whitespace-nowrap text-ink underline-offset-4 hover:underline">
          <span className="text-body font-semibold tabular-nums">{price.amount ?? price.label}</span>
          {/* "pp est." – one word less when estimated: "est." already says it's per person (the bar is narrow). */}
          {price.amount && !price.estimated && <span className="text-muted">{tCommon("pp")}</span>}
          {price.estimated && <span className="text-muted">{tCommon("pp")} {tCommon("estimated")}</span>}
          {price.estimated && price.cap && <span className="text-muted">· {t("max", { price: price.cap })}</span>}
        </button>
        <Link href="/help#cancellation" aria-label={t("rules")} data-tooltip={t("rules")} className="grid size-6 place-items-center rounded-full text-muted hover:text-ink">
          <Info aria-hidden className="size-3.5" />
        </Link>
      </span>
      {middle && (
        <span ref={middleRef} data-bar-middle={fit} className={cn("min-w-0 flex-1 truncate text-center text-small text-muted", fit === "none" && "invisible")}>
          {fit === "short" && shortMiddle ? shortMiddle : middle}
        </span>
      )}
      {/* Compact buttons (the bar is only as wide as the tab bar): 36px, 12px inside, small text. */}
      <span className="ml-auto flex shrink-0 items-center gap-1.5 [&>*]:h-9 [&>*]:min-w-0 [&>*]:whitespace-nowrap [&>*]:px-3 [&>*]:text-small [&_svg]:hidden">{actions}</span>
      <CurrencySheet open={currency} onClose={() => setCurrency(false)} />
    </div>,
    document.body,
  );
}
