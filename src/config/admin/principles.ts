// Admin › Vision › Grundsätze (CLAUDE.md "Vision › Grundsätze"): feste Leitgedanken als Karten – deutsche Admin-Inhalte wie
// config/admin/foundation.ts. Die Startwerte; Änderungen und neue Grundsätze stehen in AdminData.principles (lib/admin/principles.ts).

export type PrincipleBlock =
  | { id: string; kind: "columns"; title: string; leftTitle: string; left: string[]; rightTitle: string; right: string[]; footer: string }
  | { id: string; kind: "mapping"; title: string; rows: { from: string; to: string }[] }
  | { id: string; kind: "layers"; title: string; items: string[]; easy: string; hard: string }
  | { id: string; kind: "quote"; title: string; text: string }
  | { id: string; kind: "text"; title: string; lines: string[] };

export interface Principle {
  id: string;
  title: string;
  blocks: PrincipleBlock[];
}

export const PRINCIPLES: readonly Principle[] = [
  {
    id: "billig-knapp",
    title: "Was billig wird, was knapp bleibt",
    blocks: [
      {
        id: "columns",
        kind: "columns",
        title: "Was billig wird, was knapp bleibt",
        leftTitle: "Wird billig (jeder kann es)",
        left: ["Code, Webseiten, Apps", "Texte, Bilder, Videos", "Wissen, Anleitungen", "Werkzeuge"],
        rightTitle: "Bleibt knapp (schwer zu kopieren)",
        right: ["Vertrauen zwischen Fremden", "ein Netzwerk aus echten Menschen", "echte Orte, echte Häuser", "Aufmerksamkeit, Reichweite", "Urteilsvermögen, Geschmack", "Verantwortung (wer haftet, wer hilft)"],
        footer: "Wenn etwas billig wird, wandert der Wert zu dem, was knapp bleibt.",
      },
      {
        id: "mapping",
        kind: "mapping",
        title: "So baut Simpulo das Knappe",
        rows: [
          { from: "Vertrauen", to: "Verified, Lived with, Bewertungen" },
          { from: "Netzwerk", to: "Your people, Crews" },
          { from: "Orte / Häuser", to: "Houses, Place" },
          { from: "Aufmerksamkeit", to: "Host-Links, Explore, Suche" },
          { from: "Geschmack", to: "Design, Auswahl, Lebensstile" },
          { from: "Verantwortung", to: "Zahlungsschutz, Rücktrittsregeln, Hilfe" },
        ],
      },
      { id: "layers", kind: "layers", title: "Schutz-Schichten", items: ["Software", "Abwicklung", "Nachfrage", "Netzwerk", "Ruf"], easy: "leicht zu kopieren", hard: "schwer zu kopieren" },
      { id: "quote", kind: "quote", title: "Leitsatz", text: "Simpulo verkauft Monate mit Menschen, nicht Betten. Don't just visit. Live there – with the right people." },
    ],
  },
];
