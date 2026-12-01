"use client";

// Admin › Analyse › Orte (CLAUDE.md "Analyse › Orte"): where Simpulo makes volume, where value, where demand meets no supply. On top
// Region › Land › Hub (capsules); eight cards – Welt · Menge · Wert · Füllung · Einordnung · Gesucht, nicht gefunden · Ort × Thema ·
// Fokus-Hubs – only bars and lists; under them every number per place as a table. The admin's period sets the end of the twelve months the
// Houses are counted in (as Zielgruppen); the searches without a result count in the period itself. Numbers: lib/admin/places.ts.
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { Switch } from "@/components/ui/Switch";
import { inputStyles } from "@/components/ui/Input";
import { FOCUS_PHASES, PLACE_LABELS, REGIONS, type PlaceLabel, type PlaceRules, type RegionId } from "@/config/admin/places";
import { useAdminActions } from "@/lib/admin/actions";
import { outcomesOf, periodRanges } from "@/lib/admin/metrics";
import { useAdminFocus, useAdminPeriod } from "@/lib/admin/period";
import { avgRevenuePerFull, knownHubs, noResultRows, placeRows, PLACE_LEVELS, rulesOf, type NoResultRow, type PlaceLevel, type PlaceRow } from "@/lib/admin/places";
import { useAdminData } from "@/lib/admin/store";
import { listingRecordsOf, lovedListings, LOVED_MIN_FULL, topDomains, topListings, type ListingRecord } from "@/lib/listings";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { eur, num, share } from "@/lib/i18n/adminFormat";
import { useFormat } from "@/i18n/format";
import { useStore } from "@/lib/store";
import type { Vibe } from "@/lib/types";
import { cn, slugify } from "@/lib/utils";
import { AdminButton, AdminDialogFooter } from "./AdminButton";
import { Sheet } from "@/components/ui/Sheet";
import { BarList } from "./AdminCharts";
import { AdminSort, AdminSubTabs } from "./AdminLayout";

const DAY = 86_400_000;
const LIST = 6;

/** The numbers for the period: the twelve months up to its end (Houses), the period itself (searches). */
export function usePlaces(level: PlaceLevel) {
  const inputs = useAdminInputs();
  const data = useAdminData();
  const { events } = useStore();
  const [period] = useAdminPeriod();
  const focus = useAdminFocus(inputs.today);
  return useMemo(() => {
    const range = focus ? { from: focus.from, to: focus.from } : periodRanges(inputs.today, period).current;
    const year = { from: new Date(Date.parse(`${range.to}T00:00:00Z`) - 364 * DAY).toISOString().slice(0, 10), to: range.to };
    const outcomes = outcomesOf(inputs);
    const rows = placeRows(outcomes, year, level, data);
    const regions = level === "region" ? rows : placeRows(outcomes, year, "region", data);
    // The links to the place of the Houses in the same twelve months (CLAUDE.md "Unterkunfts-Links auswerten").
    const listings = listingRecordsOf(outcomes.filter((o) => o.startDate >= year.from && o.startDate <= year.to));
    return { rows, regions, avg: avgRevenuePerFull(rows), searches: noResultRows(events, range), hubs: knownHubs(outcomes), rules: rulesOf(data), listings };
  }, [inputs, data, events, period, focus, level]);
}

function Card({ title, info, children, className }: { title: string; info?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("adm-tile flex min-w-0 flex-col gap-3 rounded-2xl p-5", className)}>
      <h3 className="adm-page-title text-body font-semibold" {...(info && { "data-tooltip-info": info })}>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function PlacesView() {
  const t = useTranslations("admin.analysis.places");
  const [level, setLevel] = useState<PlaceLevel>("hub");
  const { rows, regions, avg, searches, hubs, rules, listings } = usePlaces(level);
  const name = usePlaceName(level);
  const [picked, setPicked] = useState<string | null>(null);
  const place = rows.find((r) => r.key === picked) ?? rows[0];
  const fillable = rows.filter((r) => r.houses >= 3).toSorted((a, b) => b.fillRate - a.fillRate);
  return (
    <div className="flex flex-col gap-(--adm-grid-gap)" data-places>
      <AdminSubTabs label={t("level")} value={level} onChange={(l) => (setLevel(l), setPicked(null))} tabs={PLACE_LEVELS.map((value) => ({ value, label: t(`levels.${value}`) }))} />
      <div className="grid gap-(--adm-grid-gap) lg:grid-cols-2 2xl:grid-cols-4">
        <Card title={t("world")} info={t("worldInfo")}>
          <BarList rows={REGIONS.map((r) => ({ key: r, label: t(`regions.${r}`), value: regions.find((x) => x.key === r)?.houses ?? 0, display: num(regions.find((x) => x.key === r)?.houses ?? 0) }))} />
          <HubRegionForm />
        </Card>
        <Card title={t("volume")} info={t("volumeInfo")}>
          <BarList rows={rows.slice(0, LIST).map((r) => ({ key: r.key, label: name(r.key), value: r.houses, display: num(r.houses) }))} />
        </Card>
        <Card title={t("value")} info={t("valueInfo")}>
          <BarList rows={rows.filter((r) => r.revenuePerFull !== null).toSorted((a, b) => b.revenuePerFull! - a.revenuePerFull!).slice(0, LIST).map((r) => ({ key: r.key, label: name(r.key), value: r.revenuePerFull!, display: eur(r.revenuePerFull!) }))} />
          {avg !== null && <p className="text-small text-muted">{t("avgPerFull", { value: eur(avg) })}</p>}
        </Card>
        <Card title={t("fill")} info={t("fillInfo")}>
          <p className="text-small font-semibold text-muted">{t("topFill")}</p>
          <BarList rows={fillable.slice(0, 3).map((r) => ({ key: r.key, label: name(r.key), value: r.fillRate, display: share(r.fillRate) }))} />
          <p className="text-small font-semibold text-muted">{t("flopFill")}</p>
          <BarList rows={fillable.slice(-3).toReversed().map((r) => ({ key: `f-${r.key}`, label: name(r.key), value: r.fillRate, display: share(r.fillRate) }))} />
        </Card>
        <Card title={t("labels")} info={t("labelsInfo")} className="lg:col-span-2">
          <LabelList rows={rows} name={name} />
          <RuleEditor rules={rules} />
        </Card>
        <Card title={t("searches")} info={t("searchesInfo")} className="lg:col-span-2">
          <SearchList rows={searches} />
        </Card>
        <Card title={t("topics")} info={t("topicsInfo")}>
          {place && (
            <>
              <AdminSort label={t("place")} value={place.key} onChange={setPicked} options={rows.map((r) => ({ value: r.key, label: name(r.key) }))} />
              <TopicFill row={place} />
            </>
          )}
        </Card>
        <Card title={t("focus")} info={t("focusInfo")}>
          <FocusHubs hubs={hubs} />
        </Card>
        <Card title={t("stays.title")} info={t("stays.info")} className="lg:col-span-2 2xl:col-span-4">
          <Stays records={listings} />
        </Card>
      </div>
      <AllNumbers rows={rows} name={name} />
    </div>
  );
}

/** A place's name: a region's German name, else the key. */
function usePlaceName(level: PlaceLevel) {
  const t = useTranslations("admin.analysis.places");
  return (key: string) => (key === "?" ? t("unknown") : level === "region" && (REGIONS as readonly string[]).includes(key) ? t(`regions.${key as RegionId}`) : key);
}

const LABEL_CLASS: Record<PlaceLabel, string> = {
  star: "bg-(--adm-page-fill) text-(--adm-page-on,var(--adm-icon-on))",
  motor: "bg-ink/12 text-ink",
  value: "bg-ink/6 text-ink",
  watch: "text-muted ring-1 ring-ink/12",
};

/** Einordnung: each place with its label as a capsule (no scatter plot). */
function LabelList({ rows, name }: { rows: readonly PlaceRow[]; name: (k: string) => string }) {
  const t = useTranslations("admin.analysis.places");
  const order = (l: PlaceLabel) => PLACE_LABELS.indexOf(l);
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {rows.toSorted((a, b) => order(a.label) - order(b.label) || b.houses - a.houses).map((r) => (
        <li key={r.key} className="flex items-center justify-between gap-3 border-b border-ink/6 py-2">
          <span className="min-w-0 truncate text-body text-ink">{name(r.key)}</span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="text-small tabular-nums text-muted">{t("labelLine", { houses: num(r.houses), fill: share(r.fillRate) })}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-small font-semibold", LABEL_CLASS[r.label])}>{t(`label.${r.label}`)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The three thresholds – editable, each change into the log. */
function RuleEditor({ rules }: { rules: PlaceRules }) {
  const t = useTranslations("admin.analysis.places");
  const actions = useAdminActions();
  const field = (key: keyof PlaceRules, value: number, step: number, show: (v: number) => string) => (
    <label className="flex items-center gap-2 text-small text-muted">
      {t(`rule.${key}`)}
      <span className="inline-flex items-center gap-1">
        <button type="button" className="adm-cap h-7 px-2" aria-label={t("less")} onClick={() => actions.setPlaceRule(key, Math.max(step, Math.round((value - step) * 100) / 100))}>
          −
        </button>
        <span className="min-w-12 text-center tabular-nums text-ink">{show(value)}</span>
        <button type="button" className="adm-cap h-7 px-2" aria-label={t("more")} onClick={() => actions.setPlaceRule(key, Math.round((value + step) * 100) / 100)}>
          +
        </button>
      </span>
    </label>
  );
  return (
    <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2" data-place-rules>
      {field("manyShare", rules.manyShare, 0.01, share)}
      {field("fillTarget", rules.fillTarget, 0.05, share)}
      {field("valueFactor", rules.valueFactor, 0.1, (v) => `${v.toLocaleString("de-DE")}×`)}
    </div>
  );
}

/** Gesucht, nicht gefunden: places by searches, with where the searchers come from; "Als Kandidat merken". */
function SearchList({ rows }: { rows: ReturnType<typeof noResultRows> }) {
  const t = useTranslations("admin.analysis.places");
  const data = useAdminData();
  const actions = useAdminActions();
  const kept = data.places?.candidates ?? [];
  const [writing, setWriting] = useState<NoResultRow | null>(null);
  if (rows.length === 0) return <p className="text-small text-muted">{t("searchesNone")}</p>;
  return (
    <>
    {writing && <WriteInterested row={writing} onClose={() => setWriting(null)} />}
    <ul className="flex flex-col">
      {rows.slice(0, 15).map((r) => (
        <li key={r.place} className="flex items-center justify-between gap-3 border-b border-ink/6 py-2">
          <span className="min-w-0">
            <span className="block truncate text-body text-ink">{r.place}</span>
            <span className="block truncate text-small text-muted">{r.countries.map((c) => (c.country === "?" ? t("unknown") : c.country)).join(" · ")}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="text-small tabular-nums text-muted">
              {t("searchCount", { count: r.searches })} · {t("notifyCount", { count: r.notify })}
            </span>
            <AdminButton onClick={() => setWriting(r)}>{t("write")}</AdminButton>
            <AdminButton variant={kept.includes(r.place) ? "secondary" : "primary"} onClick={() => actions.togglePlaceCandidate(r.place)}>
              {kept.includes(r.place) ? t("kept") : t("keep")}
            </AdminButton>
          </span>
        </li>
      ))}
    </ul>
    </>
  );
}

/**
 * "Interessenten anschreiben": the people who could open the House there – hosts (anyone who hosted) and everyone "in for" the place – get
 * the template (English, it goes to them) as a message from Simpulo Support; editable before sending.
 */
function WriteInterested({ row, onClose }: { row: NoResultRow; onClose: () => void }) {
  const t = useTranslations("admin.analysis.places");
  const store = useStore();
  const actions = useAdminActions();
  const [text, setText] = useState(() => t("template", { count: row.searches, place: row.place }));
  const slug = slugify(row.place);
  const ids = new Set([...store.stays.filter((s) => !s.isExample).map((s) => s.hostId), ...store.inFor.filter((x) => x.placeId === slug || x.placeId.startsWith(`${slug}`)).map((x) => x.userId)]);
  const people = store.users.filter((u) => ids.has(u.id));
  return (
    <Sheet open onClose={onClose} title={t("writeTitle", { place: row.place })} subtitle={t("writeTo", { count: people.length })}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className={cn(inputStyles, "h-auto py-3")} aria-label={t("writeText")} />
      <AdminDialogFooter onCancel={onClose} className="mt-6">
        <AdminButton
          variant="primary"
          disabled={!text.trim() || people.length === 0}
          onClick={() => {
            actions.messageInterested(row.place, people, text.trim());
            onClose();
          }}
        >
          {t("send", { count: people.length })}
        </AdminButton>
      </AdminDialogFooter>
    </Sheet>
  );
}

/** Ort × Thema: the chosen place's topics with their fill rate. */
function TopicFill({ row }: { row: PlaceRow }) {
  const t = useTranslations("admin.analysis.places");
  const f = useFormat();
  return <BarList rows={row.topics.map((x) => ({ key: x.topic, label: `${f.vibe(x.topic as Vibe)} · ${t("houses", { count: x.houses })}`, value: x.fill, display: share(x.fill) }))} />;
}

/** Fokus-Hubs: the places promoted on purpose – a switch each and the phase 1–4; Marketing filters by them. */
function FocusHubs({ hubs }: { hubs: readonly string[] }) {
  const t = useTranslations("admin.analysis.places");
  const data = useAdminData();
  const actions = useAdminActions();
  const focus = data.places?.focus ?? {};
  return (
    <ul className="flex flex-col" data-focus-hubs>
      {hubs.map((hub) => {
        const phase = focus[hub];
        return (
          <li key={hub} className="flex items-center justify-between gap-3 border-b border-ink/6 py-2">
            <span className="min-w-0 truncate text-body text-ink">{hub}</span>
            <span className="flex shrink-0 items-center gap-2">
              {phase !== undefined && (
                <span className="flex gap-1" role="radiogroup" aria-label={t("phase")}>
                  {FOCUS_PHASES.map((p) => (
                    <button key={p} type="button" role="radio" aria-checked={phase === p} onClick={() => actions.setFocusHub(hub, p)} className="adm-cap h-7 min-w-7 px-2" data-on={phase === p || undefined}>
                      {p}
                    </button>
                  ))}
                </span>
              )}
              <Switch on={phase !== undefined} label={t("focusSwitch", { hub })} onChange={(on) => actions.setFocusHub(hub, on ? 1 : null)} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A hub that isn't in the table yet: hub, country, region – into the admin's table. */
function HubRegionForm() {
  const t = useTranslations("admin.analysis.places");
  const actions = useAdminActions();
  const [hub, setHub] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState<RegionId>("europe");
  return (
    <details className="mt-auto text-small">
      <summary className="cursor-pointer font-semibold text-muted hover:text-ink">{t("addHub")}</summary>
      <div className="mt-2 flex flex-col gap-2">
        <input className={inputStyles} placeholder={t("hub")} aria-label={t("hub")} value={hub} onChange={(e) => setHub(e.target.value)} />
        <input className={inputStyles} placeholder={t("country")} aria-label={t("country")} value={country} onChange={(e) => setCountry(e.target.value)} />
        <AdminSort label={t("region")} value={region} onChange={setRegion} options={REGIONS.map((value) => ({ value, label: t(`regions.${value}`) }))} />
        <AdminButton
          variant="primary"
          disabled={!hub.trim() || !country.trim()}
          onClick={() => {
            actions.setHubRegion(hub.trim(), country.trim(), region);
            setHub("");
            setCountry("");
          }}
        >
          {t("save")}
        </AdminButton>
      </div>
    </details>
  );
}

/** Every number per place (point 3 of the brief), as one table – it scrolls in its own box. */
function AllNumbers({ rows, name }: { rows: readonly PlaceRow[]; name: (k: string) => string }) {
  const t = useTranslations("admin.analysis.places");
  const f = useFormat();
  const cols = ["houses", "full", "fillRate", "avgPrice", "volume", "revenue", "revenuePerFull", "exploreShare", "secondShare", "tags", "origins"] as const;
  return (
    <section className="flex flex-col gap-2" data-places-table>
      <h3 className="text-eyebrow uppercase text-muted">{t("all")}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-small">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 pr-4 font-semibold">{t("place")}</th>
              {cols.map((c) => (
                <th key={c} className="py-2 pr-4 font-semibold whitespace-nowrap">
                  {t(`col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-ink/6 text-ink">
                <td className="py-2 pr-4 whitespace-nowrap">{name(r.key)}</td>
                <td className="py-2 pr-4 tabular-nums">{num(r.houses)}</td>
                <td className="py-2 pr-4 tabular-nums">{num(r.full)}</td>
                <td className="py-2 pr-4 tabular-nums">{share(r.fillRate)}</td>
                <td className="py-2 pr-4 tabular-nums">{r.avgPrice === null ? "–" : eur(r.avgPrice)}</td>
                <td className="py-2 pr-4 tabular-nums">{eur(r.volume)}</td>
                <td className="py-2 pr-4 tabular-nums">{eur(r.revenue)}</td>
                <td className="py-2 pr-4 tabular-nums">{r.revenuePerFull === null ? "–" : eur(r.revenuePerFull)}</td>
                <td className="py-2 pr-4 tabular-nums">{r.exploreShare === null ? "–" : share(r.exploreShare)}</td>
                <td className="py-2 pr-4 tabular-nums">{r.secondShare === null ? "–" : share(r.secondShare)}</td>
                <td className="py-2 pr-4 whitespace-nowrap">{r.topics.slice(0, 3).map((x) => f.vibe(x.topic as Vibe)).join(", ")}</td>
                <td className="py-2 pr-4 whitespace-nowrap">{r.origins.map((o) => o.country).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Unterkünfte (CLAUDE.md "Unterkunfts-Links auswerten"): the sites as bars (Houses), the listings by Houses and fill rate – all places or one
 * (filter); with a place picked, the switch "Places crews loved" for Open a House there (off by default).
 */
function Stays({ records }: { records: readonly ListingRecord[] }) {
  const t = useTranslations("admin.analysis.places.stays");
  const data = useAdminData();
  const actions = useAdminActions();
  const places = [...new Set(records.map((r) => r.place))].toSorted();
  const [place, setPlace] = useState<string>("all");
  const shown = place === "all" ? records : records.filter((r) => r.place === place);
  const domains = topDomains(shown);
  const listings = topListings(shown).slice(0, 8);
  const loved = place === "all" ? [] : lovedListings(records, place);
  const on = place !== "all" && Boolean(data.places?.lovedPlaces?.[place]);
  if (records.length === 0) return <p className="text-small text-muted">{t("none")}</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSort<string> label={t("place")} value={place} onChange={setPlace} options={[{ value: "all", label: t("allPlaces") }, ...places.map((p) => ({ value: p, label: p }))]} />
        <span className="text-small text-muted">{t("count", { houses: num(shown.length), listings: num(new Set(shown.map((r) => r.key)).size) })}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-2">
          <p className="text-small font-semibold text-muted">{t("domains")}</p>
          <BarList rows={domains.slice(0, 6).map((d) => ({ key: d.domain, label: d.domain, value: d.houses, display: t("domainLine", { houses: num(d.houses), full: num(d.full) }) }))} />
        </div>
        <div className="min-w-0 overflow-x-auto">
          <p className="mb-2 text-small font-semibold text-muted">{t("listings")}</p>
          <table className="w-full min-w-[520px] text-left text-body">
            <thead className="text-small text-(--adm-label)">
              <tr className="h-8">
                <th className="font-normal">{t("listing")}</th>
                <th className="font-normal">{t("placeCol")}</th>
                <th className="text-right font-normal">{t("houses")}</th>
                <th className="text-right font-normal">{t("full")}</th>
                <th className="text-right font-normal">{t("fillRate")}</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.key} className="border-t border-ink/6">
                  <td className="max-w-[280px] py-1.5 pr-3">
                    <a href={l.url} target="_blank" rel="noreferrer" className="block truncate text-ink hover:underline">
                      {l.title ?? l.domain}
                    </a>
                    <span className="block text-small text-muted">{l.domain}</span>
                  </td>
                  <td className="py-1.5 pr-3 text-muted">{l.place}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{num(l.houses)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{num(l.full)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{share(l.fillRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {place !== "all" && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/8 pt-3">
          <span className="text-body text-ink">
            {t("lovedSwitch", { place })}
            <span className="block text-small text-muted">{t("lovedText", { count: loved.length, min: LOVED_MIN_FULL })}</span>
          </span>
          <Switch on={on} onChange={(next) => actions.setLovedPlace(place, next)} label={t("lovedSwitch", { place })} />
        </div>
      )}
    </div>
  );
}
