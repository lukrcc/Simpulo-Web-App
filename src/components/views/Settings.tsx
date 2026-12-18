"use client";

import { useProfileModal } from "@/components/profile/ProfileModal";
import { hidesPhotoUntilAccepted, hostPageInSearch, hostsPublicly, profileHref } from "@/lib/privacy";
import { copyText } from "@/lib/clipboard";
import { useMyApplication } from "@/components/platform/HostApply";
import { HouseKey } from "@/components/ui/HouseKey";
import { ArrowUpRight, HousePlus, BadgeCheck, Bell, Check, ChevronLeft, HelpCircle, LifeBuoy, LayoutDashboard, CreditCard, Lock, Search, Settings2, ShieldCheck, Smartphone, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useFeatureFlag } from "@/lib/featureFlags";
import { Img } from "@/components/ui/Img";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { Input } from "@/components/ui/Input";
import { currencyLabel, useSetViewerCurrency } from "@/components/layout/CurrencyPicker";
import { IconTile, RowSelect, SettingsGroup, SettingsRow } from "@/components/settings/SettingsList";
import { Button } from "@/components/ui/ActionButton";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { DEFAULT_QUIET_HOURS, OPTIONAL_CATEGORIES, type OptionalCategory } from "@/config/notifications";
import { DEFAULT_EMAIL_CONSENT } from "@/config/email";
import { listItemStyles } from "@/components/ui/listSelection";
import { PRIVACY_DEFAULTS, photoPublic, showsOnHousePages } from "@/config/privacy";
import { CONSENT_DOCS, CONSENT_KINDS, type ConsentKind } from "@/config/consent";
import { consentsOf } from "@/lib/consent";
import { buildDataExport } from "@/lib/dataExport";
import { DEFAULT_MESSAGE_PERMISSION, MESSAGE_PERMISSIONS, messagePermissionOf } from "@/lib/messagePermission";
import { useFormat } from "@/i18n/format";
import { CURRENCY_CODES, clearViewerCurrency, currencyName, serverViewerCurrencySnapshot, subscribeViewerCurrency, viewerCurrencySnapshot, type CurrencyCode } from "@/lib/currency";
import { setInstallHintsOff, useInstallHintsOff, useIsStandalone } from "@/lib/install";
import { useIsAdmin } from "@/lib/admin/access";
import { SHOW_LANGUAGE_SETTING } from "@/i18n/config";
import { openGetHelp, openShareIdea } from "@/lib/support/feedback";
import { openContactSimpulo } from "@/lib/contactSimpulo";
import { ownerPartsAny } from "@/lib/ownerParts";
import { placesOf } from "@/lib/ownPlaces";
import { useSetViewMode, useViewMode } from "@/lib/viewMode";
import { PLACES_OWNER } from "@/lib/flags";
import { VerificationArea } from "@/components/settings/VerificationArea";
import { openToNewCrews } from "@/lib/suggestions";
import { findUser, getCurrentUser, settingsOf, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ThemeSwitch } from "@/components/settings/ThemeSwitch";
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
 * Settings like the Mac's System Settings (CLAUDE.md "Profil → Einstellungen im macOS-Stil"). From 1024px two columns in Explore's frame: the
 * sidebar (~280px: the account card "Profile & sign-in", the rows of config/settings.ts, Log out and the legal links at its foot) and the
 * chosen area beside it – no Back, no big "Settings" title; /settings opens "Profile & sign-in". Phones and tablets like iOS: /settings is the
 * list, an area its own page with "‹ Settings". Every area has its URL (/settings/<area>); old #hash links are taken over. No Save: every
 * change is saved right away ("Saved ✓").
 */
function SettingsContent({ me, path }: { me: User; path: string }) {
  const router = useRouter();
  const tu = useTranslations("settings.ui");
  const isAdmin = useIsAdmin() === true;
  const subpage = (SETTINGS_SUBPAGES as readonly string[]).includes(path) ? (path as SettingsSubpage) : null;
  const picked = (SETTINGS_SECTIONS as readonly string[]).find((s) => s === path.split("/")[0]) as SettingsSection | undefined;
  // /settings: the list on phones, "Profile & sign-in" beside it from 1024px.
  const section: SettingsSection = picked ?? "account";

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
    // From 1024px the page itself doesn't scroll (CLAUDE.md "Profil → Einstellungen im macOS-Stil"): exactly the window under the notch and
    // over the tab bar (data-settings-fixed locks html/body, tokens.css); the sidebar never moves, only the area on the right scrolls.
    <div data-settings-fixed className="settings-page mx-auto w-(--explore-w) max-w-full pb-10 pt-6 md:pt-10 lg:grid lg:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))] lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12 lg:overflow-hidden lg:pb-0">
      {/* The sidebar: on phones only on /settings (the list), from 1024px always – static. */}
      <div className={cn(picked ? "max-lg:hidden" : "", "lg:min-h-0 lg:overflow-hidden")}>
        <SettingsSidebar me={me} isAdmin={isAdmin} active={picked ? section : path ? null : "account"} />
      </div>
      {/* The area: on phones only as its own page, from 1024px always (on /settings "Profile & sign-in") – the only thing that scrolls. */}
      <div className={cn("min-w-0 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pb-10 lg:pr-2", !picked && "max-lg:hidden")}>
        <div className="max-w-[720px]">
        {/* Phones: back one level, like iOS – from a page behind an area to the area, from an area to the list. Not from 1024px (the sidebar). */}
        <Link href={subpage ? `/settings/${section}` : "/settings"} className="mb-3 inline-flex items-center gap-1 text-body text-muted transition-colors hover:text-ink lg:hidden">
          <ChevronLeft aria-hidden className="size-4" strokeWidth={2} />
          {subpage ? tu(`nav.${section}` as Parameters<typeof tu>[0]) : tu("back")}
        </Link>
        {section === "account" && <AccountArea me={me} />}
        {section === "verification" && <VerificationArea me={me} />}
        {section === "payments" && <PaymentsArea />}
        {section === "notifications" && <NotificationsArea me={me} />}
        {section === "privacy" && <PrivacyArea me={me} />}
        {section === "app" && <AppArea />}
        {section === "help" && <HelpArea me={me} />}
        {section === "general" && (subpage === "general/currency" ? <CurrencyPage me={me} /> : subpage === "general/language" && SHOW_LANGUAGE_SETTING ? <LanguagePage /> : <GeneralArea me={me} />)}
      </div>
      </div>
    </div>
  );
}

/**
 * The sidebar: the account card (photo, name, "Profile & sign-in"), the rows of config/settings.ts with their symbols (Admin only for admins,
 * Get the app not in the installed app), the chosen one on a soft fill like the Mac's. No Log out, no legal links here – they're at the foot
 * of Profile & sign-in and Help & contact.
 */
function SettingsSidebar({ me, isAdmin, active }: { me: User; isAdmin: boolean; active: SettingsSection | null }) {
  const tu = useTranslations("settings.ui");
  const standalone = useIsStandalone();
  const store = useStore();
  const hasPlaces = placesOf(store, me.id).length > 0;
  const setViewMode = useSetViewMode();
  const rows = SETTINGS_ENTRIES.filter((e) => (!e.adminOnly || isAdmin) && (!e.browserOnly || !standalone) && (!e.places || (PLACES_OWNER && (e.places === "some") === hasPlaces)));
  const row = (on: boolean) =>
    cn(
      "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-body text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus-ring)",
      on ? "settings-row-on font-semibold" : "hover:bg-ink/4",
    );
  return (
    <nav aria-label={tu("sidebarTitle")} className="flex flex-col gap-4">
      <Link href="/settings/account" aria-current={active === "account" ? "page" : undefined} className={cn(row(active === "account"), "gap-3 py-2.5")}>
        <span className="size-12 shrink-0 overflow-hidden rounded-full bg-(--fill)">{me.photos[0] && <Img src={me.photos[0]} alt="" width={48} height={48} className="size-full object-cover" />}</span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-h3 font-semibold text-ink">{me.name.split(" ")[0]}</span>
          <span className="truncate text-small font-normal text-muted">{tu("nav.account")}</span>
        </span>
      </Link>
      <ul className="flex flex-col gap-0.5">
        {rows.map((e) => {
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
    </nav>
  );
}

/** An area's big title (iOS's large title). */
function AreaTitle({ title }: { title: string; back?: unknown }) {
  return <h1 className="mb-6 text-h1 text-ink">{title}</h1>;
}

/** "aisha.k@example.com" → "ai•••@example.com": enough to recognise, not to copy. */
function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}•••@${domain}`;
}

/** ⚠ MOCK: an account that signs in by email always has one – made from the first name when the mock data has none. */
const mockEmailOf = (me: User) => `${me.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@example.com`;

// ─── Account ───────────────────────────────────────────────────────────────────

function AccountArea({ me }: { me: User }) {
  const { openProfile } = useProfileModal();
  const t = useTranslations("settings.account");
  const tu = useTranslations("settings.ui");
  const tMenu = useTranslations("nav.menu");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const [confirming, setConfirming] = useState<"one" | "all" | null>(null);
  const method = me.signInMethod ?? "email";
  const email = me.email ?? (method === "email" ? mockEmailOf(me) : undefined);
  // ⚠ MOCK: no passkeys yet – "Add" until there is one.
  const passkey = false;
  const application = useMyApplication();
  const tApply = useTranslations("platform.apply");
  return (
    <div className="space-y-7">
      <AreaTitle title={tu("nav.account")} />
      {/* Profile first – the account card promises "Profile & sign-in". */}
      <SettingsGroup>
        <SettingsRow icon={<Avatar user={me} size="sm" />} inset={60} title={tu("profileSub")} chevron onClick={() => openProfile(me.id, { edit: true })} />
        <SettingsRow title={tu("viewPublicProfile")} control={<ArrowUpRight aria-hidden className="size-4 text-muted" />} href={profileHref(me.id)} />
        {/* The profile's link (CLAUDE.md "Profil final", 1 – there's no share button beside the name any more). */}
        <SettingsRow
          title={tu("copyProfileLink")}
          onClick={() => {
            void copyText(`${window.location.origin}${profileHref(me.id)}`).then(() => showToast(tu("profileLinkCopied")));
          }}
        />
      </SettingsGroup>
      <SettingsGroup title={tu("account.groupSignIn")}>
        {/* Mock: no real account system to change it in yet. The address, partly masked; "No email added" only when the sign-in isn't email. */}
        <SettingsRow title={t("email")} value={email ? maskEmail(email) : t("noEmail")} chevron onClick={() => showToast(t("changeSoon"))} />
        <SettingsRow title={t("signIn")} value={t(`method.${method}`)} chevron onClick={() => showToast(t("comesSoon"))} />
        <SettingsRow title={t("passkey")} value={t(passkey ? "passkeyOn" : "passkeyAdd")} chevron onClick={() => showToast(t("comesSoon"))} />
      </SettingsGroup>
      {/* Your host application, while you have one: where it stands (→ /apply). */}
      {application && (
        <SettingsGroup title={tApply("accountGroup")}>
          <SettingsRow title={tApply("accountRow")} value={tApply(application.status === "yes" ? "statusYes" : application.status === "no" ? "statusNo" : application.status === "maybe" ? "statusQuestion" : "statusNew")} chevron href="/apply" />
        </SettingsGroup>
      )}
      {/* Devices: a plain list – no big button here; logging out sits at the very bottom. */}
      <SettingsGroup title={tu("account.groupDevices")}>
        <SettingsRow title={t("session")} subtitle={tu("account.thisDeviceSub")} value={tu("account.now")} />
      </SettingsGroup>
      {/* At the very bottom, plain: Log out (this device) and Log out of all devices – each asks first. Deleting the account lives in
          Privacy & safety › Your data. */}
      <SettingsGroup className="pt-2">
        <SettingsRow title={<span className="text-(--settings-danger)">{t("logOut")}</span>} onClick={() => setConfirming("one")} />
        <SettingsRow title={t("logOutAll")} subtitle={t("logOutAllSub")} onClick={() => setConfirming("all")} />
      </SettingsGroup>
      <ConfirmSheet
        open={confirming !== null}
        title={confirming === "all" ? tu("account.logOutAllConfirmTitle") : tu("account.logOutConfirmTitle")}
        description={confirming === "all" ? tu("account.logOutAllConfirmText") : tu("account.logOutConfirmText")}
        confirmLabel={confirming === "all" ? tu("account.logOutAllConfirm") : t("logOut")}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          const all = confirming === "all";
          setConfirming(null);
          store.logout();
          showToast(all ? t("loggedOutAll") : tMenu("loggedOut"));
          router.push("/");
        }}
      />
    </div>
  );
}

// ─── Payments ──────────────────────────────────────────────────────────────────

/**
 * Payments (CLAUDE.md "Profil → Einstellungen im macOS-Stil"): money lives on /money – Settings points to its accounts. Hosts earn nothing
 * ("Costs statt Money"): the payout parts only behind the feature flag `payouts`.
 */
function PaymentsArea() {
  const tNav = useTranslations("settings.ui.nav");
  const tu = useTranslations("settings.ui");
  const payouts = useFeatureFlag("payouts");
  return (
    <div className="space-y-7">
      <AreaTitle title={tNav("payments")} />
      <SettingsGroup>
        <SettingsRow icon={<IconTile><CreditCard aria-hidden /></IconTile>} title={tu("paymentMethods")} chevron href="/money#accounts" />
        <SettingsRow title={tu("paymentHistory")} chevron href="/money#history" />
        {payouts && <SettingsRow title={tu("payouts")} chevron href="/money#accounts" />}
      </SettingsGroup>
    </div>
  );
}

// ─── Notifications ─────────────────────────────────────────────────────────────


/**
 * Notifications (CLAUDE.md "Settings"): "Requests & bookings" on top – always on, and why; then each group with its channels as three
 * switches (Email · Push · In-app; a channel a group doesn't have isn't offered); House tips' in-app is the arc's cards in the House chat
 * (the same as "Mute Simpulo tips"); quiet hours at the end.
 */
function NotificationsArea({ me }: { me: User }) {
  const t = useTranslations("settings.notifications");
  const tNav = useTranslations("settings.ui.nav");
  const store = useStore();
  const saved = useSaved();
  const settings = settingsOf(me);
  const prefs = settings.notifications;
  const quiet = settings.quietHours ?? DEFAULT_QUIET_HOURS;
  const email = { ...DEFAULT_EMAIL_CONSENT, ...settings.emailConsent };
  const valueOf = (group: OptionalCategory, channel: "email" | "push" | "inApp") => (group === "arc" && channel === "inApp" ? !settings.arcMuted : prefs[group][channel]);
  function toggle(group: OptionalCategory, channel: "email" | "push" | "inApp", on: boolean) {
    if (group === "arc" && channel === "inApp") store.setArcMuted(!on);
    else store.setNotification(group, channel, on);
    saved();
  }
  return (
    <div className="space-y-7">
      <AreaTitle title={tNav("notifications")} />
      <SettingsGroup>
        <SettingsRow title={t("lockedTitle")} subtitle={t("lockedText")} control={<Lock aria-label={t("lockedTitle")} className="size-4 shrink-0 text-muted" />} />
      </SettingsGroup>
      <SettingsGroup>
        {OPTIONAL_CATEGORIES.map((group) => (
          <div key={group.key} data-notify-group={group.key} className="px-4 py-3.5">
            <p className="text-body text-ink">{t(`rows.${group.key}`)}</p>
            <p className="mt-0.5 text-small text-muted">{t(`notes.${group.key}`)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["email", "push", "inApp"] as const).map((channel) =>
                group[channel] ? (
                  <button
                    key={channel}
                    type="button"
                    aria-pressed={valueOf(group.key, channel)}
                    onClick={() => toggle(group.key, channel, !valueOf(group.key, channel))}
                    className={listItemStyles(valueOf(group.key, channel), "inline-flex min-h-9 items-center gap-1.5 px-4 text-small")}
                  >
                    {valueOf(group.key, channel) && <Check aria-hidden className="size-3.5" />}
                    {t(`channels.${channel}`)}
                  </button>
                ) : (
                  <span key={channel} className="inline-flex min-h-9 items-center px-4 text-small text-muted/70">
                    {t(`channels.${channel}`)} · {t("channels.none")}
                  </span>
                ),
              )}
            </div>
          </div>
        ))}
      </SettingsGroup>
      {/* Email as its own channel (CLAUDE.md "E-Mail als eigener Kanal"): transactional always, lifecycle on by default, news only after an opt-in. */}
      <SettingsGroup title={t("emailTitle")} footer={t("emailFooter")}>
        <SettingsRow title={t("emailAlways")} subtitle={t("emailAlwaysText")} control={<Lock aria-label={t("emailAlways")} className="size-4 shrink-0 text-muted" />} />
        <SettingsRow
          title={t("emailLifecycle")}
          subtitle={t("emailLifecycleText")}
          control={<Switch label={t("emailLifecycle")} on={email.lifecycle} onChange={(on) => { store.setEmailConsent({ lifecycle: on }); saved(); }} />}
        />
        <SettingsRow
          title={t("emailNews")}
          subtitle={t("emailNewsText")}
          control={<Switch label={t("emailNews")} on={email.news} onChange={(on) => { store.setEmailConsent({ news: on }); saved(); }} />}
        />
        <SettingsRow
          title={t("emailPeople")}
          subtitle={t("emailPeopleText")}
          control={<Switch label={t("emailPeople")} on={email.people !== false} onChange={(on) => { store.setEmailConsent({ people: on }); saved(); }} />}
        />
      </SettingsGroup>
      {/* Your plans (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"): a switch per kind, each on by default. */}
      <SettingsGroup title={t("plansTitle")} footer={t("plansText")}>
        {(["groups", "houses", "weekly"] as const).map((k) => (
          <SettingsRow key={k} title={t(`plans.${k}`)} control={<Switch label={t(`plans.${k}`)} on={settings.intentAlerts?.[k] !== false} onChange={(on) => (store.setIntentAlerts({ [k]: on }), saved())} />} />
        ))}
      </SettingsGroup>
      <SettingsGroup title={t("quietTitle")} footer={t("quietText")}>
        <SettingsRow title={t("quiet")} control={<Switch on={quiet.on} label={t("quiet")} onChange={(on) => (store.setQuietHours({ ...quiet, on }), saved())} />} />
        {quiet.on && (
          <div className="flex flex-wrap items-center gap-4 px-4 py-3">
            <label className="flex items-center gap-2 text-small text-muted">
              {t("quietFrom")}
              <Input type="time" value={quiet.from} onChange={(e) => (store.setQuietHours({ ...quiet, from: e.target.value || quiet.from }), saved())} className="h-10 w-32" />
            </label>
            <label className="flex items-center gap-2 text-small text-muted">
              {t("quietTo")}
              <Input type="time" value={quiet.to} onChange={(e) => (store.setQuietHours({ ...quiet, to: e.target.value || quiet.to }), saved())} className="h-10 w-32" />
            </label>
          </div>
        )}
      </SettingsGroup>
    </div>
  );
}

// ─── Privacy & safety ──────────────────────────────────────────────────────────

/**
 * Agreements (config/consent.ts): what you agreed to, which version, when – the latest of each, linked to its text; earlier versions
 * underneath as the history. Nothing to change here: a new version asks by itself.
 */
function AgreementsGroup({ me }: { me: User }) {
  const t = useTranslations("consent.settings");
  const format = useFormatter();
  // With the year – an agreement is a record.
  const day = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });
  const all = consentsOf(me);
  const latest = CONSENT_KINDS.map((kind) => ({ kind, record: all.find((c) => c.kind === kind) }));
  const earlier = all.filter((c) => latest.every((l) => l.record !== c));
  const href = (kind: ConsentKind) => (kind === "age" ? undefined : CONSENT_DOCS[kind].href);
  return (
    <>
      <SettingsGroup title={t("title")}>
        {latest
          // The hosts' guidelines only for someone who agreed to them (hosts).
          .filter((l) => l.kind !== "hostCode" || l.record)
          .map(({ kind, record }) => (
            <SettingsRow
              key={kind}
              title={t(kind)}
              value={!record ? t("never") : record.version ? t("agreed", { version: record.version, date: day(record.at) }) : t("confirmed", { date: day(record.at) })}
              href={href(kind)}
              chevron={Boolean(href(kind))}
            />
          ))}
      </SettingsGroup>
      {earlier.length > 0 && (
        <SettingsGroup title={t("history")}>
          {earlier.map((c) => (
            <SettingsRow key={`${c.kind}-${c.at}`} title={t("historyRow", { doc: t(c.kind), version: c.version ?? "–", date: day(c.at) })} />
          ))}
        </SettingsGroup>
      )}
    </>
  );
}

function PrivacyArea({ me }: { me: User }) {
  const t = useTranslations("settings.privacy");
  const tu = useTranslations("settings.ui");
  const tNotices = useTranslations("notices");
  const store = useStore();
  const showToast = useToast();
  const saved = useSaved();
  const blocked = settingsOf(me).blockedUserIds.map((id) => findUser(store, id)).filter((u): u is User => Boolean(u));
  const privacy = {
    showOnHousePages: showsOnHousePages(me),
    showAge: me.privacy?.showAge ?? PRIVACY_DEFAULTS.showAge,
    hidePhotoUntilAccepted: hidesPhotoUntilAccepted(me),
    photoSignedInOnly: !photoPublic(me),
    hostPageInSearch: hostPageInSearch(me),
    nearby: Boolean(me.privacy?.nearby),
    showPeople: Boolean(me.privacy?.showPeople),
    // "Show my plans to others" (CLAUDE.md "Intent im Profil + Sichtbarkeit"): unset = on.
    showPlans: me.privacy?.showPlans !== false,
  };
  // The host page switch only for people who host publicly (lib/privacy.ts).
  const hosts = hostsPublicly(store, me.id);
  function setPrivacy(patch: Partial<typeof privacy>) {
    store.updateCurrentUser({ privacy: { ...me.privacy, ...privacy, ...patch } });
    saved();
  }

  function setOwn(patch: Partial<NonNullable<User["privacy"]>>) {
    store.updateCurrentUser({ privacy: { ...me.privacy, ...patch } });
    saved();
  }

  const f = useFormat();
  const paused = Boolean(me.privacy?.paused);
  const [pausing, setPausing] = useState(false);
  function setPaused(on: boolean) {
    store.updateCurrentUser({ privacy: { ...me.privacy, paused: on, pausedAt: on ? new Date().toISOString() : undefined } });
    showToast(on ? tu("data.paused") : tu("data.resumed"));
  }

  // Download your data: asked for → "Ready in a few minutes" (the backend emails a link later) → ready (in the mock at once) → the ZIP.
  const [exportState, setExportState] = useState<"idle" | "preparing" | "ready">("idle");
  function requestExport() {
    setExportState("preparing");
    window.setTimeout(() => setExportState("ready"), 900);
  }
  function downloadData() {
    const now = new Date();
    const file = buildDataExport(store, me, now);
    const url = URL.createObjectURL(new Blob([file], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `simpulo-data-${now.toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t("downloaded"));
  }
  const messages = messagePermissionOf(me);

  return (
    <div className="space-y-7">
      <AreaTitle title={tu("nav.privacy")} />
      {/* What others see – in plain words, from the switches below. */}
      <SettingsGroup title={tu("privacy.seeTitle")}>
        <SettingsRow
          title={tu("privacy.seeStrangers")}
          subtitle={paused ? tu("privacy.seePaused") : privacy.showOnHousePages ? (privacy.showAge ? tu("privacy.seeStrangersOnAge") : tu("privacy.seeStrangersOn")) : tu("privacy.seeStrangersOff")}
        />
        <SettingsRow title={tu("privacy.seeCrew")} subtitle={tu("privacy.seeCrewText")} />
        <SettingsRow title={tu("privacy.seeHosts")} subtitle={privacy.hidePhotoUntilAccepted ? tu("privacy.seeHostsHidden") : tu("privacy.seeHostsText")} />
      </SettingsGroup>
      <SettingsGroup title={t("visibilityTitle")}>
        <SettingsRow title={t("showOnHousePages")} subtitle={t("showOnHousePagesText")} control={<Switch on={privacy.showOnHousePages} label={t("showOnHousePages")} onChange={(on) => setPrivacy({ showOnHousePages: on })} />} />
        <SettingsRow title={t("showAge")} subtitle={t("showAgeText")} control={<Switch on={privacy.showAge} label={t("showAge")} onChange={(on) => setPrivacy({ showAge: on })} />} />
        {/* The House mosaic (CLAUDE.md "House-Titelbilder als Mosaik der Crew"): logged out, search engines and share images see initials. */}
        <SettingsRow title={t("photoSignedIn")} subtitle={t("photoSignedInText")} control={<Switch on={privacy.photoSignedInOnly} label={t("photoSignedIn")} onChange={(on) => setPrivacy({ photoSignedInOnly: on })} />} />
        <SettingsRow title={t("hidePhoto")} subtitle={t("hidePhotoText")} control={<Switch on={privacy.hidePhotoUntilAccepted} label={t("hidePhoto")} onChange={(on) => setPrivacy({ hidePhotoUntilAccepted: on })} />} />
        {/* Your next plan ("Next: Bali · March") and "People going your way" (CLAUDE.md "Intent im Profil + Sichtbarkeit"). */}
        <SettingsRow title={t("showPlans")} subtitle={t("showPlansText")} control={<Switch on={privacy.showPlans} label={t("showPlans")} onChange={(on) => setPrivacy({ showPlans: on })} />} />
        {/* Your lists of people on your profile (CLAUDE.md "Profil als Netzwerk-Seite"): private by default. */}
        <SettingsRow title={t("showPeople")} subtitle={t("showPeopleText")} control={<Switch on={privacy.showPeople} label={t("showPeople")} onChange={(on) => setPrivacy({ showPeople: on })} />} />
        {hosts && <SettingsRow title={t("hostPage")} subtitle={t("hostPageText")} control={<Switch on={privacy.hostPageInSearch} label={t("hostPage")} onChange={(on) => setPrivacy({ hostPageInSearch: on })} />} />}
        {/* Who sees what (CLAUDE.md "Sichtbarkeit aller Profil-Angaben", lib/privacy.ts canSee): where you are, on others' profiles, socials. */}
        <SettingsRow
          title={t("showWhere")}
          subtitle={t("showWhereText")}
          control={<RowSelect label={t("showWhere")} value={me.privacy?.showWhere ?? "country"} onChange={(v) => setOwn({ showWhere: v === "country" ? undefined : (v as "city" | "hidden") })} options={(["city", "country", "hidden"] as const).map((value) => ({ value, label: t(`showWhereOptions.${value}`) }))} />}
        />
        <SettingsRow title={t("onProfilesLived")} subtitle={t("onProfilesLivedText")} control={<Switch on={me.privacy?.onProfilesLived ?? false} label={t("onProfilesLived")} onChange={(on) => setOwn({ onProfilesLived: on })} />} />
        <SettingsRow title={t("onProfilesFriends")} subtitle={t("onProfilesFriendsText")} control={<Switch on={me.privacy?.onProfilesFriends ?? me.privacy?.showOnProfiles ?? true} label={t("onProfilesFriends")} onChange={(on) => setOwn({ onProfilesFriends: on })} />} />
        {hosts && <SettingsRow title={t("socialsPublic")} subtitle={t("socialsPublicText")} control={<Switch on={Boolean(me.privacy?.socialsPublic)} label={t("socialsPublic")} onChange={(on) => setOwn({ socialsPublic: on })} />} />}
        {/* Nearby (lib/nearby.ts): consent, off by default – only Your people, only when they turned it on too. */}
        <SettingsRow title={t("nearby")} subtitle={t("nearbyText")} control={<Switch on={privacy.nearby} label={t("nearby")} onChange={(on) => setPrivacy({ nearby: on })} />} />
        {/* "Open to new crews" (CLAUDE.md "Your people: vier Kreise"): suggested through your people (default on) and to the same plans (default off). */}
        <SettingsRow title={t("openThrough")} subtitle={t("openThroughText")} control={<Switch on={openToNewCrews(me).through} label={t("openThrough")} onChange={(on) => setOwn({ openToNewCrews: { ...openToNewCrews(me), through: on } })} />} />
        <SettingsRow title={t("openPlans")} subtitle={t("openPlansText")} control={<Switch on={openToNewCrews(me).plans} label={t("openPlans")} onChange={(on) => setOwn({ openToNewCrews: { ...openToNewCrews(me), plans: on } })} />} />
      </SettingsGroup>
      {/* Who can start a direct chat with you (lib/messagePermission.ts) – every chat belongs to a House. */}
      <SettingsGroup footer={tu(`privacy.messagesNote.${messages}`)}>
        <SettingsRow
          title={tu("privacy.messages")}
          control={
            <RowSelect
              label={tu("privacy.messages")}
              value={messages}
              onChange={(v) => {
                store.updateCurrentUser({ privacy: { ...me.privacy, messages: v === DEFAULT_MESSAGE_PERMISSION ? undefined : v } });
                saved();
              }}
              options={MESSAGE_PERMISSIONS.map((value) => ({ value, label: tu(`privacy.messagesOptions.${value}`) }))}
            />
          }
        />
      </SettingsGroup>
      <SettingsGroup title={t("blockedTitle")} footer={t("description")}>
        {blocked.length === 0 ? (
          <SettingsRow title={<span className="text-muted">{tu("privacy.nobody")}</span>} />
        ) : (
          blocked.map((user) => (
            <SettingsRow
              key={user.id}
              icon={<Avatar user={user} size="mini" />}
              title={user.name}
              control={
                <Button
                  variant="tertiary"
                  size="sm"
                  className="-mr-3"
                  onClick={() => {
                    store.unblockUser(user.id);
                    showToast(t("unblocked", { name: user.name }));
                  }}
                >
                  {t("unblock")}
                </Button>
              }
            />
          ))
        )}
      </SettingsGroup>
      <AgreementsGroup me={me} />
      {/* Simpulo's decisions about you, with the reasons and "Appeal" (CLAUDE.md "Plattform-Pflichten"). */}
      <SettingsGroup>
        <SettingsRow title={tNotices("title")} chevron href="/notices" />
      </SettingsGroup>
      {/* Your data, at the end and plainly named: the download, a pause (hidden, nothing deleted, back any time) and – in red – deleting,
          on its own page that explains it first. */}
      <SettingsGroup title={tu("data.title")}>
        <SettingsRow
          title={tu("data.download")}
          subtitle={exportState === "preparing" ? tu("data.preparing") : exportState === "ready" ? tu("data.ready") : tu("data.downloadSub")}
          control={
            exportState === "ready" ? (
              <Button size="sm" variant="secondary" className="-mr-1" onClick={downloadData}>
                {tu("data.downloadButton")}
              </Button>
            ) : (
              <Button size="sm" variant="tertiary" className="-mr-3" disabled={exportState === "preparing"} onClick={requestExport}>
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
              <Button size="sm" variant="secondary" className="-mr-1" onClick={() => setPaused(false)}>
                {tu("data.resume")}
              </Button>
            ) : (
              <Button size="sm" variant="tertiary" className="-mr-3" onClick={() => setPausing(true)}>
                {tu("data.pauseButton")}
              </Button>
            )
          }
        />
        <SettingsRow title={tu("data.delete")} subtitle={tu("data.deleteSub")} danger chevron href="/settings/delete-account" />
      </SettingsGroup>
      <ConfirmSheet
        open={pausing}
        title={tu("data.pauseConfirmTitle")}
        description={tu("data.pauseConfirmText")}
        confirmLabel={tu("data.pauseConfirm")}
        onClose={() => setPausing(false)}
        onConfirm={() => {
          setPausing(false);
          setPaused(true);
        }}
      />
    </div>
  );
}

// ─── General ───────────────────────────────────────────────────────────────────

/** The viewer's currency state: their own pick, the profile's, what's detected – and whether it's automatic (neither picked). */
function useCurrencyState(me: User) {
  const { manual, detected } = useSyncExternalStore(subscribeViewerCurrency, viewerCurrencySnapshot, serverViewerCurrencySnapshot);
  const picked = manual ?? me.preferredCurrency ?? null;
  return { automatic: picked === null, current: picked ?? detected, detected };
}

function GeneralArea({ me }: { me: User }) {
  const tu = useTranslations("settings.ui");
  const { automatic, current } = useCurrencyState(me);
  return (
    <div className="space-y-7">
      <AreaTitle title={tu("nav.general")} />
      {/* Appearance: Light · Dark · System, the same choice as the bar's ☾/☀ (lib/theme). */}
      <SettingsGroup>
        <SettingsRow title={tu("nav.appearance")} control={<ThemeSwitch />} />
      </SettingsGroup>
      {/* Language: English only for now (the account field is ready, i18n/config.ts). */}
      <SettingsGroup footer={tu("general.languageSoon")}>
        <SettingsRow title={tu("nav.language")} value={tu("general.english")} />
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow title={tu("general.currency")} value={automatic ? tu("general.automaticValue", { label: currencyLabel(current) }) : currencyLabel(current)} chevron href="/settings/general/currency" />
        {/* Hidden until a second language exists (i18n/config.ts SHOW_LANGUAGE_SETTING); the account field is ready. */}
        {SHOW_LANGUAGE_SETTING && <SettingsRow title={tu("general.language")} value={tu("general.english")} chevron href="/settings/general/language" />}
      </SettingsGroup>
    </div>
  );
}

/**
 * About (Settings, CLAUDE.md "Öffentliche House-Seite im Karten-Stil" › Footer): signed in, no page has a footer – Get help, Share an idea,
 * Report content and the legal pages (Impressum, Privacy, Terms, Cookies, Cancellation, Community guidelines) are here and in the profile's "···".
 */
function HelpArea({ me }: { me: User }) {
  const tu = useTranslations("settings.ui");
  const tFooter = useTranslations("footer");
  const store = useStore();
  // "Contact Simpulo" (CLAUDE.md "Admin-Postfach"): the role from the view – owner (only behind its switch), host, else crew.
  const viewMode = useViewMode();
  const contactRole = viewMode === "owner" && ownerPartsAny(placesOf(store, me.id)) ? "owner" : store.stays.some((s) => s.hostId === me.id && !s.isExample) ? "host" : "crew";
  return (
    <div className="space-y-7">
      <AreaTitle title={tu("nav.helpContact")} />
      <SettingsGroup>
        <SettingsRow icon={<IconTile><HelpCircle aria-hidden strokeWidth={1.75} /></IconTile>} title={tu("nav.help")} chevron href="/help" />
        <SettingsRow icon={<IconTile><LifeBuoy aria-hidden strokeWidth={1.75} /></IconTile>} title={tu("contactSimpulo")} chevron onClick={() => openContactSimpulo({ role: contactRole })} />
      </SettingsGroup>
      {/* Support in two ways – "Get help" (question, something's broken, safety) and "Share an idea" → Admin › Support. */}
      <SettingsGroup>
        <SettingsRow title={tu("general.help")} chevron onClick={openGetHelp} />
        <SettingsRow title={tu("general.idea")} chevron onClick={openShareIdea} />
        <SettingsRow title={tFooter("links.reportContent")} chevron href="/report-content" />
      </SettingsGroup>
      {/* Legal: Impressum, Privacy, Terms, Cookies, Cancellation, Community guidelines – reachable from every page without a footer (Messages, Admin) via the avatar menu › Settings. */}
      {/* At the very foot, small: Impressum · Privacy · Terms (signed in there's no footer). */}
      <p className="flex flex-wrap items-center gap-x-1.5 px-1 text-small text-muted">
        <Link href="/impressum" className="rounded underline-offset-4 hover:text-ink hover:underline">{tFooter("links.impressum")}</Link>
        <span aria-hidden>·</span>
        <Link href="/privacy" className="rounded underline-offset-4 hover:text-ink hover:underline">{tFooter("links.privacy")}</Link>
        <span aria-hidden>·</span>
        <Link href="/terms" className="rounded underline-offset-4 hover:text-ink hover:underline">{tFooter("links.terms")}</Link>
      </p>
    </div>
  );
}

/** The currency, with a search: Automatic first, then every currency; the chosen one checked. A pick saves and goes back. */
/** Get the app (not in the installed app): the install page and the install hint after paying, joining a crew or opening the group chat –
 *  at most once a week, off here (lib/install.ts). */
function AppArea() {
  const tu = useTranslations("settings.ui");
  const saved = useSaved();
  const hintsOff = useInstallHintsOff();
  return (
    <div className="space-y-7">
      <AreaTitle title={tu("nav.getApp")} />
      <SettingsGroup>
        <SettingsRow title={tu("general.getApp")} chevron href="/app" />
        <SettingsRow
          title={tu("general.installHints")}
          subtitle={tu("general.installHintsText")}
          control={
            <Switch
              on={!hintsOff}
              label={tu("general.installHints")}
              onChange={(on) => {
                setInstallHintsOff(!on);
                saved();
              }}
            />
          }
        />
      </SettingsGroup>
    </div>
  );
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

/** English only, for now. */
function LanguagePage() {
  const tu = useTranslations("settings.ui.general");
  return (
    <div className="space-y-6">
      <AreaTitle title={tu("language")} />
      <SettingsGroup footer={tu("languageSoon")}>
        <SettingsRow title={tu("english")} control={<Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} />} />
      </SettingsGroup>
    </div>
  );
}

// ─── Delete account ────────────────────────────────────────────────────────────
