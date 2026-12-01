"use client";

// Admin › Analyse › Hosts (CLAUDE.md "Analyse › Hosts"): Crew-House-Host und Hosted-House-Host gegenübergestellt – sieben Karten:
// Profil (2, nebeneinander) · Kennzahlen Annahme | Echt | Status (2) · Warum Simpulo statt eigener Webseite (volle Breite, mit der These und
// Gründen aus Gesprächen) · Wo wir sie finden (Pools mit Rang und echten neuen Hosts) · Zwei Motoren. Nur Balken in der Seitenfarbe, keine ⓘ;
// folgt dem Zeitraum (die zwölf Monate bis zu seinem Ende). Profiltexte, Annahmen, Ränge und Gründe im Admin bearbeitbar. Zahlen:
// lib/admin/hostTypes.ts.
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { HOST_KINDS, HOST_METRICS, KIND_LABELS, POOL_LABELS, POOLS, PROFILE_LABELS, PROFILE_ROWS, WEBSITE_ROWS, WEBSITE_THESIS, type HostKind, type HostPool, type ProfileRow } from "@/config/admin/hostTypes";
import { useAdminActions } from "@/lib/admin/actions";
import { assumedOf, hostTypeStats, profilesOf, rankOf, type HostMetric, type MetricStatus } from "@/lib/admin/hostTypes";
import { outcomesOf, periodRanges } from "@/lib/admin/metrics";
import { useAdminFocus, useAdminPeriod } from "@/lib/admin/period";
import { useAdminData } from "@/lib/admin/store";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { dec, eur, num, share } from "@/lib/i18n/adminFormat";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/utils";
import { AdminButton, AdminDialogFooter } from "./AdminButton";

/** The numbers for the period: the twelve months up to its end. */
export function useHostTypes() {
  const inputs = useAdminInputs();
  const data = useAdminData();
  const [period] = useAdminPeriod();
  const focus = useAdminFocus(inputs.today);
  return useMemo(() => {
    const to = focus ? focus.from : periodRanges(inputs.today, period).current.to;
    return hostTypeStats(outcomesOf(inputs), to, data);
  }, [inputs, data, period, focus]);
}

function Card({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("adm-tile flex min-w-0 flex-col gap-4 rounded-2xl p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="adm-page-title text-body font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A value in its unit: percent, days, euro, a count. */
function useValue() {
  const t = useTranslations("admin.analysis.hosts");
  return (m: Pick<HostMetric, "unit">, value: number | null) =>
    value === null ? "–" : m.unit === "percent" ? share(value) : m.unit === "eur" ? eur(Math.round(value)) : m.unit === "days" ? t("days", { n: dec(Math.round(value * 10) / 10) }) : dec(Math.round(value * 10) / 10);
}

const STATUS_DOT: Record<MetricStatus, string> = { assumption: "bg-ink/30", confirmed: "bg-adm-good", refuted: "bg-adm-critical" };

export function HostTypesView() {
  const t = useTranslations("admin.analysis.hosts");
  const stats = useHostTypes();
  const data = useAdminData();
  const profiles = profilesOf(data);
  const [editProfile, setEditProfile] = useState<HostKind | null>(null);
  const [editMetrics, setEditMetrics] = useState<HostKind | null>(null);
  const [editRanks, setEditRanks] = useState(false);
  return (
    <div data-host-types className="flex flex-col gap-(--adm-grid-gap)">
      {/* Karte 1 + 2 · Profil */}
      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2">
        {HOST_KINDS.map((kind) => (
          <Card key={kind} title={t("profileTitle", { kind: KIND_LABELS[kind] })} action={<AdminButton onClick={() => setEditProfile(kind)}>{t("edit")}</AdminButton>}>
            <dl className="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-4 gap-y-2 text-body">
              {PROFILE_ROWS.map((row) => (
                <div key={row} className="contents">
                  <dt className="text-small text-(--adm-label)">{PROFILE_LABELS[row]}</dt>
                  <dd className="text-ink">{profiles[kind][row]}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>

      {/* Karte 3 + 4 · Kennzahlen: Annahme | Echt | Status, je ein kleiner Balken Annahme gegen Echt */}
      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2">
        {HOST_KINDS.map((kind) => (
          <Card key={kind} title={t("metricsTitle", { kind: KIND_LABELS[kind] })} action={<AdminButton onClick={() => setEditMetrics(kind)}>{t("editAssumptions")}</AdminButton>}>
            <MetricTable metrics={stats.metrics.filter((m) => m.kind === kind)} />
            <p className="text-small text-muted">{t("houses", { n: num(stats.houses[kind]) })}</p>
          </Card>
        ))}
      </div>

      {/* Karte 5 · Warum Simpulo statt eigener Webseite */}
      <Card title={t("websiteTitle")}>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-body">
            <thead className="text-small text-(--adm-label)">
              <tr className="h-9 border-b border-ink/8">
                <th className="font-normal">{t("task")}</th>
                <th className="font-normal">{t("website")}</th>
                <th className="font-normal">{t("simpulo")}</th>
              </tr>
            </thead>
            <tbody>
              {WEBSITE_ROWS.map((row) => (
                <tr key={row.task} className="border-b border-ink/6 last:border-0">
                  <td className="py-2 pr-4 text-ink">{row.task}</td>
                  <td className="py-2 pr-4 text-muted">{row.website}</td>
                  <td className="py-2 text-ink">{row.simpulo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Thesis />
        <Reasons />
      </Card>

      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2">
        {/* Karte 6 · Wo wir sie finden */}
        <Card title={t("poolsTitle")} action={<AdminButton onClick={() => setEditRanks(true)}>{t("editRanks")}</AdminButton>}>
          <Pools />
          <Link href="/admin/marketing?topic=foundingHosts&tab=akquise" className="text-small font-semibold text-ink underline-offset-4 hover:underline">
            {t("toAcquisition")}
          </Link>
        </Card>
        {/* Karte 7 · Zwei Motoren */}
        <Card title={t("motorsTitle")}>
          <Motors />
        </Card>
      </div>

      <Sheet variant="panel" open={editProfile !== null} onClose={() => setEditProfile(null)} title={editProfile ? t("profileTitle", { kind: KIND_LABELS[editProfile] }) : t("edit")}>
        {editProfile && <EditProfile key={editProfile} kind={editProfile} onDone={() => setEditProfile(null)} />}
      </Sheet>
      <Sheet variant="panel" open={editMetrics !== null} onClose={() => setEditMetrics(null)} title={editMetrics ? t("metricsTitle", { kind: KIND_LABELS[editMetrics] }) : t("editAssumptions")}>
        {editMetrics && <EditAssumptions key={editMetrics} kind={editMetrics} onDone={() => setEditMetrics(null)} />}
      </Sheet>
      <Sheet variant="panel" open={editRanks} onClose={() => setEditRanks(false)} title={t("poolsTitle")}>
        {editRanks && <EditRanks onDone={() => setEditRanks(false)} />}
      </Sheet>
    </div>
  );
}

function MetricTable({ metrics }: { metrics: HostMetric[] }) {
  const t = useTranslations("admin.analysis.hosts");
  const value = useValue();
  return (
    <table className="w-full text-left text-body">
      <thead className="text-small text-(--adm-label)">
        <tr className="h-8">
          <th className="font-normal">{t("metric")}</th>
          <th className="text-right font-normal">{t("assumed")}</th>
          <th className="text-right font-normal">{t("real")}</th>
          <th className="pl-3 font-normal">{t("status")}</th>
        </tr>
      </thead>
      <tbody>
        {metrics.map((m) => {
          const top = Math.max(m.assumed, m.real ?? 0) || 1;
          return (
            <tr key={m.key} className="border-t border-ink/6 align-top">
              <td className="py-2 pr-3">
                <span className="block text-ink">{m.label}</span>
                {m.goal && <span className="block text-small text-muted">{m.goal}</span>}
                {/* Annahme (light) against Echt (strong) – the page's colour */}
                <span aria-hidden className="mt-1.5 flex flex-col gap-[3px]">
                  <span className="block h-1.5 rounded-full border border-adm-chart-primary/40 bg-(--adm-chart-fill)" style={{ width: `${(m.assumed / top) * 100}%` }} />
                  <span className="block h-1.5 rounded-full bg-adm-chart-primary" style={{ width: `${((m.real ?? 0) / top) * 100}%` }} />
                </span>
              </td>
              <td className="py-2 text-right tabular-nums text-muted">{value(m, m.assumed)}</td>
              <td className="py-2 text-right tabular-nums text-ink">
                {value(m, m.real)}
                {m.note && <span className="block text-small text-muted">{m.note}</span>}
              </td>
              <td className="py-2 pl-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/6 px-2.5 py-0.5 text-small whitespace-nowrap text-ink">
                  <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_DOT[m.status])} />
                  {t(`statusOf.${m.status}`)}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Thesis() {
  const t = useTranslations("admin.analysis.hosts");
  const { thesis } = useHostTypes();
  return (
    <div className="flex flex-col gap-1 border-t border-ink/8 pt-4">
      <p className="text-body font-semibold text-ink">{t("thesis", { share: share(WEBSITE_THESIS.share) })}</p>
      <p className="text-small text-muted">{t("thesisMeasure")}</p>
      <p className="text-body text-ink">{thesis.enough ? t("thesisReal", { share: share(thesis.share), stayed: num(thesis.stayed), n: num(thesis.n) }) : t("thesisFew", { n: num(thesis.n) })}</p>
    </div>
  );
}

/** Reasons from conversations (why a host stays or leaves): a free list, added and removed by hand. */
function Reasons() {
  const t = useTranslations("admin.analysis.hosts");
  const reasons = useAdminData().hostTypes?.reasons ?? [];
  const actions = useAdminActions();
  const [text, setText] = useState("");
  const add = () => {
    if (!text.trim()) return;
    actions.setHostTypes({ reasons: [...reasons, text.trim().slice(0, 300)] }, t("reasonsTitle"));
    setText("");
  };
  return (
    <div className="flex flex-col gap-2 border-t border-ink/8 pt-4">
      <p className="text-small text-(--adm-label)">{t("reasonsTitle")}</p>
      {reasons.length === 0 ? (
        <p className="text-small text-muted">{t("reasonsEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {reasons.map((r, i) => (
            <li key={`${i}-${r}`} className="flex items-start justify-between gap-3 text-body text-ink">
              <span>„{r}“</span>
              <button type="button" onClick={() => actions.setHostTypes({ reasons: reasons.filter((_, j) => j !== i) }, t("reasonsTitle"))} className="shrink-0 text-small text-muted hover:text-ink">
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("reasonPlaceholder")} className={cn(inputStyles, "h-(--adm-capsule-h) min-w-0 flex-1")} />
        <AdminButton type="submit" disabled={!text.trim()}>
          {t("add")}
        </AdminButton>
      </form>
    </div>
  );
}

function RankDots({ rank }: { rank: number }) {
  return (
    <span aria-hidden className="flex gap-[3px]">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn("size-1.5 rounded-full", i <= rank ? "bg-adm-chart-primary" : "bg-ink/12")} />
      ))}
    </span>
  );
}

function Pools() {
  const t = useTranslations("admin.analysis.hosts");
  const { pools, poolsTracked } = useHostTypes();
  const top = Math.max(1, ...pools.map((p) => p.crew + p.hosted));
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 text-small text-(--adm-label)">
        <span>{t("pool")}</span>
        <span>{t("rankCrew")}</span>
        <span>{t("rankHosted")}</span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {pools.map((p) => (
          <li key={p.pool} className="flex flex-col gap-1">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4">
              <span className="min-w-0 text-body text-ink">{POOL_LABELS[p.pool]}</span>
              <span className="sr-only">{t("rankAria", { crew: p.rank.crew, hosted: p.rank.hosted })}</span>
              <RankDots rank={p.rank.crew} />
              <RankDots rank={p.rank.hosted} />
            </div>
            {poolsTracked && (
              <div className="flex items-center gap-2">
                <span aria-hidden className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-adm-chart-track">
                  <span className="h-full bg-adm-chart-primary" style={{ width: `${(p.crew / top) * 100}%` }} />
                  <span className="h-full bg-(--adm-chart-fill-hover)" style={{ width: `${(p.hosted / top) * 100}%` }} />
                </span>
                <span className="shrink-0 whitespace-nowrap text-right text-small tabular-nums text-muted">{t("newHosts", { crew: num(p.crew), hosted: num(p.hosted) })}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="text-small text-muted">{t(poolsTracked ? "poolsNote" : "poolsUntracked")}</p>
    </div>
  );
}

function Motors() {
  const t = useTranslations("admin.analysis.hosts");
  const { motors } = useHostTypes();
  if (!motors.tracked) return <p className="text-small text-muted">{t("motorsUntracked")}</p>;
  const one = [
    { key: "visitors", value: motors.visitors },
    { key: "requests", value: motors.requests },
    { key: "browsed", value: motors.browsed },
  ] as const;
  const two = (["explore", "search", "notify", "seo"] as const).map((key) => ({ key, value: motors.strangers[key] }));
  const bars = <K extends string>(rows: readonly { key: K; value: number }[], label: (k: K) => string) => {
    const top = Math.max(1, ...rows.map((r) => r.value));
    return (
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="flex items-baseline justify-between gap-3 text-body">
              <span className="text-ink">{label(r.key)}</span>
              <span className="tabular-nums text-muted">{num(r.value)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-adm-chart-track">
              <div className="h-full rounded-full bg-adm-chart-primary" style={{ width: `${(r.value / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="mb-2 text-small text-(--adm-label)">{t("motorOne")}</p>
        {bars(one, (k) => t(`motor.${k}` as const))}
      </div>
      <div>
        <p className="mb-2 text-small text-(--adm-label)">{t("motorTwo")}</p>
        {bars(two, (k) => t(`source.${k}` as const))}
      </div>
      <p className="border-t border-ink/8 pt-3 text-body text-ink">{t("motorsLine", { n: num(motors.visitors), m: num(motors.browsed) })}</p>
    </div>
  );
}

function EditProfile({ kind, onDone }: { kind: HostKind; onDone: () => void }) {
  const t = useTranslations("admin.analysis.hosts");
  const data = useAdminData();
  const actions = useAdminActions();
  const [values, setValues] = useState<Record<ProfileRow, string>>(() => profilesOf(data)[kind]);
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      {PROFILE_ROWS.map((row) => (
        <label key={row}>
          <span className="mb-1.5 block text-small text-(--adm-label)">{PROFILE_LABELS[row]}</span>
          <input value={values[row]} onChange={(e) => setValues((v) => ({ ...v, [row]: e.target.value.slice(0, 120) }))} className={inputStyles} />
        </label>
      ))}
      <AdminDialogFooter onCancel={onDone}>
        <AdminButton
          variant="primary"
          onClick={() => {
            actions.setHostTypes({ profiles: { ...data.hostTypes?.profiles, [kind]: values } }, t("profileTitle", { kind: KIND_LABELS[kind] }));
            onDone();
          }}
        >
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}

function EditAssumptions({ kind, onDone }: { kind: HostKind; onDone: () => void }) {
  const t = useTranslations("admin.analysis.hosts");
  const data = useAdminData();
  const actions = useAdminActions();
  const defs = HOST_METRICS.filter((m) => m.kind === kind);
  // Percent shown as 0–100, everything else as it is.
  const shown = (key: string) => {
    const def = defs.find((d) => d.key === key)!;
    const v = assumedOf(def, data);
    return String(def.unit === "percent" ? Math.round(v * 1000) / 10 : v);
  };
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(defs.map((d) => [d.key, shown(d.key)])));
  const parsed = defs.map((d) => [d, Number(values[d.key]?.replace(",", "."))] as const);
  const valid = parsed.every(([, n]) => Number.isFinite(n) && n >= 0);
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      {defs.map((d) => (
        <label key={d.key}>
          <span className="mb-1.5 block text-small text-(--adm-label)">
            {d.label} · {t(`unit.${d.unit}`)}
          </span>
          <input inputMode="decimal" value={values[d.key]} onChange={(e) => setValues((v) => ({ ...v, [d.key]: e.target.value }))} className={inputStyles} />
        </label>
      ))}
      <AdminDialogFooter onCancel={onDone}>
        <AdminButton
          variant="primary"
          disabled={!valid}
          onClick={() => {
            const next = Object.fromEntries(parsed.map(([d, n]) => [d.key, d.unit === "percent" ? n / 100 : n]));
            actions.setHostTypes({ assumptions: { ...data.hostTypes?.assumptions, ...next } }, t("metricsTitle", { kind: KIND_LABELS[kind] }));
            onDone();
          }}
        >
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}

function EditRanks({ onDone }: { onDone: () => void }) {
  const t = useTranslations("admin.analysis.hosts");
  const data = useAdminData();
  const actions = useAdminActions();
  const [ranks, setRanks] = useState(() => Object.fromEntries(POOLS.map((p) => [p, { crew: rankOf(p, "crew", data), hosted: rankOf(p, "hosted", data) }])) as Record<HostPool, Record<HostKind, number>>);
  const picker = (pool: HostPool, kind: HostKind) => (
    <span role="radiogroup" aria-label={`${POOL_LABELS[pool]} · ${KIND_LABELS[kind]}`} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={ranks[pool][kind] === n}
          onClick={() => setRanks((r) => ({ ...r, [pool]: { ...r[pool], [kind]: n } }))}
          className={cn("size-7 rounded-full text-small tabular-nums transition-colors", n <= ranks[pool][kind] ? "bg-adm-chart-primary text-(--adm-on-page-fill)" : "bg-ink/6 text-muted hover:bg-ink/10")}
        >
          {n}
        </button>
      ))}
    </span>
  );
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      {POOLS.map((pool) => (
        <div key={pool} className="flex flex-col gap-1.5">
          <span className="text-body text-ink">{POOL_LABELS[pool]}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-(--adm-label)">
            <span className="w-12">{t("rankCrew")}</span>
            {picker(pool, "crew")}
            <span className="w-14">{t("rankHosted")}</span>
            {picker(pool, "hosted")}
          </div>
        </div>
      ))}
      <AdminDialogFooter onCancel={onDone}>
        <AdminButton
          variant="primary"
          onClick={() => {
            actions.setHostTypes({ ranks }, t("poolsTitle"));
            onDone();
          }}
        >
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}
