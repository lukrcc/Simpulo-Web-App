"use client";

// /admin/owners – owner acquisition (CLAUDE.md "Owner-Akquise"). Nine cards on the overview (Saison first, AdminSeason.tsx), each to its capsule: Pipeline (Gefunden →
// Angesprochen → Bewerbung → Prüfung → Live, Abgelehnt beside; agencies stand out – one contact, many places) · Vorlagen (per channel, copied
// and sent by hand – never automatic cold emails) · Automatik (the email flow, only after an application on /owners; sending simulated) ·
// Erinnerungen (owners quiet for 3/7 days). One list (AdminData.ownerLeads) – Pre-Launch › Places reads it too.
import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { OWNER_TEMPLATE_CHANNELS, OWNER_TEMPLATES } from "@/config/owner-templates";
import { COLD_CHANNELS, OWNER_PIPELINE, OWNER_STAGES, daysSince, flowOf, mockOwnerLeads, nextEmailOf, staleLeads, type OwnerLead } from "@/lib/data/ownerLeads";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { useAdminTab } from "@/lib/admin/urlState";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, num, share } from "@/lib/i18n/adminFormat";
import { copyText } from "@/lib/clipboard";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { AdminShell } from "./AdminShell";
import { numberPool, TopicCards, TopicHeader } from "./AdminTopics";
import { FoundPlaces } from "./AdminFoundPlaces";
import { PlaceSources } from "./AdminPlaceSources";
import { SeasonView, useSeasonNumbers } from "./AdminSeason";

type Tab = "overview" | "season" | "pipeline" | "templates" | "automation" | "reminders" | "found" | "sources";
const TABS: readonly Tab[] = ["overview", "season", "pipeline", "templates", "automation", "reminders", "found", "sources"];
const DAY_MS = 86_400_000;

/** The one list – Admin › Owner and Pre-Launch › Places read it (CLAUDE.md "Owner-Akquise"). */
export function useOwnerLeads(): OwnerLead[] {
  return useAdminData().ownerLeads ?? mockOwnerLeads();
}

/** Reply rate per cold channel: those written to who applied after (or got further). */
export function replyRates(leads: readonly OwnerLead[]) {
  const reached = (l: OwnerLead) => l.stage !== "found";
  const replied = (l: OwnerLead) => ["applied", "review", "live"].includes(l.stage);
  const rows = COLD_CHANNELS.map((c) => {
    const written = leads.filter((l) => l.channel === c && reached(l));
    return { channel: c, written: written.length, rate: written.length ? written.filter(replied).length / written.length : null };
  });
  const all = leads.filter((l) => l.channel !== "owners" && reached(l));
  return { rows, total: all.length ? all.filter(replied).length / all.length : null };
}

export function AdminOwners() {
  const t = useTranslations("admin.ownerLeads");
  const { tab, focus } = useAdminTab<Tab>(TABS, "overview");
  return (
    <AdminShell title={t("title")} tabs={<TopicHeader page="owners" title={t("title")} />}>
      {tab === "overview" && <Overview />}
      {tab === "season" && <SeasonView />}
      {tab === "pipeline" && <Pipeline focus={focus} />}
      {tab === "templates" && <Templates />}
      {tab === "automation" && <Automation />}
      {tab === "reminders" && <Reminders />}
      {tab === "found" && <FoundPlaces />}
      {tab === "sources" && <PlaceSources />}
    </AdminShell>
  );
}

function useNow() {
  const { now } = useAdminInputs();
  return now ?? 0;
}

// ── Übersicht ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Overview() {
  const t = useTranslations("admin.ownerLeads");
  const tc = useTranslations("admin.ownerLeads.card");
  const leads = useOwnerLeads();
  const data = useAdminData();
  const now = useNow();
  const rates = replyRates(leads);
  const agencies = leads.filter((l) => l.kind === "agency");
  const flows = leads.filter((l) => l.channel === "owners" && l.stage !== "live" && l.stage !== "rejected");
  const next = flows.map((l) => ({ l, n: nextEmailOf(l, now) })).filter((x) => x.n?.at).toSorted((a, b) => a.n!.at!.localeCompare(b.n!.at!))[0];
  const stale = staleLeads(leads, now);
  const season = useSeasonNumbers();
  const ts = useTranslations("admin.ownerLeads.season");
  const topChannels = rates.rows.filter((r) => r.rate !== null).toSorted((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
  const pool = numberPool([], {
    offSeason: { label: tc("offSeason"), value: num(season.offSeason) },
    freeMonths6: { label: tc("freeMonths6"), value: num(season.freeMonths6) },
    biggestGap: season.biggestGap ? { label: tc("biggestGap"), value: `${ts(`regions.${season.biggestGap.region.id}` as "regions.bali")} · ${num(season.biggestGap.gap)}` } : null,
    contacts: { label: tc("contacts"), value: num(leads.length) },
    agencies: { label: tc("agencies"), value: num(agencies.length) },
    agencyPlaces: { label: tc("agencyPlaces"), value: num(agencies.reduce((s, l) => s + (l.properties ?? 0), 0)) },
    applied: { label: tc("applied"), value: num(leads.filter((l) => l.stage === "applied").length) },
    appliedWeek: { label: tc("appliedWeek"), value: num(leads.filter((l) => l.channel === "owners" && now - Date.parse(l.createdAt) < 7 * DAY_MS).length) },
    review: { label: tc("review"), value: num(leads.filter((l) => l.stage === "review").length) },
    approved: { label: tc("approved"), value: num(leads.filter((l) => l.flow?.approvedAt).length) },
    live: { label: tc("live"), value: num(leads.filter((l) => l.stage === "live").length) },
    livePlaces: { label: tc("livePlaces"), value: num(leads.filter((l) => l.stage === "live").reduce((s, l) => s + l.placeIds.length, 0)) },
    replyRate: { label: tc("replyRate"), value: share(rates.total) },
    ...Object.fromEntries(topChannels.slice(0, 3).map((r, i) => [`channel${i + 1}`, { label: t(`channels.${r.channel}`), value: share(r.rate) }])),
    templates: { label: tc("templates"), value: num(OWNER_TEMPLATE_CHANNELS.length) },
    templatesEdited: { label: tc("templatesEdited"), value: num(Object.keys(data.ownerTemplates ?? {}).length) },
    flows: { label: tc("flows"), value: num(flows.length) },
    nextEmail: next ? { label: tc("nextEmail"), value: `${next.l.name} · ${day(next.n!.at!.slice(0, 10))}` } : null,
    paused: { label: tc("paused"), value: num(flows.filter((l) => l.flow?.paused).length) },
    stale: { label: tc("stale"), value: num(stale.length) },
    stale7: { label: tc("stale7"), value: num(stale.filter((l) => daysSince(l, now) >= 7).length) },
  });
  return <TopicCards page="owners" pool={pool} />;
}

// ── Pipeline ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function AgencyBadge({ lead }: { lead: OwnerLead }) {
  const t = useTranslations("admin.ownerLeads");
  if (lead.kind !== "agency") return null;
  return (
    <span data-tooltip-info={t("agencyInfo")} className="inline-flex w-fit items-center rounded-full bg-(--adm-page-color) px-2 py-0.5 text-small font-semibold text-(--adm-page-on,white)">
      {t("agencyBadge", { count: lead.properties ?? 0 })}
    </span>
  );
}

function LeadCard({ lead, onOpen }: { lead: OwnerLead; onOpen: () => void }) {
  const t = useTranslations("admin.ownerLeads");
  return (
    <button type="button" onClick={onOpen} className={cn("adm-press flex w-full flex-col gap-1.5 rounded-lg bg-(--adm-row-on) p-3 text-left", lead.kind === "agency" && "ring-1 ring-(--adm-page-color)")}>
      <span className="truncate text-body font-semibold text-ink">{lead.name}</span>
      <AgencyBadge lead={lead} />
      <span className="truncate text-small text-muted">
        {lead.city} · {t(`channels.${lead.channel}`)}
      </span>
      <span className="truncate text-small text-ink">{lead.next}</span>
      <span className="text-small text-muted">{t("lastContact", { date: day(lead.lastContact.slice(0, 10)) })}</span>
    </button>
  );
}

function Pipeline({ focus }: { focus: string | null }) {
  const t = useTranslations("admin.ownerLeads");
  const leads = useOwnerLeads();
  const [open, setOpen] = useState<string | null>(null);
  const rates = replyRates(leads);
  const rejected = leads.filter((l) => l.stage === "rejected");
  const lead = leads.find((l) => l.id === open) ?? null;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 split:grid-cols-5">
        {OWNER_PIPELINE.map((stage) => {
          const here = leads.filter((l) => l.stage === stage).toSorted((a, b) => Number(b.kind === "agency") - Number(a.kind === "agency"));
          return (
            <section key={stage} data-focus-key={stage} className={cn("flex flex-col gap-2 rounded-xl bg-(--adm-block) p-3", focus === stage && "ring-1 ring-(--adm-page-color)")}>
              <h2 className="flex items-baseline justify-between px-1 text-body font-semibold text-ink">
                {t(`stages.${stage}`)}
                <span className="text-small tabular-nums text-muted">{num(here.length)}</span>
              </h2>
              {here.map((l) => (
                <LeadCard key={l.id} lead={l} onOpen={() => setOpen(l.id)} />
              ))}
            </section>
          );
        })}
      </div>
      <div className="grid gap-3 split:grid-cols-2">
        <section data-focus-key="channels" className={cn("rounded-xl bg-(--adm-block) p-5", focus === "channels" && "ring-1 ring-(--adm-page-color)")}>
          <h2 className="mb-4 text-h3 text-ink" data-tooltip-info={t("byChannelInfo")}>{t("byChannel")}</h2>
          <ul className="flex flex-col gap-3">
            {rates.rows.map((r) => (
              <li key={r.channel} className="grid grid-cols-[9rem_minmax(0,1fr)_4rem] items-center gap-3 text-small">
                <span className="text-ink">{t(`channels.${r.channel}`)}</span>
                <span aria-hidden className="relative block h-3 rounded-[4px] bg-adm-chart-track">
                  <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${(r.rate ?? 0) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-ink">{share(r.rate)}</span>
              </li>
            ))}
          </ul>
        </section>
        {rejected.length > 0 && (
          <section className="rounded-xl bg-(--adm-block) p-5">
            <h2 className="mb-3 text-h3 text-ink">{t("rejected")}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {rejected.map((l) => (
                <LeadCard key={l.id} lead={l} onOpen={() => setOpen(l.id)} />
              ))}
            </div>
          </section>
        )}
      </div>
      <Sheet variant="panel" open={lead !== null} onClose={() => setOpen(null)} title={lead?.name ?? ""}>
        {lead && <LeadDetail lead={lead} />}
      </Sheet>
    </div>
  );
}

function LeadDetail({ lead }: { lead: OwnerLead }) {
  const t = useTranslations("admin.ownerLeads");
  const actions = useAdminActions();
  const store = useStore();
  const places = lead.placeIds.map((id) => store.places.find((p) => p.id === id)).filter((p) => p !== undefined);
  return (
    <div className="flex flex-col gap-5">
      <AgencyBadge lead={lead} />
      <p className="text-body text-ink">
        {lead.city}, {lead.country} · {t(`types.${lead.type}`)}
        {lead.bedrooms ? ` · ${t("bedrooms", { count: lead.bedrooms })}` : ""} · {t(`kind.${lead.kind}`)}
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="text-small text-muted">{t("stage")}</span>
        <select
          value={lead.stage}
          onChange={(e) => {
            const stage = e.target.value as OwnerLead["stage"];
            // Live: the flow's last email (self-applied only) – CLAUDE.md "Owner-Akquise".
            const flow = stage === "live" && lead.channel === "owners" && !lead.flow?.liveAt ? { ...lead.flow, liveAt: new Date().toISOString() } : lead.flow;
            actions.patchOwnerLead(lead.id, { stage, flow, lastContact: new Date().toISOString() }, `${lead.name} · ${t(`stages.${stage}`)}`);
          }}
          className={cn(inputStyles, "h-10")}
        >
          {OWNER_STAGES.map((s) => (
            <option key={s} value={s}>{t(`stages.${s}`)}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-small text-muted">{t("next")}</span>
        <input key={lead.next} defaultValue={lead.next} onBlur={(e) => e.target.value !== lead.next && actions.patchOwnerLead(lead.id, { next: e.target.value }, `${lead.name} · nächster Schritt`)} className={cn(inputStyles, "h-10")} />
      </label>
      <p className="text-small text-muted">
        {t("channel")}: {t(`channels.${lead.channel}`)} · {t("lastContact", { date: day(lead.lastContact.slice(0, 10)) })}
      </p>
      <AdminButton variant="secondary" onClick={() => actions.patchOwnerLead(lead.id, { lastContact: new Date().toISOString() }, `${lead.name} · Kontakt`)}>
        {t("contactToday")}
      </AdminButton>
      {lead.email && <p className="text-small text-ink">{t("email")}: {lead.email}</p>}
      {lead.link && <p className="text-small text-ink">{t("link")}: <a href={lead.link} target="_blank" rel="noreferrer" className="underline">{lead.link}</a></p>}
      {lead.message && <p className="text-small text-ink">{t("message")}: {lead.message}</p>}
      {/* Live: the owner's places (CLAUDE.md "Owner-Akquise" – one list, shown here). */}
      {lead.stage === "live" && (
        <div className="flex flex-col gap-2">
          <span className="text-small text-muted">{t("places")}</span>
          {places.length === 0 ? (
            <span className="text-small text-muted">{t("noPlaces")}</span>
          ) : (
            places.map((p) => (
              <Link key={p.id} href={`/places/${p.id}`} target="_blank" className="text-body font-semibold text-ink hover:underline">
                {p.name} ↗
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── Vorlagen ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Templates() {
  const t = useTranslations("admin.ownerLeads");
  const data = useAdminData();
  const actions = useAdminActions();
  const [copied, setCopied] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-small text-muted">{t("templates.info")}</p>
      <div className="grid gap-3 split:grid-cols-2">
        {OWNER_TEMPLATE_CHANNELS.map((c) => {
          const own = data.ownerTemplates?.[c];
          const text = own ?? OWNER_TEMPLATES[c];
          return (
            <section key={c} className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-5">
              <h2 className="text-h3 text-ink">{t(`channels.${c}`)}</h2>
              <textarea key={text} defaultValue={text} rows={6} onBlur={(e) => e.target.value !== text && actions.setOwnerTemplate(c, e.target.value, `Vorlage ${t(`channels.${c}`)}`)} className={cn(inputStyles, "h-auto py-2 text-small")} />
              <div className="flex flex-wrap gap-2">
                <AdminButton onClick={() => void copyText(text).then(() => setCopied(c))}>
                  {copied === c ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  {copied === c ? t("templates.copied") : t("templates.copy")}
                </AdminButton>
                {own !== undefined && (
                  <AdminButton variant="secondary" onClick={() => actions.setOwnerTemplate(c, null, `Vorlage ${t(`channels.${c}`)} · zurückgesetzt`)}>
                    {t("templates.reset")}
                  </AdminButton>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ── Automatik ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Automation() {
  const t = useTranslations("admin.ownerLeads");
  const ta = useTranslations("admin.ownerLeads.automation");
  const leads = useOwnerLeads();
  const actions = useAdminActions();
  const now = useNow();
  // Only self-applications (channel /owners) – never a cold contact.
  const applied = leads.filter((l) => l.channel === "owners");
  const nowIso = () => new Date().toISOString();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-small text-muted" data-tooltip-info={ta("info")}>{ta("info")}</p>
      {applied.length === 0 && <p className="text-body text-muted">{ta("empty")}</p>}
      {applied.map((l) => {
        const flow = flowOf(l, now)!;
        const next = nextEmailOf(l, now);
        return (
          <section key={l.id} className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-h3 text-ink">
                {l.name} <span className="text-small font-normal text-muted">· {l.city} · {t(`stages.${l.stage}`)}</span>
              </h2>
              <span className="text-small text-muted">{next ? ta("next", { step: ta(`steps.${next.id}`), date: day(next.at!.slice(0, 10)) }) : ta("none")}</span>
            </div>
            <ol className="flex flex-wrap gap-2">
              {flow.map((s) => (
                <li key={s.id} className={cn("rounded-full px-3 py-1 text-small", s.state === "sent" ? "bg-(--adm-page-color) text-(--adm-page-on,white)" : "bg-(--adm-row-on) text-ink", s.state === "skipped" && "line-through text-muted")}>
                  {ta(`steps.${s.id}`)} · {ta(`states.${s.state}`)}
                  {s.at && ` · ${day(s.at.slice(0, 10))}`}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <AdminButton variant="secondary" onClick={() => actions.patchOwnerLead(l.id, { flow: { ...l.flow, paused: !l.flow?.paused } }, `${l.name} · Ablauf ${l.flow?.paused ? "fortgesetzt" : "pausiert"}`)}>
                {l.flow?.paused ? ta("resume") : ta("pause")}
              </AdminButton>
              {!l.flow?.callBookedAt && (
                <AdminButton variant="secondary" onClick={() => actions.patchOwnerLead(l.id, { flow: { ...l.flow, callBookedAt: nowIso() }, lastContact: nowIso() }, `${l.name} · Termin gebucht`)}>
                  {ta("bookCall")}
                </AdminButton>
              )}
              {!l.flow?.approvedAt && l.stage !== "rejected" && (
                <AdminButton variant="secondary" onClick={() => actions.patchOwnerLead(l.id, { stage: "review", flow: { ...l.flow, approvedAt: nowIso() }, lastContact: nowIso() }, `${l.name} · freigegeben`)}>
                  {ta("approve")}
                </AdminButton>
              )}
              {l.flow?.approvedAt && l.stage !== "live" && (
                <AdminButton variant="secondary" onClick={() => actions.patchOwnerLead(l.id, { stage: "live", flow: { ...l.flow, liveAt: nowIso() }, lastContact: nowIso() }, `${l.name} · Live`)}>
                  {ta("goLive")}
                </AdminButton>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ── Erinnerungen ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Reminders() {
  const t = useTranslations("admin.ownerLeads");
  const tr = useTranslations("admin.ownerLeads.reminders");
  const leads = useOwnerLeads();
  const actions = useAdminActions();
  const now = useNow();
  const stale = staleLeads(leads, now);
  return (
    <section className="rounded-xl bg-(--adm-block) p-5">
      <h2 className="mb-4 text-h3 text-ink" data-tooltip-info={tr("info")}>{tr("title")}</h2>
      {stale.length === 0 ? (
        <p className="text-body text-muted">{tr("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {stale.map((l) => {
            const days = daysSince(l, now);
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-(--adm-row-on) px-4 py-3">
                <span className={cn("size-2 shrink-0 rounded-full", days >= 7 ? "bg-adm-critical" : "bg-adm-warning")} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold text-ink">{l.name}</span>
                  <span className="block truncate text-small text-muted">
                    {t(`stages.${l.stage}`)} · {l.next}
                  </span>
                </span>
                <span className="text-small tabular-nums text-ink">{tr("days", { days })}</span>
                <AdminButton variant="secondary" onClick={() => actions.patchOwnerLead(l.id, { lastContact: new Date().toISOString() }, `${l.name} · Kontakt`)}>
                  {t("contactToday")}
                </AdminButton>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
