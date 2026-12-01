"use client";

// Admin › Vision › Markt › Konkurrenz: the assessment from config/admin/competition.ts – calm like Apple: spacing and fine lines, no boxes,
// no traffic-light colours. The ranking as a table (danger as 1–5 dots, the goal as a neutral capsule), the layers as five columns
// (today · takes · leaves), what to watch, and the rule and the protection as quotes.
import { useTranslations } from "next-intl";
import { competition } from "@/config/admin/competition";

const H = "mb-3 text-small font-semibold uppercase text-(--adm-label)";

function Danger({ level }: { level: number }) {
  const t = useTranslations("admin.visionCompetition");
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={t("dangerOf", { level })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden className={i <= level ? "size-2 rounded-full bg-ink/75" : "size-2 rounded-full border border-ink/30"} />
      ))}
    </span>
  );
}

export function CompetitionView() {
  const t = useTranslations("admin.visionCompetition");
  const cell = "py-3 pr-4 align-top text-body text-ink";
  return (
    <section data-competition aria-labelledby="competition" className="flex max-w-[1200px] flex-col gap-(--adm-section)">
      <h2 id="competition" className="text-h3 text-ink">
        {t("title")}
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-ink/8">
              {(["danger", "who", "why", "answer", "goal"] as const).map((k) => (
                <th key={k} scope="col" className="pb-2 pr-4 text-small font-semibold text-(--adm-label)">
                  {t(`cols.${k}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {competition.rangliste.map((r) => (
              <tr key={r.wer} className="border-b border-ink/8">
                <td className={`${cell} w-24 pt-4`}>
                  <Danger level={r.gefahr} />
                </td>
                <td className={`${cell} font-semibold`}>{r.wer}</td>
                <td className={`${cell} text-muted`}>{r.warum}</td>
                <td className={cell}>{r.antwort}</td>
                <td className={`${cell} w-32`}>
                  <span className="inline-flex whitespace-nowrap rounded-full bg-ink/6 px-2.5 py-0.5 text-small text-ink">{r.ziel}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <h3 className={H}>{t("layers")}</h3>
        <div className="grid border-t border-ink/8 md:grid-cols-5">
          {competition.schichten.map((s) => (
            <dl key={s.bereich} className="flex flex-col gap-2 border-b border-ink/8 py-3 md:border-b-0 md:border-l md:px-4 md:first:border-l-0 md:first:pl-0">
              <dt className="text-body font-semibold text-ink">{s.bereich}</dt>
              {(["heute", "nimmt", "laesst"] as const).map((k) => (
                <dd key={k} className="flex flex-col">
                  <span className="text-small text-muted">{t(`rows.${k}`)}</span>
                  <span className="text-body text-ink">{s[k]}</span>
                </dd>
              ))}
            </dl>
          ))}
        </div>
      </div>
      <div>
        <h3 className={H}>{t("watch")}</h3>
        <dl className="flex flex-col border-t border-ink/8">
          {competition.beobachten.map((b) => (
            <div key={b.wer} className="grid gap-1 border-b border-ink/8 py-2.5 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-4">
              <dt className="text-body font-semibold text-ink">{b.wer}</dt>
              <dd className="text-body text-ink">{b.was}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {([["rule", competition.regel], ["guard", competition.schutz]] as const).map(([k, text]) => (
            <figure key={k} className="border-l-2 border-ink/15 pl-4">
              <figcaption className="text-small text-muted">{t(k)}</figcaption>
              <blockquote className="mt-1 text-body-lg text-ink">„{text}“</blockquote>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
