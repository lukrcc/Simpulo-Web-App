"use client";

// Admin › Owner › Quellen (CLAUDE.md "Where to look"): the links the team keeps per country and city – the users' "Where to look" shows the
// active ones for their place. Add, edit, drag to sort, switch off; "Klicks" (a mock count) sortable, to find partners later. A WhatsApp
// link only with the group admin's permission – without the tick it can't be saved.
import { GripVertical } from "lucide-react";
import { useState } from "react";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { num } from "@/lib/i18n/adminFormat";
import { canSaveSource, isWhatsApp, mockPlaceSources, SOURCE_CATEGORIES, type PlaceSource, type SourceCategory } from "@/lib/placeSources";
import { cn } from "@/lib/utils";
import { AdminButton, AdminDialogFooter } from "./AdminButton";

export const CATEGORY_DE: Record<SourceCategory, string> = { platform: "Plattform", villa: "Villa-Seite", coliving: "Coliving", manager: "Verwalter", community: "Community" };

const EMPTY: PlaceSource = { id: "", country: "", city: "", category: "platform", name: "", url: "", note: "", active: true, clicks: 0 };

export function PlaceSources() {
  const actions = useAdminActions();
  const list = useAdminData().placeSources ?? mockPlaceSources();
  const [sort, setSort] = useState<"order" | "clicks">("order");
  const [country, setCountry] = useState("");
  const [editing, setEditing] = useState<PlaceSource | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const countries = [...new Set(list.map((s) => s.country))].sort();
  const shown = list.filter((s) => !country || s.country === country);
  const rows = sort === "clicks" ? shown.toSorted((a, b) => b.clicks - a.clicks) : shown;

  const save = (next: PlaceSource[], what: string) => actions.setPlaceSources(next, what);
  const drop = (target: string) => {
    if (!drag || drag === target) return;
    const from = list.findIndex((s) => s.id === drag);
    const to = list.findIndex((s) => s.id === target);
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    save(next, `Quelle ${moved.name} verschoben`);
    setDrag(null);
  };
  const th = "py-2 pr-4 font-medium";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Land" className={cn(inputStyles, "h-9 w-auto")}>
          <option value="">Alle Länder</option>
          {countries.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button type="button" onClick={() => setSort(sort === "order" ? "clicks" : "order")} className="adm-cap">
          {sort === "clicks" ? "Sortiert: Klicks" : "Sortiert: Reihenfolge"}
        </button>
        <span className="ml-auto" />
        <AdminButton variant="primary" onClick={() => setEditing({ ...EMPTY, country })}>
          Quelle hinzufügen
        </AdminButton>
      </div>
      <p className="text-small text-muted">Reihenfolge per Ziehen (nur in „Reihenfolge“). Aktive Quellen sehen Nutzer unter „Where to look“ für ihren Ort.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-body">
          <thead className="text-small text-muted">
            <tr className="border-b border-ink/8">
              <th className="w-8" />
              <th className={th}>Land</th>
              <th className={th}>Stadt</th>
              <th className={th}>Kategorie</th>
              <th className={th}>Name</th>
              <th className={th}>Hinweis</th>
              <th className={cn(th, "text-right")}>Klicks</th>
              <th className={th}>Aktiv</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr
                key={s.id}
                draggable={sort === "order"}
                onDragStart={() => setDrag(s.id)}
                onDragOver={(e) => sort === "order" && e.preventDefault()}
                onDrop={() => drop(s.id)}
                className={cn("border-b border-ink/8", !s.active && "opacity-50", drag === s.id && "bg-ink/4")}
              >
                <td className="py-2.5 text-muted">{sort === "order" && <GripVertical aria-hidden className="size-4 cursor-grab" />}</td>
                <td className="py-2.5 pr-4 text-ink">{s.country}</td>
                <td className="py-2.5 pr-4 text-ink">{s.city || "–"}</td>
                <td className="py-2.5 pr-4 text-ink">{CATEGORY_DE[s.category]}</td>
                <td className="py-2.5 pr-4">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-ink hover:underline">
                    {s.name} ↗
                  </a>
                </td>
                <td className="py-2.5 pr-4 text-small text-muted">{s.note || "–"}</td>
                <td className="py-2.5 pr-4 text-right tabular-nums text-ink">{num(s.clicks)}</td>
                <td className="py-2.5 pr-4">
                  <input
                    type="checkbox"
                    checked={s.active}
                    aria-label="Aktiv"
                    onChange={() => save(list.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)), `Quelle ${s.name} ${s.active ? "deaktiviert" : "aktiviert"}`)}
                    className="size-4 accent-(--text)"
                  />
                </td>
                <td className="py-2.5 text-right">
                  <button type="button" onClick={() => setEditing(s)} className="text-small font-semibold text-ink hover:underline">
                    Bearbeiten
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <SourceSheet
          source={editing}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            const exists = list.some((x) => x.id === s.id);
            save(exists ? list.map((x) => (x.id === s.id ? s : x)) : [...list, { ...s, id: `ps-${Date.now().toString(36)}` }], `Quelle ${s.name} ${exists ? "bearbeitet" : "angelegt"}`);
            setEditing(null);
          }}
          onDelete={
            list.some((x) => x.id === editing.id)
              ? () => {
                  save(list.filter((x) => x.id !== editing.id), `Quelle ${editing.name} entfernt`);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function SourceSheet({ source, onClose, onSave, onDelete }: { source: PlaceSource; onClose: () => void; onSave: (s: PlaceSource) => void; onDelete?: () => void }) {
  const [s, setS] = useState(source);
  const set = (p: Partial<PlaceSource>) => setS((x) => ({ ...x, ...p }));
  const wa = isWhatsApp(s.url);
  const ok = canSaveSource(s);
  const label = "flex flex-col gap-1.5 text-small font-semibold text-ink";
  return (
    <Sheet open onClose={onClose} variant="panel" title={source.id ? "Quelle bearbeiten" : "Neue Quelle"}>
      <div className="admin-scope flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>
            Land
            <input value={s.country} onChange={(e) => set({ country: e.target.value })} className={inputStyles} />
          </label>
          <label className={label}>
            Stadt (optional)
            <input value={s.city} onChange={(e) => set({ city: e.target.value })} className={inputStyles} />
          </label>
        </div>
        <div className={label}>
          Kategorie
          <div className="flex flex-wrap gap-2">
            {SOURCE_CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={s.category === c} onClick={() => set({ category: c })} className={cn("adm-cap", s.category === c && "adm-cap-on")} data-on={s.category === c || undefined}>
                {CATEGORY_DE[c]}
              </button>
            ))}
          </div>
        </div>
        <label className={label}>
          Name
          <input value={s.name} onChange={(e) => set({ name: e.target.value })} className={inputStyles} />
        </label>
        <label className={label}>
          URL (darf direkt auf ein Haus zeigen)
          <input type="url" value={s.url} onChange={(e) => set({ url: e.target.value })} className={inputStyles} placeholder="https://" />
        </label>
        {s.category === "platform" && (
          <label className={label}>
            Plattform-Suche vorfiltern
            <select value={s.site ?? ""} onChange={(e) => set({ site: (e.target.value || undefined) as PlaceSource["site"] })} className={inputStyles}>
              <option value="">Nein – Link wie eingetragen</option>
              <option value="airbnb">Airbnb</option>
              <option value="booking">Booking.com</option>
              <option value="flatio">Flatio</option>
            </select>
          </label>
        )}
        <label className={label}>
          Hinweis
          <input value={s.note} onChange={(e) => set({ note: e.target.value })} className={inputStyles} placeholder="Private Gruppe – beitreten nötig" />
        </label>
        {wa && (
          <label className="flex items-start gap-2 text-body text-ink">
            <input type="checkbox" checked={Boolean(s.waPermission)} onChange={(e) => set({ waPermission: e.target.checked })} className="mt-1 size-4 accent-(--text)" />
            Erlaubnis des Gruppen-Admins liegt vor
          </label>
        )}
        {wa && !s.waPermission && <p className="text-small text-adm-critical">WhatsApp-Links nur mit Erlaubnis des Gruppen-Admins – sonst nicht speicherbar.</p>}
        <label className="flex items-center gap-2 text-body text-ink">
          <input type="checkbox" checked={s.active} onChange={(e) => set({ active: e.target.checked })} className="size-4 accent-(--text)" />
          Aktiv
        </label>
        {onDelete && (
          <button type="button" onClick={onDelete} className="self-start text-small font-semibold text-adm-critical hover:underline">
            Quelle entfernen
          </button>
        )}
        <AdminDialogFooter onCancel={onClose} cancelLabel="Abbrechen">
          <AdminButton variant="primary" disabled={!ok} onClick={() => onSave(s)}>
            Speichern
          </AdminButton>
        </AdminDialogFooter>
      </div>
    </Sheet>
  );
}
