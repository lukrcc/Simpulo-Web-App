"use client";

// Admin › Marketing › Creators (CLAUDE.md "Marketing › Creators"): who makes content and could live in a House. Sub capsules Übersicht · Kick ·
// Twitch · YouTube · Instagram · TikTok · Pipeline. Übersicht: seven cards (each platform, Pipeline, Creator Houses) – each opens its capsule.
// A platform page (one template, filtered): the format brief (editable), the size tiers as bars, the pipeline as columns (moved by a click
// menu), the list (search, size, format, place) and the effect – visits over ?src= in the admin's one period (mock). Pipeline: every platform
// together. A planned trip that fits an open House or idea (place + month) shows "Passt zu: {House}". Only public facts – channel links.
import { SiInstagram, SiKick, SiTiktok, SiTwitch, SiYoutube } from "@icons-pack/react-simple-icons";
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Textarea } from "@/components/ui/Input";
import { setBrief, setCreatorStatus, useBrief, useCreators } from "@/lib/admin/creatorsStore";
import { useAdminPeriod } from "@/lib/admin/period";
import { useTodayIso } from "@/lib/birthDate";
import { CREATOR_FORMATS, CREATOR_PLATFORMS, CREATOR_SIZES, CREATOR_STATUSES, channelUrl, fitsFor, mockVisits, onPlatform, PIPELINE_COLUMNS, type Creator, type CreatorPlatform, type CreatorStatus } from "@/lib/data/admin/creators";
import { month as monthLabel, num, weekday } from "@/lib/i18n/adminFormat";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { AdminButton } from "./AdminButton";
import { BarList, ColumnChart, type ChartPoint } from "./AdminCharts";
import { AdminSearch, AdminSort, AdminTabs } from "./AdminLayout";

type View = "overview" | CreatorPlatform | "pipeline";
const VIEWS: readonly View[] = ["overview", ...CREATOR_PLATFORMS, "pipeline"];

const PLATFORM_ICON: Record<CreatorPlatform, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = { kick: SiKick, twitch: SiTwitch, youtube: SiYoutube, instagram: SiInstagram, tiktok: SiTiktok };
const PLATFORM_NAME: Record<CreatorPlatform, string> = { kick: "Kick", twitch: "Twitch", youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" };

const CARD = "adm-tile adm-press relative flex min-h-56 min-w-0 flex-col rounded-xl border px-5 pt-4 pb-4 text-left";
const BLOCK = "adm-tile flex min-w-0 flex-col gap-3 rounded-xl border p-5";

/** The symbol square in the page's colour with a platform's mark (white). */
function PlatformSquare({ platform }: { platform: CreatorPlatform }) {
  const Icon = PLATFORM_ICON[platform];
  return (
    <span aria-hidden data-icon-square className="adm-icon-sq">
      <Icon />
    </span>
  );
}

// ── The admin's one period as time buckets (week: the days Mo–So up to today · month: its days · quarter: its months · year: its months). ──
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const atUtc = (iso: string) => new Date(`${iso}T00:00:00Z`);
function addDays(iso: string, n: number) {
  const d = atUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}
type Bucket = { label: string; days: string[]; current: boolean };
function bucketsOf(period: "week" | "month" | "quarter" | "year", today: string): Bucket[] {
  const t = atUtc(today);
  if (period === "week") {
    const monday = addDays(today, -((t.getUTCDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
      .filter((d) => d <= today)
      .map((d) => ({ label: weekday(d), days: [d], current: d === today }));
  }
  if (period === "month") {
    const first = `${today.slice(0, 8)}01`;
    const out: Bucket[] = [];
    for (let d = first; d <= today; d = addDays(d, 1)) out.push({ label: String(Number(d.slice(8))), days: [d], current: d === today });
    return out;
  }
  const y = t.getUTCFullYear();
  const startMonth = period === "quarter" ? Math.floor(t.getUTCMonth() / 3) * 3 : 0;
  const out: Bucket[] = [];
  for (let m = startMonth; m <= t.getUTCMonth(); m++) {
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;
    const days: string[] = [];
    for (let d = `${key}-01`; d.startsWith(key) && d <= today; d = addDays(d, 1)) days.push(d);
    out.push({ label: monthLabel(key), days, current: m === t.getUTCMonth() });
  }
  return out;
}
function visitsSeries(creators: readonly Creator[], buckets: readonly Bucket[]): ChartPoint[] {
  return buckets.map((b) => ({ label: b.label, value: b.days.reduce((sum, d) => sum + creators.reduce((s, c) => s + mockVisits(c, d), 0), 0), current: b.current ? "running" : null }));
}
const totalOf = (series: readonly ChartPoint[]) => series.reduce((s, p) => s + p.value, 0);

export function MarketingCreators() {
  const t = useTranslations("admin.creators");
  const creators = useCreators();
  const store = useStore();
  const today = useTodayIso();
  const [period] = useAdminPeriod();
  const [view, setView] = useState<View>("overview");
  const buckets = useMemo(() => (today ? bucketsOf(period, today) : []), [period, today]);

  const tabs = VIEWS.map((v) => ({
    value: v,
    label: t(`views.${v}`),
    count: v === "overview" ? undefined : v === "pipeline" ? creators.filter((c) => c.status !== "declined").length : creators.filter((c) => onPlatform(c, v)).length,
  }));

  return (
    <div data-creators className="flex flex-col gap-(--adm-inner)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminTabs label={t("label")} level="sub" value={view} onChange={setView} tabs={tabs} />
        <p className="text-small text-muted">{t("hint")}</p>
      </div>
      {view === "overview" && <Overview creators={creators} stays={store.stays} buckets={buckets} onOpen={setView} />}
      {view === "pipeline" && (
        <>
          <Pipeline creators={creators} stays={store.stays} today={today} />
          <CreatorList creators={creators} stays={store.stays} today={today} />
        </>
      )}
      {view !== "overview" && view !== "pipeline" && <PlatformPage key={view} platform={view} creators={creators.filter((c) => onPlatform(c, view))} stays={store.stays} today={today} buckets={buckets} />}
    </div>
  );
}

// ── Übersicht: one card per platform, Pipeline, Creator Houses – numbers, no text; each card opens its capsule. ──
function Overview({ creators, stays, buckets, onOpen }: { creators: readonly Creator[]; stays: readonly Stay[]; buckets: readonly Bucket[]; onOpen: (v: View) => void }) {
  const t = useTranslations("admin.creators");
  const creatorHouses = new Set(creators.filter((c) => c.status === "inHouse" && c.houseId).map((c) => c.houseId!));
  const live = stays.filter((s) => !s.isExample);
  const stream = live.filter((s) => s.filming === "stream").length;
  const themed = live.filter((s) => s.creator).length;
  const card = (key: string, view: View, head: ReactNode, main: number, mainLabel: string, subs: { label: string; value: string }[]) => (
    <button key={key} type="button" data-creator-card={key} onClick={() => onOpen(view)} className={CARD}>
      <span className="flex min-w-0 items-center gap-2">{head}</span>
      <span className="adm-card-big mt-2 block">
        <span className="adm-tile-value tabular-nums text-ink">{num(main)}</span>
        <span className="adm-card-line mt-1 block text-muted">{mainLabel}</span>
      </span>
      <dl className="mt-auto flex flex-col gap-1.5 pt-3">
        {subs.map((s) => (
          <div key={s.label} className="flex items-baseline justify-between gap-3">
            <dt className="adm-card-sub-label text-muted">{s.label}</dt>
            <dd className="adm-card-sub-value tabular-nums text-ink">{s.value}</dd>
          </div>
        ))}
      </dl>
    </button>
  );
  return (
    <div data-creators-overview className="grid grid-cols-1 gap-(--adm-grid-gap) md:grid-cols-2 lg:grid-cols-4">
      {CREATOR_PLATFORMS.map((p) => {
        const list = creators.filter((c) => onPlatform(c, p));
        return card(
          p,
          p,
          <>
            <PlatformSquare platform={p} />
            <span className="adm-page-title adm-card-title">{PLATFORM_NAME[p]}</span>
          </>,
          list.length,
          t("cards.creators"),
          [
            { label: t("cards.interested"), value: num(list.filter((c) => c.status === "interested").length) },
            { label: t("cards.inHouse"), value: num(list.filter((c) => c.status === "inHouse").length) },
            { label: t("cards.visits"), value: num(totalOf(visitsSeries(list, buckets))) },
          ],
        );
      })}
      {card(
        "pipeline",
        "pipeline",
        <span className="adm-page-title adm-card-title">{t("views.pipeline")}</span>,
        creators.filter((c) => c.status !== "declined").length,
        t("cards.active"),
        PIPELINE_COLUMNS.map((s) => ({ label: t(`statuses.${s}`), value: num(creators.filter((c) => c.status === s).length) })),
      )}
      {card(
        "houses",
        "pipeline",
        <span className="adm-page-title adm-card-title">{t("cards.creatorHouses")}</span>,
        creatorHouses.size,
        t("cards.withCreators"),
        [
          { label: t("cards.streamHouses"), value: num(stream) },
          { label: t("cards.creatorTheme"), value: num(themed) },
        ],
      )}
    </div>
  );
}

// ── A platform's page: brief · sizes · pipeline · list · effect. ──
function PlatformPage({ platform, creators, stays, today, buckets }: { platform: CreatorPlatform; creators: readonly Creator[]; stays: readonly Stay[]; today: string | null; buckets: readonly Bucket[] }) {
  const t = useTranslations("admin.creators");
  const series = visitsSeries(creators, buckets);
  return (
    <div data-creator-platform={platform} className="flex flex-col gap-(--adm-grid-gap)">
      <div className="grid gap-(--adm-grid-gap) lg:grid-cols-2">
        <Brief platform={platform} />
        <section className={BLOCK}>
          <h3 className="adm-page-title adm-card-title">{t("sizesTitle")}</h3>
          <BarList rows={CREATOR_SIZES.map((s) => ({ key: s, label: t(`sizes.${sizeWord(s)}`), value: creators.filter((c) => c.sizeTier === s).length }))} />
        </section>
      </div>
      <Pipeline creators={creators} stays={stays} today={today} />
      <CreatorList creators={creators} stays={stays} today={today} />
      <section className={BLOCK}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="adm-page-title adm-card-title">{t("effectTitle")}</h3>
          <p className="text-small text-muted">{t("effectLine", { count: totalOf(series) })}</p>
        </div>
        <ColumnChart data={series} unit={t("visitsUnit")} label={t("effectTitle")} height={220} />
      </section>
    </div>
  );
}

const SIZE_WORD = { "<1k": "lt1k", "1-10k": "k1to10", "10-100k": "k10to100", "100k+": "k100plus" } as const;
const sizeWord = (s: Creator["sizeTier"]) => SIZE_WORD[s];

function Brief({ platform }: { platform: CreatorPlatform }) {
  const t = useTranslations("admin.creators");
  const brief = useBrief(platform);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <section data-creator-brief className={BLOCK}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2">
          <PlatformSquare platform={platform} />
          <span className="adm-page-title adm-card-title">{t("briefTitle")}</span>
        </h3>
        {draft === null && (
          <AdminButton variant="secondary" onClick={() => setDraft(brief)}>
            {t("edit")}
          </AdminButton>
        )}
      </div>
      {draft === null ? (
        <p className="text-body text-ink">{brief}</p>
      ) : (
        <>
          <Textarea aria-label={t("briefTitle")} value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setDraft(null)}>
              {t("cancel")}
            </AdminButton>
            <AdminButton
              onClick={() => {
                setBrief(platform, draft.trim());
                setDraft(null);
              }}
            >
              {t("save")}
            </AdminButton>
          </div>
        </>
      )}
    </section>
  );
}

// ── Pipeline: found → contacted → interested → inHouse as columns; a card moves by its menu (no drag). Declined below. ──
function Pipeline({ creators, stays, today }: { creators: readonly Creator[]; stays: readonly Stay[]; today: string | null }) {
  const t = useTranslations("admin.creators");
  const declined = creators.filter((c) => c.status === "declined");
  return (
    <section data-creator-pipeline className="flex flex-col gap-3">
      <h3 className="adm-page-title adm-card-title">{t("pipelineTitle")}</h3>
      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2 lg:grid-cols-4">
        {PIPELINE_COLUMNS.map((s) => {
          const list = creators.filter((c) => c.status === s);
          return (
            <div key={s} data-pipeline-column={s} className="flex min-w-0 flex-col gap-2">
              <p className="flex items-baseline justify-between text-small font-semibold text-muted">
                <span>{t(`statuses.${s}`)}</span>
                <span className="tabular-nums">{num(list.length)}</span>
              </p>
              {list.length === 0 ? <p className="rounded-xl border border-dashed border-(--line) px-3 py-4 text-center text-small text-muted">{t("columnEmpty")}</p> : list.map((c) => <PipelineCard key={c.id} creator={c} stays={stays} today={today} />)}
            </div>
          );
        })}
      </div>
      {declined.length > 0 && (
        <p className="text-small text-muted">
          {t("declinedLine", { count: declined.length })} {declined.map((c) => c.name).join(", ")}
        </p>
      )}
    </section>
  );
}

function PipelineCard({ creator, stays, today }: { creator: Creator; stays: readonly Stay[]; today: string | null }) {
  const t = useTranslations("admin.creators");
  const fits = today ? fitsFor(creator, stays, today) : [];
  return (
    <div data-pipeline-card={creator.id} className="adm-tile flex min-w-0 flex-col gap-1.5 rounded-xl border p-3">
      <span className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-body font-semibold text-ink">{creator.name}</span>
        <span className="shrink-0 text-small text-muted">{t(`sizes.${sizeWord(creator.sizeTier)}`)}</span>
      </span>
      <Handles creator={creator} />
      {fits.map((f) => <FitsLine key={f.stay.id} stay={f.stay} />)}
      <div className="flex justify-end">
        <AdminSort label={t("move")} trigger={t("move")} value={creator.status} onChange={(next: CreatorStatus) => setCreatorStatus(creator.id, next)} options={CREATOR_STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`) }))} />
      </div>
    </div>
  );
}

function FitsLine({ stay }: { stay: Stay }) {
  const t = useTranslations("admin.creators");
  return (
    <Link href={stay.isExample ? `/start?template=${stay.id}&step=review` : `/house/${stay.slug}`} target="_blank" data-creator-fits className="truncate text-small font-medium text-ink underline-offset-4 hover:underline">
      {t("fits", { house: stay.title })}
    </Link>
  );
}

function Handles({ creator }: { creator: Creator }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {CREATOR_PLATFORMS.filter((p) => creator.handles[p]).map((p) => {
        const Icon = PLATFORM_ICON[p];
        return (
          <a key={p} href={channelUrl(p, creator.handles[p]!)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-small text-muted hover:text-ink">
            <Icon aria-hidden className="size-3.5" />@{creator.handles[p]}
            <ExternalLink aria-hidden className="size-3" />
          </a>
        );
      })}
    </span>
  );
}

// ── The list: name, handles, size, formats, planned trips, status – search and filters by size, format, place. ──
function CreatorList({ creators, stays, today }: { creators: readonly Creator[]; stays: readonly Stay[]; today: string | null }) {
  const t = useTranslations("admin.creators");
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<string>("all");
  const [format, setFormat] = useState<string>("all");
  const [place, setPlace] = useState<string>("all");
  const places = useMemo(() => [...new Set(creators.flatMap((c) => [c.basedIn, ...(c.plannedTrips ?? []).map((tr) => tr.place)]).filter((p): p is string => Boolean(p)))].sort((a, b) => a.localeCompare(b)), [creators]);
  const q = query.trim().toLowerCase();
  const shown = creators.filter(
    (c) =>
      (!q || c.name.toLowerCase().includes(q) || Object.values(c.handles).some((h) => h?.toLowerCase().includes(q))) &&
      (size === "all" || c.sizeTier === size) &&
      (format === "all" || c.formats.includes(format as Creator["formats"][number])) &&
      (place === "all" || c.basedIn === place || (c.plannedTrips ?? []).some((tr) => tr.place === place)),
  );
  const all = { value: "all", label: t("all") };
  return (
    <section data-creator-list className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="adm-page-title adm-card-title">{t("listTitle")}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <AdminSearch label={t("search")} value={query} onChange={setQuery} />
          <AdminSort label={t("filters.size")} value={size} onChange={setSize} options={[all, ...CREATOR_SIZES.map((s) => ({ value: s, label: t(`sizes.${sizeWord(s)}`) }))]} />
          <AdminSort label={t("filters.format")} value={format} onChange={setFormat} options={[all, ...CREATOR_FORMATS.map((f) => ({ value: f, label: t(`formats.${f}`) }))]} />
          <AdminSort label={t("filters.place")} value={place} onChange={setPlace} options={[all, ...places.map((p) => ({ value: p, label: p }))]} />
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="py-8 text-center text-body text-muted">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body">
            <thead>
              <tr className="text-small text-muted">
                {(["name", "handles", "size", "formats", "trips", "status"] as const).map((col) => (
                  <th key={col} className="py-2 pr-4 font-medium">{t(`columns.${col}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => {
                const fits = today ? fitsFor(c, stays, today) : [];
                return (
                  <tr key={c.id} data-creator-row={c.id} className="border-t border-(--line) align-top">
                    <td className="py-2.5 pr-4">
                      <span className="block font-semibold text-ink">{c.name}</span>
                      {c.basedIn && <span className="block text-small text-muted">{t("basedIn", { place: c.basedIn })}</span>}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Handles creator={c} />
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-ink">{t(`sizes.${sizeWord(c.sizeTier)}`)}</td>
                    <td className="py-2.5 pr-4 text-ink">{c.formats.map((f) => t(`formats.${f}`)).join(" · ")}</td>
                    <td className="py-2.5 pr-4">
                      {(c.plannedTrips ?? []).length === 0 ? (
                        <span className="text-muted">–</span>
                      ) : (
                        <span className="flex flex-col gap-0.5">
                          {(c.plannedTrips ?? []).map((tr) => (
                            <span key={`${tr.place}-${tr.month}`} className="text-ink">
                              {tr.place} · {monthLabel(tr.month)}
                            </span>
                          ))}
                          {fits.map((f) => <FitsLine key={f.stay.id} stay={f.stay} />)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <AdminSort label={t("columns.status")} value={c.status} onChange={(next: CreatorStatus) => setCreatorStatus(c.id, next)} options={CREATOR_STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`) }))} trigger={t(`statuses.${c.status}`)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
