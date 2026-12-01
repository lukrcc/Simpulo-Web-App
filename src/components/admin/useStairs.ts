"use client";

// Admin › Marketing › Treppe (CLAUDE.md "Marketing › Treppe"): the ten steps with their edits (AdminData.stairs over config/admin/stairs.ts),
// each step's actual value from the data, its status and – when a higher step's activity started before the one under it was reached – the
// warning "Stufe {n} noch offen". Shared by the stair view, the Marketing card and the Übersicht's card.
import { STAIRS, STAIRS_KEEP_RUNNING_FROM, type StairDef } from "@/config/admin/stairs";
import { acquisitionNumbers } from "@/lib/acquisition";
import { algorithmMetrics, calculatorRealValues } from "@/lib/admin/metrics";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { currentPhase, launchDateOf, launchPhasesOf, launchTargetsOf, launchWaves, onlineHouses, profileProgress } from "@/lib/launchCockpit";
import type { Stay } from "@/lib/types";
import { useAcquisitionContacts } from "./AdminAcquisition";

export type StairStatus = "open" | "running" | "reached";

export interface StairState extends StairDef {
  actual: number | null;
  status: StairStatus;
  /** Reached, from step 6 on: stays visible as „läuft weiter" */
  keepsRunning: boolean;
  reachedAt: string | null;
  manualDone: boolean;
  /** A higher step's activity started while this lower step (its number) is still open */
  stillOpen: number | null;
}

/** "Fertig": a cover (the first photo), at least three photos and a description of some length. */
const isReady = (s: Stay) => (s.photos?.length ?? 0) >= 3 && s.title.trim().length > 0 && s.description.trim().length >= 80;

export function useStairs(): { steps: StairState[]; current: StairState | null } {
  const inputs = useAdminInputs();
  const contacts = useAcquisitionContacts();
  const data = inputs.admin;
  const today = inputs.today;
  const pieces = data.contentPieces ?? [];
  const phases = launchPhasesOf(data);
  const launch = launchDateOf(phases);
  const real = calculatorRealValues(inputs);
  const repeat = algorithmMetrics(inputs).repeatRate;
  const waves = launchWaves(inputs.stays, today, launch, launchTargetsOf(data).waves);
  const wave1 = waves.waves[0];
  const pct = (x: number | null) => (x === null ? null : Math.round(x * 100));
  const actualOf = (d: StairDef): number | null => {
    switch (d.measure) {
      case "profileChecks":
        return profileProgress({ data, pieces }).done;
      case "foundingHosts":
        return acquisitionNumbers(contacts).founding;
      case "housesReady":
        return onlineHouses(inputs.stays, today).filter(isReady).length;
      case "wave1Full":
        return onlineHouses(inputs.stays, today).filter((s) => s.startDate >= wave1.from && s.startDate < wave1.to && s.spotsTotal > 0 && s.spotsFilled >= s.spotsTotal).length;
      case "fillRate":
        return pct(real.fillRate);
      case "fullPerMonth":
        return real.fullLastMonth;
      case "repeatRate":
        return pct(repeat);
      default:
        return null;
    }
  };
  // A step's activity has started (lib only knows a few): ads money (10), the series live (7), the launch day come (5), events on site (3).
  const started: Record<number, boolean> = {
    3: (data.launchEvents ?? []).length > 0,
    5: today >= launch,
    7: pieces.some((p) => p.series && p.stage === "live") || currentPhase(phases, today).id === "machine",
    10: (data.launchExpenses ?? []).some((e) => e.category === "ads"),
  };
  const merged = STAIRS.map((d) => {
    const e = data.stairs?.[String(d.no)] ?? {};
    const def: StairDef = { ...d, name: e.name ?? d.name, doing: e.doing ?? d.doing, metric: { name: e.metricName ?? d.metric.name, source: e.metricSource ?? d.metric.source }, threshold: d.threshold === null ? null : (e.threshold ?? d.threshold), next: e.next ?? d.next, lesson: e.lesson ?? d.lesson, href: e.href ?? d.href };
    const actual = actualOf(def);
    const manualDone = e.manualDone === true;
    const met = def.measure === "manual" ? manualDone : actual !== null && def.threshold !== null && actual >= def.threshold;
    return { def, actual, met, manualDone, reachedAt: e.reachedAt ?? null };
  });
  const firstOpen = merged.findIndex((x) => !x.met);
  const steps = merged.map((x, i): StairState => ({
    ...x.def,
    actual: x.actual,
    manualDone: x.manualDone,
    reachedAt: x.reachedAt,
    status: x.met ? "reached" : i === firstOpen ? "running" : "open",
    keepsRunning: x.met && x.def.no >= STAIRS_KEEP_RUNNING_FROM,
    stillOpen: firstOpen >= 0 && i > firstOpen && started[x.def.no] ? merged[firstOpen].def.no : null,
  }));
  return { steps, current: firstOpen >= 0 ? steps[firstOpen] : null };
}
