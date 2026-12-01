// Admin › Launch: the cockpit's numbers – from Marketing › Akquise (contacts, DMs, calls, onboarding, referrals, launch checks), Content (the
// posts) and the launch's own lists (phases, events, expenses). Pure, no clock.
import { PRELAUNCH_BEHIND, PRELAUNCH_LIFESTYLES, PRELAUNCH_PHASE, PRELAUNCH_WEEKS, LAUNCH_BUDGET, LAUNCH_CHECKPOINTS, LAUNCH_KIND_GROUPS, LAUNCH_OCCUPIED_TARGET, LAUNCH_ONLINE_TARGET, LAUNCH_PHASES, LAUNCH_PLACE_GROUPS, LAUNCH_TARGETS, LAUNCH_WAVES, MACHINE_CONDITION, PROFILE_CHECKS, WAVE_LOW_SHARE, type LaunchCheckpointId, type LaunchKindGroup, type LaunchPhaseDef, type LaunchPlaceGroup } from "@/config/launch-cockpit";
import { STUCK_STEPS, callsBetween, isCommitted, isFounding, onboardingOf, type AcquisitionContact, type OnboardingPath, type StuckStep } from "@/lib/acquisition";
import { isoAdd, mondayOf } from "@/lib/contentPlan";
import type { AdminData, ContentPiece } from "@/lib/data/adapter";
import { channelAccountsOf } from "@/lib/channels";
import type { JoinRequest, LivedWith, Payment, Stay, User } from "@/lib/mock";
import { LIFESTYLES, type Lifestyle } from "@/config/house-model";
import { houseTypeOf, lifestyleOf } from "@/lib/houseModel";

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);

export interface LaunchPhase extends LaunchPhaseDef {
  done: Record<string, boolean>;
}

/** The phases with the dates and ticks set in Admin. */
export function launchPhasesOf(data: Pick<AdminData, "launchPhases">): LaunchPhase[] {
  return LAUNCH_PHASES.map((p) => {
    const edit = data.launchPhases?.[p.id];
    return { ...p, from: edit?.from ?? p.from, to: edit?.to !== undefined ? edit.to : p.to, done: edit?.done ?? {} };
  });
}

/** Today's phase: the last whose start has come (the earlier ones may overlap – Bangkok runs while the product gets done). */
export function currentPhase(phases: readonly LaunchPhase[], today: string): LaunchPhase {
  return phases.filter((p) => p.from <= today).at(-1) ?? phases[0];
}

export const launchDateOf = (phases: readonly LaunchPhase[]) => phases.find((p) => p.id === "launch")!.from;
export const daysToLaunch = (phases: readonly LaunchPhase[], today: string) => Math.max(0, Math.round((ms(launchDateOf(phases)) - ms(today)) / DAY));

/** The machine's condition: real (non-example) full Houses, or what Simpulo kept from paid shares (fees, EUR-ish – the mock mixes currencies). */
export function machineState(data: Pick<AdminData, "machineCondition">, stays: readonly Stay[], payments: readonly Payment[]) {
  const condition = data.machineCondition ?? MACHINE_CONDITION;
  const fullHouses = stays.filter((s) => !s.isExample && s.spotsTotal > 0 && s.spotsFilled >= s.spotsTotal).length;
  const revenue = Math.round(payments.filter((p) => p.status === "paid").reduce((n, p) => n + p.fee, 0));
  return { condition, fullHouses, revenue, met: fullHouses >= condition.fullHouses || revenue >= condition.revenue };
}

export interface LaunchInputs {
  data: AdminData;
  contacts: readonly AcquisitionContact[];
  pieces: readonly ContentPiece[];
  stays: readonly Stay[];
  payments: readonly Payment[];
  today: string;
}

/** A goal's state: counted (actual / target) or ticked by hand. */
export function goalState(phase: LaunchPhase, goalId: string, x: LaunchInputs): { actual: number; target: number } | { done: boolean } {
  const target = phase.goals.find((g) => g.id === goalId)?.target ?? 0;
  const founding = x.contacts.filter(isFounding);
  const events = x.data.launchEvents ?? [];
  switch (goalId) {
    case "events":
      return { actual: events.filter((e) => e.kind === "visited" && e.place === "Bangkok").length, target };
    case "hosts":
    case "founding":
      return { actual: founding.length, target };
    case "profiles":
      return { actual: profileProgress(x).done, target: PROFILE_CHECKS.length };
    case "videos":
      return { actual: x.pieces.filter((p) => p.pinned && p.stage === "live").length, target };
    case "dms":
      return { actual: x.data.acquisitionDms?.[x.today] ?? 0, target };
    case "dinners":
      return { actual: events.filter((e) => e.kind === "dinner").length, target };
    case "launchKit":
      return { actual: founding.filter((c) => c.launch.kit).length, target: Math.max(1, founding.length) };
    case "allPosted":
      return { actual: founding.filter((c) => c.launch.story).length, target: Math.max(1, founding.length) };
    case "condition":
      return { done: machineState(x.data, x.stays, x.payments).met };
    default:
      return { done: phase.done[goalId] === true };
  }
}

/** "Profile einrichten": the ticks, with the handles and the pinned videos counted. */
export function profileProgress(x: Pick<LaunchInputs, "data" | "pieces">) {
  const checks = x.data.profileChecks ?? {};
  const simpulo = channelAccountsOf(x.data).filter((a) => a.type === "simpulo");
  const auto = {
    simpuloHandles: simpulo.length > 0 && simpulo.every((a) => a.handleSecured),
    simpuloPinned: x.pieces.filter((p) => p.pinned && p.stage === "live").length >= 3,
  };
  const state = Object.fromEntries(PROFILE_CHECKS.map((k) => [k, k in auto ? auto[k as keyof typeof auto] : checks[k] === true])) as Record<(typeof PROFILE_CHECKS)[number], boolean>;
  return { state, done: Object.values(state).filter(Boolean).length };
}

export interface LaunchNumbers {
  founding: number;
  committed: number;
  dmsToday: number;
  callsThisWeek: number;
  events: number;
  referrals: number;
  phase: LaunchPhase;
  spent: number;
  budget: number;
  daysToLaunch: number;
  paths: Record<OnboardingPath, number>;
  stuck: Record<StuckStep, number>;
  posted: number;
}

export function launchNumbers(x: LaunchInputs): LaunchNumbers {
  const committed = x.contacts.filter(isCommitted);
  const paths: Record<OnboardingPath, number> = { A: 0, B: 0, C: 0 };
  const stuck = Object.fromEntries(STUCK_STEPS.map((s) => [s, 0])) as Record<StuckStep, number>;
  for (const c of committed) {
    const o = onboardingOf(c);
    paths[o.path] += 1;
    for (const s of o.stuckAt) stuck[s] += 1;
  }
  const phases = launchPhasesOf(x.data);
  const monday = mondayOf(x.today);
  return {
    founding: x.contacts.filter(isFounding).length,
    committed: committed.length,
    dmsToday: x.data.acquisitionDms?.[x.today] ?? 0,
    callsThisWeek: callsBetween(x.contacts, monday, isoAdd(monday, 6)),
    events: (x.data.launchEvents ?? []).length,
    referrals: x.contacts.filter((c) => c.referredBy).length,
    phase: currentPhase(phases, x.today),
    spent: (x.data.launchExpenses ?? []).reduce((n, e) => n + e.amount, 0),
    budget: x.data.launchBudget ?? LAUNCH_BUDGET,
    daysToLaunch: daysToLaunch(phases, x.today),
    paths,
    stuck,
    posted: x.contacts.filter((c) => c.launch.story).length,
  };
}

/** Empfehlungen: how many contacts a host (contact) brought. */
export const referralsOf = (contacts: readonly AcquisitionContact[], id: string) => contacts.filter((c) => c.referredBy === id).length;

export { LAUNCH_TARGETS };

// ── Launch-Ziele, Wellen, Prüfpunkte (CLAUDE.md "Admin › Launch – Launch-Ziele, Wellen, Prüfpunkte") ────────────────────────────

/** The targets with the edits from Admin (AdminData.launchTargets) over the defaults. */
export function launchTargetsOf(data: Pick<AdminData, "launchTargets">) {
  const e = data.launchTargets ?? {};
  return {
    online: e.online ?? LAUNCH_ONLINE_TARGET,
    places: Object.fromEntries(LAUNCH_PLACE_GROUPS.map((g) => [g.id, e.places?.[g.id] ?? g.target])) as Record<LaunchPlaceGroup, number>,
    kinds: Object.fromEntries(LAUNCH_KIND_GROUPS.map((g) => [g.id, e.kinds?.[g.id] ?? g.target])) as Record<LaunchKindGroup, number>,
    occupied: e.occupied ?? LAUNCH_OCCUPIED_TARGET,
    waves: Object.fromEntries(LAUNCH_WAVES.map((w) => [String(w.no), e.waves?.[String(w.no)] ?? w.target])) as Record<string, number>,
    checkpoints: Object.fromEntries(LAUNCH_CHECKPOINTS.map((c) => [c.id, e.checkpoints?.[c.id] ?? c.threshold])) as Record<LaunchCheckpointId, number>,
  };
}

/** Online: a real House (no example, no draft) that takes or holds people and hasn't ended. */
export const onlineHouses = (stays: readonly Stay[], today: string) => stays.filter((s) => !s.isExample && (s.status === "published" || s.status === "booked") && s.endDate >= today);

/** A House's place group: its city, area or location city against the group's cities; else "other". */
export function placeGroupOf(stay: Stay): LaunchPlaceGroup {
  const names = [stay.city, stay.location?.city, stay.location?.area].filter(Boolean).map((x) => String(x).toLowerCase());
  return LAUNCH_PLACE_GROUPS.find((g) => g.cities.some((c) => names.includes(c.toLowerCase())))?.id ?? "other";
}
/** Crew House or Hosted House – the House model (lib/houseModel.ts houseTypeOf). */
export const kindGroupOf = (stay: Stay): LaunchKindGroup => houseTypeOf(stay);

/** The launch goal's actual values: online, by place, by kind, the share with the host and at least one more person. */
export function launchGoal(stays: readonly Stay[], today: string) {
  const online = onlineHouses(stays, today);
  const places = Object.fromEntries(LAUNCH_PLACE_GROUPS.map((g) => [g.id, online.filter((s) => placeGroupOf(s) === g.id).length])) as Record<LaunchPlaceGroup, number>;
  const kinds = Object.fromEntries(LAUNCH_KIND_GROUPS.map((g) => [g.id, online.filter((s) => kindGroupOf(s) === g.id).length])) as Record<LaunchKindGroup, number>;
  const occupied = online.length ? online.filter((s) => s.spotsFilled >= 2).length / online.length : null;
  return { online: online.length, places, kinds, occupied };
}

/** A wave's window: from launch + its weeks to the next wave's start (the last: four weeks). */
export function waveWindows(launch: string) {
  return LAUNCH_WAVES.map((w, i) => ({ no: w.no, from: isoAdd(launch, w.weeks * 7), to: isoAdd(launch, (LAUNCH_WAVES[i + 1]?.weeks ?? w.weeks + 4) * 7) }));
}

/** The planned Houses per wave (by the round's start date), those starting before the first wave, and the waves below half their target. */
export function launchWaves(stays: readonly Stay[], today: string, launch: string, targets: Record<string, number>) {
  const online = onlineHouses(stays, today);
  const windows = waveWindows(launch);
  const waves = windows.map((w) => {
    const count = online.filter((s) => s.startDate >= w.from && s.startDate < w.to).length;
    const target = targets[String(w.no)] ?? 0;
    return { ...w, count, target, low: target > 0 && count < target * WAVE_LOW_SHARE };
  });
  const early = online.filter((s) => s.startDate < windows[0].from).length;
  return { waves, early, firstFrom: windows[0].from };
}

/** Guests of these Houses who had no tie to the host before (no shared House, no friendship either way). */
export function strangerShare(houses: readonly Stay[], joinRequests: readonly JoinRequest[], livedWith: readonly LivedWith[], users: readonly User[]): number | null {
  let guests = 0;
  let strangers = 0;
  for (const h of houses) {
    const host = users.find((u) => u.id === h.hostId);
    for (const r of joinRequests) {
      if (r.stayId !== h.id || r.status !== "accepted" || r.userId === h.hostId) continue;
      guests += 1;
      const guest = users.find((u) => u.id === r.userId);
      const tied =
        livedWith.some((l) => (l.userId === h.hostId && l.otherUserId === r.userId) || (l.userId === r.userId && l.otherUserId === h.hostId)) ||
        Boolean(host?.friendIds?.includes(r.userId)) ||
        Boolean(guest?.friendIds?.includes(h.hostId));
      if (!tied) strangers += 1;
    }
  }
  return guests ? strangers / guests : null;
}

export type CheckpointStatus = "open" | "reached" | "missed";
export interface Checkpoint {
  id: LaunchCheckpointId;
  date: string;
  threshold: number;
  unit: "percent" | "count";
  /** The value now (percent 0–100 or a count); null: nothing to measure yet */
  value: number | null;
  /** Wave 1 only: the share of guests without a tie to the host (0–100) */
  strangers?: number | null;
  status: CheckpointStatus;
}

/**
 * The three checkpoints: open until their date, then reached or missed by the value. After wave 1: the wave's fill (share of its Houses full)
 * ≥ threshold AND strangers among the guests (> 0). After 3 months: full Houses in the last full month. After 6 months: guests booking a second
 * House (the repeat rate). The values are passed in (lib/admin/metrics.ts) – pure here.
 */
export function launchCheckpoints(args: {
  launch: string;
  today: string;
  thresholds: Record<LaunchCheckpointId, number>;
  wave1: { fill: number | null; strangers: number | null };
  fullLastMonth: number | null;
  repeatRate: number | null;
}): Checkpoint[] {
  const addMonths = (d: string, n: number) => {
    const x = new Date(`${d}T00:00:00Z`);
    x.setUTCMonth(x.getUTCMonth() + n);
    return x.toISOString().slice(0, 10);
  };
  return LAUNCH_CHECKPOINTS.map((c) => {
    const date = "afterWeeks" in c ? isoAdd(args.launch, c.afterWeeks * 7) : addMonths(args.launch, c.afterMonths);
    const threshold = args.thresholds[c.id];
    const value = c.id === "afterWave1" ? (args.wave1.fill === null ? null : Math.round(args.wave1.fill * 100)) : c.id === "after3Months" ? args.fullLastMonth : args.repeatRate === null ? null : Math.round(args.repeatRate * 100);
    const strangers = c.id === "afterWave1" ? (args.wave1.strangers === null ? null : Math.round(args.wave1.strangers * 100)) : undefined;
    const met = value !== null && value >= threshold && (c.id !== "afterWave1" || (strangers ?? 0) > 0);
    const status: CheckpointStatus = args.today < date || value === null ? "open" : met ? "reached" : "missed";
    return { id: c.id, date, threshold, unit: c.unit, value, strangers, status };
  });
}

/** From the launch phase on (launch or machine), the overview shows "Houses online" instead of "Founding Hosts". */
export const isLaunched = (phase: Pick<LaunchPhase, "id">) => phase.id === "launch" || phase.id === "machine";

// ── Pre-Launch: the 8 weeks of collecting the launch Houses (CLAUDE.md "Admin › Launch › Pre-Launch") ───────────────────────────

/** The lifestyle targets with their edits (launchTargets.lifestyles). */
export const prelaunchLifestyleTargets = (data: Pick<AdminData, "launchTargets">): Record<Lifestyle, number> =>
  Object.fromEntries(LIFESTYLES.map((l) => [l, data.launchTargets?.lifestyles?.[l] ?? PRELAUNCH_LIFESTYLES[l]])) as Record<Lifestyle, number>;

/**
 * Where the collecting stands: the week (1–8 inside the phase "Bali-Akquise", 0 before it, 8 after), the Houses online against the target
 * and its linear plan (target ÷ 8 a week), Crew/Hosted, lifestyles (flagged when more than 30 % behind their share of the week), places,
 * and per week the new Houses (by creation), Crew/Hosted, DMs, calls, events.
 */
export function prelaunchState(x: LaunchInputs) {
  const phases = launchPhasesOf(x.data);
  const phase = phases.find((p) => p.id === PRELAUNCH_PHASE)!;
  const from = phase.from;
  const elapsed = Math.floor((ms(x.today) - ms(from)) / DAY);
  const week = elapsed < 0 ? 0 : Math.min(PRELAUNCH_WEEKS, Math.floor(elapsed / 7) + 1);
  const targets = launchTargetsOf(x.data);
  const goal = launchGoal(x.stays, x.today);
  const plan = (targets.online / PRELAUNCH_WEEKS) * week;
  const online = onlineHouses(x.stays, x.today);
  const lifeTargets = prelaunchLifestyleTargets(x.data);
  const lifestyles = LIFESTYLES.map((l) => {
    const actual = online.filter((s) => lifestyleOf(s) === l).length;
    const due = (lifeTargets[l] / PRELAUNCH_WEEKS) * week;
    return { id: l, actual, target: lifeTargets[l], behind: week > 0 && due > 0 && actual < due * (1 - PRELAUNCH_BEHIND) };
  });
  const real = x.stays.filter((s) => !s.isExample && s.status !== "draft" && s.status !== "draft_unclaimed");
  const weeks = Array.from({ length: PRELAUNCH_WEEKS }, (_, i) => {
    const start = isoAdd(from, i * 7);
    const end = isoAdd(start, 6);
    const created = real.filter((s) => s.createdAt.slice(0, 10) >= start && s.createdAt.slice(0, 10) <= end);
    return {
      no: i + 1,
      start,
      end,
      houses: created.length,
      crew: created.filter((s) => houseTypeOf(s) === "crew").length,
      hosted: created.filter((s) => houseTypeOf(s) === "hosted").length,
      dms: Object.entries(x.data.acquisitionDms ?? {}).filter(([d]) => d >= start && d <= end).reduce((n, [, c]) => n + c, 0),
      calls: callsBetween(x.contacts, start, end),
      events: (x.data.launchEvents ?? []).filter((e) => e.date >= start && e.date <= end).length,
    };
  });
  return { week, from, to: phase.to, online: goal.online, target: targets.online, plan, behind: week > 0 && goal.online < plan, kinds: goal.kinds, kindTargets: targets.kinds, places: goal.places, placeTargets: targets.places, lifestyles, weeks };
}
