"use client";

// The Dev menu (dev only, never for users; CLAUDE.md "Dev-Menü – runder Button, Farben pro Abschnitt"): a small translucent circle with a
// wrench in the bottom-left corner opens a 600px graphite panel up and to the right – four groups Setup (blue) · User (violet) · Flows (green)
// · Design (orange), each row in one line, no scrolling at 1469 × 776. Every label a fixed width left, its control
// right-aligned. Everything is kept in this browser.
import { fireTestNotice } from "@/components/notifications/NoticeToast";
import { isIdentityVerified, useSetOwnerIdentity } from "@/lib/ownerIdentity";
import { useMyPlaces, useOwnerLive } from "@/lib/viewMode";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Suspense, useState, useSyncExternalStore, type ReactNode } from "react";
import { setPlatformPhase } from "@/config/platform";
import { APP_MODE } from "@/lib/appMode";
import { setDevSetting, useDevSetting } from "@/lib/devSettings";
import { getCurrentUser, resetMockData, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useFindAlerts } from "@/lib/findAlerts";
import { useSavedAlertsDemo } from "@/components/notify/SavedWatchBridge";
import { Wrench } from "lucide-react";

export function DevSwitcher() {
  if (APP_MODE !== "dev") return null;
  // usePathname suspends during prerender – keep that inside this small boundary.
  return (
    <Suspense fallback={null}>
      <DevSwitcherInner />
    </Suspense>
  );
}

/** A capsule row in the dark style: a ground a step lighter than the panel, the chosen one in its section's colour with dark words; one line. */
function DevCapsules<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; content: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-nowrap justify-end gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className="h-7 whitespace-nowrap rounded-full bg-(--dev-cap) px-2.5 text-small font-medium text-(--dev-text) transition-colors duration-150 hover:bg-(--dev-cap-hover) aria-checked:bg-(--dev-accent,var(--dev-pick-bg)) aria-checked:font-semibold aria-checked:text-(--dev-pick-text)"
        >
          {o.content}
        </button>
      ))}
    </div>
  );
}

/** A small action in the dark style (a link or a button). */
const ACTION = "inline-flex h-7 items-center whitespace-nowrap rounded-full bg-(--dev-cap) px-3 text-small font-medium text-(--dev-text) transition-colors duration-150 hover:bg-(--dev-cap-hover) disabled:opacity-40";

function DevSwitcherInner() {
  const t = useTranslations("auth.dev");
  const store = useStore();
  const { currentUserId } = store;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const nowTileSim = useDevSetting("nowTile");
  const hasPlacesSim = useDevSetting("hasPlaces");
  const hasAppSim = useDevSetting("hasApp");
  const walletSim = useDevSetting("wallet");
  const myPlaces = useMyPlaces();
  const ownerLive = useOwnerLive();
  const identityOk = isIdentityVerified(getCurrentUser(store));
  const setIdentity = useSetOwnerIdentity();
  const findResultSim = useDevSetting("findResult");
  const notchSurface = useDevSetting("notchSurface");
  const houseRoleSim = useDevSetting("houseRole");
  const dataMode = useDevSetting("dataMode");
  const noYes = (["off", "on"] as const).map((value) => ({ value, content: t(`hasPlaces_${value}`) }));

  function close() {
    setOpen(false);
    setConfirmReset(false);
  }

  return (
    // The bottom-left corner, 12px from the edges (phones: above the tab bar); in the admin bottom right – the side list fills the left edge.
    <div data-print-hide data-dev-switcher className={cn("fixed bottom-[calc(var(--bottom-clear)+12px)] z-50 flex flex-col gap-2 md:bottom-3", pathname.startsWith("/admin") ? "right-3 items-end" : "left-3 items-start")}>
      {open && (
        <>
          <button type="button" aria-label={t("closePanel")} tabIndex={-1} onClick={close} className="fixed inset-0 cursor-default" />
          <div
            id="dev-switcher-panel"
            className="dev-panel animate-fade-in relative flex max-h-[calc(100dvh-var(--bottom-clear)-var(--safe-top)-5rem)] w-[600px] max-w-[90vw] flex-col overflow-hidden rounded-[20px] bg-(--dev-bg) text-(--dev-text) shadow-(--shadow-float) md:max-h-[calc(100dvh-4rem)]"
          >
            <div className="flex shrink-0 items-center justify-between px-5 pb-0.5 pt-3">
              <span className="text-nav font-semibold text-(--dev-muted)">{t("devLabel")}</span>
              <WindowSize />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3">
              <DevSection title={t("sectionSetup")} color="var(--dev-setup)">
                {/* "Mock data" (CLAUDE.md "Daten: Test / Launch"): the full test set (the phase live) or the release day for a newly registered
                    person – no Houses, no invented people. Reloads. */}
                <DevRow label={t("mockData")}>
                  <DevCapsules
                    label={t("mockData")}
                    value={dataMode}
                    onChange={(next) => {
                      if (next === dataMode) return;
                      setDevSetting("dataMode", next);
                      setPlatformPhase("live");
                      window.location.reload();
                    }}
                    options={(["test", "launch"] as const).map((value) => ({ value, content: t(`mockData_${value}`) }))}
                  />
                </DevRow>
                {/* Time travel for deadlines (lib/clock.ts): hours added to now – requests to 72 h, payments to 48 h. */}
                <DevRow label={t("clock")}>
                  <ClockControl />
                </DevRow>
                <DevRow label={t("resetMock")}>
                  {confirmReset ? (
                    <>
                      <span className="text-small text-(--dev-muted)">{t("resetConfirm")}</span>
                      <button type="button" onClick={() => setConfirmReset(false)} className={ACTION}>
                        {t("cancel")}
                      </button>
                      <button type="button" onClick={resetMockData} className={cn(ACTION, "bg-(--dev-pick-bg) text-(--dev-pick-text) hover:bg-(--dev-pick-bg)")}>
                        {t("resetYes")}
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmReset(true)} className={ACTION}>
                      {t("resetYes")}
                    </button>
                  )}
                </DevRow>
              </DevSection>
              <DevSection title={t("sectionUser")} color="var(--dev-user)">
                {/* Signed in as the dev user (Lukas, u1) or a guest. */}
                <DevRow label={t("authState")}>
                  <DevCapsules label={t("authState")} value={currentUserId ? "in" : "guest"} onChange={(value) => (value === "in" ? store.login("u1") : store.logout())} options={(["in", "guest"] as const).map((value) => ({ value, content: t(`authState_${value}`) }))} />
                </DevRow>
                {/* The House page (CLAUDE.md "Zentrale House-Seite"): any House as its host, a guest in it or a visitor – the view only. */}
                <DevRow label={t("houseRole")}>
                  <DevCapsules label={t("houseRole")} value={houseRoleSim} onChange={(value) => setDevSetting("houseRole", value)} options={(["auto", "host", "member", "visitor"] as const).map((value) => ({ value, content: t(`houseRole_${value}`) }))} />
                </DevRow>
                {/* CLAUDE.md "Settings: List a place / Your places": the dev user's seeded places count. */}
                <DevRow label={t("hasPlaces")}>
                  <DevCapsules label={t("hasPlaces")} value={hasPlacesSim ? "on" : "off"} onChange={(value) => setDevSetting("hasPlaces", value === "on")} options={noYes} />
                </DevRow>
                {/* CLAUDE.md "Settings › Get the app entfernt": the person has the app – hints hide, push works. */}
                <DevRow label={t("hasApp")}>
                  <DevCapsules label={t("hasApp")} value={hasAppSim ? "on" : "off"} onChange={(value) => setDevSetting("hasApp", value === "on")} options={noYes} />
                </DevRow>
                {/* CLAUDE.md "Bezahl-Sheet: Wallets dynamisch": force the wallet button (auto = from the user agent). */}
                <DevRow label={t("wallet")}>
                  <DevCapsules label={t("wallet")} value={walletSim} onChange={(value) => setDevSetting("wallet", value)} options={(["auto", "apple_pay", "google_pay", "none"] as const).map((value) => ({ value, content: t(`wallet_${value}`) }))} />
                </DevRow>
                {/* CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung": the owner's ID + bank check (mock). */}
                <DevRow label={t("identityVerified")}>
                  <DevCapsules label={t("identityVerified")} value={identityOk ? "on" : "off"} onChange={(value) => setIdentity(value === "on")} options={noYes} />
                </DevRow>
                {/* One's places in review go live – or back to review. */}
                <DevRow label={t("placeApproved")}>
                  <DevCapsules label={t("placeApproved")} value={ownerLive ? "on" : "off"} onChange={(value) => (value === "on" ? store.approvePlaces() : myPlaces.filter((p) => p.listing?.status === "live").forEach((p) => store.updatePlace(p.id, {}, { status: "in_review" })))} options={noYes} />
                </DevRow>
              </DevSection>
              <DevSection title={t("sectionFlows")} color="var(--dev-flows)">
                <DevRow label={t("findResult")}>
                  <DevCapsules label={t("findResult")} value={findResultSim} onChange={(value) => setDevSetting("findResult", value)} options={(["auto", "a", "b", "c"] as const).map((value) => ({ value, content: t(`findResult_${value}`) }))} />
                </DevRow>
                <DevRow label={t("nowTile")}>
                  <DevCapsules label={t("nowTile")} value={nowTileSim} onChange={(value) => setDevSetting("nowTile", value)} options={(["auto", "now", "next", "none"] as const).map((value) => ({ value, content: t(`nowTile_${value}`) }))} />
                </DevRow>
                {/* Find people's alerts (lib/findAlerts.ts): the two events, fired for your own active searches. */}
                <DevRow label={t("findAlerts")}>
                  <FindAlertButtons />
                </DevRow>
                {/* Saved = watching (lib/savedWatch.ts): the four alerts of the first saved House. */}
                <DevRow label={t("savedAlerts")}>
                  <SavedAlertButton />
                </DevRow>
                {/* In-app notifications (CLAUDE.md "In-App-Benachrichtigungen"): a test join request – the toast with Accept / Decline. */}
                <DevRow label={t("testNotice")}>
                  <TestNoticeButton />
                </DevRow>
                {/* The checkout in Stripe's test mode: scenarios and test cards. */}
                <DevRow label={t("checkoutTest")}>
                  <Link href="/dev/checkout" className={ACTION}>
                    {t("checkoutTestOpen")}
                  </Link>
                </DevRow>
              </DevSection>
              <DevSection title={t("sectionDesign")} color="var(--dev-design)">
                {/* Light mode's notch: flat (default) or a soft vertical gradient – to compare. */}
                <DevRow label={t("notchSurface")}>
                  <DevCapsules label={t("notchSurface")} value={notchSurface} onChange={(value) => setDevSetting("notchSurface", value)} options={(["flat", "gradient"] as const).map((value) => ({ value, content: t(`notchSurface_${value}`) }))} />
                </DevRow>
              </DevSection>
            </div>
          </div>
        </>
      )}
      {/* A 28px circle with a wrench (14px), 70 % until hovered or open. */}
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="dev-switcher-panel"
        aria-label={open ? t("closePanel") : t("openPanel")}
        className="relative grid size-7 place-items-center rounded-full bg-(--dev-bg) text-(--dev-text) opacity-70 shadow-(--shadow-float) transition-opacity duration-150 hover:opacity-100 aria-expanded:opacity-100"
      >
        <Wrench aria-hidden className="size-3.5" strokeWidth={2} />
      </button>
    </div>
  );
}

/** A group in its own colour: the heading with a coloured dot, a thin coloured line left of its rows; the chosen options take the colour. */
function DevSection({ title, color, children }: { title: string; color: string; children: ReactNode }) {
  return (
    <section className="pt-2.5" style={{ ["--dev-accent" as string]: color }}>
      <h3 className="flex items-center gap-2 pb-0.5 text-nav font-semibold text-(--dev-muted)">
        <span aria-hidden className="size-2 rounded-full bg-(--dev-accent)" />
        {title}
      </h3>
      <div className="border-l-2 border-(--dev-accent)/60 pl-3">{children}</div>
    </section>
  );
}

/** One row: the label 180px left, the control right-aligned in ONE line (no wrapping). */
/** Fires Find people's mock events: a new House that fits / a new compatible person (CLAUDE.md "Find people – Kein-Treffer-Screen"). */
function FindAlertButtons() {
  const t = useTranslations("auth.dev");
  const alerts = useFindAlerts();
  const [note, setNote] = useState<string | null>(null);
  const fire = (ok: boolean) => setNote(ok ? t("findAlertsSent") : t("findAlertsNone"));
  return (
    <span className="flex flex-nowrap items-center gap-1.5">
      <button type="button" onClick={() => fire(alerts.newHouse())} className={ACTION}>
        {t("findAlertsHouse")}
      </button>
      <button type="button" onClick={() => fire(alerts.newPerson())} className={ACTION}>
        {t("findAlertsPerson")}
      </button>
      <button type="button" onClick={() => fire(alerts.autoStart())} className={ACTION}>
        {t("findAlertsAuto")}
      </button>
      {note && <span className="text-nav-group opacity-70">{note}</span>}
    </span>
  );
}

function TestNoticeButton() {
  const t = useTranslations("auth.dev");
  const store = useStore();
  const [note, setNote] = useState<string | null>(null);
  return (
    <span className="flex flex-nowrap items-center gap-1.5">
      <button type="button" onClick={() => setNote(fireTestNotice(store, new Date().toISOString()) ? null : t("testNoticeNone"))} className={ACTION}>
        {t("testNoticeFire")}
      </button>
      {note && <span className="text-nav-group opacity-70">{note}</span>}
    </span>
  );
}

function SavedAlertButton() {
  const t = useTranslations("auth.dev");
  const fire = useSavedAlertsDemo();
  const [note, setNote] = useState<string | null>(null);
  return (
    <span className="flex flex-nowrap items-center gap-1.5">
      <button type="button" onClick={() => setNote(fire() ? t("findAlertsSent") : t("savedAlertsNone"))} className={ACTION}>
        {t("savedAlertsFire")}
      </button>
      {note && <span className="text-nav-group opacity-70">{note}</span>}
    </span>
  );
}

function DevRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center gap-3 py-0.5">
      <span className="w-[180px] shrink-0 truncate text-body text-(--dev-text)">{label}</span>
      <span className="flex min-w-0 flex-1 flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">{children}</span>
    </div>
  );
}

/** The deadlines' clock: −12 h · +12 h, "Now" back to real time (lib/clock.ts). Every step it passes runs at once (lib/deadlines.ts). */
function ClockControl() {
  const t = useTranslations("auth.dev");
  const hours = useDevSetting("clockHours");
  const small = "flex size-7 items-center justify-center rounded-full bg-(--dev-cap) text-(--dev-text) hover:bg-(--dev-cap-hover) disabled:opacity-40";
  return (
    <>
      <button type="button" aria-label={t("clockEarlier")} onClick={() => setDevSetting("clockHours", Math.max(0, hours - 12))} disabled={hours === 0} className={small}>
        −
      </button>
      {/* The middle: "Now", or the hours ahead – a tap goes back to real time. */}
      <button type="button" onClick={() => setDevSetting("clockHours", 0)} className={cn(ACTION, "min-w-16 justify-center tabular-nums")}>
        {hours === 0 ? t("clockNow") : t("clockValue", { hours })}
      </button>
      <button type="button" aria-label={t("clockLater")} onClick={() => setDevSetting("clockHours", hours + 12)} className={small}>
        +
      </button>
      {/* A year on (the anniversary card, /people › Crews). */}
      <button type="button" onClick={() => setDevSetting("clockHours", hours + 365 * 24)} className={ACTION}>
        {t("clockYear")}
      </button>
    </>
  );
}

/** The window's size, live: "1440 × 900". */
function subscribeResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}
function WindowSize() {
  const size = useSyncExternalStore(subscribeResize, () => `${window.innerWidth} × ${window.innerHeight}`, () => "");
  return <span className="text-small tabular-nums text-(--dev-muted)">{size}</span>;
}
