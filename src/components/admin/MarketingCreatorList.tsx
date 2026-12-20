"use client";

// Admin › Marketing › Creator-Liste (CLAUDE.md "Marketing-Fahrplan › Creator-Ansprache"): the outreach table – Name · Plattform(en) ·
// Reichweite (Spanne) · Nische · Kontakt · Status (gefunden → onboarded) · Notizen. Status per row, a row opens a small form to edit; on
// top the funnel counts against the plan (100–150 contacts → 15 Founding Creators).
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { removeCreatorEntry, upsertCreatorEntry, useCreatorList } from "@/lib/admin/creatorListStore";
import { CREATOR_LIST_PLATFORMS, CREATOR_LIST_STATUSES, CREATOR_REACH, type CreatorListEntry, type CreatorListStatus, type CreatorReach } from "@/lib/data/creatorList";
import { num } from "@/lib/i18n/adminFormat";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";

const SELECT = "h-9 rounded-full bg-(--fill) px-3 text-small text-ink outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)";
const empty = (): CreatorListEntry => ({ id: `cl-${Date.now().toString(36)}`, name: "", platforms: [], reach: "10–50k", niche: "", contact: "", status: "found", notes: "" });

export function MarketingCreatorList() {
  const t = useTranslations("admin.creatorList");
  const list = useCreatorList();
  const [status, setStatus] = useState<CreatorListStatus | "all">("all");
  const [editing, setEditing] = useState<CreatorListEntry | null>(null);
  const shown = list.filter((e) => status === "all" || e.status === status);
  const count = (s: CreatorListStatus) => list.filter((e) => e.status === s).length;
  const agreed = list.filter((e) => e.status === "agreed" || e.status === "onboarded").length;
  return (
    <div data-creator-list className="flex flex-col gap-(--adm-grid-gap)">
      <section className="adm-tile flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <p className="adm-page-title text-body font-semibold">{t("title")}</p>
          <p className="text-small text-muted">{t("summary", { all: num(list.length), agreed: num(agreed) })}</p>
        </div>
        <AdminButton variant="primary" onClick={() => setEditing(empty())}>
          {t("add")}
        </AdminButton>
      </section>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="adm-cap" data-on={status === "all" || undefined} aria-pressed={status === "all"} onClick={() => setStatus("all")}>
          {t("all")} {num(list.length)}
        </button>
        {CREATOR_LIST_STATUSES.map((s) => (
          <button key={s} type="button" className="adm-cap" data-on={status === s || undefined} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {t(`status.${s}`)} {num(count(s))}
          </button>
        ))}
      </div>
      <section className="adm-tile overflow-x-auto rounded-2xl p-5">
        <table className="w-full text-left text-small">
          <thead className="text-muted">
            <tr>
              {(["name", "platforms", "reach", "niche", "contact", "status", "notes"] as const).map((c) => (
                <th key={c} className="py-2 pr-4 font-normal">
                  {t(`col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-ink">
            {shown.map((e) => (
              <tr key={e.id} className="border-t border-(--line)">
                <td className="py-2 pr-4">
                  <button type="button" className="font-semibold hover:underline" onClick={() => setEditing(e)}>
                    {e.name || "–"}
                  </button>
                </td>
                <td className="py-2 pr-4">{e.platforms.join(" · ") || "–"}</td>
                <td className="py-2 pr-4 tabular-nums">{e.reach}</td>
                <td className="py-2 pr-4">{e.niche || "–"}</td>
                <td className="py-2 pr-4">{e.contact || "–"}</td>
                <td className="py-2 pr-4">
                  <select aria-label={t("col.status")} value={e.status} onChange={(ev) => upsertCreatorEntry({ ...e, status: ev.target.value as CreatorListStatus })} className={SELECT}>
                    {CREATOR_LIST_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t(`status.${s}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="max-w-[16rem] truncate py-2 text-muted" title={e.notes}>
                  {e.notes || "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="py-4 text-small text-muted">{t("empty")}</p>}
      </section>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing && list.some((e) => e.id === editing.id) ? t("edit") : t("add")}>
        {editing && <EntryForm entry={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function EntryForm({ entry, onDone }: { entry: CreatorListEntry; onDone: () => void }) {
  const t = useTranslations("admin.creatorList");
  const [e, setE] = useState(entry);
  const field = (key: "name" | "niche" | "contact" | "notes") => (
    <label className="flex flex-col gap-1 text-small text-muted">
      {t(`col.${key}`)}
      <Input value={e[key]} onChange={(ev) => setE({ ...e, [key]: ev.target.value })} />
    </label>
  );
  return (
    <div className="flex flex-col gap-4">
      {field("name")}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-small text-muted">{t("col.platforms")}</legend>
        <div className="flex flex-wrap gap-2">
          {CREATOR_LIST_PLATFORMS.map((p) => {
            const on = e.platforms.includes(p);
            return (
              <button key={p} type="button" className={cn("adm-cap")} data-on={on || undefined} aria-pressed={on} onClick={() => setE({ ...e, platforms: on ? e.platforms.filter((x) => x !== p) : [...e.platforms, p] })}>
                {p}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1 text-small text-muted">
        {t("col.reach")}
        <select value={e.reach} onChange={(ev) => setE({ ...e, reach: ev.target.value as CreatorReach })} className={SELECT}>
          {CREATOR_REACH.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      {field("niche")}
      {field("contact")}
      <p className="text-small text-muted">{t("contactHint")}</p>
      {field("notes")}
      <div className="flex flex-wrap justify-between gap-2">
        <AdminButton
          onClick={() => {
            removeCreatorEntry(e.id);
            onDone();
          }}
        >
          {t("remove")}
        </AdminButton>
        <AdminButton
          variant="primary"
          disabled={e.name.trim() === ""}
          onClick={() => {
            upsertCreatorEntry({ ...e, name: e.name.trim() });
            onDone();
          }}
        >
          {t("save")}
        </AdminButton>
      </div>
    </div>
  );
}
