"use client";

// Admin › Marketing › E-Mail (CLAUDE.md "E-Mail als eigener Kanal"): the numbers (the waitlist – total, confirmed, by place and lifestyle –,
// news subscribers, unsubscribes), the templates with their status, trigger, sends in the period and open/click rates (mock values until the
// provider reports them), a preview per template, and the one-time launch email (only in the launch phase, with a confirmation).
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { DEFAULT_EMAIL_CONSENT, EMAIL_FROM_NAME, EMAIL_TEMPLATES, MOCK_DAILY_SENDS, MOCK_RATES, MOCK_RETURN_RATES, RETURN_WINDOW_DAYS, WINBACK_IDS, templateOf, type EmailTemplateId } from "@/config/email";
import { LIFESTYLES } from "@/config/house-model";
import { useAdminActions } from "@/lib/admin/actions";
import { periodRanges } from "@/lib/admin/metrics";
import { useAdminPeriod } from "@/lib/admin/period";
import { useAdminData } from "@/lib/admin/store";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { useOutbox } from "@/lib/email/outbox";
import { day, num, share } from "@/lib/i18n/adminFormat";
import { tEn } from "@/lib/i18n/translate";
import { currentPhase, launchPhasesOf } from "@/lib/launchCockpit";
import { settingsOf, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { TemplateEmail } from "@/emails/TemplateEmail";
import { Switch } from "@/components/ui/Switch";
import { AdminButton } from "./AdminButton";
import { InfoTip } from "./AdminNumbers";
import { AdminSection } from "./AdminShell";

const DAY = 86_400_000;
/** Example values for every placeholder of the templates (the list and the preview). */
const SAMPLE = { house: "Fitness House Canggu", place: "Canggu", host: "Lukas", lifestyle: "Active", month: "March", count: "2", names: "Ana and Tom", days: "9" };

/** The page's email numbers – the card (Marketing › Übersicht) and the view read the same. */
export function useEmailStats() {
  const data = useAdminData();
  const { users, events } = useStore();
  const outbox = useOutbox();
  const inputs = useAdminInputs();
  const [period] = useAdminPeriod();
  return useMemo(() => {
    const range = periodRanges(inputs.today, period).current;
    const inRange = (at: string) => at.slice(0, 10) >= range.from && at.slice(0, 10) <= range.to;
    const days = Math.max(1, Math.round((Date.parse(range.to) - Date.parse(range.from)) / DAY) + 1);
    const waitlist = data.waitlist;
    const confirmed = waitlist.filter((e) => e.confirmedAt !== null && !e.unsubscribedAt);
    const consentOf = (u: (typeof users)[number]) => ({ ...DEFAULT_EMAIL_CONSENT, ...settingsOf(u).emailConsent });
    const subscribers = users.filter((u) => !u.deletedAt && consentOf(u).news).length + confirmed.length;
    const unsubscribed = waitlist.filter((e) => e.unsubscribedAt).length + users.filter((u) => !consentOf(u).lifecycle || (settingsOf(u).emailConsent?.newsAt && !consentOf(u).news)).length;
    const count = <K extends string>(keys: K[]) => keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<K, number>());
    const byPlace = [...count(waitlist.map((e) => (e.where?.trim() || "") as string))].toSorted((a, b) => b[1] - a[1]).slice(0, 6);
    const byLifestyle = [...count(waitlist.map((e) => e.lifestyle ?? ""))].toSorted((a, b) => b[1] - a[1]);
    const templates = EMAIL_TEMPLATES.map((t) => {
      const real = outbox.filter((m) => m.templateId === t.id && inRange(m.at)).length;
      const sent = real + (USES_MOCK_DATA ? Math.round(MOCK_DAILY_SENDS[t.id] * days) : 0);
      return { id: t.id as EmailTemplateId, kind: t.kind, sent, active: data.emailTemplates?.[t.id] ?? true, ...MOCK_RATES[t.id] };
    });
    // Rückholen: per win-back template the recipients, the opens, who came back (a request or a new House within RETURN_WINDOW_DAYS of the email).
    const winback = WINBACK_IDS.map((id) => {
      const mails = outbox.filter((m) => m.templateId === id && inRange(m.at));
      const back = mails.filter((m) => events.some((e) => e.userId === m.to && (e.name === "request_sent" || e.name === "house_published") && e.at > m.at && Date.parse(e.at) - Date.parse(m.at) <= RETURN_WINDOW_DAYS * DAY)).length;
      const mock = USES_MOCK_DATA ? Math.round(MOCK_DAILY_SENDS[id] * days) : 0;
      const recipients = mails.length + mock;
      const opened = mails.filter((m) => m.opened).length + Math.round(mock * MOCK_RATES[id].open);
      const returned = back + Math.round(mock * (MOCK_RETURN_RATES[id] ?? 0));
      return { id, recipients, opened, returned, rate: recipients ? returned / recipients : null };
    });
    const sentAll = templates.reduce((n, t) => n + t.sent, 0);
    const openRate = sentAll ? templates.reduce((n, t) => n + t.sent * t.open, 0) / sentAll : null;
    return { winback, total: waitlist.length, confirmed: confirmed.length, confirmedEntries: confirmed, subscribers, unsubscribed, byPlace, byLifestyle, templates, openRate };
  }, [data, users, events, outbox, inputs.today, period]);
}

export function MarketingEmail() {
  const t = useTranslations("admin.marketing.email");
  const tModel = useTranslations("house.model");
  const stats = useEmailStats();
  const data = useAdminData();
  const inputs = useAdminInputs();
  const actions = useAdminActions();
  const [preview, setPreview] = useState<EmailTemplateId>("welcome");
  const [confirming, setConfirming] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);
  const launchPhase = currentPhase(launchPhasesOf(data), inputs.today).id === "launch";
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const figure = (label: string, value: string, info?: string) => (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-small text-muted">
        {label}
        {info && <InfoTip text={info} />}
      </p>
      <p className="text-h2 tabular-nums text-ink">{value}</p>
    </div>
  );

  return (
    <div className="space-y-(--adm-section)">
      <AdminSection title={t("numbers")}>
        <div className="grid grid-cols-2 gap-(--adm-grid-gap) md:grid-cols-4">
          {figure(`${t("waitlist")} · ${t("waitlistTotal")}`, num(stats.total))}
          {figure(t("confirmed"), num(stats.confirmed))}
          {figure(t("subscribers"), num(stats.subscribers), t("subscribersInfo"))}
          {figure(t("unsubscribed"), num(stats.unsubscribed), t("unsubscribedInfo"))}
        </div>
        <div className="mt-(--adm-inner) grid gap-(--adm-grid-gap) md:grid-cols-2">
          <Bars title={t("byPlace")} rows={stats.byPlace.map(([k, n]) => ({ label: k || t("anywhere"), n }))} total={stats.total} />
          <Bars title={t("byLifestyle")} rows={stats.byLifestyle.map(([k, n]) => ({ label: k && (LIFESTYLES as readonly string[]).includes(k) ? tModel(`lifestyles.${k as (typeof LIFESTYLES)[number]}.name`) : t("anyStyle"), n }))} total={stats.total} />
        </div>
      </AdminSection>

      <AdminSection title={t("templates")} aside={<span className="flex items-center gap-1 text-small text-muted">{t("head.open")} · {t("head.click")}<InfoTip text={t("ratesInfo")} /></span>}>
        <div className="grid gap-(--adm-grid-gap) lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-small">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">{t("head.template")}</th>
                  <th className="py-2 pr-3 font-medium">{t("head.trigger")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("head.sent")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("head.open")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("head.click")}</th>
                  <th className="py-2 font-medium">{t("head.status")}</th>
                </tr>
              </thead>
              <tbody>
                {stats.templates.map((row) => (
                  <tr key={row.id} onClick={() => setPreview(row.id)} className={cn("cursor-pointer border-t border-ink/6 hover:bg-ink/3", preview === row.id && "bg-(--adm-row-on)")} data-focus-key={row.id}>
                    <td className="py-2 pr-3">
                      <span className="block font-semibold text-ink">{tEn(`emailTemplates.${row.id}.subject`, SAMPLE)}</span>
                      <span className="block text-muted">{t(`kinds.${row.kind}`)}</span>
                    </td>
                    <td className="py-2 pr-3 text-muted">{t(`triggers.${row.id}`)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{num(row.sent)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{share(row.open)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{share(row.click)}</td>
                    <td className="py-2" onClick={(e) => e.stopPropagation()}>
                      <span className="flex items-center gap-2">
                        <Switch label={t("head.status")} on={row.active} onChange={(on) => actions.setEmailTemplate(row.id, tEn(`emailTemplates.${row.id}.subject`, SAMPLE), on)} />
                        <span className="text-muted">{row.active ? t("active") : t("off")}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="min-w-0 space-y-2">
            <p className="text-small text-muted">
              {t("preview")} · {t("previewFrom", { from: EMAIL_FROM_NAME })} · {templateOf(preview).kind === "transactional" ? t("noUnsubscribe") : t("unsubscribeNote")}
            </p>
            {/* The email as it goes out (src/emails) – its own light surface, like a mail client. */}
            <div className="max-h-[560px] overflow-auto rounded-2xl">
              <TemplateEmail id={preview} values={SAMPLE} origin={origin} />
            </div>
          </div>
        </div>
      </AdminSection>

      <AdminSection title={t("winback")} aside={<InfoTip text={t("winbackInfo")} />}>
        <div className="grid gap-(--adm-grid-gap) lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <table className="w-full text-left text-small">
            <thead className="text-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">{t("winbackHead.template")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("winbackHead.recipients")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("winbackHead.opened")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("winbackHead.returned")}</th>
                <th className="py-2 text-right font-medium">{t("winbackHead.rate")}</th>
              </tr>
            </thead>
            <tbody>
              {stats.winback.map((row) => (
                <tr key={row.id} onClick={() => setPreview(row.id)} className={cn("cursor-pointer border-t border-ink/6 hover:bg-ink/3", preview === row.id && "bg-(--adm-row-on)")}>
                  <td className="py-2 pr-3">
                    <span className="block font-semibold text-ink">{t(`groups.${row.id}`)}</span>
                    <span className="block text-muted">{t(`triggers.${row.id}`)}</span>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{num(row.recipients)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{num(row.opened)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{num(row.returned)}</td>
                  <td className="py-2 text-right tabular-nums">{share(row.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Bars title={t("winbackBars")} rows={stats.winback.map((row) => ({ label: t(`groups.${row.id}`), n: row.returned }))} total={Math.max(1, ...stats.winback.map((row) => row.returned))} />
        </div>
      </AdminSection>

      <AdminSection title={t("launchTitle")}>
        <p className="text-body text-muted">{t("launchText")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {data.launchMailSentAt ? (
            <p className="text-body text-ink">{t("launchSent", { date: day(data.launchMailSentAt) })}</p>
          ) : !launchPhase ? (
            <>
              <AdminButton variant="primary" disabled>
                {t("launchSend")}
              </AdminButton>
              <span className="text-small text-muted">{t("launchOnly")}</span>
            </>
          ) : confirming ? (
            <>
              <span className="text-body text-ink">{t("launchConfirm", { count: num(stats.confirmed) })}</span>
              <AdminButton onClick={() => setConfirming(false)}>{t("cancel")}</AdminButton>
              <AdminButton
                variant="primary"
                onClick={() => {
                  setSentCount(actions.sendLaunchMail(stats.confirmedEntries.map((e) => ({ email: e.email, token: e.token }))));
                  setConfirming(false);
                }}
              >
                {t("launchSend")}
              </AdminButton>
            </>
          ) : (
            <AdminButton variant="primary" onClick={() => setConfirming(true)}>
              {t("launchSend")}
            </AdminButton>
          )}
          {sentCount !== null && <span className="text-small text-muted">{t("launchDone", { count: num(sentCount) })}</span>}
        </div>
      </AdminSection>
    </div>
  );
}

function Bars({ title, rows, total }: { title: string; rows: { label: string; n: number }[]; total: number }) {
  return (
    <div className="space-y-2">
      <p className="text-small font-semibold text-ink">{title}</p>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.label} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-small">
            <span className="truncate text-ink">{row.label}</span>
            <span className="h-2 rounded-full bg-(--adm-chart-track)">
              <span className="block h-2 rounded-full bg-(--adm-chart-primary)" style={{ width: `${total ? (row.n / total) * 100 : 0}%` }} />
            </span>
            <span className="tabular-nums text-muted">{num(row.n)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
