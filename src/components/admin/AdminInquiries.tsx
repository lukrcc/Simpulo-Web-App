"use client";

// Admin › Anfragen (CLAUDE.md "Admin-Postfach für Crews, Hosts und Eigentümer"): the requests through "Contact Simpulo". Left the list – a
// dot when unread, what it's about (House or place), the role, the subject, the age (orange from INQUIRY_LATE_HOURS open); filters Rolle
// (Alle · Crews · Hosts · Eigentümer – owners only behind OWNER_PLACES_ENABLED or team-listed places) and Status (Offen · Erledigt). Right
// the conversation as a chat with the answer (templates for common answers), and the context: profile, the linked House or place, payment
// status, the last actions; internal notes; "Erledigt". Mock – the requests are tickets in the admin store.
import { Check, ExternalLink, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AdminButton } from "./AdminButton";
import { AdminListDetail, AdminSort, AdminTabs } from "./AdminLayout";
import { AdminShell } from "./AdminShell";
import { AdminPlaceReview } from "./AdminPlaceReview";
import { withUnits } from "./tileRoutes";
import { PLACES_OWNER } from "@/lib/flags";
import { Textarea } from "@/components/ui/Input";
import { useAdminActions } from "@/lib/admin/actions";
import { INQUIRY_LATE_HOURS, inquiriesOf, isOpen, isUnread, waitedHours, type Inquiry } from "@/lib/admin/inquiries";
import { useAdminData } from "@/lib/admin/store";
import { tEn } from "@/lib/i18n/translate";
import { ownerPartsAny } from "@/lib/ownerParts";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import { appendAdminLog } from "@/lib/admin/store";
import type { InquiryRole } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";
import { verificationOf } from "@/lib/verification";

type RoleFilter = "all" | InquiryRole | "places";
type StatusFilter = "open" | "done";
/** The answers that come up most – their words in en.ts contact.templates (they go to the person, in English). */
const TEMPLATES = ["received", "payout", "address", "calendar", "listing"] as const;

export function AdminInquiries() {
  const t = useTranslations("admin.inquiries");
  const store = useStore();
  const data = useAdminData();
  const now = useNow() ?? 0;
  const all = inquiriesOf(data.tickets, store.places);
  const showOwners = ownerPartsAny(store.places);
  const [role, setRole] = useState<RoleFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("open");
  const [picked, setPicked] = useState<string | null>(null);
  const byStatus = all.filter((x) => (status === "open" ? isOpen(x) : !isOpen(x)));
  const list = byStatus.filter((x) => role === "all" || x.inquiry.role === role);
  // "Places zur Prüfung" (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): every place an owner sent in, only with PLACES_OWNER.
  const inReview = store.places.filter((p) => p.listing?.status === "in_review").length;
  const selected = list.find((x) => x.id === picked) ?? list[0] ?? null;
  const count = (r: RoleFilter) => (r === "places" ? inReview : byStatus.filter((x) => r === "all" || x.inquiry.role === r).length);
  const roles: RoleFilter[] = ["all", "crew", "host", ...(showOwners ? (["owner"] as const) : []), ...(PLACES_OWNER ? (["places"] as const) : [])];
  const age = (hours: number) => (hours < 1 ? t("ageNow") : hours < 24 ? t("ageHours", { count: Math.floor(hours) }) : t("ageDays", { count: Math.floor(hours / 24) }));
  const refOf = (x: Inquiry) => (x.inquiry.placeId ? store.places.find((p) => p.id === x.inquiry.placeId)?.name : x.inquiry.stayId ? store.stays.find((s) => s.id === x.inquiry.stayId)?.title : undefined) ?? t("noRef");
  const rows = list.map((x) => {
    const hours = now ? waitedHours(x, now) : 0;
    const late = isOpen(x) && hours >= INQUIRY_LATE_HOURS;
    return {
      id: x.id,
      status: isUnread(x) ? ("critical" as const) : null,
      title: `${tEn(`contact.topics.${x.inquiry.role}.${x.inquiry.topic}` as "contact.topics.crew.booking")} · ${x.message}`,
      meta: `${refOf(x)} · ${t(`roles.${x.inquiry.role}`)}`,
      aside: now ? <span className={cn("tabular-nums", late ? "font-semibold text-adm-warning" : "text-muted")}>{age(hours)}</span> : undefined,
    };
  });
  return (
    <AdminShell
      title={t("title")}
      tabs={<AdminTabs<RoleFilter> label={t("roleLabel")} value={role} onChange={(v) => (setRole(v), setPicked(null))} tabs={withUnits("inquiries", roles.map((r) => ({ value: r, label: t(`roleTabs.${r}`), count: count(r) })))} />}
      aside={role === "places" ? undefined : <AdminTabs<StatusFilter> label={t("statusLabel")} level="sub" value={status} onChange={(v) => (setStatus(v), setPicked(null))} tabs={[{ value: "open", label: t("status.open") }, { value: "done", label: t("status.done") }]} />}
    >
      {role === "places" ? (
        <AdminPlaceReview onlyInReview />
      ) : (
      <AdminListDetail
        calm
        listScroll
        label={t("title")}
        rows={rows}
        selectedId={selected?.id ?? null}
        onSelect={setPicked}
        empty={<p className="text-body text-muted">{status === "open" ? t("emptyOpen") : t("emptyDone")}</p>}
        detail={selected ? <InquiryDetail key={selected.id} item={selected} refName={refOf(selected)} /> : null}
      />
      )}
    </AdminShell>
  );
}

function InquiryDetail({ item, refName }: { item: Inquiry; refName: string }) {
  const t = useTranslations("admin.inquiries");
  const store = useStore();
  const data = useAdminData();
  const actions = useAdminActions();
  const [answer, setAnswer] = useState("");
  const [note, setNote] = useState("");
  const person = item.userId ? findUser(store, item.userId) : undefined;
  const stay = item.inquiry.stayId ? store.stays.find((s) => s.id === item.inquiry.stayId) : undefined;
  const place = item.inquiry.placeId ? store.places.find((p) => p.id === item.inquiry.placeId) : undefined;
  // Opening it is reading it.
  useEffect(() => actions.readInquiry(item), [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The payment status by role: a crew member's share in the House · the host's crew paid · the owner's payout account.
  const payment = (() => {
    if (item.inquiry.role === "owner") {
      const level = verificationOf(person).level;
      return level === "payouts_ready" ? t("pay.ownerReady") : t("pay.ownerMissing");
    }
    if (!stay) return t("pay.none");
    const paid = store.payments.filter((p) => p.stayId === stay.id && p.status === "paid");
    if (item.inquiry.role === "host") return t("pay.hostLine", { paid: paid.length, total: Math.max(0, stay.spotsFilled - 1) });
    const mine = store.payments.find((p) => p.stayId === stay.id && p.userId === item.userId);
    return mine ? t(`pay.${mine.status === "paid" ? "paid" : "open"}`) : t("pay.none");
  })();
  const lastActions = data.log.filter((e) => e.ref === item.id).slice(0, 5);
  const messages = [
    { id: item.id, from: "user" as const, text: item.message, at: item.createdAt },
    ...item.replies.map((r) => ({ id: r.id, from: r.from, text: r.text, at: r.createdAt })),
  ];
  const time = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const send = () => {
    if (!answer.trim()) return;
    actions.replyInquiry(item, answer.trim());
    setAnswer("");
  };
  const addNote = () => {
    if (!note.trim()) return;
    actions.noteInquiry(item, note.trim());
    setNote("");
  };
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {/* The conversation as a chat, the answer under it. */}
      <section className="flex min-w-0 flex-col gap-4">
        <p className="text-small text-muted">
          {[t(`roles.${item.inquiry.role}`), tEn(`contact.topics.${item.inquiry.role}.${item.inquiry.topic}` as "contact.topics.crew.booking"), refName].join(" · ")}
        </p>
        <ul className="flex flex-col gap-2">
          {messages.map((m) => (
            <li key={m.id} className={cn("flex flex-col gap-1", m.from === "admin" ? "items-end" : "items-start")}>
              <span className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-body", m.from === "admin" ? "bg-ink text-inverse" : "bg-(--adm-block) text-ink")}>{m.text}</span>
              <span className="text-small text-muted">{m.from === "admin" ? t("fromSimpulo") : (person?.name.split(" ")[0] ?? item.email)} · {time(m.at)}</span>
            </li>
          ))}
        </ul>
        {item.attachments.length > 0 && <p className="text-small text-muted">{t("attachment", { name: item.attachments[0].name })}</p>}
        <div className="flex flex-col gap-2">
          <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t("answerPlaceholder")} className="min-h-28" />
          <div className="flex flex-wrap items-center gap-2">
            <AdminButton variant="primary" onClick={send} disabled={!answer.trim()}>
              {t("send")}
            </AdminButton>
            <AdminSort<(typeof TEMPLATES)[number]>
              label={t("templates")}
              value={"" as (typeof TEMPLATES)[number]}
              options={TEMPLATES.map((k) => ({ value: k, label: t(`templateNames.${k}`) }))}
              onChange={(k) => setAnswer(tEn(`contact.templates.${k}`))}
              trigger={t("templates")}
            />
            <span className="ml-auto">
              {isOpen(item) ? (
                <AdminButton onClick={() => actions.setInquiryDone(item, true)}>
                  <Check aria-hidden className="size-4" />
                  {t("done")}
                </AdminButton>
              ) : (
                <AdminButton onClick={() => actions.setInquiryDone(item, false)}>
                  <RotateCcw aria-hidden className="size-4" />
                  {t("reopen")}
                </AdminButton>
              )}
            </span>
          </div>
        </div>
      </section>
      {/* The context. */}
      <aside className="flex min-w-0 flex-col gap-5">
        <Fact label={t("ctx.profile")}>
          {person ? (
            <ProfileTrigger userId={person.id} className="inline-flex items-center gap-1 text-left hover:underline">
              {person.name} · {person.country}
            </ProfileTrigger>
          ) : (
            item.email
          )}
        </Fact>
        <Fact label={t("ctx.ref")}>
          {stay ? (
            <Link href={`/admin/houses?house=${stay.id}`} className="hover:underline">
              {stay.title}
            </Link>
          ) : place ? (
            <a href={`/places/${place.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
              {place.name}
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          ) : (
            t("noRef")
          )}
        </Fact>
        <Fact label={t("ctx.payment")}>{payment}</Fact>
        {/* A crew's report about a place: block its owner – account suspended, all their places paused. */}
        {place && item.inquiry.role === "crew" && (
          <Fact label={t("ctx.owner")}>
            {place.listing?.blockedAt ? (
              <span className="text-adm-critical">{t("ctx.blocked")}</span>
            ) : (
              <AdminButton
                onClick={() => {
                  store.adminBlockOwner(place.ownerId);
                  appendAdminLog("place_review", `${findUser(store, place.ownerId)?.name ?? place.ownerId} · ${t("ctx.block")}`, getCurrentUser(store)?.id ?? "unknown", place.id);
                }}
              >
                {t("ctx.block")}
              </AdminButton>
            )}
          </Fact>
        )}
        <Fact label={t("ctx.actions")}>
          {lastActions.length === 0 ? (
            <span className="text-muted">{t("ctx.noActions")}</span>
          ) : (
            <ul className="flex flex-col gap-1">
              {lastActions.map((e) => (
                <li key={e.id} className="text-small text-ink">
                  {time(e.createdAt)} · {t(`logAction.${e.action as "inquiry_reply"}`)}
                </li>
              ))}
            </ul>
          )}
        </Fact>
        <Fact label={t("ctx.notes")}>
          {item.inquiry.notes.length > 0 && (
            <ul className="mb-2 flex flex-col gap-1.5">
              {item.inquiry.notes.map((n) => (
                <li key={n.at} className="rounded-xl bg-(--adm-block) px-3 py-2 text-small text-ink">
                  {n.text}
                  <span className="block text-muted">{time(n.at)}</span>
                </li>
              ))}
            </ul>
          )}
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} className="min-h-16" />
          <AdminButton className="mt-2" onClick={addNote} disabled={!note.trim()}>
            {t("addNote")}
          </AdminButton>
        </Fact>
      </aside>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-eyebrow uppercase text-muted">{label}</span>
      <div className="text-body text-ink">{children}</div>
    </div>
  );
}
