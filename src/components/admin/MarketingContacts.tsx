"use client";

// Admin › Marketing › Kontakte (CLAUDE.md "Marketing › Kontakte"): a small CRM. On top a grey hint, the statuses as capsules with their count
// (a tap filters), Art and Stadt as menus, "Kontakt hinzufügen". Calm cards: name, kind · city, the channel's mark, the status, the next step
// with its date (overdue: a calm orange). A tap opens the side sheet: every field, the notes, the history – edit, delete (privacy). The
// channel opens Instagram, WhatsApp (wa.me) or mail. Mock state in this browser (lib/admin/contactsStore.ts), read after the mount only.
import { SiInstagram, SiWhatsapp } from "@icons-pack/react-simple-icons";
import { ExternalLink, Mail, Plus, Trash2, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Input, Textarea } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { newContactId, removeContact, saveContact, useContacts } from "@/lib/admin/contactsStore";
import { useTodayIso } from "@/lib/birthDate";
import { CONTACT_CHANNELS, CONTACT_KINDS, CONTACT_STATUSES, contactHref, isOverdue, type ContactChannel, type ContactKind, type ContactStatus, type CrmContact } from "@/lib/data/contacts";
import { day, num } from "@/lib/i18n/adminFormat";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { AdminSort, AdminTabs } from "./AdminLayout";

const CARD = "adm-tile adm-press flex min-w-0 flex-col gap-2 rounded-2xl p-4 text-left";

function ChannelMark({ channel, className }: { channel: ContactChannel; className?: string }) {
  const cls = cn("size-4 shrink-0", className);
  if (channel === "instagram") return <SiInstagram aria-hidden className={cls} />;
  if (channel === "whatsapp") return <SiWhatsapp aria-hidden className={cls} />;
  if (channel === "email") return <Mail aria-hidden className={cls} strokeWidth={1.75} />;
  return <UserRound aria-hidden className={cls} strokeWidth={1.75} />;
}

export function MarketingContacts() {
  const t = useTranslations("admin.contactsCrm");
  const contacts = useContacts();
  const today = useTodayIso();
  const [status, setStatus] = useState<ContactStatus | "all">("all");
  const [kind, setKind] = useState<ContactKind | "all">("all");
  const [city, setCity] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const cities = useMemo(() => [...new Set(contacts.map((c) => c.city).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [contacts]);
  const byOthers = contacts.filter((c) => (kind === "all" || c.kind === kind) && (city === "all" || c.city === city));
  const shown = byOthers
    .filter((c) => status === "all" || c.status === status)
    // Overdue first, then by the next step's date, then by name.
    .toSorted((a, b) => Number(today ? isOverdue(b, today) : false) - Number(today ? isOverdue(a, today) : false) || (a.nextStep?.due ?? "9999").localeCompare(b.nextStep?.due ?? "9999") || a.name.localeCompare(b.name));
  const open = contacts.find((c) => c.id === openId) ?? null;

  return (
    <div data-crm-contacts className="flex flex-col gap-(--adm-inner)">
      <p className="text-small text-muted">{t("hint")}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminTabs
          label={t("statusLabel")}
          level="sub"
          value={status}
          onChange={setStatus}
          tabs={[{ value: "all" as const, label: t("all"), count: byOthers.length }, ...CONTACT_STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`), count: byOthers.filter((c) => c.status === s).length }))]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <AdminSort label={t("kindLabel")} value={kind} onChange={setKind} options={[{ value: "all" as const, label: t("all") }, ...CONTACT_KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))]} />
          <AdminSort label={t("cityLabel")} value={city} onChange={setCity} options={[{ value: "all", label: t("all") }, ...cities.map((c) => ({ value: c, label: c }))]} />
          <AdminButton onClick={() => setCreating(true)}>
            <Plus aria-hidden className="size-4" />
            {t("add")}
          </AdminButton>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="grid gap-(--adm-grid-gap) md:grid-cols-2 split:grid-cols-3">
          {shown.map((c) => {
            const late = today !== null && isOverdue(c, today);
            return (
              <li key={c.id} className="min-w-0">
                <button type="button" onClick={() => setOpenId(c.id)} className={cn(CARD, "w-full")}>
                  <span className="flex min-w-0 items-center justify-between gap-3">
                    <span className="truncate text-body font-semibold text-ink">{c.name}</span>
                    <span className="shrink-0 text-small text-muted">{t(`statuses.${c.status}`)}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-2 text-small text-muted">
                    <ChannelMark channel={c.channel} />
                    <span className="truncate">
                      {t(`kinds.${c.kind}`)}
                      {c.city && ` · ${c.city}`}
                    </span>
                  </span>
                  <span className={cn("truncate text-small", late ? "text-(--brand-action-fill)" : "text-ink")}>
                    {c.nextStep ? (
                      <>
                        {c.nextStep.text}
                        {c.nextStep.due && ` · ${day(c.nextStep.due)}`}
                        {late && ` · ${t("overdue")}`}
                      </>
                    ) : (
                      <span className="text-muted">{t("noNext")}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet variant="panel" open={open !== null || creating} onClose={() => (setOpenId(null), setCreating(false))} title={creating ? t("newTitle") : (open?.name ?? "")}>
        {creating ? (
          <ContactForm
            today={today}
            onCancel={() => setCreating(false)}
            onSave={(c) => {
              saveContact(c);
              setCreating(false);
              setOpenId(c.id);
            }}
          />
        ) : (
          open && <ContactDetail key={open.id} contact={open} today={today} onDeleted={() => setOpenId(null)} />
        )}
      </Sheet>
    </div>
  );
}

function ContactDetail({ contact, today, onDeleted }: { contact: CrmContact; today: string | null; onDeleted: () => void }) {
  const t = useTranslations("admin.contactsCrm");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const href = contactHref(contact);
  if (editing) return <ContactForm initial={contact} today={today} onCancel={() => setEditing(false)} onSave={(c) => (saveContact(c), setEditing(false))} />;
  const rows: [string, string][] = [
    [t("fields.kind"), t(`kinds.${contact.kind}`)],
    [t("fields.status"), t(`statuses.${contact.status}`)],
    [t("fields.city"), contact.city || "–"],
    [t("fields.lastContact"), contact.lastContact ? day(contact.lastContact) : "–"],
    [t("fields.nextStep"), contact.nextStep ? `${contact.nextStep.text}${contact.nextStep.due ? ` · ${day(contact.nextStep.due)}` : ""}` : "–"],
    [t("fields.source"), contact.source || "–"],
    ...(contact.creatorCode ? ([[t("fields.creatorCode"), contact.creatorCode]] as [string, string][]) : []),
    ...(contact.followers ? ([[t("fields.followers"), num(contact.followers)]] as [string, string][]) : []),
  ];
  return (
    <div className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      <div className="flex items-center gap-2 text-body text-ink">
        <ChannelMark channel={contact.channel} />
        <span>{t(`channels.${contact.channel}`)}</span>
        {contact.handle && <span className="min-w-0 truncate text-muted">· {contact.handle}</span>}
        {href && (
          <a href={href} target="_blank" rel="noreferrer" className="ml-auto inline-flex shrink-0 items-center gap-1 text-small text-ink underline-offset-4 hover:underline">
            {t("open")}
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-small text-muted">{label}</dt>
            <dd className="text-body text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {contact.notes && (
        <div>
          <p className="text-small text-muted">{t("fields.notes")}</p>
          <p className="whitespace-pre-line text-body text-ink">{contact.notes}</p>
        </div>
      )}
      <div>
        <p className="mb-2 text-small text-muted">{t("log")}</p>
        {contact.log.length === 0 ? (
          <p className="text-small text-muted">{t("logEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {contact.log.toSorted((a, b) => b.at.localeCompare(a.at)).map((entry, i) => (
              <li key={`${entry.at}-${i}`} className="flex gap-3 text-small">
                <span className="w-20 shrink-0 tabular-nums text-muted">{day(entry.at)}</span>
                <span className="text-ink">{entry.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {confirmDelete ? (
        <div className="flex flex-col gap-3">
          <p className="text-body text-ink">{t("deleteConfirm", { name: contact.name })}</p>
          <div className="flex gap-2">
            <AdminButton variant="secondary" onClick={() => setConfirmDelete(false)}>
              {t("cancel")}
            </AdminButton>
            <AdminButton onClick={() => (removeContact(contact.id), onDeleted())}>{t("deleteYes")}</AdminButton>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <AdminButton variant="secondary" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden className="size-4" />
            {t("delete")}
          </AdminButton>
          <AdminButton onClick={() => setEditing(true)}>{t("edit")}</AdminButton>
        </div>
      )}
    </div>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-small text-muted">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className="adm-cap" data-on={value === o.value || undefined}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ContactForm({ initial, today, onSave, onCancel }: { initial?: CrmContact; today: string | null; onSave: (c: CrmContact) => void; onCancel: () => void }) {
  const t = useTranslations("admin.contactsCrm");
  const [draft, setDraft] = useState<CrmContact>(
    () =>
      initial ?? { id: newContactId(), name: "", kind: "creator", channel: "instagram", handle: "", city: "", status: "new", lastContact: null, nextStep: null, notes: "", source: "", log: [] },
  );
  const [logText, setLogText] = useState("");
  const [error, setError] = useState(false);
  const set = <K extends keyof CrmContact>(key: K, value: CrmContact[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const field = (key: "name" | "handle" | "city" | "source" | "creatorCode", label: string) => (
    <label className="block">
      <span className="mb-1.5 block text-small text-muted">{label}</span>
      <Input value={draft[key] ?? ""} onChange={(e) => set(key, e.target.value)} />
    </label>
  );
  const submit = () => {
    if (!draft.name.trim()) return setError(true);
    const at = today ?? new Date().toISOString().slice(0, 10);
    const log = [...draft.log];
    if (!initial) log.push({ at, text: t("created") });
    else if (initial.status !== draft.status) log.push({ at, text: t("statusChanged", { status: t(`statuses.${draft.status}`) }) });
    if (logText.trim()) log.push({ at, text: logText.trim() });
    const nextText = draft.nextStep?.text.trim() ?? "";
    onSave({ ...draft, name: draft.name.trim(), nextStep: nextText ? { text: nextText, due: draft.nextStep?.due || null } : null, log, lastContact: logText.trim() ? at : draft.lastContact });
  };
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      {field("name", t("fields.name"))}
      {error && !draft.name.trim() && <p className="-mt-2 text-small text-danger">{t("nameRequired")}</p>}
      <Choice label={t("fields.kind")} value={draft.kind} onChange={(v) => set("kind", v)} options={CONTACT_KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))} />
      <Choice label={t("fields.channel")} value={draft.channel} onChange={(v) => set("channel", v)} options={CONTACT_CHANNELS.map((c) => ({ value: c, label: t(`channels.${c}`) }))} />
      {field("handle", t("fields.handle"))}
      {field("city", t("fields.city"))}
      <Choice label={t("fields.status")} value={draft.status} onChange={(v) => set("status", v)} options={CONTACT_STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`) }))} />
      <label className="block">
        <span className="mb-1.5 block text-small text-muted">{t("fields.lastContact")}</span>
        <Input type="date" value={draft.lastContact ?? ""} onChange={(e) => set("lastContact", e.target.value || null)} />
      </label>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <label className="block">
          <span className="mb-1.5 block text-small text-muted">{t("fields.nextStep")}</span>
          <Input value={draft.nextStep?.text ?? ""} onChange={(e) => set("nextStep", { text: e.target.value, due: draft.nextStep?.due ?? null })} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-small text-muted">{t("fields.nextDue")}</span>
          <Input type="date" value={draft.nextStep?.due ?? ""} onChange={(e) => set("nextStep", { text: draft.nextStep?.text ?? "", due: e.target.value || null })} />
        </label>
      </div>
      {field("source", t("fields.source"))}
      <div className="grid grid-cols-2 gap-3">
        {field("creatorCode", t("fields.creatorCode"))}
        <label className="block">
          <span className="mb-1.5 block text-small text-muted">{t("fields.followers")}</span>
          <Input type="number" inputMode="numeric" min={0} value={draft.followers ?? ""} onChange={(e) => set("followers", e.target.value === "" ? undefined : Math.max(0, Math.round(Number(e.target.value))))} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-small text-muted">{t("fields.notes")}</span>
        <Textarea rows={3} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-small text-muted">{t("fields.logAdd")}</span>
        <Input value={logText} onChange={(e) => setLogText(e.target.value)} />
      </label>
      <div className="flex justify-between gap-2">
        <AdminButton variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </AdminButton>
        <AdminButton onClick={submit}>{t("save")}</AdminButton>
      </div>
    </div>
  );
}
