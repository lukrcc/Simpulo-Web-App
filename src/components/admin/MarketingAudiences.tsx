"use client";

// Admin › Marketing › Zielgruppen (CLAUDE.md "Marketing › Zielgruppen"): three cards side by side – Teilnehmer · Hosts · Owner, each with its
// question, what interests them, the channel and its share of the content – a small card "Hinter den Kulissen" under them, and the posted
// mix (actual) against the target share per group as bars. The words are data (lib/data/marketingAudiences.ts).
import { useTranslations } from "next-intl";
import { BEHIND_THE_SCENES, CONTENT_MIX_KEYS, MARKETING_AUDIENCES, MOCK_POSTED_BY_AUDIENCE, targetShareOf, type ContentMixKey } from "@/lib/data/marketingAudiences";
import { num } from "@/lib/i18n/adminFormat";

const pct = (x: number) => `${num(Math.round(x * 100))} %`;

/** The posted mix (actual shares, 0–1) – mock until posts carry their group. */
export function contentMix(): Record<ContentMixKey, number> {
  const total = CONTENT_MIX_KEYS.reduce((s, k) => s + MOCK_POSTED_BY_AUDIENCE[k], 0) || 1;
  return Object.fromEntries(CONTENT_MIX_KEYS.map((k) => [k, MOCK_POSTED_BY_AUDIENCE[k] / total])) as Record<ContentMixKey, number>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-small text-muted">{label}</span>
      <span className="text-body text-ink">{children}</span>
    </div>
  );
}

export function MarketingAudiences() {
  const t = useTranslations("admin.marketing.audiences");
  const mix = contentMix();
  const label = (k: ContentMixKey) => (k === "backstage" ? t("backstage") : MARKETING_AUDIENCES.find((a) => a.id === k)!.title);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 split:grid-cols-3">
        {MARKETING_AUDIENCES.map((a) => (
          <section key={a.id} className="flex flex-col gap-4 rounded-xl bg-(--adm-block) p-5">
            <div>
              <h2 className="adm-page-title text-h3">{a.title}</h2>
              <p className="mt-0.5 text-small text-muted">{a.who}</p>
            </div>
            <Field label={t("question")}>„{a.question}“</Field>
            <Field label={t("interests")}>{a.interests.join(" · ")}</Field>
            <Field label={t("channel")}>{a.channels.join(" · ")}</Field>
            <Field label={t("share")}>{a.share === null ? t("side") : t("about", { share: pct(a.share) })}</Field>
          </section>
        ))}
      </div>
      <section className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-xl bg-(--adm-block) px-5 py-4">
        <h2 className="text-body font-semibold text-ink">{t("backstage")}</h2>
        <span className="text-body text-ink">{t("about", { share: pct(BEHIND_THE_SCENES.share) })}</span>
        <span className="text-small text-muted">{BEHIND_THE_SCENES.text}</span>
      </section>
      <section className="rounded-xl bg-(--adm-block) p-5">
        <h2 className="mb-1 text-h3 text-ink" data-tooltip-info={t("mixInfo")}>
          {t("mix")}
        </h2>
        <p className="mb-4 text-small text-muted">{t("mixLine")}</p>
        <ul className="flex flex-col gap-4">
          {CONTENT_MIX_KEYS.map((k) => {
            const target = targetShareOf(k);
            return (
              <li key={k} className="grid items-center gap-x-4 gap-y-1 split:grid-cols-[10rem_minmax(0,1fr)_9rem]">
                <span className="text-body text-ink">{label(k)}</span>
                <span aria-hidden className="relative block h-3 rounded-[4px] bg-adm-chart-track">
                  <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${mix[k] * 100}%` }} />
                  {target > 0 && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ink/60" style={{ left: `${target * 100}%` }} />}
                </span>
                <span className="text-small tabular-nums text-ink">
                  {t("isTarget", { is: pct(mix[k]), target: target > 0 ? pct(target) : t("side") })}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
