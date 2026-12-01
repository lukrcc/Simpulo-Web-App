"use client";

// Admin › Marketing › Motoren (CLAUDE.md "Marketing › Motoren"): what brings new Hosts and guests, by rank – per motor its measure with the
// value in the period and a small bar (its share of the new guests), the bar chart "Herkunft neuer Gäste" by motor, a side sheet per motor
// (editable). Motor 10 (Werbung) with spending before the launch checkpoints are reached: a warning in the page's colour.
import { AlertTriangle } from "lucide-react";
import { useMemo, useState } from "react";
import { MOTORS, MOTOR_COSTS, MOTOR_LABELS as L, MOTOR_STATUSES, type MotorDef, type MotorId } from "@/config/admin/motors";
import { ORIGIN_GROUPS } from "@/config/marketing";
import { acquisitionNumbers } from "@/lib/acquisition";
import { useAdminActions } from "@/lib/admin/actions";
import { algorithmMetrics, periodRanges } from "@/lib/admin/metrics";
import { useAdminPeriod } from "@/lib/admin/period";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { eur, num, share } from "@/lib/i18n/adminFormat";
import { onlineHouses } from "@/lib/launchCockpit";
import { useStore } from "@/lib/store";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/utils";
import { useAcquisitionContacts } from "./AdminAcquisition";
import { useLaunchCheckpoints } from "./LaunchCockpit";

export interface MotorState extends MotorDef {
  /** The measure's value in the period, as text */
  value: string;
  /** New guests (paid) this motor brought in the period */
  guests: number;
  /** Its share of the period's new guests (0–1) */
  share: number;
}

/** The motors with their edits and today's values; the origin of the period's new guests; whether ads spend runs ahead of the checkpoints. */
export function useMotors() {
  const inputs = useAdminInputs();
  const { events } = useStore();
  const contacts = useAcquisitionContacts();
  const [period] = useAdminPeriod();
  const checkpoints = useLaunchCheckpoints();
  return useMemo(() => {
    const { today, admin, stays } = inputs;
    const range = periodRanges(today, period).current;
    const inRange = (at: string) => at.slice(0, 10) >= range.from && at.slice(0, 10) <= range.to;
    const hostOf = new Map(stays.map((s) => [s.id, s.hostId]));
    const paid = events.filter((e) => e.name === "payment_completed" && inRange(e.at));
    const paidBefore = new Set(events.filter((e) => e.name === "payment_completed" && e.userId && e.at.slice(0, 10) < range.from).map((e) => e.userId!));
    const isIn = (group: keyof typeof ORIGIN_GROUPS, src: string) => (ORIGIN_GROUPS[group] as readonly string[]).includes(src);
    // Which motor a new guest came through – the first that fits.
    const motorOf = (e: (typeof events)[number]): MotorId | "other" => {
      const src = e.utmSource ?? "";
      if (src === "partner" || e.refUserId?.startsWith("mp-")) return "partners";
      if (e.refUserId && e.houseId && hostOf.get(e.houseId) === e.refUserId) return "hostLinks";
      if (src === "email") return "email";
      if (e.userId && paidBefore.has(e.userId)) return "repeat";
      if (isIn("shared", src) || e.refUserId) return "referrals";
      if (src === "google") return "seo";
      if (src && isIn("posts", src)) return "social";
      if (src === "ads") return "ads";
      return "other";
    };
    const origin = new Map<MotorId | "other", number>();
    for (const e of paid) origin.set(motorOf(e), (origin.get(motorOf(e)) ?? 0) + 1);
    const ads = (admin.launchExpenses ?? []).filter((x) => x.category === "ads" && inRange(x.date)).reduce((n, x) => n + x.amount, 0) + (admin.costEntries ?? []).filter((c) => c.category === "marketing" && inRange(c.date)).reduce((n, c) => n + c.amount, 0);
    const adsEver = (admin.launchExpenses ?? []).some((x) => x.category === "ads") || (admin.costEntries ?? []).some((c) => c.category === "marketing");
    const repeat = algorithmMetrics(inputs).repeatRate;
    const valueOf = (id: MotorId): string => {
      switch (id) {
        case "hostLinks":
        case "referrals":
          return num(origin.get(id) ?? 0);
        case "email":
          return L.emailValue.replace("{guests}", num(origin.get("email") ?? 0)).replace("{hosts}", num(events.filter((e) => e.name === "house_published" && e.utmSource === "email" && inRange(e.at)).length));
        case "byHand":
          return num(acquisitionNumbers(contacts).founding);
        case "repeat":
          return share(repeat);
        case "hubEvents":
          return num((admin.launchEvents ?? []).filter((x) => inRange(x.date)).length);
        case "hosted":
          return num(onlineHouses(stays, today).filter((s) => (s.hostFeePerPerson ?? 0) > 0).length);
        case "seo":
          return num(events.filter((e) => e.name === "house_viewed" && e.utmSource === "google" && inRange(e.at)).length);
        case "social":
          return num(events.filter((e) => e.name === "request_sent" && e.utmSource && isIn("posts", e.utmSource) && inRange(e.at)).length);
        case "partners":
          return num((admin.marketingPartners ?? []).filter((p) => p.agreement.status === "active").length);
        case "ads":
          return paid.length && ads ? L.perGuest.replace("{amount}", eur(Math.round(ads / paid.length))) : "–";
      }
    };
    const motors: MotorState[] = MOTORS.map((m) => {
      const e = { ...m, ...admin.motors?.[m.id] };
      const guests = origin.get(m.id) ?? 0;
      return { ...e, value: valueOf(m.id), guests, share: paid.length ? guests / paid.length : 0 };
    }).toSorted((a, b) => a.rank - b.rank);
    const originRows = [...motors.map((m) => ({ key: m.id as MotorId | "other", label: m.name, count: m.guests })), { key: "other" as const, label: L.other, count: origin.get("other") ?? 0 }];
    const strongest = motors.filter((m) => m.guests > 0).toSorted((a, b) => b.guests - a.guests)[0] ?? null;
    const checkpointsReached = checkpoints.every((c) => c.status === "reached");
    return { motors, originRows, strongest, running: motors.filter((m) => m.status === "running").length, adsEarly: adsEver && !checkpointsReached, paid: paid.length };
  }, [inputs, events, contacts, period, checkpoints]);
}

const DOT = { running: "bg-(--adm-good)", planned: "bg-ink/30" } as const;

export function MarketingMotors() {
  const { motors, originRows, adsEarly } = useMotors();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = motors.find((m) => m.id === openId) ?? null;
  const max = Math.max(1, ...originRows.map((r) => r.count));
  return (
    <div data-marketing-motors className="flex flex-col gap-(--adm-section)">
      {adsEarly && (
        <p role="alert" className="flex items-center gap-2 text-body font-semibold text-(--adm-page-color)">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          {L.adsEarly}
        </p>
      )}
      <ol className="flex flex-col gap-1.5">
        {motors.map((m) => (
          <li key={m.id} data-motor={m.id} className="grid items-center gap-x-4 gap-y-1 rounded-xl bg-(--adm-block) px-4 py-2.5 split:grid-cols-[2rem_minmax(0,16rem)_7rem_minmax(0,1fr)]">
            <span className="text-h3 tabular-nums text-ink">{num(m.rank)}</span>
            <button type="button" onClick={() => setOpenId(m.id)} className="adm-press min-w-0 text-left">
              <span className="block truncate text-body font-semibold text-ink hover:underline">{m.name}</span>
              <span className="block truncate text-small text-muted">
                {L.cost[m.cost]} · {m.from}
              </span>
            </button>
            <span className="flex items-center gap-2 text-small text-ink">
              <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", DOT[m.status])} />
              {L.status[m.status]}
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-small">
                <span className="truncate text-muted">{m.metric}</span>
                <span className="font-semibold tabular-nums text-ink">{m.value}</span>
              </span>
              <span aria-hidden className="relative block h-2 rounded-[4px] bg-adm-chart-track" data-tooltip-info={`${L.origin}: ${share(m.share)}`}>
                <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${m.share * 100}%` }} />
              </span>
              {m.id === "ads" && adsEarly && (
                <span className="flex items-center gap-1.5 text-small font-semibold text-(--adm-page-color)">
                  <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                  {L.adsEarly}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      <section className="flex flex-col gap-3">
        <h2 className="text-small font-semibold text-(--adm-label)">{L.origin}</h2>
        <ul className="flex flex-col gap-1.5">
          {originRows.map((r) => (
            <li key={r.key} className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_3rem] items-center gap-3">
              <span className="truncate text-body text-ink">{r.label}</span>
              <span aria-hidden className="relative block h-4 rounded-[4px] bg-adm-chart-track">
                <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${(r.count / max) * 100}%` }} />
              </span>
              <span className="text-right text-small tabular-nums text-ink">{num(r.count)}</span>
            </li>
          ))}
        </ul>
      </section>
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenId(null)} title={open ? `${num(open.rank)} · ${open.name}` : ""}>
        {open && <MotorSheet key={open.id} motor={open} />}
      </Sheet>
    </div>
  );
}

function MotorSheet({ motor }: { motor: MotorState }) {
  const actions = useAdminActions();
  const [draft, setDraft] = useState({ name: motor.name, why: motor.why, from: motor.from, metric: motor.metric, source: motor.source });
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const save = (key: keyof typeof draft) => {
    const v = draft[key].trim();
    if (v && v !== motor[key]) actions.patchMotor(motor.id, motor.name, { [key]: v });
  };
  const field = (key: keyof typeof draft, text: string, area = false) => (
    <label>
      <span className={label}>{text}</span>
      {area ? (
        <textarea rows={3} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} onBlur={() => save(key)} className={cn(inputStyles, "h-auto py-2")} />
      ) : (
        <input value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} onBlur={() => save(key)} className={inputStyles} />
      )}
    </label>
  );
  const caps = <T extends string>(text: string, list: readonly T[], value: T, words: Record<T, string>, key: "cost" | "status") => (
    <div>
      <span className={label}>{text}</span>
      <div className="flex flex-wrap gap-1.5">
        {list.map((x) => (
          <button key={x} type="button" aria-pressed={value === x} data-on={value === x ? "" : undefined} onClick={() => actions.patchMotor(motor.id, motor.name, { [key]: x })} className="adm-cap adm-press">
            {words[x]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div data-motor-sheet className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      {field("name", L.sheet.name)}
      {field("why", L.sheet.why, true)}
      {caps(L.sheet.cost, MOTOR_COSTS, motor.cost, L.cost, "cost")}
      {field("from", L.sheet.from)}
      <div className="grid grid-cols-2 gap-3">
        {field("metric", L.sheet.metric)}
        {field("source", L.sheet.source)}
      </div>
      {caps(L.sheet.status, MOTOR_STATUSES, motor.status, L.status, "status")}
    </div>
  );
}
