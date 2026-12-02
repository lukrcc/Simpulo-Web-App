"use client";

// Admin › Geld › Zahlungsfluss (CLAUDE.md "Geld › Zahlungsfluss"): a page to look up how money moves – eight cards, no live numbers, no ⓘ.
// The pool and the steps as simple flow graphics in the page's colour (SVG / HTML, no charts); tables, lists, the open questions as a
// checklist (state saved). Every text editable ("Bearbeiten" on each card – lists one entry per line, table cells split by " · "). The start
// texts in config/admin/paymentFlow.ts, the edits in AdminData.paymentFlow.
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { PAYMENT_FLOW, PAYMENT_FLOW_CARDS, PAYMENT_FLOW_DONE_STEPS, type FlowCard, type FlowCardId } from "@/config/admin/paymentFlow";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { APP_MODE } from "@/lib/appMode";
import { cn } from "@/lib/utils";
import { AdminButton, AdminDialogFooter } from "./AdminButton";

const cells = (row: string) => row.split(" · ").map((c) => c.trim());
const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

function Card({ id, card, onEdit, wide = false, children }: { id: FlowCardId; card: FlowCard; onEdit: () => void; wide?: boolean; children: ReactNode }) {
  const t = useTranslations("admin.paymentFlow");
  return (
    <section data-flow-card={id} className={cn("adm-tile flex min-w-0 flex-col gap-4 rounded-2xl p-5", wide && "lg:col-span-2")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="adm-page-title text-body font-semibold">{card.title}</h3>
        <AdminButton onClick={onEdit}>{t("edit")}</AdminButton>
      </div>
      {children}
    </section>
  );
}

const Motto = ({ text }: { text?: string }) => (text ? <p className="border-t border-ink/8 pt-3 text-body-lg text-ink">{text}</p> : null);

export function PaymentFlow() {
  const data = useAdminData();
  const actions = useAdminActions();
  const [editing, setEditing] = useState<FlowCardId | null>(null);
  const card = (id: FlowCardId): FlowCard => data.paymentFlow?.[id] ?? PAYMENT_FLOW[id];
  const t = useTranslations("admin.paymentFlow");
  const body: Record<FlowCardId, ReactNode> = {
    pool: <PoolGraphic card={card("pool")} />,
    steps: <Steps card={card("steps")} />,
    needs: <Table head={[card("needs").text.who, card("needs").text.need, card("needs").text.when]} rows={card("needs").lists.rows} motto={card("needs").text.motto} />,
    hostTypes: <Table head={["", card("hostTypes").text.left, card("hostTypes").text.right]} rows={card("hostTypes").lists.rows} firstStrong />,
    safety: (
      <ul className="flex flex-col">
        {card("safety").lists.items.map((x) => (
          <li key={x} className="flex items-start gap-2.5 border-t border-ink/8 py-2 text-body text-ink first:border-t-0">
            <Check aria-hidden className="mt-1 size-4 shrink-0 text-adm-chart-primary" />
            {x}
          </li>
        ))}
      </ul>
    ),
    late: (
      <ul className="flex flex-col gap-3">
        {card("late").lists.cases.map((row) => {
          const [title, ...rest] = cells(row);
          return (
            <li key={row}>
              <p className="text-body font-semibold text-ink">{title}</p>
              <p className="text-body text-muted">{rest.join(" · ")}</p>
            </li>
          );
        })}
      </ul>
    ),
    blocks: <Table head={[card("blocks").text.block, card("blocks").text.what, card("blocks").text.state]} rows={card("blocks").lists.rows} motto={card("blocks").text.motto} firstStrong />,
    status: <Status card={card("status")} checks={data.paymentFlowChecks ?? {}} onCheck={(key, done) => actions.setPaymentFlowCheck(key, done)} />,
  };
  const wide: FlowCardId[] = ["pool", "steps"];
  return (
    <div data-payment-flow className="grid gap-(--adm-grid-gap) lg:grid-cols-2">
      {PAYMENT_FLOW_CARDS.map((id) => (
        <Card key={id} id={id} card={card(id)} wide={wide.includes(id)} onEdit={() => setEditing(id)}>
          {body[id]}
        </Card>
      ))}
      <Sheet variant="panel" open={editing !== null} onClose={() => setEditing(null)} title={editing ? card(editing).title : t("edit")}>
        {editing && (
          <EditCard
            key={editing}
            card={card(editing)}
            onCancel={() => setEditing(null)}
            onSave={(next) => {
              actions.setPaymentFlowCard(editing, next);
              setEditing(null);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

/** Guests → the House's pool (the host's account at the provider) → host → the place; Simpulo's 10 % branching off each payment. */
function PoolGraphic({ card }: { card: FlowCard }) {
  const guests = card.lists.guests.slice(0, 4);
  const box = "fill-[color-mix(in_srgb,var(--adm-page-color)_10%,transparent)] stroke-(--adm-page-color)";
  const text = "fill-(--text) text-[15px]";
  const muted = "fill-(--text-muted) text-[12px]";
  const gy = (i: number) => 28 + i * (150 / Math.max(1, guests.length - 1 || 1));
  return (
    <div className="flex flex-col gap-3">
      <div className="min-w-0 overflow-x-auto">
        <svg viewBox="0 0 960 250" className="w-full min-w-[640px]" role="img" aria-label={`${guests.join(", ")} → ${card.text.pool} → ${card.text.host} → ${card.text.place}`}>
          <defs>
            <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" className="fill-(--adm-page-color)" />
            </marker>
          </defs>
          {guests.map((g, i) => (
            <g key={g}>
              <rect x="10" y={gy(i)} width="130" height="40" rx="20" className={box} strokeWidth="1.5" />
              <text x="75" y={gy(i) + 25} textAnchor="middle" className={text}>{g}</text>
              <path d={`M140 ${gy(i) + 20} C 210 ${gy(i) + 20}, 220 118, 300 118`} fill="none" className="stroke-(--adm-page-color)" strokeWidth="1.75" markerEnd="url(#flow-arrow)" />
              <path d={`M190 ${gy(i) + 20 + (118 - gy(i) - 20) * 0.35} L 230 222`} fill="none" className="stroke-(--adm-page-color)" strokeWidth="1.25" strokeDasharray="4 4" />
            </g>
          ))}
          <rect x="160" y="206" width="150" height="34" rx="17" className="fill-(--adm-page-color)" />
          <text x="235" y="228" textAnchor="middle" className="fill-(--adm-on-page-fill) text-[14px] font-semibold">{card.text.fee}</text>
          <rect x="302" y="78" width="220" height="80" rx="16" className={box} strokeWidth="2" />
          <text x="412" y="112" textAnchor="middle" className={cn(text, "font-semibold")}>{card.text.pool}</text>
          <text x="412" y="134" textAnchor="middle" className={muted}>{card.text.poolNote}</text>
          <path d="M522 118 L 600 118" className="stroke-(--adm-page-color)" strokeWidth="1.75" markerEnd="url(#flow-arrow)" />
          <rect x="602" y="98" width="120" height="40" rx="20" className={box} strokeWidth="1.5" />
          <text x="662" y="123" textAnchor="middle" className={text}>{card.text.host}</text>
          <path d="M722 118 L 778 118" className="stroke-(--adm-page-color)" strokeWidth="1.75" markerEnd="url(#flow-arrow)" />
          <rect x="780" y="88" width="170" height="60" rx="16" className={box} strokeWidth="1.5" />
          <text x="865" y="114" textAnchor="middle" className={text}>{card.text.place}</text>
          <text x="865" y="134" textAnchor="middle" className={muted}>{card.text.placeNote}</text>
        </svg>
      </div>
      <Motto text={card.text.motto} />
    </div>
  );
}

/** The five steps as a timeline: number, name, then what happens, where the money is, who may leave. */
function Steps({ card }: { card: FlowCard }) {
  const rows = card.lists.rows.map(cells);
  return (
    <ol className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
      {rows.map(([name, what, where, leave], i) => (
        <li key={`${i}-${name}`} className="flex min-w-0 flex-col gap-2">
          <span className="flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-(--adm-page-color) text-small font-semibold text-(--adm-on-page-fill)">{i + 1}</span>
            {i < rows.length - 1 && <span aria-hidden className="hidden h-0.5 flex-1 rounded-full bg-(--adm-page-color)/40 md:block" />}
          </span>
          <span className="text-body font-semibold text-ink">{name}</span>
          {[
            [card.text.what, what],
            [card.text.where, where],
            [card.text.leave, leave],
          ].map(([label, value]) => (
            <span key={label} className="flex flex-col">
              <span className="text-small text-muted">{label}</span>
              <span className="text-small text-ink">{value || "–"}</span>
            </span>
          ))}
        </li>
      ))}
    </ol>
  );
}

function Table({ head, rows, motto, firstStrong = false }: { head: string[]; rows: string[]; motto?: string; firstStrong?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full text-left text-small">
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={`${i}-${h}`} className="pb-2 pr-3 font-normal text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row} className="border-t border-ink/8 align-top">
                {cells(row).map((c, i) => (
                  <td key={i} className={cn("py-2 pr-3 text-body text-ink", i === 0 && firstStrong && "font-semibold")}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Motto text={motto} />
    </div>
  );
}

/** The road (mock done → Firebase → test mode → live) and the open questions, ticked and saved. */
function Status({ card, checks, onCheck }: { card: FlowCard; checks: Record<string, boolean>; onCheck: (key: string, done: boolean) => void }) {
  const t = useTranslations("admin.paymentFlow");
  const groups = new Map<string, string[]>();
  for (const q of card.lists.questions) {
    const [group, ...rest] = cells(q);
    groups.set(group, [...(groups.get(group) ?? []), rest.join(" · ") || group]);
  }
  const open = card.lists.questions.filter((q) => !checks[q]).length;
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-wrap items-center gap-2">
        {card.lists.roadmap.map((step, i) => (
          <li key={step} className="flex items-center gap-2">
            <span className={cn("rounded-full px-3 py-1 text-small", i < PAYMENT_FLOW_DONE_STEPS ? "bg-(--adm-page-color) font-semibold text-(--adm-on-page-fill)" : "bg-ink/6 text-ink")}>{step}</span>
            {i < card.lists.roadmap.length - 1 && <ArrowRight aria-hidden className="size-3.5 text-muted" />}
          </li>
        ))}
      </ol>
      <p className="text-small text-muted">{card.text.file}</p>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body font-semibold text-ink">{card.text.questions}</p>
        <p className="text-small text-muted">{t("open", { open, total: card.lists.questions.length })}</p>
      </div>
      {[...groups].map(([group, qs]) => (
        <div key={group} className="flex flex-col">
          <p className="text-small font-semibold text-(--adm-label)">{group}</p>
          {qs.map((q) => {
            const key = `${group} · ${q}`;
            const done = Boolean(checks[key]);
            return (
              <label key={key} className="flex cursor-pointer items-start gap-2.5 py-1.5 text-body text-ink" data-flow-question>
                <input type="checkbox" checked={done} onChange={(e) => onCheck(key, e.target.checked)} className="mt-1 size-4 shrink-0 accent-(--adm-page-color)" />
                <span className={cn(done && "text-muted line-through")}>{q}</span>
              </label>
            );
          })}
        </div>
      ))}
      {APP_MODE === "dev" && (
        <Link href="/dev/money" className="w-fit text-body font-semibold text-ink underline-offset-4 hover:underline">
          {card.text.simulator} →
        </Link>
      )}
    </div>
  );
}

function EditCard({ card, onSave, onCancel }: { card: FlowCard; onSave: (card: FlowCard) => void; onCancel: () => void }) {
  const t = useTranslations("admin.paymentFlow");
  const label = (k: string) => (t.has(`fields.${k}` as never) ? t(`fields.${k}` as never) : k);
  const [title, setTitle] = useState(card.title);
  const [text, setText] = useState(card.text);
  const [lists, setLists] = useState(() => Object.fromEntries(Object.entries(card.lists).map(([k, v]) => [k, v.join("\n")])));
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      <label>
        <span className="mb-1.5 block text-small text-(--adm-label)">{t("title")}</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputStyles} />
      </label>
      {Object.entries(text).map(([k, v]) => (
        <label key={k}>
          <span className="mb-1.5 block text-small text-(--adm-label)">{label(k)}</span>
          <input value={v} onChange={(e) => setText({ ...text, [k]: e.target.value })} className={inputStyles} />
        </label>
      ))}
      {Object.entries(lists).map(([k, v]) => (
        <label key={k}>
          <span className="mb-1.5 block text-small text-(--adm-label)">{label(k)}</span>
          <textarea value={v} onChange={(e) => setLists({ ...lists, [k]: e.target.value })} rows={6} className={cn(inputStyles, "h-auto py-2")} />
          <span className="mt-1 block text-small text-muted">{t("listHint")}</span>
        </label>
      ))}
      <AdminDialogFooter onCancel={onCancel}>
        <AdminButton variant="primary" onClick={() => onSave({ title: title.trim() || card.title, text, lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, lines(v)])) })}>
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}
