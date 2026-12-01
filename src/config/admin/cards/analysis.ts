import type { AdminIconName } from "@/components/admin/adminIcons";
import type { CardDef } from "./types";

/** Analyse: Wert-Check (with the sweet spot) · Zielgruppen · Thema · Länge · Crew · Ort-Typ · Hub · Host-Stufe (per angle: the best group, its value, the weakest, how many groups). */
const angle = (dim: string, icon: AdminIconName): CardDef => ({ topic: dim, icon, tab: dim, main: `dim-${dim}`, subs: [`${dim}.bestValue`, `${dim}.weakest`, `${dim}.groups`] });
export const ANALYSIS_CARDS: readonly CardDef[] = [
  { topic: "value", icon: "Scale", tab: "value", main: "valueCheck", subs: ["perHouse", "sweetSpot"] },
  // Zielgruppen (CLAUDE.md "Analyse › Zielgruppen"): Houses per person per year, the strongest and the biggest group. The sweet spot is a
  // sub number of Wert-Check now (eight cards at most).
  { topic: "audiences", icon: "PieChart", tab: "audiences", main: "audiences", subs: ["audiences.strongest", "audiences.largest"], target: false },
  angle("topic", "Tags"),
  angle("length", "CalendarDays"),
  angle("crew", "Users"),
  angle("category", "BedDouble"),
  angle("hub", "MapPin"),
  angle("tier", "Award"),
];
