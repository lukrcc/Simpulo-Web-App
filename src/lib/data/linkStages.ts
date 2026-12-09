// Admin › Houses › Links › Ausbaustufen (CLAUDE.md "Unterkunfts-Links"): the road for the place links, so nothing is forgotten – each stage
// with its status (done · next · later) and its trigger. Stages with a number as trigger show their progress; a stage whose trigger is reached
// (and isn't done) becomes a task in Admin › Aufgaben. Data – adjust here (Firestore later: linkStages/{id}).
import type { Stay } from "@/lib/types";
import { usageOf, type AccommodationLink } from "./accommodationLinks";

export type LinkStageStatus = "done" | "next" | "later";
export type LinkStageTrigger = "built" | "firstCompleted" | "withOutcome" | "usedTwiceFilled" | "housesPerMonth";

export interface LinkStage {
  id: string;
  no: number;
  title: string;
  /** What it does, in one line */
  text: string;
  status: LinkStageStatus;
  trigger: LinkStageTrigger;
  /** The number the trigger needs */
  target: number;
  /** The task's words once the trigger is reached */
  task: string;
}

export const LINK_STAGES: readonly LinkStage[] = [
  { id: "save", no: 1, title: "Links speichern + Hilfe beim Einfügen", text: "Jeder Link strukturiert gespeichert, Hilfe-Karte in „Bring a link“.", status: "done", trigger: "built", target: 0, task: "" },
  { id: "afterStay", no: 2, title: "Abfrage nach dem Aufenthalt", text: "„Would you book with Simpulo again?“ füllt outcome.", status: "next", trigger: "firstCompleted", target: 1, task: "Stufe 2 bereit: Abfrage nach dem Aufenthalt bauen" },
  { id: "suggest", no: 3, title: "Vorschläge in „Bring a link“", text: "„Used by N crews · all filled“ für den gewählten Ort – nur anonym.", status: "later", trigger: "withOutcome", target: 50, task: "Stufe 3 bereit: Vorschläge für Hosts bauen" },
  { id: "ownerLeads", no: 4, title: "Owner-Akquise aus Top-Links", text: "Knopf „Als Owner-Kontakt anlegen“ übernimmt Ort und Link in die Owner-Pipeline.", status: "later", trigger: "usedTwiceFilled", target: 1, task: "Stufe 4 bereit: Top-Links als Owner-Kontakte anlegen" },
  { id: "partners", no: 5, title: "Partnerprogramme prüfen", text: "Booking.com, Expedia/Vrbo – Affiliate oder Partnerschaft.", status: "later", trigger: "housesPerMonth", target: 100, task: "Stufe 5 bereit: Partnerprogramme prüfen" },
];

export interface LinkStageState extends LinkStage {
  /** The trigger's number now (null: no number – built by hand) */
  value: number | null;
  /** The trigger is reached and the stage isn't done */
  ready: boolean;
}

/** Each stage with its trigger's number now and whether it's ready. */
export function linkStagesOf(links: readonly AccommodationLink[], stays: readonly Stay[], today: string): LinkStageState[] {
  const usage = usageOf(links);
  const lastMonth = (() => {
    const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();
  const valueOf = (trigger: LinkStageTrigger): number | null => {
    switch (trigger) {
      case "built":
        return null;
      case "firstCompleted":
        return links.filter((l) => l.outcome.stayCompleted).length;
      case "withOutcome":
        return links.filter((l) => l.outcome.wouldBookAgainShare !== null).length;
      case "usedTwiceFilled":
        return new Set(links.filter((l) => (usage.get(l.normalizedUrl) ?? 0) >= 2 && l.outcome.filled).map((l) => l.normalizedUrl)).size;
      case "housesPerMonth":
        return stays.filter((s) => !s.isExample && s.startDate.slice(0, 7) === lastMonth).length;
    }
  };
  return LINK_STAGES.map((stage) => {
    const value = valueOf(stage.trigger);
    return { ...stage, value, ready: stage.status !== "done" && value !== null && value >= stage.target };
  });
}
