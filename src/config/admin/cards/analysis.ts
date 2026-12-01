import type { AdminIconName } from "@/components/admin/adminIcons";
import type { CardDef } from "./types";

/** Analyse: Wert-Check (with the sweet spot) · Zielgruppen · Thema · Länge · Crew · Ort-Typ · Hub · Host-Stufe (per angle: the best group, its value, the weakest, how many groups). */
const angle = (dim: string, icon: AdminIconName): CardDef => ({ topic: dim, icon, tab: dim, main: `dim-${dim}`, subs: [`${dim}.bestValue`, `${dim}.weakest`, `${dim}.groups`] });
export const ANALYSIS_CARDS: readonly CardDef[] = [
  { topic: "value", icon: "Scale", tab: "value", main: "valueCheck", subs: ["perHouse", "sweetSpot"] },
  // Zielgruppen (CLAUDE.md "Analyse › Zielgruppen"): Houses per person per year, the strongest and the biggest group. The sweet spot is a
  // sub number of Wert-Check now (eight cards at most).
  { topic: "audiences", icon: "PieChart", tab: "audiences", main: "audiences", subs: ["audiences.strongest", "audiences.largest"], target: false },
  // Hosts (CLAUDE.md "Analyse › Hosts"): Crew-House-Host gegen Hosted-House-Host – the Hosted share, whether Hosted hosts stay, strangers via
  // Explore. Host-Stufe stays in the topic row (eight cards at most).
  { topic: "hosts", icon: "Users", tab: "hosts", main: "hosts", subs: ["hosts.stay", "hosts.strangers"], target: false },
  angle("topic", "Tags"),
  angle("length", "CalendarDays"),
  angle("crew", "Users"),
  angle("category", "BedDouble"),
  // Orte (CLAUDE.md "Analyse › Orte"): places with Houses, the one with the most, the most searched one missing. Hub stays in the topic row.
  { topic: "places", icon: "Globe", tab: "places", main: "places", subs: ["places.strongest", "places.missing"], target: false },
  { ...angle("hub", "MapPin"), hideCard: true },
  // Einstiege (CLAUDE.md "Einstiege in Open a House"): which entry brings Houses – in the topic row only.
  { topic: "entries", icon: "Rocket", tab: "entries", main: "entries", subs: [], hideCard: true, target: false },
  { ...angle("tier", "Award"), hideCard: true },
];
