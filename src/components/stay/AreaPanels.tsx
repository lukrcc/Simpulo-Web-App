"use client";

// The House area's parts (CLAUDE.md "House-Bereich mit Reitern"): the head on every tab (photo, name, dates · place, status Planning ·
// Confirmed · Living · Ended, the tabs as capsules), the overview's six cards from what happens in the chat (Next up · Money · Open votes ·
// Decisions · Key info · Crew), Place (the link with its preview, the rooms with their tiers, the votes while picking together), Manage
// (host and co-host: requests, price, rooms, rules, dates, host kit, payout, close), Plan's dates (and "Pass the keys") and Crew's rooms.
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { HostMoneyPanel } from "@/components/payments/HostMoney";
import { HostKit } from "@/components/share/HostKit";
import { Avatar } from "@/components/ui/Avatar";
import { useFormat } from "@/i18n/format";
import { lifestyleOf } from "@/lib/houseModel";
import { holds } from "@/lib/houses/rules";
import { useRooms } from "@/lib/houses/useRooms";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { CloseStayConfirm } from "./CrewMenu";
import { openRequestsOf, RequestsTab } from "./HouseManageParts";

const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export type AreaStatus = "planning" | "confirmed" | "living" | "ended";

/** Where the House stands: before and not settled · everyone paid or booked · on now · over. */
export function areaStatusOf(stay: Stay, today: string): AreaStatus {
  if (stay.status === "completed" || today > stay.endDate) return "ended";
  if (today >= stay.startDate) return "living";
  if (stay.allPaidAt || stay.status === "booked") return "confirmed";
  return "planning";
}

/** Host or co-host: they manage the House (the co-host without the money). */
export const managesHouse = (stay: Stay, userId: string | null) => Boolean(userId) && (stay.hostId === userId || stay.coHostId === userId);

// ── Overview ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The dates ahead: moving in, the programme, the high point, moving out – from today on, the soonest first. */
export function upcomingOf(stay: Stay, today: string): { key: string; date: string; time?: string; title: string; kind: "in" | "out" | "program" | "peak" }[] {
  type Event = { key: string; date: string; time?: string; title: string; kind: "in" | "out" | "program" | "peak" };
  const list: Event[] = [
    { key: "in", date: stay.startDate, title: "", kind: "in" as const },
    ...(stay.program ?? []).map((p) => ({ key: p.id, date: addDays(stay.startDate, p.day - 1), time: p.time, title: p.title, kind: "program" as const })),
    ...(stay.peak?.hostDate ? [{ key: "peak", date: stay.peak.hostDate, title: stay.peak.hostText ?? "", kind: "peak" as const }] : []),
    { key: "out", date: stay.endDate, title: "", kind: "out" as const },
  ];
  return list.filter((e) => e.date >= today).toSorted((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

// ── Plan: the dates ahead and "Pass the keys" ───────────────────────────────────────────────────────────────────────────────────

// ── Crew: rooms, stays, lifestyle, co-host ──────────────────────────────────────────────────────────────────────────────────────

export function CrewRooms({ stay }: { stay: Stay }) {
  const t = useTranslations("houseArea");
  const tLife = useTranslations("house.model.lifestyles");
  const tRooms = useTranslations("roomPrices");
  const f = useFormat();
  const store = useStore();
  const rooms = useRooms(stay);
  const rows = rooms.flatMap((room) => room.stays.filter((s) => holds(s) && s.personId).map((s) => ({ room, stay: s, user: findUser(store, s.personId) })));
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-subhead text-ink">{t("crew.rooms")}</h2>
      <p className="text-small text-muted">{t("crew.lifestyle", { lifestyle: tLife(`${lifestyleOf(stay)}.name` as "focus.name") })}</p>
      <ul className="flex flex-col">
        {rows.map(({ room, stay: s, user }) => (
          <li key={`${room.id}-${s.personId}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-2.5 first:border-t-0">
            {user && <Avatar user={user} size="sm" />}
            <span className="min-w-0 flex-1 text-body text-ink">
              {user?.name.split(" ")[0] ?? "–"}
              {s.personId === stay.hostId && <span className="ml-2 text-small text-muted">{t("crew.host")}</span>}
              {s.personId === stay.coHostId && <span className="ml-2 rounded-full bg-(--fill) px-2 py-0.5 text-small text-ink">{t("crew.coHost")}</span>}
            </span>
            <span className="text-small text-ink">
              {room.label}
              {room.tier && ` · ${tRooms(`tiers.${room.tier}`)}`}
            </span>
            <span className="w-40 text-right text-small tabular-nums text-muted">{f.stayDates({ startDate: s.from, endDate: s.to })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Place ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Manage (host and co-host) ──────────────────────────────────────────────────────────────────────────────────────────────────

export function ManageTab({ stay, extra }: { stay: Stay; /** The host's further parts (payments, tasks …) */ extra?: ReactNode }) {
  const t = useTranslations("houseArea");
  const store = useStore();
  const isHost = stay.hostId === store.currentUserId;
  const { requests, waitlistRequests } = openRequestsOf(store, stay);
  const [closing, setClosing] = useState(false);
  const edit = (detail?: string) => `/your-houses/${stay.id}/edit${detail ? `?detail=${detail}` : ""}`;
  const settings: { key: string; href: string; value?: string }[] = [
    { key: "price", href: edit("price") },
    { key: "rooms", href: edit("rooms") },
    { key: "rules", href: edit("rules") },
    { key: "dates", href: edit("dates") },
  ];
  return (
    <div className="flex max-w-[860px] flex-col gap-12">
      <section id="manage-requests" className="flex flex-col gap-3">
        <h2 className="text-subhead text-ink">{t("manage.requests", { count: requests.length + waitlistRequests.length })}</h2>
        <RequestsTab stay={stay} requests={requests} waitlistRequests={waitlistRequests} />
      </section>
      {isHost && (
        <section className="flex flex-col gap-3">
          <h2 className="text-subhead text-ink">{t("manage.house")}</h2>
          <ul className="flex flex-col">
            {settings.map((s) => (
              <li key={s.key} className="border-t border-line first:border-t-0">
                <Link href={s.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-body text-ink hover:underline">
                  {t(`manage.${s.key}` as "manage.price")}
                  <span className="text-small text-muted">{t("manage.edit")} →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {extra}
      {isHost && (
        <section id="manage-kit" className="flex flex-col gap-3">
          <HostKit stays={[stay]} title={t("manage.kit")} />
        </section>
      )}
      {isHost && (
        <section id="manage-payout" className="flex flex-col gap-3">
          <h2 className="text-subhead text-ink">{t("manage.payout")}</h2>
          <HostMoneyPanel stay={stay} />
        </section>
      )}
      {isHost && (stay.status === "published" || stay.status === "booked") && (
        <section className="flex flex-col items-start gap-3">
          <h2 className="text-subhead text-ink">{t("manage.close")}</h2>
          <p className="text-body text-muted">{t("manage.closeText")}</p>
          <button type="button" onClick={() => setClosing(true)} className="text-body font-semibold text-danger hover:underline">
            {t("manage.closeAction")}
          </button>
          <CloseStayConfirm open={closing} onClose={() => setClosing(false)} onConfirm={() => store.closeStay(stay.id)} />
        </section>
      )}
      {!isHost && <p className="text-small text-muted">{t("manage.coHostNote")}</p>}
    </div>
  );
}
