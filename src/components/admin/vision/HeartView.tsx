// Admin › Vision › Herzstück (?topic=herz, CLAUDE.md "Vision › Herzstück: Geldfluss & Ort"): display only. The flow as a small graphic (five
// steps with arrows, the lock until the receipt), then place, price, risks and protection, later and open – calm, only spacing and fine
// lines, the page colour only on the flow's steps. Words from config/admin/heart.ts.
import { ArrowRight, Lock, LockOpen } from "lucide-react";
import { heart } from "@/config/admin/heart";

const H = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";

export function HeartView() {
  return (
    <div data-heart className="flex max-w-[1100px] flex-col gap-(--adm-section)">
      <p className="text-adm-motto text-ink">{heart.leitfrage}</p>

      {/* a) Ablauf: five steps, the payout locked until the receipt. */}
      <section aria-label="Ablauf">
        <h3 className={H}>Ablauf</h3>
        <ol className="flex flex-col gap-2 split:flex-row split:items-stretch">
          {heart.ablauf.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2 split:flex-1">
              <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-xl border border-(--adm-page-color)/40 bg-(--adm-page-color)/8 px-3 py-2.5 split:h-full">
                <span className="flex items-center gap-1.5 text-body font-semibold text-ink">
                  <span className="text-small tabular-nums text-(--adm-page-color)">{i + 1}</span>
                  {s.label}
                  {i === 1 && <Lock aria-label="gesperrt" className="size-3.5 text-muted" />}
                  {i === heart.ablauf.length - 1 && <LockOpen aria-label="frei" className="size-3.5 text-muted" />}
                </span>
                <span className="text-small text-muted">{s.detail}</span>
              </div>
              {i < heart.ablauf.length - 1 && <ArrowRight aria-hidden className="hidden size-4 shrink-0 text-muted split:block" />}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-(--adm-section) split:grid-cols-2">
        {/* b) Ort */}
        <section>
          <h3 className={H}>Ort</h3>
          <dl className="grid grid-cols-[5rem_minmax(0,1fr)] border-t border-ink/8">
            {heart.ort.map((r) => (
              <div key={r.weg} className="col-span-2 grid grid-cols-subgrid border-b border-ink/8 py-2.5">
                <dt className="text-body font-semibold text-ink">{r.weg}</dt>
                <dd className="text-body text-ink">{r.text}</dd>
              </div>
            ))}
          </dl>
        </section>
        {/* c) Preis */}
        <section>
          <h3 className={H}>Preis</h3>
          <ul className="flex flex-col border-t border-ink/8">
            {heart.preis.map((p) => (
              <li key={p} className="border-b border-ink/8 py-2.5 text-body text-ink">
                {p}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* d) Risiken + Schutz */}
      <section>
        <h3 className={H}>Risiken und Schutz</h3>
        <dl className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)] gap-x-6 border-t border-ink/8">
          {heart.risiken.map((r) => (
            <div key={r.risiko} className="col-span-2 grid grid-cols-subgrid border-b border-ink/8 py-2.5">
              <dt className="text-body text-muted">{r.risiko}</dt>
              <dd className="text-body text-ink">→ {r.schutz}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Koenigsweg />

      <div className="grid gap-(--adm-section) split:grid-cols-2">
        {/* e) Später */}
        <section>
          <h3 className={H}>Später</h3>
          {heart.spaeter.map((s) => (
            <p key={s.text} className="text-body text-ink">
              <span className="font-semibold">{s.text}</span> <span className="text-muted">· {s.detail}</span>
            </p>
          ))}
        </section>
        {/* f) Offen */}
        <section>
          <h3 className={H}>Offen</h3>
          {heart.offen.map((o) => (
            <p key={o.frage} className="text-body text-ink">
              {o.frage} <span className="text-muted">Empfehlung:</span> <span className="font-semibold">{o.empfehlung}</span>
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}

/** Königsweg (CLAUDE.md "Vision › Herzstück"): the virtual card per House – before and after as two rows of steps, the advantages, the costs,
 *  the open questions and when to start. Status capsule "Später". Display only. */
function Koenigsweg() {
  const k = heart.koenigsweg;
  const flow = (steps: readonly string[], tone: "before" | "after") => (
    <ol className="flex flex-col gap-2 split:flex-row split:items-stretch">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2 split:flex-1">
          <span
            className={
              tone === "after"
                ? "flex min-w-0 flex-1 items-center rounded-xl border border-(--adm-page-color)/40 bg-(--adm-page-color)/8 px-3 py-2.5 text-body text-ink split:h-full"
                : "flex min-w-0 flex-1 items-center rounded-xl border border-ink/10 px-3 py-2.5 text-body text-muted split:h-full"
            }
          >
            {s}
          </span>
          {i < steps.length - 1 && <ArrowRight aria-hidden className="hidden size-4 shrink-0 text-muted split:block" />}
        </li>
      ))}
    </ol>
  );
  return (
    <section aria-label={k.titel} className="flex flex-col gap-5 border-t border-ink/8 pt-(--adm-section)">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-h3 text-ink">{k.titel}</h3>
        <span className="rounded-full bg-ink/8 px-2.5 py-0.5 text-small font-semibold text-muted">{k.status}</span>
      </div>
      <div className="flex flex-col gap-2">
        <p className={H}>Vorher</p>
        {flow(k.vorher, "before")}
      </div>
      <div className="flex flex-col gap-2">
        <p className={H}>Nachher</p>
        {flow(k.nachher, "after")}
      </div>
      <div className="grid gap-(--adm-section) split:grid-cols-2">
        <section>
          <h4 className={H}>Vorteile</h4>
          <ul className="flex flex-col border-t border-ink/8">
            {k.vorteile.map((v) => (
              <li key={v} className="border-b border-ink/8 py-2.5 text-body text-ink">
                {v}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h4 className={H}>Kosten</h4>
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 border-t border-ink/8">
            {k.kosten.map((c) => (
              <div key={c.was} className="col-span-2 grid grid-cols-subgrid border-b border-ink/8 py-2.5">
                <dt className="text-body text-muted">{c.was}</dt>
                <dd className="text-body font-semibold tabular-nums text-ink">{c.preis}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-small text-muted">{k.kostenHinweis}</p>
        </section>
        <section>
          <h4 className={H}>Offene Fragen</h4>
          <ul className="flex flex-col border-t border-ink/8">
            {k.offen.map((q) => (
              <li key={q} className="border-b border-ink/8 py-2.5 text-body text-ink">
                {q}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h4 className={H}>Wann angehen</h4>
          <ul className="flex flex-col border-t border-ink/8">
            {k.ausloeser.map((a) => (
              <li key={a} className="border-b border-ink/8 py-2.5 text-body text-ink">
                {a}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-body text-ink">
            <span className="text-muted">Dann:</span> <span className="font-semibold">{k.dann}</span>
          </p>
        </section>
      </div>
    </section>
  );
}
