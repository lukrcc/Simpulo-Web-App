"use client";

// Admin › Vision › Fundament (?topic=fundament): the basic decision on entering the market, from config/admin/foundation.ts – calm like Apple:
// only spacing and fine lines, no boxes. The fact sheet, the two kinds of House beside the places, the phases as a strip of four, the way to
// Places as three steps, the parked fields and the guiding question as a quote.
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { foundation } from "@/config/admin/foundation";
import { num } from "@/lib/i18n/adminFormat";

export function FoundationView() {
  const t = useTranslations("admin.visionFoundation");
  const h = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";
  return (
    <div data-foundation className="flex max-w-[1100px] flex-col gap-(--adm-section)">
      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-6 border-t border-ink/8">
        {foundation.steckbrief.map((r) => (
          <div key={r.label} className="col-span-2 grid grid-cols-subgrid border-b border-ink/8 py-2.5">
            <dt className="text-body text-muted">{r.label}</dt>
            <dd className="text-body text-ink">{r.value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-(--adm-section) split:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <h3 className={h}>{t("houseTypes")}</h3>
          <div className="grid gap-6 md:grid-cols-2">
            {foundation.houseArten.map((a) => (
              <div key={a.name} className="flex flex-col gap-1">
                <p className="text-h3 text-ink">{a.name}</p>
                <p className="text-body text-ink">{a.what}</p>
                <p className="text-small text-muted">{a.share}</p>
                <p className="mt-1 text-small text-ink">
                  <span className="font-semibold text-(--adm-page-color)">{a.role}</span> · {a.roleText}
                </p>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h3 className={h}>{t("places")}</h3>
          <dl className="flex flex-col">
            {foundation.orte.map((o) => (
              <div key={o.label} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-ink/8 py-2 first:border-t">
                <dt className="text-body font-semibold text-ink">{o.label}</dt>
                <dd className="text-body text-ink">{o.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section>
        <h3 className={h}>{t("phases")}</h3>
        <ol className="grid border-t border-ink/8 md:grid-cols-4">
          {foundation.phasen.map((p) => (
            <li key={p.no} className="flex flex-col gap-1 border-b border-ink/8 py-3 md:border-b-0 md:border-l md:px-4 md:first:border-l-0 md:first:pl-0">
              <span className="text-small text-muted">{t("phase", { no: p.no })}</span>
              <span className="text-body font-semibold text-ink">{p.places}</span>
              <span className="text-body tabular-nums text-ink">{t("mark", { from: num(p.from), to: num(p.to) })}</span>
              <span className="text-small text-(--adm-page-color)">{p.goal}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-small text-muted">{t("phasesNote")}</p>
      </section>
      <section>
        <h3 className={h}>{t("way")}</h3>
        <ol className="flex flex-col gap-3 md:flex-row md:items-start">
          {foundation.weg.stufen.map((s, i) => (
            <li key={s.title} className="flex flex-1 items-start gap-3">
              <span className="flex flex-col gap-0.5">
                <span className="text-small text-muted">{t("step", { no: i + 1 })}</span>
                <span className="text-body font-semibold text-ink">{s.title}</span>
                <span className="text-small text-muted">{s.text}</span>
              </span>
              {i < foundation.weg.stufen.length - 1 && <ArrowRight className="mt-6 hidden size-5 shrink-0 text-(--adm-page-color) md:block" aria-hidden />}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-body text-ink">{foundation.weg.hinweis}</p>
      </section>
      <section>
        <h3 className={h}>{t("parked")}</h3>
        <dl className="flex flex-col">
          {foundation.parkliste.map((p) => (
            <div key={p.field} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 border-b border-ink/8 py-2 first:border-t">
              <dt className="text-body text-ink">{p.field}</dt>
              <dd className="flex flex-wrap items-baseline gap-2 text-body text-muted">
                {p.when}
                {"status" in p && p.status ? <span className="rounded-full bg-ink/6 px-2 py-0.5 text-small text-ink">{p.status}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <blockquote className="border-l-2 border-(--adm-page-color) pl-4 text-h3 text-ink">„{foundation.leitfrage}“</blockquote>
    </div>
  );
}
