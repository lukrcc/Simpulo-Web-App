"use client";

import { referralCreditOf } from "@/lib/referral";
import { openInviteFriends } from "@/lib/inviteFriends";
import { useProfileModal } from "@/components/profile/ProfileModal";
import { hostPageInSearch, hostsPublicly, profileHref } from "@/lib/privacy";
import { HouseKey } from "@/components/ui/HouseKey";
import { BadgeCheck, Bell, Check, ChevronLeft, CreditCard, HelpCircle, HousePlus, LayoutDashboard, Lock, Search, Settings2, Share, ShieldCheck, Smartphone, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useFeatureFlag } from "@/lib/featureFlags";
import { Img } from "@/components/ui/Img";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { Input } from "@/components/ui/Input";
import { currencyLabel, useSetViewerCurrency } from "@/components/layout/CurrencyPicker";
import { IconTile, SettingsGroup, SettingsRow } from "@/components/settings/SettingsList";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { copyText } from "@/lib/clipboard";
import { isVerified } from "@/lib/verification";
import { otherDevicesOf, useThisDevice, type DeviceSession } from "@/lib/devices";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { ModalFooter, Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { privacyControlsOf, privacyPatch, type PrivacyControls, type ProfileVisibleTo, type WhereLevel } from "@/lib/privacySettings";
import { DEFAULT_QUIET_HOURS } from "@/config/notifications";
import { NOTIFY_ROWS, type NotifyRowDef } from "@/config/notifyRows";
import { CONSENT_DOCS } from "@/config/consent";
import { consentsOf, latestConsent } from "@/lib/consent";
import { HELP } from "@/config/help";
import { SUPPORT_THREAD_ID } from "@/lib/support/conversation";
import { SimpuloAvatar } from "@/components/chat/SimpuloAvatar";
import { addSupportTicket } from "@/lib/admin/store";
import { buildDataExport } from "@/lib/dataExport";
import { deletionBlockers } from "@/lib/accountDeletion";
import { useFormat } from "@/i18n/format";
import { CURRENCY_CODES, clearViewerCurrency, currencyName, serverViewerCurrencySnapshot, subscribeViewerCurrency, viewerCurrencySnapshot, type CurrencyCode } from "@/lib/currency";
import { setInstallHintsOff, useHasApp, useIsStandalone } from "@/lib/install";
import { allTimeZones } from "@/lib/timeZone";
import { useDeviceTimeZone } from "@/lib/useDeviceTimeZone";
import { NATIVE_APP_URLS } from "@/config/app-links";
import { SimpuloQR } from "@/components/SimpuloQR";
import { appQrLink } from "@/lib/links";
import { useIsAdmin } from "@/lib/admin/access";
import { placesOf } from "@/lib/ownPlaces";
import { useSetViewMode } from "@/lib/viewMode";
import { PLACES_OWNER } from "@/lib/flags";
import { payoutStatusOf } from "@/lib/payments/money/client";
import { FOUNDING_OWNER_FEE, FOUNDING_OWNER_MONTHS } from "@/lib/fees";
import { PAYOUT_DELAY_HOURS } from "@/config/policies";
import { VerificationArea } from "@/components/settings/VerificationArea";
import { applyThemePref, useThemePref, type ThemePref } from "@/lib/theme";
import { useNow } from "@/lib/useNow";
import { findUser, getCurrentUser, settingsOf, useStore } from "@/lib/store";
import type { Payment, User } from "@/lib/types";
import { useMoney } from "@/components/views/Payouts";
import { useMoneyLines } from "@/components/views/MoneyPage";
import { convertApprox } from "@/lib/rates";
import { receiptPdf } from "@/lib/receiptPdf";
import { cn } from "@/lib/utils";
import { SETTINGS_ALIASES, SETTINGS_ENTRIES, SETTINGS_SECTIONS, SETTINGS_SUBPAGES, type SettingsIcon, type SettingsSection, type SettingsSubpage } from "@/config/settings";

/** The sidebar's symbols (config/settings.ts names them). */
const ENTRY_ICONS: Record<SettingsIcon, LucideIcon | typeof HouseKey> = {
  bell: Bell,
  shield: ShieldCheck,
  card: CreditCard,
  settings: Settings2,
  help: HelpCircle,
  admin: LayoutDashboard,
  badge: BadgeCheck,
  phone: Smartphone,
  housePlus: HousePlus,
  houseKey: HouseKey,
};

/** /settings (the list) and /settings/<area>[/<page>] (`path`, checked by the route). */
export function Settings({ path = "" }: { path?: string }) {
  const t = useTranslations("settings");
  return (
    <RequireLogin title={t("loginTitle")}>
      <SettingsGate path={path} />
    </RequireLogin>
  );
}

function SettingsGate({ path }: { path: string }) {
  const me = getCurrentUser(useStore());
  return me ? <SettingsContent me={me} path={path} /> : null;
}

/** Every change is saved at once: this quiet confirmation at the bottom says so. */
function useSaved() {
  const t = useTranslations("settings.ui");
  const showToast = useToast();
  return () => showToast(t("saved"), "done", undefined, { placement: "bottom", ms: 1800 });
}

/**
 * Settings (CLAUDE.md "Settings aufräumen – Struktur, Layout, Regeln"). From 1024px two columns: a fixed sidebar (the account card "Profile &
 * sign-in", then Notifications · Payments · Privacy & safety · Appearance · Rent out a place (PLACES_OWNER) · Help & contact · Account) that
 * never scrolls, and the chosen area (at most 640px) – the only thing that scrolls. Phones like iOS: /settings is the list, an area its own
 * page with "‹ Settings". Every change saves at once ("Saved"); only email, phone and password take a confirming step.
 */
function SettingsContent({ me, path }: { me: User; path: string }) {
  const router = useRouter();
  const tu = useTranslations("settings.ui");
  const isAdmin = useIsAdmin() === true;
  const subpage = (SETTINGS_SUBPAGES as readonly string[]).includes(path) ? (path as SettingsSubpage) : null;
  const picked = (SETTINGS_SECTIONS as readonly string[]).find((s) => s === path.split("/")[0]) as SettingsSection | undefined;
  const section: SettingsSection = picked ?? "signin";

  // Links from before the pages (/settings#privacy): onto the page itself.
  useEffect(() => {
    if (path) return;
    const follow = () => {
      const hash = window.location.hash.slice(1);
      if (!hash) return;
      const head = hash.split("/")[0];
      const target = (SETTINGS_SUBPAGES as readonly string[]).includes(hash) ? hash : (SETTINGS_SECTIONS as readonly string[]).includes(head) ? head : SETTINGS_ALIASES[head];
      if (target) router.replace(`/settings/${target}`);
      else window.history.replaceState(null, "", window.location.pathname);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [path, router]);

  return (
    // From 1024px the page itself doesn't scroll: exactly the window under the notch and over the tab bar (data-settings-fixed locks
    // html/body, tokens.css); the sidebar never moves, only the area on the right scrolls.
    <div data-settings-fixed className="settings-page mx-auto w-(--explore-w) max-w-full pb-10 pt-6 md:pt-10 lg:grid lg:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))] lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12 lg:overflow-hidden lg:pb-0">
      <div className={cn(picked ? "max-lg:hidden" : "", "lg:min-h-0 lg:overflow-hidden")}>
        <SettingsSidebar me={me} isAdmin={isAdmin} active={picked ? section : path ? null : "signin"} />
      </div>
      <div className={cn("min-w-0 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pb-10 lg:pr-2", !picked && "max-lg:hidden")}>
        <div data-settings-area className="max-w-[680px]">
          <Link href={subpage ? `/settings/${section}` : "/settings"} className="mb-3 inline-flex items-center gap-1 text-body text-muted transition-colors hover:text-ink lg:hidden">
            <ChevronLeft aria-hidden className="size-4" strokeWidth={2} />
            {subpage ? tu(`nav.${section}` as Parameters<typeof tu>[0]) : tu("back")}
          </Link>
          {section === "signin" && <SignInArea me={me} />}
          {section === "notifications" && <NotificationsArea me={me} />}
          {section === "privacy" && <PrivacyArea me={me} />}
          {section === "verification" && <VerificationArea me={me} />}
          {section === "payments" && (subpage === "payments/currency" ? <CurrencyPage me={me} /> : subpage === "payments/receipts" ? <ReceiptsPage me={me} /> : <PaymentsArea me={me} />)}
          {section === "general" && (subpage === "general/currency" ? <CurrencyPage me={me} /> : subpage === "general/timezone" ? <TimeZonePage me={me} /> : <GeneralArea me={me} />)}
          {section === "help" && <HelpArea me={me} />}
          {section === "rentals" && <RentalsArea me={me} />}
        </div>
      </div>
    </div>
  );
}

/** The sidebar: the account card (photo, name, "Profile & sign-in"), then the rows of config/settings.ts in their fixed order. */
function SettingsSidebar({ me, isAdmin, active }: { me: User; isAdmin: boolean; active: SettingsSection | null }) {
  const tu = useTranslations("settings.ui");
  const store = useStore();
  const hasPlaces = placesOf(store, me.id).length > 0;
  const setViewMode = useSetViewMode();
  const standalone = useIsStandalone();
  const hasApp = useHasApp();
  const rows = SETTINGS_ENTRIES.filter((e) => (!e.adminOnly || isAdmin) && (!e.browserOnly || !standalone) && (!e.places || (PLACES_OWNER && (e.places === "any" || (e.places === "some") === hasPlaces))));
  // Three blocks under the card, each after a thin line (empty blocks drop out).
  const blocks = (["main", "general", "more"] as const).map((g) => rows.filter((e) => e.group === g)).filter((b) => b.length > 0);
  const row = (on: boolean) =>
    cn(
      "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-body text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus-ring)",
      on ? "settings-row-on font-semibold" : "hover:bg-ink/4",
    );
  return (
    <nav aria-label={tu("sidebarTitle")} className="flex flex-col gap-3 lg:h-full">
      <Link href="/settings/signin" aria-current={active === "signin" ? "page" : undefined} className={cn(row(active === "signin"), "gap-3 py-2.5")}>
        <span className="size-12 shrink-0 overflow-hidden rounded-full bg-(--fill)">{me.photos[0] && <Img src={me.photos[0]} alt="" width={48} height={48} className="size-full object-cover" />}</span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-h3 font-semibold text-ink">{me.name.split(" ")[0]}</span>
          <span className="truncate text-small font-normal text-muted">{tu("nav.signin")}</span>
        </span>
      </Link>
      {blocks.map((block) => (
        <ul key={block[0].group} className="flex flex-col gap-0.5 border-t border-line pt-3">
          {block.map((e) => {
            const Icon = ENTRY_ICONS[e.icon];
            const on = active !== null && e.href === `/settings/${active}`;
            return (
              <li key={e.id}>
                <Link href={e.href} aria-current={on ? "page" : undefined} onClick={e.action === "ownerView" ? () => setViewMode("owner") : undefined} className={row(on)}>
                  <IconTile>
                    <Icon aria-hidden strokeWidth={1.75} />
                  </IconTile>
                  <span className="min-w-0 flex-1 truncate">{tu(e.title as Parameters<typeof tu>[0])}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
      {!hasApp && <GetAppCard />}
    </nav>
  );
}

/**
 * "Get the app" (CLAUDE.md "Settings › Get the app entfernt"): no area any more – a small quiet card at the bottom of the sidebar. A click opens
 * the store (until there is one: /app); on desktop the QR code in a popover on hover or focus. Hidden once you have the app (useHasApp).
 */
function GetAppCard() {
  const t = useTranslations("settings.ui.appCard");
  const href = NATIVE_APP_URLS.ios || "/app";
  return (
    <div className="group relative mt-auto pt-3">
      <a href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-ink transition-colors hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-(--focus-ring)">
        <IconTile>
          <Smartphone aria-hidden strokeWidth={1.75} />
        </IconTile>
        <span className="flex min-w-0 flex-col">
          <span className="text-body">{t("title")}</span>
          <span className="truncate text-small text-muted">{t("text")}</span>
        </span>
      </a>
      <span className="pointer-events-none absolute bottom-[calc(100%-4px)] left-3 z-20 hidden flex-col items-center gap-2 rounded-2xl bg-(--surface-elevated) p-3 opacity-0 shadow-(--surface-elevated-shadow) transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 lg:flex">
        <SimpuloQR url={appQrLink()} size={112} refParam="settings" />
        <span className="text-small text-muted">{t("scan")}</span>
      </span>
    </div>
  );
}

/** An area's title. */
function AreaTitle({ title }: { title: string }) {
  // ~30 % smaller than the page headings (text-h2 instead of text-h1).
  return <h1 className="mb-4 text-h2 text-ink">{title}</h1>;
}

/** "aisha.k@example.com" → "ai•••@example.com": enough to recognise, not to copy. */
function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}•••@${domain}`;
}

/** ⚠ MOCK: an account that signs in by email always has one – made from the first name when the mock data has none. */
const mockEmailOf = (me: User) => `${me.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@example.com`;

/** ⚠ MOCK: the code every confirming step accepts (no SMS, no email is sent). */
const MOCK_CODE = "123456";

// ─── Profile & sign-in ─────────────────────────────────────────────────────────

/** "+49 151 2345678" → "+49 ••• •••78": enough to recognise. */
function maskPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.length < 6) return phone;
  return `${digits.slice(0, 3)} ••• •••${digits.slice(-2)}`;
}

type Provider = "apple" | "google" | "email";
const PROVIDERS: readonly Provider[] = ["apple", "google", "email"];
const providersOf = (me: User): Provider[] => me.signInProviders ?? [me.signInMethod ?? "email"];

/**
 * Profile & sign-in (CLAUDE.md "Settings › Profile & sign-in – neu geordnet"): a head card (photo, name, Verified · Member since, Edit profile,
 * View profile ↗, copy the link), Sign-in (email, phone, connected providers – no password, no passkey), Devices (log out the others) and Log
 * out. Bio, interests, languages and socials live in the profile editor, not here.
 */
function SignInArea({ me }: { me: User }) {
  const { openProfile } = useProfileModal();
  const t = useTranslations("settings.ui.signin");
  const tAcc = useTranslations("settings.account");
  const tu = useTranslations("settings.ui");
  const tMenu = useTranslations("nav.menu");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const format = useFormatter();
  const now = useNow();
  const thisDevice = useThisDevice();
  const [changing, setChanging] = useState<"email" | "phone" | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loggingOutOthers, setLoggingOutOthers] = useState(false);
  const method = me.signInMethod ?? "email";
  const email = me.email ?? (method === "email" ? mockEmailOf(me) : undefined);
  const firstConsent = consentsOf(me).at(-1)?.at;
  const since = firstConsent ? Number(firstConsent.slice(0, 4)) : null;
  const verified = isVerified(me);
  const href = profileHref(me.id);
  const others = now === null ? [] : otherDevicesOf(me, now);
  const deviceLine = (d: DeviceSession) => t("deviceLine", { app: t(`apps.${d.app}`), device: t(`devices.${d.device}`) });
  async function copyLink() {
    await copyText(`${window.location.origin}${href}`);
    showToast(t("linkCopied"));
  }
  return (
    <div className="space-y-4">
      <AreaTitle title={tu("nav.signin")} />
      <section className="flex flex-col gap-4 rounded-2xl bg-(--group-bg) p-4">
        <div className="flex items-center gap-4">
          <PersonPhoto src={me.photos[0]} alt={me.name} size={64} />
          <div className="min-w-0">
            <p className="truncate text-h3 text-ink">{me.name}</p>
            <p className="flex flex-wrap items-center gap-x-1.5 text-small text-muted">
              {verified && (
                <span className="inline-flex items-center gap-1 text-ink">
                  <BadgeCheck aria-hidden className="size-3.5" strokeWidth={2} />
                  {t("verified")}
                </span>
              )}
              {verified && since !== null && <span aria-hidden>·</span>}
              {since !== null && <span>{t("memberSince", { year: since })}</span>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => openProfile(me.id, { edit: true })}>
            {t("editProfile")}
          </Button>
          <Link href={href} target="_blank" rel="noopener" className={buttonStyles("tertiary", "sm")}>
            {t("viewProfile")} <span aria-hidden>↗</span>
          </Link>
          <button type="button" aria-label={t("share")} onClick={copyLink} className="ml-auto flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/6 focus-visible:outline-2 focus-visible:outline-(--focus-ring)">
            <Share aria-hidden className="size-4" strokeWidth={1.9} />
          </button>
        </div>
      </section>
      <SettingsGroup title={t("groupSignIn")}>
        <SettingsRow title={t("email")} value={email ? maskEmail(email) : t("add")} chevron onClick={() => setChanging("email")} />
        <SettingsRow title={t("phone")} value={me.phone ? maskPhone(me.phone) : t("add")} chevron onClick={() => setChanging("phone")} />
        <SettingsRow title={t("connected")} value={providersOf(me).map((p) => t(`providers.${p}`)).join(" · ")} chevron onClick={() => setConnecting(true)} />
      </SettingsGroup>
      <SettingsGroup title={t("groupDevices")}>
        {thisDevice && <SettingsRow title={deviceLine(thisDevice)} value={t("thisDevice")} />}
        {others.map((d) => (
          <SettingsRow key={d.id} title={deviceLine(d)} value={d.lastActive && now !== null ? format.relativeTime(new Date(d.lastActive), now) : undefined} />
        ))}
        {others.length > 0 ? <SettingsRow title={t("logOutOthers")} onClick={() => setLoggingOutOthers(true)} /> : <SettingsRow title={<span className="text-muted">{t("noOtherDevices")}</span>} />}
      </SettingsGroup>
      <SettingsGroup className="pt-2">
        <SettingsRow title={<span className="text-(--settings-danger)">{tAcc("logOut")}</span>} onClick={() => setLoggingOut(true)} />
      </SettingsGroup>
      <ChangeSheet key={changing ?? "none"} kind={changing} me={me} onClose={() => setChanging(null)} />
      {connecting && <ConnectedSheet me={me} onClose={() => setConnecting(false)} />}
      <ConfirmSheet
        open={loggingOutOthers}
        title={t("logOutOthersTitle")}
        description={t("logOutOthersText")}
        confirmLabel={t("logOutOthersConfirm")}
        onClose={() => setLoggingOutOthers(false)}
        onConfirm={() => {
          setLoggingOutOthers(false);
          store.updateCurrentUser({ otherDevicesLoggedOutAt: new Date().toISOString() });
          showToast(t("loggedOutOthers"));
        }}
      />
      <ConfirmSheet
        open={loggingOut}
        title={tu("account.logOutConfirmTitle")}
        description={tu("account.logOutConfirmText")}
        confirmLabel={tAcc("logOut")}
        onClose={() => setLoggingOut(false)}
        onConfirm={() => {
          setLoggingOut(false);
          store.logout();
          showToast(tMenu("loggedOut"));
          router.push("/");
        }}
      />
    </div>
  );
}

/** Connected: Apple, Google, an email link – connect or disconnect; the last one can't go (⚠ MOCK: no provider is asked). */
function ConnectedSheet({ me, onClose }: { me: User; onClose: () => void }) {
  const t = useTranslations("settings.ui.signin");
  const store = useStore();
  const showToast = useToast();
  const on = providersOf(me);
  function toggle(p: Provider) {
    const connected = on.includes(p);
    if (connected && on.length <= 1) return;
    const next = connected ? on.filter((x) => x !== p) : [...on, p];
    store.updateCurrentUser({ signInProviders: next });
    showToast(t(connected ? "providerDisconnected" : "providerConnected", { provider: t(`providers.${p}`) }));
  }
  return (
    <Sheet open onClose={onClose} title={t("connectedTitle")}>
      <p className="mb-4 text-small text-muted">{t("connectedNote")}</p>
      <SettingsGroup>
        {PROVIDERS.map((p) => {
          const connected = on.includes(p);
          const last = connected && on.length <= 1;
          return (
            <SettingsRow
              key={p}
              title={t(`providers.${p}`)}
              subtitle={last ? t("lastOne") : undefined}
              control={
                <Button variant={connected ? "tertiary" : "secondary"} size="sm" disabled={last} onClick={() => toggle(p)}>
                  {t(connected ? "disconnect" : "connect")}
                </Button>
              }
            />
          );
        })}
      </SettingsGroup>
    </Sheet>
  );
}

/** Email and phone: the one place with a confirming step – the new value, then a 6-digit code (⚠ MOCK: always 123456, as in the owner onboarding). */
function ChangeSheet({ kind, me, onClose }: { kind: "email" | "phone" | null; me: User; onClose: () => void }) {
  const t = useTranslations("settings.ui.signin.confirm");
  const store = useStore();
  const showToast = useToast();
  const [step, setStep] = useState<"value" | "code">("value");
  const [value, setValue] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!kind) return null;
  const title = t(kind === "email" ? "emailTitle" : "phoneTitle");
  function next() {
    if (kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return setError(t("invalidEmail"));
    if (kind === "phone" && value.replace(/[^\d]/g, "").length < 7) return setError(t("invalidPhone"));
    setError(null);
    setStep("code");
  }
  function confirm() {
    if (code.trim() !== MOCK_CODE) return setError(t("wrongCode"));
    if (kind === "email") store.updateCurrentUser({ email: value.trim() });
    if (kind === "phone") store.updateCurrentUser({ phone: value.trim() });
    showToast(t(kind === "email" ? "emailDone" : "phoneDone"));
    onClose();
  }
  return (
    <Sheet open onClose={onClose} title={title} onBack={step === "code" ? () => setStep("value") : undefined}>
      {step === "value" ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-small text-muted">{t(kind === "email" ? "newEmail" : "newPhone")}</span>
          <Input
            type={kind === "email" ? "email" : "tel"}
            autoComplete={kind === "email" ? "email" : "tel"}
            inputMode={kind === "phone" ? "tel" : undefined}
            defaultValue={kind === "phone" ? me.phone : undefined}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
        </label>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-small text-muted">{t("codeSent", { to: value.trim() })}</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-small text-muted">{t("code")}</span>
            <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={error ? true : undefined} />
          </label>
        </div>
      )}
      {error && <p className="mt-2 text-small text-danger">{error}</p>}
      <ModalFooter onCancel={onClose} className="mt-6">
        <Button variant="primary" size="md" onClick={step === "value" ? next : confirm}>
          {step === "value" ? t("sendCode") : t("confirm")}
        </Button>
      </ModalFooter>
    </Sheet>
  );
}

// ─── Notifications ─────────────────────────────────────────────────────────────

/**
 * Notifications (CLAUDE.md "Settings › Notifications – stark vereinfacht"): one table, Push · Email, five rows (config/notifyRows.ts maps them
 * onto the older keys); requests, payments & bookings locked on. In-app is always on. Without the app the push column is greyed with one line
 * "Push needs the app". Then quiet hours, and one footer sentence.
 */
function NotificationsArea({ me }: { me: User }) {
  const t = useTranslations("settings.ui.notify");
  const tNav = useTranslations("settings.ui.nav");
  const store = useStore();
  const saved = useSaved();
  const standalone = useHasApp();
  const settings = settingsOf(me);
  const prefs = settings.notifications;
  const quiet = settings.quietHours ?? DEFAULT_QUIET_HOURS;
  const get = (row: NotifyRowDef, channel: "push" | "email") => row.groups.some((g) => prefs[g][channel]);
  function set(row: NotifyRowDef, channel: "push" | "email", on: boolean) {
    for (const g of row.groups) store.setNotification(g, channel, on);
    if (row.id === "matches") store.setIntentAlerts(channel === "push" ? { groups: on, houses: on } : { weekly: on });
    if (row.id === "people" && channel === "email") store.setEmailConsent({ people: on });
    if (row.id === "tips" && channel === "email") store.setEmailConsent({ news: on, lifecycle: on });
    // "App reminders" (the install hints, lib/install.ts) are part of Tips & news now: on while either of its channels is on.
    if (row.id === "tips") setInstallHintsOff(!(on || get(row, channel === "push" ? "email" : "push")));
    saved();
  }
  return (
    <div className="space-y-5">
      <AreaTitle title={tNav("notifications")} />
      <section className="space-y-2">
        {!standalone && (
          <p className="px-1 text-small text-muted">
            {t("pushNeedsApp")}{" "}
            <Link href="/app" className="font-semibold text-ink underline-offset-4 hover:underline">
              {t("getApp")}
            </Link>
          </p>
        )}
        <div className="overflow-hidden rounded-2xl bg-(--group-bg)">
          <table className="w-full text-body">
            <thead>
              <tr className="text-small text-muted">
                <td className="px-4 pt-3" />
                <th scope="col" className={cn("w-16 px-1 pt-3 text-center font-normal", !standalone && "opacity-50")}>{t("push")}</th>
                <th scope="col" className="w-16 px-1 pr-3 pt-3 text-center font-normal">{t("email")}</th>
              </tr>
            </thead>
            <tbody>
              {NOTIFY_ROWS.map((row, i) => (
                <tr key={row.id} data-notify-row={row.id} className={cn(i > 0 && "border-t border-(--group-divider)")}>
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-ink">
                    {t(`rows.${row.id}.title`)}
                    <span className="block text-small text-muted">{t(`rows.${row.id}.sub`)}</span>
                  </th>
                  {row.locked ? (
                    <td colSpan={2} className="pr-3 text-center">
                      <Lock aria-label={t("alwaysOn")} className="mx-auto size-4 text-muted" strokeWidth={1.9} />
                    </td>
                  ) : (
                    (["push", "email"] as const).map((channel) => (
                      <td key={channel} className={cn("px-1 text-center", channel === "email" && "pr-3")}>
                        <Switch size="sm" on={get(row, channel)} disabled={channel === "push" && !standalone} label={`${t(`rows.${row.id}.title`)} · ${t(channel)}`} onChange={(on) => set(row, channel, on)} />
                      </td>
                    ))
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <SettingsGroup title={t("quietTitle")} footer={t("footer")}>
        <SettingsRow
          title={t("quiet")}
          subtitle={t("quietSub")}
          control={
            <div className="flex items-center gap-2">
              {quiet.on && (
                <>
                  <Input type="time" aria-label={t("from")} value={quiet.from} onChange={(e) => (store.setQuietHours({ ...quiet, from: e.target.value || quiet.from }), saved())} className="h-9 w-24" />
                  <span aria-hidden className="text-muted">–</span>
                  <Input type="time" aria-label={t("to")} value={quiet.to} onChange={(e) => (store.setQuietHours({ ...quiet, to: e.target.value || quiet.to }), saved())} className="h-9 w-24" />
                </>
              )}
              <Switch size="sm" on={quiet.on} label={t("quiet")} onChange={(on) => (store.setQuietHours({ ...quiet, on }), saved())} />
            </div>
          }
        />
      </SettingsGroup>
    </div>
  );
}

// ─── Payments ──────────────────────────────────────────────────────────────────

/**
 * Payments (CLAUDE.md "Settings › Verification und Payments aufräumen"): what's open (the same lines as Costs in the Houses tab, hidden at
 * 0), the methods (the default marked; adding one only says "comes with live payments" – a toast, no footer), the last five receipts in your
 * currency (General › Currency, default EUR) with "All receipts", each opening its receipt, then Costs and the currency.
 */
function ReferralCreditGroup({ me, today }: { me: User; today: string }) {
  const tc = useTranslations("shareCards");
  const store = useStore();
  const f = useFormat();
  const credit = referralCreditOf(store, me.id, today);
  return (
    <SettingsGroup title={tc("creditTitle")}>
      <SettingsRow
        title={credit.available > 0 ? tc("creditAvailable", { amount: f.price(credit.available, "EUR") }) : tc("creditNone")}
        subtitle={credit.pending > 0 ? tc("creditPending", { amount: f.price(credit.pending, "EUR") }) : undefined}
        control={
          <Button size="sm" variant="secondary" className="-mr-1" onClick={openInviteFriends}>
            {tc("friendCard")}
          </Button>
        }
      />
    </SettingsGroup>
  );
}

function PaymentsArea({ me }: { me: User }) {
  const tNav = useTranslations("settings.ui.nav");
  const tp = useTranslations("settings.ui.pay");
  const tu = useTranslations("settings.ui");
  const showToast = useToast();
  const money = useMoney();
  const payouts = useFeatureFlag("payouts");
  const now = useNow();
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const { toPay } = useMoneyLines(today || "2000-01-01");
  const open = now === null ? 0 : Math.round(toPay.reduce((n, l) => n + convertApprox(l.amount, l.currency, money.viewer), 0));
  const payHref = toPay.length === 1 ? toPay[0].href : "/houses/costs";
  return (
    <div className="space-y-5">
      <AreaTitle title={tNav("payments")} />
      {open > 0 && (
        <SettingsGroup>
          <SettingsRow
            title={tp("open")}
            value={tp("openAmount", { amount: money.of(open, money.viewer) })}
            control={
              <Link href={payHref} className={buttonStyles("primary", "sm")}>
                {tp("payButton")}
              </Link>
            }
          />
        </SettingsGroup>
      )}
      <SettingsGroup title={tp("methods")}>
        <SettingsRow icon={<IconTile><CreditCard aria-hidden strokeWidth={1.75} /></IconTile>} title={tp("card")} value={tp("default")} />
        <SettingsRow title={tp("applePay")} />
        <SettingsRow title={tp("addMethod")} chevron onClick={() => showToast(tp("addSoon"))} />
      </SettingsGroup>
      {/* Referral credit (CLAUDE.md "Teilen aus der App – Freund einladen"): earned once a friend's first stay began, offset at checkout (mock). */}
      {now !== null && <ReferralCreditGroup me={me} today={today} />}
      <ReceiptsGroup me={me} limit={5} />
      <SettingsGroup>
        <SettingsRow title={tp("costs")} subtitle={tp("costsSub")} chevron href="/houses/costs" />
        {payouts && <SettingsRow title={tu("payouts")} chevron href="/money#accounts" />}
      </SettingsGroup>
    </div>
  );
}

/** Your paid shares, newest first – in your currency; each opens its receipt. `limit`: the Payments page shows five and "All receipts". */
function ReceiptsGroup({ me, limit }: { me: User; limit?: number }) {
  const tp = useTranslations("settings.ui.pay");
  const store = useStore();
  const f = useFormat();
  const money = useMoney();
  const [openId, setOpenId] = useState<string | null>(null);
  const all = store.payments.filter((p) => p.userId === me.id && p.status === "paid" && p.paidAt).toSorted((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
  const shown = limit ? all.slice(0, limit) : all;
  const opened = all.find((p) => p.id === openId) ?? null;
  return (
    <>
      <SettingsGroup title={tp("receipts")}>
        {shown.length === 0 ? (
          <SettingsRow title={<span className="text-muted">{tp("noReceipts")}</span>} />
        ) : (
          shown.map((p) => {
            const stay = store.stays.find((s) => s.id === p.stayId);
            return <SettingsRow key={p.id} title={stay?.title ?? "–"} subtitle={p.paidAt ? f.day(p.paidAt) : undefined} value={money.of(p.total, stay?.currency ?? "EUR")} chevron onClick={() => setOpenId(p.id)} />;
          })
        )}
        {limit && all.length > limit && <SettingsRow title={tp("allReceipts")} chevron href="/settings/payments/receipts" />}
      </SettingsGroup>
      {opened && <ReceiptSheet payment={opened} onClose={() => setOpenId(null)} />}
    </>
  );
}

function ReceiptsPage({ me }: { me: User }) {
  const tp = useTranslations("settings.ui.pay");
  return (
    <div className="space-y-5">
      <AreaTitle title={tp("allReceipts")} />
      <ReceiptsGroup me={me} />
    </div>
  );
}

/** One receipt: the amount in your currency (the original small), "What's included" folded (rent share · host's offer · Simpulo service), Download PDF (⚠ MOCK, made in the browser). */
function ReceiptSheet({ payment: p, onClose }: { payment: Payment; onClose: () => void }) {
  const tp = useTranslations("settings.ui.pay");
  const store = useStore();
  const f = useFormat();
  const money = useMoney();
  const showToast = useToast();
  const stay = store.stays.find((s) => s.id === p.stayId);
  const cur = stay?.currency ?? "EUR";
  const original = money.original(p.total, cur);
  const parts = [
    { key: "rent", label: tp("rentShare"), amount: p.share },
    ...(p.hostFee ? [{ key: "host", label: tp("hostFee"), amount: p.hostFee }] : []),
    { key: "service", label: tp("service"), amount: p.fee },
  ];
  function download() {
    const lines = [`Simpulo – ${tp("receiptTitle")}`, stay?.title ?? "", p.paidAt ? f.day(p.paidAt) : "", ...parts.map((x) => `${x.label}: ${f.price(x.amount, cur)}`), `${tp("total")}: ${f.price(p.total, cur)}`, p.id];
    const url = URL.createObjectURL(receiptPdf(lines));
    const a = document.createElement("a");
    a.href = url;
    a.download = `simpulo-receipt-${p.id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(tp("downloaded"));
  }
  return (
    <Sheet open onClose={onClose} title={tp("receiptTitle")}>
      <p className="text-small text-muted">
        {stay?.title}
        {p.paidAt && ` · ${f.day(p.paidAt)}`}
      </p>
      <p className="mt-3 text-h1 text-ink">{money.of(p.total, cur)}</p>
      {original && <p className="text-small text-muted">{tp("receiptOriginal", { amount: original })}</p>}
      <details className="mt-5 rounded-2xl bg-(--group-bg) px-4 py-3">
        <summary className="cursor-pointer text-body text-ink">{tp("included")}</summary>
        <ul className="mt-2 flex flex-col gap-1.5 text-small">
          {parts.map((x) => (
            <li key={x.key} className="flex justify-between gap-3">
              <span className="text-muted">{x.label}</span>
              <span className="text-ink">{f.price(x.amount, cur)}</span>
            </li>
          ))}
        </ul>
      </details>
      <ModalFooter onCancel={onClose} className="mt-6">
        <Button variant="primary" size="md" onClick={download}>
          {tp("downloadPdf")}
        </Button>
      </ModalFooter>
    </Sheet>
  );
}

// ─── Privacy & safety ──────────────────────────────────────────────────────────

/** A small checkbox (Settings › Privacy › Show on my profile): rounded square, chosen graphite with a white tick. */
function MiniCheck({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 items-center gap-2 text-body text-ink focus-visible:outline-2 focus-visible:outline-(--focus-ring)">
      <span aria-hidden className={cn("flex size-[18px] items-center justify-center rounded-[6px] border transition-colors duration-150", on ? "border-ink bg-ink text-inverse" : "border-ink/30")}>
        {on && <Check className="size-3" strokeWidth={3} />}
      </span>
      {label}
    </button>
  );
}

/**
 * Privacy & safety (CLAUDE.md "Settings › Privacy & safety – stark vereinfacht"): four groups – Who sees you · Being found · Messages ·
 * Safety. Every control writes the older keys it replaces (lib/privacySettings.ts). Pause lives in General, the agreements in Help & contact.
 */
function PrivacyArea({ me }: { me: User }) {
  const tp = useTranslations("settings.ui.priv");
  const tu = useTranslations("settings.ui");
  const store = useStore();
  const saved = useSaved();
  const [showBlocked, setShowBlocked] = useState(false);
  const c = privacyControlsOf(me);
  const hosts = hostsPublicly(store, me.id);
  const blockedCount = settingsOf(me).blockedUserIds.filter((id) => findUser(store, id)).length;
  function set(change: Partial<PrivacyControls>) {
    store.updateCurrentUser({ privacy: privacyPatch(me, change) });
    saved();
  }
  return (
    <div className="space-y-5">
      <AreaTitle title={tu("nav.privacy")} />
      <SettingsGroup title={tp("whoSees")}>
        <SettingsRow
          title={tp("visibleTo")}
          subtitle={tp(`visibleToSub.${c.profileVisibleTo}`)}
          control={<SegmentedControl<ProfileVisibleTo> label={tp("visibleTo")} value={c.profileVisibleTo} onChange={(v) => set({ profileVisibleTo: v })} options={[{ value: "members", label: tp("members") }, { value: "crews", label: tp("crews") }]} className="w-56 shrink-0" />}
        />
        <div className="settings-row relative flex min-h-13 flex-wrap items-center gap-x-5 px-4" style={{ "--row-inset": "16px" } as CSSProperties}>
          <span className="mr-auto text-body text-ink">{tp("showOn")}</span>
          <MiniCheck on={c.age} label={tp("age")} onChange={(on) => set({ age: on })} />
          <MiniCheck on={c.socials} label={tp("socials")} onChange={(on) => set({ socials: on })} />
          <MiniCheck on={c.people} label={tp("people")} onChange={(on) => set({ people: on })} />
        </div>
        {hosts && <SettingsRow title={tp("hostPage")} subtitle={tp("hostPageSub")} control={<Switch on={hostPageInSearch(me)} label={tp("hostPage")} onChange={(on) => (store.updateCurrentUser({ privacy: { ...me.privacy, hostPageInSearch: on } }), saved())} />} />}
      </SettingsGroup>
      <SettingsGroup title={tp("found")}>
        <SettingsRow title={tp("samePlans")} control={<Switch on={c.foundBySamePlans} label={tp("samePlans")} onChange={(on) => set({ foundBySamePlans: on })} />} />
        <SettingsRow
          title={tp("where")}
          subtitle={tp("whereSub")}
          control={<SegmentedControl<WhereLevel> label={tp("where")} value={c.showWhere} onChange={(v) => set({ showWhere: v })} options={(["off", "country", "city"] as const).map((value) => ({ value, label: tp(`whereOptions.${value}`) }))} className="w-60 shrink-0" />}
        />
      </SettingsGroup>
      <SettingsGroup title={tp("messagesGroup")}>
        <SettingsRow
          title={tp("messages")}
          control={<SegmentedControl<"everyone" | "house"> label={tp("messages")} value={c.messages} onChange={(v) => set({ messages: v })} options={[{ value: "everyone", label: tp("everyone") }, { value: "house", label: tp("houseMembers") }]} className="w-60 shrink-0" />}
        />
      </SettingsGroup>
      <SettingsGroup title={tp("safety")}>
        <SettingsRow title={tp("blocked", { count: blockedCount })} chevron onClick={() => setShowBlocked(true)} />
        <SettingsRow title={tp("decisions")} chevron href="/notices" />
      </SettingsGroup>
      {showBlocked && <BlockedSheet me={me} onClose={() => setShowBlocked(false)} />}
    </div>
  );
}

/** Blocked people as a list with Unblock (Settings › Privacy & safety › Safety). */
function BlockedSheet({ me, onClose }: { me: User; onClose: () => void }) {
  const tp = useTranslations("settings.ui.priv");
  const t = useTranslations("settings.privacy");
  const tu = useTranslations("settings.ui");
  const store = useStore();
  const showToast = useToast();
  const blocked = settingsOf(me).blockedUserIds.map((id) => findUser(store, id)).filter((u): u is User => Boolean(u));
  return (
    <Sheet open onClose={onClose} title={tp("blockedTitle")}>
      <SettingsGroup footer={t("description")}>
        {blocked.length === 0 ? (
          <SettingsRow title={<span className="text-muted">{tu("privacy.nobody")}</span>} />
        ) : (
          blocked.map((user) => (
            <SettingsRow
              key={user.id}
              icon={<Avatar user={user} size="mini" />}
              title={user.name}
              control={
                <Button variant="tertiary" size="sm" className="-mr-3" onClick={() => (store.unblockUser(user.id), showToast(t("unblocked", { name: user.name })))}>
                  {t("unblock")}
                </Button>
              }
            />
          ))
        )}
      </SettingsGroup>
    </Sheet>
  );
}

// ─── Help & contact ────────────────────────────────────────────────────────────

/** FAQ, Contact, and the legal pages (Impressum, Terms, Privacy). */
/**
 * Help & contact (CLAUDE.md "Settings › Help & contact vervollständigt"): Get help (a search over the FAQ, the three most asked questions,
 * All questions) · Contact (the Simpulo Support chat in Messages, a short safety report → Admin › Aufgaben › Sicherheit) · Legal (Terms with
 * version, date and 18+, the guidelines – the hosts' only for hosts –, cookie settings, Impressum; the agreements live here, nowhere else) ·
 * the version from package.json.
 */
/**
 * Settings › Your rentals (CLAUDE.md "Settings › Your rentals"): a normal Settings page, the sidebar stays. Without a place an intro card
 * (three steps, two facts from the constants, "List your place"); with places the places (status, tappable), "Add another place", the payout
 * state from ONE source (payoutStatusOf) and "Open owner dashboard". Only behind PLACES_OWNER.
 */
function RentalsArea({ me }: { me: User }) {
  const t = useTranslations("settings.ui.rentals");
  const store = useStore();
  const router = useRouter();
  const setViewMode = useSetViewMode();
  if (!PLACES_OWNER) return <AreaTitle title={t("title")} />;
  const places = placesOf(store, me.id);
  const payout = payoutStatusOf(me);
  const openDashboard = () => {
    setViewMode("owner");
    router.push("/owner/today");
  };
  return (
    <>
      <AreaTitle title={t("title")} />
      {places.length === 0 ? (
        <div className="flex flex-col gap-5 rounded-(--card-radius) bg-(--group-bg) p-6">
          <div>
            <h3 className="text-h3 font-semibold text-ink">{t("introTitle")}</h3>
            <p className="mt-1 text-body text-muted">{t("introSub")}</p>
          </div>
          <ol className="flex flex-col gap-3">
            {(["step1", "step2", "step3"] as const).map((k, i) => (
              <li key={k} className="flex items-center gap-3 text-body text-ink">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-(--fill) text-small font-semibold tabular-nums">{i + 1}</span>
                {t(k)}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-(--fill) px-3 py-1.5 text-small font-medium text-ink">{FOUNDING_OWNER_FEE === 0 ? t("factFree", { months: FOUNDING_OWNER_MONTHS }) : t("factFee", { fee: Math.round(FOUNDING_OWNER_FEE * 100) })}</span>
            <span className="rounded-full bg-(--fill) px-3 py-1.5 text-small font-medium text-ink">{t("factPayout", { hours: PAYOUT_DELAY_HOURS })}</span>
          </div>
          <Link href="/places/new" className={buttonStyles("primary", "md", "self-start")}>
            {t("list")}
          </Link>
        </div>
      ) : (
        <>
          <SettingsGroup title={t("places")}>
            {places.map((p) => {
              const status = p.listing?.status ?? "draft";
              return <SettingsRow key={p.id} title={p.name || t("untitled")} subtitle={[p.listing?.location.city, p.listing?.location.country].filter(Boolean).join(", ") || undefined} value={t(`status.${status}`)} href={status === "draft" || status === "needs_changes" ? `/places/new?edit=${p.id}` : `/places/${p.id}`} chevron />;
            })}
            <SettingsRow title={`+ ${t("addAnother")}`} href="/places/new" chevron />
          </SettingsGroup>
          <SettingsGroup title={t("payouts")}>
            <SettingsRow title={t("payoutAccount")} value={t(`payout.${payout}`)} href="/owner/payouts" chevron />
          </SettingsGroup>
          <SettingsGroup>
            <SettingsRow title={t("dashboard")} onClick={openDashboard} chevron />
          </SettingsGroup>
        </>
      )}
    </>
  );
}

function HelpArea({ me }: { me: User }) {
  const tu = useTranslations("settings.ui");
  const th = useTranslations("settings.ui.helpArea");
  const tFaq = useTranslations("faq.items");
  const store = useStore();
  const format = useFormatter();
  const [query, setQuery] = useState("");
  const [safety, setSafety] = useState(false);
  const [cookies, setCookies] = useState(false);
  const q = query.trim().toLowerCase();
  const items = Object.values(HELP).flat();
  const matches = q ? items.filter((i) => tFaq(`${i.id}.question` as Parameters<typeof tFaq>[0]).toLowerCase().includes(q)).slice(0, 5) : [];
  const day = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });
  const terms = latestConsent(me, "terms");
  const age = latestConsent(me, "age");
  const guest = latestConsent(me, "guestCode");
  const hosts = store.stays.some((s) => s.hostId === me.id && !s.isExample);
  const top = [
    { key: "payment", href: "/help#payment" },
    { key: "notHappen", href: "/help#not-full" },
    { key: "leave", href: "/help#cancellation" },
  ] as const;
  return (
    <div className="space-y-5">
      <AreaTitle title={tu("nav.helpContact")} />
      <section className="space-y-2">
        <h2 className="px-1 text-small text-muted">{th("getHelp")}</h2>
        <label className="relative block">
          <span className="sr-only">{th("search")}</span>
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={th("search")} className="pl-10" />
        </label>
        <SettingsGroup>
          {q ? (
            matches.length === 0 ? (
              <SettingsRow title={<span className="text-muted">{th("noMatch")}</span>} />
            ) : (
              matches.map((i) => <SettingsRow key={i.id} title={tFaq(`${i.id}.question` as Parameters<typeof tFaq>[0])} chevron href={`/help#${i.id}`} />)
            )
          ) : (
            top.map((x) => <SettingsRow key={x.key} title={th(`top.${x.key}`)} chevron href={x.href} />)
          )}
          <SettingsRow title={th("allQuestions")} chevron href="/help" />
        </SettingsGroup>
      </section>
      <SettingsGroup title={th("contact")}>
        <SettingsRow icon={<SimpuloAvatar size={28} />} inset={56} title={th("message")} chevron href={`/messages/${SUPPORT_THREAD_ID}`} />
        <SettingsRow title={th("safety")} chevron onClick={() => setSafety(true)} />
      </SettingsGroup>
      <SettingsGroup title={th("legal")}>
        <SettingsRow
          title={th("terms")}
          subtitle={terms ? th("termsSub", { version: terms.version ?? CONSENT_DOCS.terms.version, date: day(terms.at), age: age ? "yes" : "no" }) : th("termsNever")}
          chevron
          href={CONSENT_DOCS.terms.href}
        />
        <SettingsRow title={th("privacy")} chevron href="/privacy" />
        <SettingsRow title={th("guidelines")} subtitle={guest ? th("guidelinesSub", { version: guest.version ?? CONSENT_DOCS.guestCode.version, date: day(guest.at) }) : undefined} chevron href={CONSENT_DOCS.guestCode.href} />
        {hosts && <SettingsRow title={th("hostGuidelines")} subtitle={(() => { const h = latestConsent(me, "hostCode"); return h ? th("guidelinesSub", { version: h.version ?? CONSENT_DOCS.hostCode.version, date: day(h.at) }) : undefined; })()} chevron href={CONSENT_DOCS.hostCode.href} />}
        <SettingsRow title={th("cookies")} chevron onClick={() => setCookies(true)} />
        <SettingsRow title={th("impressum")} chevron href="/impressum" />
      </SettingsGroup>
      <p className="px-1 text-small text-muted">{th("version", { version: process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0" })}</p>
      {safety && <SafetySheet me={me} onClose={() => setSafety(false)} />}
      <Sheet open={cookies} onClose={() => setCookies(false)} title={th("cookiesTitle")}>
        <p className="text-small leading-relaxed text-muted">{th("cookiesText")}</p>
        <SettingsGroup className="mt-4">
          <SettingsRow title={th("cookiesNecessary")} control={<Switch size="sm" on label={th("cookiesNecessary")} disabled onChange={() => undefined} />} subtitle={th("cookiesAlwaysOn")} />
          <SettingsRow title={th("cookiesMore")} chevron href="/cookies" />
        </SettingsGroup>
      </Sheet>
    </div>
  );
}

/** "Report a safety issue" (⚠ MOCK): which House, what happened, urgent yes/no → a safety ticket (Admin › Aufgaben › Sicherheit, high priority). */
function SafetySheet({ me, onClose }: { me: User; onClose: () => void }) {
  const th = useTranslations("settings.ui.helpArea");
  const store = useStore();
  const showToast = useToast();
  const mine = store.stays.filter((s) => !s.isExample && (s.hostId === me.id || store.joinRequests.some((r) => r.stayId === s.id && r.userId === me.id && r.status === "accepted")));
  const [houseId, setHouseId] = useState<string>("");
  const [what, setWhat] = useState("");
  const [urgent, setUrgent] = useState<"yes" | "no">("no");
  function send() {
    addSupportTicket({
      userId: me.id,
      email: me.email ?? "",
      category: "safety",
      message: `${urgent === "yes" ? "[URGENT] " : ""}${what.trim()}`,
      context: { page: "/settings/help", houseId: houseId || undefined, device: navigator.userAgent.slice(0, 60), screenWidth: window.innerWidth, phase: "live" },
      attachments: [],
    });
    showToast(th("sent"));
    onClose();
  }
  return (
    <Sheet open onClose={onClose} title={th("safetyTitle")}>
      <p className="text-small text-muted">{th("safetyEmergency")}</p>
      <label className="mt-4 flex flex-col gap-1.5">
        <span className="text-small text-muted">{th("safetyHouse")}</span>
        <select value={houseId} onChange={(e) => setHouseId(e.target.value)} className="h-11 rounded-full bg-(--group-bg) px-4 text-body text-ink">
          <option value="">{th("safetyNoHouse")}</option>
          {mine.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 flex flex-col gap-1.5">
        <span className="text-small text-muted">{th("safetyWhat")}</span>
        <textarea value={what} onChange={(e) => setWhat(e.target.value)} rows={4} maxLength={1000} className="rounded-2xl bg-(--group-bg) px-4 py-3 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" />
      </label>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-small text-muted">{th("safetyUrgent")}</span>
        <SegmentedControl<"yes" | "no"> label={th("safetyUrgent")} value={urgent} onChange={setUrgent} options={[{ value: "yes", label: th("yes") }, { value: "no", label: th("no") }]} className="w-40" />
      </div>
      <ModalFooter onCancel={onClose} className="mt-6">
        <Button variant="primary" size="md" disabled={what.trim().length < 5} onClick={send}>
          {th("send")}
        </Button>
      </ModalFooter>
    </Sheet>
  );
}

// ─── General ───────────────────────────────────────────────────────────────────

/**
 * General (CLAUDE.md "Settings – aufräumen (bestehende Struktur behalten)"): Appearance (Dark · Light · System, default Dark, at once), Language
 * (English for now), Export my data – and set apart at the very bottom, red, Delete account with a confirming dialog (type DELETE; not while a
 * House depends on you).
 */
function GeneralArea({ me }: { me: User }) {
  const pref = useThemePref();
  const saved = useSaved();
  const tu = useTranslations("settings.ui");
  const tAcc = useTranslations("settings.ui.acc");
  const tPriv = useTranslations("settings.privacy");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [exportState, setExportState] = useState<"idle" | "preparing" | "ready">("idle");
  const tr = useTranslations("settings.ui.region");
  const tya = useTranslations("settings.ui.yourAccount");
  const tShare = useTranslations("shareCards");
  const { automatic, current } = useCurrencyState(me);
  const deviceZone = useDeviceTimeZone();
  const blockers = today ? deletionBlockers(store, me.id, today) : [];
  const f = useFormat();
  const paused = Boolean(me.privacy?.paused);
  const [pausing, setPausing] = useState(false);
  function setPaused(on: boolean) {
    store.updateCurrentUser({ privacy: { ...me.privacy, paused: on, pausedAt: on ? new Date().toISOString() : undefined } });
    showToast(on ? tu("data.paused") : tu("data.resumed"));
  }
  const setTheme = (next: ThemePref) => {
    if (next === pref) return;
    applyThemePref(next);
    store.setAppearance(next);
    saved();
  };
  function downloadData() {
    const at = new Date();
    const file = buildDataExport(store, me, at);
    const url = URL.createObjectURL(new Blob([file], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `simpulo-data-${at.toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(tPriv("downloaded"));
  }
  const ready = typed.trim() === "DELETE" && blockers.length === 0;
  return (
    <div className="space-y-7">
      <AreaTitle title={tu("nav.general")} />
      <ThemeTiles value={pref} onChange={setTheme} label={tu("nav.appearance")} />
      <SettingsGroup title={tr("title")}>
        <SettingsRow title={tr("language")} subtitle={tr("languageSoon")} value={tu("general.english")} />
        <SettingsRow title={tr("currency")} subtitle={tr("currencySub")} value={automatic ? tu("general.automaticValue", { label: currencyLabel(current) }) : currencyLabel(current)} chevron href="/settings/general/currency" />
        <SettingsRow title={tr("timeZone")} subtitle={tr("timeZoneSub")} value={me.timeZone ?? (deviceZone ? tr("auto", { zone: deviceZone }) : undefined)} chevron href="/settings/general/timezone" />
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow
          title={tShare("settingsLabel")}
          subtitle={tShare("settingsNote")}
          control={<Switch on={!settingsOf(me).sharePromptsOff} label={tShare("settingsLabel")} onChange={(on) => (store.setSharePromptsOff(!on), saved())} />}
        />
      </SettingsGroup>
      <SettingsGroup title={tya("title")}>
        <SettingsRow
          title={tu("data.download")}
          subtitle={exportState === "preparing" ? tu("data.preparing") : exportState === "ready" ? tu("data.ready") : tu("data.downloadSub")}
          control={
            exportState === "ready" ? (
              <Button size="sm" variant="secondary" className="-mr-1" onClick={downloadData}>{tu("data.downloadButton")}</Button>
            ) : (
              <Button size="sm" variant="tertiary" className="-mr-3" disabled={exportState === "preparing"} onClick={() => (setExportState("preparing"), window.setTimeout(() => setExportState("ready"), 900))}>
                {exportState === "preparing" ? tu("data.preparingShort") : tu("data.request")}
              </Button>
            )
          }
        />
        <SettingsRow
          title={tu("data.pause")}
          subtitle={paused ? tu("data.pausedSub", { date: f.day(me.privacy?.pausedAt ?? new Date().toISOString()) }) : tu("data.pauseSub")}
          control={
            paused ? (
              <Button size="sm" variant="secondary" className="-mr-1" onClick={() => setPaused(false)}>{tu("data.resume")}</Button>
            ) : (
              <Button size="sm" variant="tertiary" className="-mr-3" onClick={() => setPausing(true)}>{tu("data.pauseButton")}</Button>
            )
          }
        />
      </SettingsGroup>
      <ConfirmSheet open={pausing} title={tu("data.pauseConfirmTitle")} description={tu("data.pauseConfirmText")} confirmLabel={tu("data.pauseConfirm")} onClose={() => setPausing(false)} onConfirm={() => (setPausing(false), setPaused(true))} />
      {/* Its own group, set apart at the very bottom. Active Houses first: then no deleting – only the way to them. */}
      <SettingsGroup>
        <SettingsRow title={tu("data.delete")} subtitle={tu("data.deleteSub")} danger onClick={() => (setTyped(""), setDeleting(true))} />
      </SettingsGroup>
      <Sheet open={deleting} onClose={() => setDeleting(false)} title={blockers.length > 0 ? tya("activeTitle", { count: blockers.length }) : tAcc("deleteTitle")}>
        {blockers.length > 0 ? (
          <div>
            <p className="text-small text-muted">{tya("activeText")}</p>
            <ul className="mt-2 flex flex-col gap-1">
              {blockers.map((b) => (
                <li key={b.stay.id}>
                  <Link href={b.role === "host" ? `/h/${b.stay.id}?tab=manage` : `/h/${b.stay.id}?tab=me`} className="text-body font-semibold text-ink underline-offset-4 hover:underline">{b.stay.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <p className="text-small leading-relaxed text-muted">{tAcc("deleteText")}</p>
            <label className="mt-4 flex flex-col gap-1.5">
              <span className="text-small text-muted">{tAcc("typeToConfirm", { word: "DELETE" })}</span>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </label>
          </>
        )}
        <ModalFooter onCancel={() => setDeleting(false)} className="mt-6">
          {blockers.length === 0 && <Button
            variant="danger"
            size="md"
            disabled={!ready}
            onClick={() => {
              setDeleting(false);
              store.deleteAccount();
              showToast(tAcc("deleted"));
              router.push("/");
            }}
          >
            {tAcc("deleteConfirm")}
          </Button>}
        </ModalFooter>
      </Sheet>
    </div>
  );
}

/** Appearance as three small previews (Dark · Light · System half-and-half): the chosen one an edge in the ink and a tick; at once. */
function ThemeTiles({ value, onChange, label }: { value: ThemePref; onChange: (next: ThemePref) => void; label: string }) {
  const ta = useTranslations("settings.ui.appearance");
  const mock = (tone: "light" | "dark") => (
    <span className="flex h-full flex-1 flex-col gap-1.5 p-2" style={{ backgroundColor: `var(--preview-${tone}-bg)` }}>
      <span className="h-2 w-2/3 rounded-full" style={{ backgroundColor: `var(--preview-${tone}-bar)` }} />
      <span className="h-1.5 w-full rounded-full" style={{ backgroundColor: `var(--preview-${tone}-ink)` }} />
      <span className="h-1.5 w-4/5 rounded-full" style={{ backgroundColor: `var(--preview-${tone}-ink)` }} />
    </span>
  );
  return (
    <section>
      <h2 className="mb-2 px-1 text-small text-muted">{label}</h2>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-3">
        {(["dark", "light", "system"] as const).map((theme) => {
          const on = value === theme;
          return (
            <button key={theme} type="button" role="radio" aria-checked={on} onClick={() => onChange(theme)} className="flex flex-col items-start gap-2 text-left focus-visible:outline-none">
              <span className={cn("relative flex h-16 w-full overflow-hidden rounded-xl border-2 transition-colors duration-150", on ? "border-ink" : "border-transparent")}>
                {theme === "system" ? (
                  <>
                    {mock("light")}
                    {mock("dark")}
                  </>
                ) : (
                  mock(theme)
                )}
                {on && (
                  <span aria-hidden className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-inverse">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className={cn("text-small", on ? "font-semibold text-ink" : "text-muted")}>{ta(`short.${theme}`)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Time zone (General › Region): automatic (the device's) or a pick from every IANA zone; quiet hours follow it. */
function TimeZonePage({ me }: { me: User }) {
  const tr = useTranslations("settings.ui.region");
  const store = useStore();
  const saved = useSaved();
  const router = useRouter();
  const device = useDeviceTimeZone();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase().replace(/\s+/g, "_");
  const zones = allTimeZones().filter((z) => !q || z.toLowerCase().includes(q)).slice(0, 80);
  const choose = (zone: string | undefined) => {
    store.updateCurrentUser({ timeZone: zone });
    saved();
    router.push("/settings/general");
  };
  return (
    <div className="space-y-5">
      <AreaTitle title={tr("timeZone")} />
      <label className="relative block">
        <span className="sr-only">{tr("search")}</span>
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("search")} className="pl-10" />
      </label>
      {!q && (
        <SettingsGroup>
          <SettingsRow title={tr("automatic")} subtitle={device ? tr("automaticSub", { zone: device }) : undefined} control={!me.timeZone ? <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} /> : undefined} onClick={() => choose(undefined)} />
        </SettingsGroup>
      )}
      <SettingsGroup>
        {zones.length === 0 ? (
          <SettingsRow title={<span className="text-muted">{tr("noMatch")}</span>} />
        ) : (
          zones.map((zone) => (
            <SettingsRow key={zone} title={zone.replace(/_/g, " ")} control={me.timeZone === zone ? <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} /> : undefined} onClick={() => choose(zone)} />
          ))
        )}
      </SettingsGroup>
    </div>
  );
}

// ─── Currency (Payments › Currency) ───────────────────────────────────────────

/** The viewer's currency state: their own pick, the profile's, what's detected – and whether it's automatic (neither picked). */
function useCurrencyState(me: User) {
  const { manual, detected } = useSyncExternalStore(subscribeViewerCurrency, viewerCurrencySnapshot, serverViewerCurrencySnapshot);
  const picked = manual ?? me.preferredCurrency ?? null;
  return { automatic: picked === null, current: picked ?? detected, detected };
}

function CurrencyPage({ me }: { me: User }) {
  const tu = useTranslations("settings.ui.general");
  const store = useStore();
  const saved = useSaved();
  const pick = useSetViewerCurrency();
  const router = useRouter();
  const { automatic, current, detected } = useCurrencyState(me);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = CURRENCY_CODES.filter((code) => !q || code.toLowerCase().includes(q) || currencyName(code).toLowerCase().includes(q));
  const choose = (code: CurrencyCode | null) => {
    if (code === null) {
      store.updateCurrentUser({ preferredCurrency: undefined });
      clearViewerCurrency();
    } else pick(code);
    saved();
    router.push("/settings/general");
  };
  return (
    <div className="space-y-6">
      <AreaTitle title={tu("currency")} />
      <label className="relative block">
        <span className="sr-only">{tu("search")}</span>
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tu("search")} className="bg-(--surface) pl-10" />
      </label>
      {!q && (
        <SettingsGroup>
          <SettingsRow title={tu("automatic")} subtitle={tu("automaticSub", { label: currencyLabel(detected) })} control={automatic ? <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} /> : undefined} onClick={() => choose(null)} />
        </SettingsGroup>
      )}
      <SettingsGroup>
        {matches.length === 0 ? (
          <SettingsRow title={<span className="text-muted">{tu("noMatch")}</span>} />
        ) : (
          matches.map((code) => (
            <SettingsRow
              key={code}
              title={currencyLabel(code)}
              subtitle={currencyName(code)}
              control={!automatic && current === code ? <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} /> : undefined}
              onClick={() => choose(code)}
            />
          ))
        )}
      </SettingsGroup>
    </div>
  );
}

