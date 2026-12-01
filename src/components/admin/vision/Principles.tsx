"use client";

// Admin › Vision › Grundsätze (?topic=principles, CLAUDE.md "Vision › Grundsätze"): fixed guiding thoughts as cards. On top the principles
// as small capsules and "+" for a new one; under them the chosen one's cards – two columns (Wird billig | Bleibt knapp, with the footer),
// a mapping (knappes Gut → wo im Produkt), the protection layers (bottom easy to copy, top hard) and the guiding sentence. Every text is
// editable ("Bearbeiten" on each card – lists one item per line). The start values in config/admin/principles.ts, the edits in
// AdminData.principles.
import { ArrowRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { inputStyles } from "@/components/ui/Input";
import { PRINCIPLES, type Principle, type PrincipleBlock } from "@/config/admin/principles";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { cn } from "@/lib/utils";
import { AdminButton, AdminDialogFooter } from "../AdminButton";
import { AdminSubTabs } from "../AdminLayout";


const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

function Card({ title, onEdit, children, className }: { title: string; onEdit: () => void; children: ReactNode; className?: string }) {
  const t = useTranslations("admin.visionPrinciples");
  return (
    <section className={cn("adm-tile flex min-w-0 flex-col gap-4 rounded-2xl p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="adm-page-title text-body font-semibold">{title}</h3>
        <AdminButton onClick={onEdit}>{t("edit")}</AdminButton>
      </div>
      {children}
    </section>
  );
}

export function PrinciplesView() {
  const t = useTranslations("admin.visionPrinciples");
  const stored = useAdminData().principles;
  const list: Principle[] = stored?.length ? stored : [...PRINCIPLES];
  const actions = useAdminActions();
  const [current, setCurrent] = useState(list[0].id);
  const [editing, setEditing] = useState<PrincipleBlock | null>(null);
  const [adding, setAdding] = useState(false);
  const principle = list.find((p) => p.id === current) ?? list[0];
  const save = (block: PrincipleBlock) => {
    const next = list.map((p) => (p.id === principle.id ? { ...p, title: block.kind === "columns" && p.blocks[0]?.id === block.id ? block.title : p.title, blocks: p.blocks.map((b) => (b.id === block.id ? block : b)) } : p));
    actions.setPrinciples(next, `${principle.title} · ${block.title}`);
    setEditing(null);
  };
  const full = (b: PrincipleBlock) => b.kind === "columns" || b.kind === "quote" || b.kind === "text";
  return (
    <div data-principles className="flex flex-col gap-(--adm-grid-gap)">
      <div className="flex flex-wrap items-center gap-2">
        <AdminSubTabs label={t("label")} value={principle.id} onChange={setCurrent} tabs={list.map((p) => ({ value: p.id, label: p.title }))} />
        <button type="button" onClick={() => setAdding(true)} aria-label={t("add")} data-tooltip={t("add")} className="adm-press inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition-colors hover:bg-ink/6">
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
      <div className="grid gap-(--adm-grid-gap) lg:grid-cols-2">
        {principle.blocks.map((b) => (
          <Card key={b.id} title={b.title} onEdit={() => setEditing(b)} className={full(b) ? "lg:col-span-2" : undefined}>
            <BlockBody block={b} />
          </Card>
        ))}
      </div>
      <Sheet variant="panel" open={editing !== null} onClose={() => setEditing(null)} title={editing?.title ?? t("edit")}>
        {editing && <EditBlock key={editing.id} block={editing} onSave={save} onCancel={() => setEditing(null)} />}
      </Sheet>
      <Sheet variant="panel" open={adding} onClose={() => setAdding(false)} title={t("add")}>
        {adding && (
          <NewPrinciple
            onCancel={() => setAdding(false)}
            onSave={(title, text) => {
              const id = `p-${Date.now().toString(36)}`;
              actions.setPrinciples([...list, { id, title, blocks: [{ id: "text", kind: "text", title, lines: lines(text) }] }], title);
              setCurrent(id);
              setAdding(false);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

function BlockBody({ block: b }: { block: PrincipleBlock }) {
  const h = "mb-2 text-small font-semibold text-(--adm-label)";
  if (b.kind === "columns")
    return (
      <>
        <div className="grid gap-6 md:grid-cols-2">
          {[
            { title: b.leftTitle, items: b.left, muted: true },
            { title: b.rightTitle, items: b.right, muted: false },
          ].map((col) => (
            <div key={col.title}>
              <p className={h}>{col.title}</p>
              <ul className="flex flex-col">
                {col.items.map((item) => (
                  <li key={item} className={cn("border-t border-ink/8 py-2 text-body", col.muted ? "text-muted" : "text-ink")}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="border-t border-ink/8 pt-3 text-body-lg text-ink">{b.footer}</p>
      </>
    );
  if (b.kind === "mapping")
    return (
      <ul className="flex flex-col">
        {b.rows.map((r) => (
          <li key={r.from} className="grid grid-cols-[minmax(0,10rem)_auto_minmax(0,1fr)] items-baseline gap-3 border-t border-ink/8 py-2 first:border-t-0">
            <span className="text-body font-semibold text-ink">{r.from}</span>
            <ArrowRight className="size-3.5 self-center text-muted" aria-hidden />
            <span className="text-body text-ink">{r.to}</span>
          </li>
        ))}
      </ul>
    );
  if (b.kind === "layers") {
    // From the bottom (easy to copy) to the top (hard): shown top first, each layer a bar a little wider below – in the page's colour, the
    // top one strongest.
    const top = b.items.toReversed();
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-small text-muted">↑ {b.hard}</p>
        {top.map((item, i) => (
          <div key={item} className="flex items-center gap-3">
            <span
              className="block h-8 rounded-lg bg-adm-chart-primary"
              style={{ width: `${45 + ((i + 1) / top.length) * 55}%`, opacity: 1 - (i / Math.max(1, top.length)) * 0.7 }}
              aria-hidden
            />
            <span className="shrink-0 text-body text-ink">{item}</span>
          </div>
        ))}
        <p className="text-small text-muted">↓ {b.easy}</p>
      </div>
    );
  }
  if (b.kind === "quote") return <blockquote className="text-adm-motto text-ink">„{b.text}“</blockquote>;
  return (
    <ul className="flex flex-col">
      {b.lines.map((l) => (
        <li key={l} className="border-t border-ink/8 py-2 text-body text-ink first:border-t-0">
          {l}
        </li>
      ))}
    </ul>
  );
}

function Field({ label, value, onChange, area = false }: { label: string; value: string; onChange: (v: string) => void; area?: boolean }) {
  return (
    <label>
      <span className="mb-1.5 block text-small text-(--adm-label)">{label}</span>
      {area ? <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={6} className={cn(inputStyles, "h-auto py-2")} /> : <input value={value} onChange={(e) => onChange(e.target.value)} className={inputStyles} />}
    </label>
  );
}

function EditBlock({ block, onSave, onCancel }: { block: PrincipleBlock; onSave: (b: PrincipleBlock) => void; onCancel: () => void }) {
  const t = useTranslations("admin.visionPrinciples");
  const [title, setTitle] = useState(block.title);
  const [a, setA] = useState(block.kind === "columns" ? block.leftTitle : block.kind === "layers" ? block.easy : "");
  const [b, setB] = useState(block.kind === "columns" ? block.left.join("\n") : block.kind === "layers" ? block.hard : "");
  const [c, setC] = useState(block.kind === "columns" ? block.rightTitle : "");
  const [d, setD] = useState(
    block.kind === "columns" ? block.right.join("\n") : block.kind === "mapping" ? block.rows.map((r) => `${r.from} → ${r.to}`).join("\n") : block.kind === "layers" ? block.items.join("\n") : block.kind === "quote" ? block.text : block.lines.join("\n"),
  );
  const [e, setE] = useState(block.kind === "columns" ? block.footer : "");
  const build = (): PrincipleBlock => {
    const base = { id: block.id, title: title.trim() || block.title };
    switch (block.kind) {
      case "columns":
        return { ...base, kind: "columns", leftTitle: a.trim(), left: lines(b), rightTitle: c.trim(), right: lines(d), footer: e.trim() };
      case "mapping":
        return { ...base, kind: "mapping", rows: lines(d).map((l) => ({ from: l.split("→")[0].trim(), to: (l.split("→")[1] ?? "").trim() })) };
      case "layers":
        return { ...base, kind: "layers", items: lines(d), easy: a.trim(), hard: b.trim() };
      case "quote":
        return { ...base, kind: "quote", text: d.trim() };
      default:
        return { ...base, kind: "text", lines: lines(d) };
    }
  };
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      <Field label={t("title")} value={title} onChange={setTitle} />
      {block.kind === "columns" && (
        <>
          <Field label={t("leftTitle")} value={a} onChange={setA} />
          <Field label={t("left")} value={b} onChange={setB} area />
          <Field label={t("rightTitle")} value={c} onChange={setC} />
          <Field label={t("right")} value={d} onChange={setD} area />
          <Field label={t("footer")} value={e} onChange={setE} />
        </>
      )}
      {block.kind === "mapping" && <Field label={t("rows")} value={d} onChange={setD} area />}
      {block.kind === "layers" && (
        <>
          <Field label={t("items")} value={d} onChange={setD} area />
          <Field label={t("easy")} value={a} onChange={setA} />
          <Field label={t("hard")} value={b} onChange={setB} />
        </>
      )}
      {block.kind === "quote" && <Field label={t("text")} value={d} onChange={setD} area />}
      {block.kind === "text" && <Field label={t("lines")} value={d} onChange={setD} area />}
      <AdminDialogFooter onCancel={onCancel}>
        <AdminButton variant="primary" onClick={() => onSave(build())}>
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}

function NewPrinciple({ onSave, onCancel }: { onSave: (title: string, text: string) => void; onCancel: () => void }) {
  const t = useTranslations("admin.visionPrinciples");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      <Field label={t("newTitle")} value={title} onChange={setTitle} />
      <Field label={t("newText")} value={text} onChange={setText} area />
      <AdminDialogFooter onCancel={onCancel}>
        <AdminButton variant="primary" disabled={!title.trim()} onClick={() => onSave(title.trim(), text)}>
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}
