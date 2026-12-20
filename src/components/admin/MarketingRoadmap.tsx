"use client";

// Admin › Marketing › Marketing-Fahrplan (CLAUDE.md "Marketing-Fahrplan"): read only – the creator-first plan from
// lib/data/marketingRoadmap.ts: Grundsätze · Strategie · Creator-Programm · Content-Kit · Teilen durch Nutzer · Eigenes Profil ·
// Creator-Ansprache (funnel, sources, the message template) · Fahrplan as a timeline. Links to Fundament, Strategie and the Creator-Liste –
// nothing repeated from them. Calm cards, the page colour only in titles and bars.
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import { HUB_LOCATIONS } from "@/config/hubs";
import { copyText } from "@/lib/clipboard";
import { roadmap } from "@/lib/data/marketingRoadmap";
import { AdminButton } from "./AdminButton";

const CARD = "adm-tile flex flex-col gap-3 rounded-2xl p-5";
const LINK = "text-ink underline-offset-4 hover:underline";

function Card({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={`roadmap-${id}`} data-roadmap={id} className={`${CARD} ${className ?? ""}`}>
      <h2 id={`roadmap-${id}`} className="adm-page-title text-body-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

const List = ({ items }: { items: readonly string[] }) => (
  <ul className="flex flex-col gap-1.5 text-body text-ink">
    {items.map((x) => (
      <li key={x} className="flex gap-2">
        <span aria-hidden className="text-muted">
          ·
        </span>
        <span>{x}</span>
      </li>
    ))}
  </ul>
);

export function MarketingRoadmap() {
  const t = useTranslations("admin.roadmapPlan");
  const r = roadmap;
  return (
    <div data-marketing-roadmap className="flex flex-col gap-(--adm-grid-gap)">
      <p className="text-small text-muted">
        {r.intro}{" "}
        <Link href="/admin/marketing?topic=foundation" className={LINK}>
          {t("toFoundation")}
        </Link>{" "}
        ·{" "}
        <Link href="/admin/marketing?topic=strategy" className={LINK}>
          {t("toStrategy")}
        </Link>
      </p>
      <div className="grid gap-(--adm-grid-gap) lg:grid-cols-2">
        <Card id="principles" title={t("principles")}>
          <List items={r.principles} />
          <p className="text-small text-muted">{t("hubs")}</p>
          <ul className="flex flex-wrap gap-2">
            {HUB_LOCATIONS.map((h) => (
              <li key={h} className="rounded-full bg-(--fill) px-3 py-1 text-small text-ink">
                {h}
              </li>
            ))}
          </ul>
        </Card>
        <Card id="strategy" title={t("strategy")}>
          <List items={r.strategy.points} />
          <blockquote className="border-l-2 border-(--adm-page-color) pl-3 text-body text-ink">{r.strategy.pitch}</blockquote>
        </Card>
        <Card id="program" title={t("program")}>
          <List items={r.program.rules} />
          <p className="text-small font-semibold text-muted">{t("founding")}</p>
          <List items={r.program.founding} />
          <p className="text-small font-semibold text-muted">{t("agreement")}</p>
          <List items={r.program.agreement} />
          <p className="text-body text-ink">{r.program.landing}</p>
          <p className="text-small font-semibold text-muted">{t("platforms")}</p>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-body">
            {r.program.platforms.map((p) => (
              <div key={p.platform} className="contents">
                <dt className="text-muted">{p.platform}</dt>
                <dd className="text-ink">{p.how}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card id="contentKit" title={t("contentKit")}>
          <ol className="flex flex-col gap-1.5 text-body text-ink">
            {r.contentKit.items.map((x, i) => (
              <li key={x.title} className="flex gap-2">
                <span className="w-5 tabular-nums text-muted">{i + 1}</span>
                <span>
                  {x.title}
                  {x.note && <span className="text-small font-semibold text-(--adm-page-color)"> · {x.note}</span>}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-small text-muted">{r.contentKit.rule}</p>
        </Card>
        <Card id="userSharing" title={t("userSharing")}>
          <List items={r.userSharing} />
        </Card>
        <Card id="ownProfile" title={t("ownProfile")}>
          <p className="text-body font-semibold text-ink">{r.ownProfile.goal}</p>
          <List items={r.ownProfile.points} />
          <p className="text-body text-ink">{r.ownProfile.video}</p>
          <List items={r.ownProfile.channel} />
        </Card>
        <Card id="outreach" title={t("outreach")} className="lg:col-span-2">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <ul className="flex flex-col gap-2">
                {r.outreach.funnel.map((f) => (
                  <li key={f.label} className="flex flex-col gap-1">
                    <span className="flex justify-between text-small">
                      <span className="text-muted">{f.label}</span>
                      <span className="font-semibold text-ink">{f.value}</span>
                    </span>
                    <span className="h-2 rounded-full bg-(--adm-chart-track)">
                      <span className="block h-2 rounded-full bg-(--adm-page-color)" style={{ width: `${f.width}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-small font-semibold text-muted">{t("sources")}</p>
              <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-body">
                {r.outreach.sources.map((s) => (
                  <div key={s.platform} className="contents">
                    <dt className="text-muted">{s.platform}</dt>
                    <dd className="text-ink">{s.where}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-body text-ink">{r.outreach.rule}</p>
              <Link href="/admin/marketing?topic=creatorList" className={LINK}>
                {t("toList")}
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-small font-semibold text-muted">{t("template")}</p>
              <pre className="whitespace-pre-wrap rounded-xl bg-(--fill) p-4 font-sans text-small text-ink">{r.outreach.template}</pre>
              <p className="text-small text-muted">{t("templateNote")}</p>
              <AdminButton variant="secondary" className="self-start" onClick={() => void copyText(r.outreach.template)}>
                {t("copy")}
              </AdminButton>
            </div>
          </div>
        </Card>
        <Card id="timeline" title={t("timeline")} className="lg:col-span-2">
          <ol className="grid gap-3 md:grid-cols-5">
            {r.timeline.map((step) => (
              <li key={step.when} className="flex flex-col gap-1.5 border-t-2 border-(--adm-page-color) pt-2">
                <span className="text-body font-semibold text-ink">{step.when}</span>
                {step.effort && <span className="text-small text-muted">{step.effort}</span>}
                <List items={step.items} />
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
