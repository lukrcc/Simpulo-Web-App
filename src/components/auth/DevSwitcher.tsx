"use client";

// The Dev menu (dev only, never for users; CLAUDE.md "Dev-Menü"): a graphite panel whatever the app's mode, 520px wide, as tall as the window
// less a margin – the head and the foot fixed, only the middle scrolls. Three groups: Phase & data (platform phase, clock, reset) · Payments
// (money simulator, checkout test) · Testing (link preview, Now tile, offline, agreements, error page). The foot: Reminders · Outbox. Every
// label a fixed width left, its control right-aligned – nothing overlaps, nothing is cut. Everything is kept in this browser.
import { Bell, Mail } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Switch } from "@/components/ui/Switch";
import { setPlatformPhase } from "@/config/platform";
import { useFormat } from "@/i18n/format";
import { APP_MODE } from "@/lib/appMode";
import { setDevSetting, useDevSetting } from "@/lib/devSettings";
import { clearOutbox, useOutbox } from "@/lib/email/outbox";
import { computeReminders, type Reminder } from "@/lib/reminders";
import { findUser, resetMockData, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function DevSwitcher() {
  if (APP_MODE !== "dev") return null;
  // usePathname suspends during prerender – keep that inside this small boundary.
  return (
    <Suspense fallback={null}>
      <DevSwitcherInner />
    </Suspense>
  );
}

/** A capsule row in the dark style: a ground a step lighter than the panel, the chosen one white with dark words; no edges. */
function DevCapsules<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; content: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap justify-end gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className="h-8 whitespace-nowrap rounded-full bg-(--dev-cap) px-3 text-small font-medium text-(--dev-text) transition-colors duration-150 hover:bg-(--dev-cap-hover) aria-checked:bg-(--dev-pick-bg) aria-checked:text-(--dev-pick-text)"
        >
          {o.content}
        </button>
      ))}
    </div>
  );
}

/** A small action in the dark style (a link or a button). */
const ACTION = "inline-flex h-8 items-center whitespace-nowrap rounded-full bg-(--dev-cap) px-3 text-small font-medium text-(--dev-text) transition-colors duration-150 hover:bg-(--dev-cap-hover) disabled:opacity-40";

function DevSwitcherInner() {
  const t = useTranslations("auth.dev");
  const store = useStore();
  const { currentUserId } = store;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"scheduled" | "outbox" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const simOffline = useDevSetting("simOffline");
  const nowTileSim = useDevSetting("nowTile");
  const findResultSim = useDevSetting("findResult");
  const findFoundSim = useDevSetting("findFound");
  const houseRoleSim = useDevSetting("houseRole");
  const consentBump = useDevSetting("consentBump");
  const barMaterial = useDevSetting("barMaterial");
  // The floating bars' material on <html> (CLAUDE.md "Material der schwebenden Leisten") – CSS reads data-bar-material; solid = none.
  useEffect(() => {
    if (barMaterial === "glass") document.documentElement.dataset.barMaterial = "glass";
    else delete document.documentElement.dataset.barMaterial;
  }, [barMaterial]);
  const navStyle = useDevSetting("navStyle");
  const lightTheme = useDevSetting("lightTheme");
  // data-nav-style on <html> is set by TopBar (always mounted) – this menu only switches it.
  const dataMode = useDevSetting("dataMode");
  const reminders = currentUserId ? computeReminders(store, currentUserId) : [];
  const outboxCount = useOutbox().length;

  function close() {
    setOpen(false);
    setPanel(null);
    setConfirmReset(false);
  }
  const toggle = (next: "scheduled" | "outbox") => setPanel((p) => (p === next ? null : next));
  const footAction = "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-small font-medium text-(--dev-muted) hover:bg-(--dev-cap) hover:text-(--dev-text) aria-pressed:bg-(--dev-cap) aria-pressed:text-(--dev-text)";

  return (
    // Bottom left, away from toasts and the sheets on the right; opens upward. Phones: above the tab bar. In the admin bottom right – the
    // side list fills the left edge.
    <div data-print-hide data-dev-switcher className={cn("fixed bottom-[calc(var(--bottom-clear)+16px)] z-50 flex flex-col gap-2 md:bottom-4", pathname.startsWith("/admin") ? "right-4 items-end" : "left-4 items-start")}>
      {open && (
        <>
          <button type="button" aria-label={t("closePanel")} tabIndex={-1} onClick={close} className="fixed inset-0 cursor-default" />
          <div
            id="dev-switcher-panel"
            className="dev-panel animate-fade-in relative flex h-[calc(100dvh-var(--bottom-clear)-var(--safe-top)-6rem)] w-[520px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[20px] bg-(--dev-bg) text-(--dev-text) shadow-(--shadow-float) md:h-[calc(100dvh-5.5rem)]"
          >
            <div className="flex shrink-0 items-center justify-between px-5 pb-3 pt-4">
              <span className="text-eyebrow uppercase text-(--dev-muted)">{t("devLabel")}</span>
              <WindowSize />
              {/* The top navigation's current style – a small test mark (CLAUDE.md "Top-Navigation als hängende Leiste – Experiment"). */}
              <span data-dev-nav-mark className="text-small text-(--dev-muted)">{t("navMark", { style: navStyle })}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
              {panel ? (
                panel === "outbox" ? <Outbox /> : <ScheduledPanel reminders={reminders} />
              ) : (
                <>
                  <DevSection title={t("sectionPhaseData")}>
                    {/* "Daten" (CLAUDE.md "Daten: Test / Launch", replaces the platform phase's switch): Test = the full mock as before (the phase
                        live); Launch = the release day for a newly registered person – no Houses, no invented people. Reloads. */}
                    <DevRow label={t("dataMode")}>
                      <DevCapsules
                        label={t("dataMode")}
                        value={dataMode}
                        onChange={(next) => {
                          if (next === dataMode) return;
                          setDevSetting("dataMode", next);
                          // Test is "everything as before": the phase back to live (the switch for it is gone).
                          setPlatformPhase("live");
                          window.location.reload();
                        }}
                        options={(["test", "launch"] as const).map((value) => ({ value, content: t(`dataMode_${value}`) }))}
                      />
                    </DevRow>
                    {/* Time travel for deadlines (lib/clock.ts): hours added to now – requests to 72 h, payments to 48 h. */}
                    <DevRow label={t("clock")}>
                      <ClockControl />
                    </DevRow>
                    <DevRow label={t("resetMock")}>
                      {confirmReset ? (
                        // The confirmation right here – no browser dialog.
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
                  <DevSection title={t("sectionPayments")}>
                    {/* The money system (CLAUDE.md "Geldsystem"): one House through every state, the ledger as a table. */}
                    <DevRow label={t("moneySim")}>
                      <Link href="/dev/money" className={ACTION}>
                        {t("moneySimOpen")}
                      </Link>
                    </DevRow>
                    {/* The checkout in Stripe's test mode: scenarios and test cards. */}
                    <DevRow label={t("checkoutTest")}>
                      <Link href="/dev/checkout" className={ACTION}>
                        {t("checkoutTestOpen")}
                      </Link>
                    </DevRow>
                  </DevSection>
                  <DevSection title={t("sectionStates")}>
                    {/* Auth state (CLAUDE.md "Gäste"): signed in as the dev user (Lukas, u1) or a guest – the desktop bar, the flows' ends. */}
                    <DevRow label={t("authState")}>
                      <DevCapsules label={t("authState")} value={currentUserId ? "in" : "guest"} onChange={(value) => (value === "in" ? store.login("u1") : store.logout())} options={(["in", "guest"] as const).map((value) => ({ value, content: t(`authState_${value}`) }))} />
                    </DevRow>
                    {/* Manage's "Now" tile: the real one, or force now · next · none. */}
                    <DevRow label={t("nowTile")}>
                      <DevCapsules label={t("nowTile")} value={nowTileSim} onChange={(value) => setDevSetting("nowTile", value)} options={(["auto", "now", "next", "none"] as const).map((value) => ({ value, content: t(`nowTile_${value}`) }))} />
                    </DevRow>
                    {/* Find my people's result: the real one, or force A Houses · B people · C nobody. */}
                    <DevRow label={t("findResult")}>
                      <DevCapsules label={t("findResult")} value={findResultSim} onChange={(value) => setDevSetting("findResult", value)} options={(["auto", "a", "b", "c"] as const).map((value) => ({ value, content: t(`findResult_${value}`) }))} />
                    </DevRow>
                    {/* The House page (CLAUDE.md "Zentrale House-Seite"): see any House as its host or as a guest in it – the view only; the store
                        still checks the real role before it changes anything. */}
                    <DevRow label={t("houseRole")}>
                      <DevCapsules label={t("houseRole")} value={houseRoleSim} onChange={(value) => setDevSetting("houseRole", value)} options={(["auto", "host", "member", "visitor"] as const).map((value) => ({ value, content: t(`houseRole_${value}`) }))} />
                    </DevRow>
                    <DevRow label={t("findFound")}>
                      <Switch on={findFoundSim} label={t("findFound")} onChange={(on) => setDevSetting("findFound", on)} />
                    </DevRow>
                    <DevRow label={t("simOffline")}>
                      <Switch on={simOffline} label={t("simOffline")} onChange={(on) => setDevSetting("simOffline", on)} />
                    </DevRow>
                    {/* Agreements (lib/consent.ts): simulate a new version of the Terms or the community guidelines. */}
                    <DevRow label={t("consent")}>
                      <DevCapsules
                        label={t("consent")}
                        value={consentBump ?? "current"}
                        onChange={(next) => setDevSetting("consentBump", next === "current" ? null : next)}
                        options={(["current", "terms", "code"] as const).map((value) => ({ value, content: t(`consentVersions.${value}`) }))}
                      />
                    </DevRow>
                    {currentUserId && (
                      <DevRow label={t("consentMine")}>
                        <button type="button" onClick={store.resetConsents} className={ACTION}>
                          {t("consentForget")}
                        </button>
                      </DevRow>
                    )}
                  </DevSection>
                  <DevSection title={t("sectionTests")}>
                    <DevRow label={t("linkPreview")}>
                      <Link href="/dev/link-preview" className={ACTION}>
                        {t("linkPreviewOpen")}
                      </Link>
                    </DevRow>
                    {/* The error pages: one deliberate error (/dev/crash). */}
                    <DevRow label={t("errorPage")}>
                      <Link href="/dev/crash" className={ACTION}>
                        {t("errorPageOpen")}
                      </Link>
                    </DevRow>
                  </DevSection>
                  {/* Design (provisional, until decided): the floating bars' material. */}
                  <DevSection title={t("sectionDesign")}>
                    <DevRow label={t("barMaterial")}>
                      <DevCapsules label={t("barMaterial")} value={barMaterial} onChange={(value) => setDevSetting("barMaterial", value)} options={(["solid", "glass"] as const).map((value) => ({ value, content: t(`barMaterials.${value}`) }))} />
                    </DevRow>
                    <DevRow label={t("lightTheme", { value: t(`lightThemes.${lightTheme}`) })}>
                      <DevCapsules label={t("lightTheme", { value: t(`lightThemes.${lightTheme}`) })} value={lightTheme} onChange={(value) => setDevSetting("lightTheme", value)} options={(["current", "swap", "island"] as const).map((value) => ({ value, content: t(`lightThemes.${value}`) }))} />
                    </DevRow>
                    <DevRow label={t("navStyle")}>
                      <DevCapsules label={t("navStyle")} value={navStyle} onChange={(value) => setDevSetting("navStyle", value)} options={(["capsules", "notch"] as const).map((value) => ({ value, content: t(`navStyles.${value}`) }))} />
                    </DevRow>
                  </DevSection>
                </>
              )}
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2 px-5 py-3">
              {currentUserId && (
                <button type="button" onClick={() => toggle("scheduled")} aria-pressed={panel === "scheduled"} className={footAction}>
                  <Bell className="size-4" aria-hidden />
                  {t("remindersCount", { count: reminders.length })}
                </button>
              )}
              {/* Email as its own channel: every email the mock provider "sent" (lib/email/outbox.ts). */}
              <button type="button" onClick={() => toggle("outbox")} aria-pressed={panel === "outbox"} className={footAction}>
                <Mail className="size-4" aria-hidden />
                {t("outboxCount", { count: outboxCount })}
              </button>
            </div>
          </div>
        </>
      )}
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="dev-switcher-panel"
        aria-label={open ? t("closePanel") : t("openPanel")}
        className="relative flex h-10 min-w-10 items-center justify-center rounded-full bg-(--dev-bg) px-3 text-body font-semibold text-(--dev-text) shadow-(--shadow-float) hover:bg-(--dev-cap) md:h-11 md:px-4"
      >
        <span className="md:hidden">{t("labelShort")}</span>
        <span className="max-md:hidden">{t("label")}</span>
      </button>
    </div>
  );
}

/** A group: a small grey heading, its rows below – no lines. */
function DevSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pt-4">
      <h3 className="pb-1 text-eyebrow uppercase text-(--dev-muted)">{title}</h3>
      {children}
    </section>
  );
}

/** One row: the label a fixed width left, the control right-aligned (it wraps instead of overlapping). */
function DevRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-4 py-1.5">
      <span className="w-40 shrink-0 text-body text-(--dev-text)">{label}</span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5">{children}</span>
    </div>
  );
}

/** The deadlines' clock: −12 h · +12 h, "Now" back to real time (lib/clock.ts). Every step it passes runs at once (lib/deadlines.ts). */
function ClockControl() {
  const t = useTranslations("auth.dev");
  const hours = useDevSetting("clockHours");
  const small = "flex size-8 items-center justify-center rounded-full bg-(--dev-cap) text-(--dev-text) hover:bg-(--dev-cap-hover) disabled:opacity-40";
  return (
    <>
      <button type="button" aria-label={t("clockEarlier")} onClick={() => setDevSetting("clockHours", Math.max(0, hours - 12))} disabled={hours === 0} className={small}>
        −
      </button>
      <span className="w-16 text-center text-body tabular-nums text-(--dev-text)">{hours === 0 ? t("clockNow") : t("clockValue", { hours })}</span>
      <button type="button" aria-label={t("clockLater")} onClick={() => setDevSetting("clockHours", hours + 12)} className={small}>
        +
      </button>
      {/* A year on (the anniversary card, /people › Crews). */}
      <button type="button" onClick={() => setDevSetting("clockHours", hours + 365 * 24)} className={ACTION}>
        {t("clockYear")}
      </button>
      {hours !== 0 && (
        <button type="button" onClick={() => setDevSetting("clockHours", 0)} className={ACTION}>
          {t("clockNow")}
        </button>
      )}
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

const LOG_MAX = 50;

/**
 * What lib/notify's push and email adapters did in this tab, newest first: who got what, by which channel (the channel table and each
 * person's switches decided it). Real sending is server-side; outside the demo never a toast.
 */
function Outbox() {
  const t = useTranslations("auth.dev");
  const tCommon = useTranslations("common");
  const store = useStore();
  const f = useFormat();
  const mails = useOutbox();
  if (mails.length === 0) return <p className="px-4 py-4 text-muted">{t("outboxEmpty")}</p>;
  return (
    <div>
      <ul className="scroll-pane max-h-80">
        {mails.slice(0, LOG_MAX).map((mail) => {
          const name = mail.to === store.currentUserId ? tCommon("you") : (findUser(store, mail.to)?.name.split(" ")[0] ?? mail.to);
          return (
            <li key={mail.id} className="px-4 py-2">
              <p className="truncate text-small font-semibold text-ink">{mail.subject}</p>
              <p className="text-small text-muted">{t("outboxLine", { name, kind: t(`outboxKinds.${mail.kind}`), time: f.time(mail.at) })}</p>
              <p className="line-clamp-2 text-small text-muted">{mail.text}</p>
              {mail.url && (
                <a href={mail.url} className="text-small font-semibold text-ink underline underline-offset-2">
                  {t("logOpen")}
                </a>
              )}
              {mail.unsubscribeHref && (
                <a href={mail.unsubscribeHref} className="ml-3 text-small text-muted underline underline-offset-2">
                  {t("outboxUnsubscribe")}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={clearOutbox} className="w-full px-4 py-2 text-left text-small text-muted hover:text-ink">
        {t("outboxClear")}
      </button>
    </div>
  );
}

/** Computed reminders for the current user; clicking one fires it now (toast + crew chat line if crew-related). */
function ScheduledPanel({ reminders }: { reminders: Reminder[] }) {
  const t = useTranslations("auth.dev");
  const f = useFormat();
  const store = useStore();
  const now = new Date().toISOString();

  return (
    <div>
      {reminders.length === 0 ? (
        <p className="px-4 py-4 text-muted">{t("noReminders")}</p>
      ) : (
        <ul className="scroll-pane max-h-80">
          {reminders.map((reminder) => {
            const stay = store.stays.find((s) => s.id === reminder.stayId);
            const overdue = reminder.due < now;
            return (
              <li key={reminder.id}>
                <button
                  type="button"
                  onClick={() => store.fireReminder(reminder)}
                  title={t("fireNow")}
                  className="flex w-full flex-col gap-0.5 px-4 py-2.5 text-left hover:bg-bg"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{t(`types.${reminder.type}`)}</span>
                    <span className={cn("shrink-0 tabular-nums", overdue ? "text-danger" : "text-muted")}>
                      {overdue ? t("overdue") : `${f.day(reminder.due)} ${f.time(reminder.due)}`}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-2 text-muted">
                    <span className="truncate">{stay?.title}</span>
                    <span className="shrink-0">
                      {t(`channel.${reminder.channel === "email+push" ? "emailPush" : "email"}`)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
