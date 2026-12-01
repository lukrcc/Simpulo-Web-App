// Admin › Marketing › Motoren (CLAUDE.md "Marketing › Motoren"): what brings new Hosts and guests, ranked by what carries – why, what it
// costs (0 € / gering / Zeit / Budget), from when, what is measured (and where). German admin content (like config/admin/stairs.ts); edits
// per motor in AdminData.motors (Firestore marketingMotors/{id}). The values from the data: components/admin/useMotors.ts.

export type MotorCost = "free" | "low" | "time" | "budget";
export type MotorStatus = "running" | "planned";
export type MotorId = "hostLinks" | "byHand" | "referrals" | "email" | "repeat" | "hubEvents" | "hosted" | "seo" | "social" | "partners" | "ads";

export interface MotorDef {
  id: MotorId;
  rank: number;
  name: string;
  why: string;
  cost: MotorCost;
  from: string;
  metric: string;
  source: string;
  status: MotorStatus;
}

export const MOTORS: readonly MotorDef[] = [
  { id: "hostLinks", rank: 1, name: "Host-Links", why: "Jeder Host teilt sein House mit seinen Leuten – Vertrauen kommt mit.", cost: "free", from: "ab dem ersten House", metric: "Gäste über Host-Links", source: "Wachstum (?ref = Host, ?src)", status: "running" },
  { id: "byHand", rank: 2, name: "Von Hand + vor Ort", why: "DMs, Calls und Events bringen die ersten Hosts persönlich.", cost: "time", from: "jetzt", metric: "Founding Hosts aus DMs und Events", source: "Marketing › Akquise, Launch › Vor Ort", status: "running" },
  { id: "referrals", rank: 3, name: "Empfehlungen", why: "Wer gut gewohnt hat, bringt Freunde mit.", cost: "low", from: "ab den ersten Crews", metric: "Neue Gäste über Empfehlung", source: "Wachstum › Herkunft (Weiterempfohlen)", status: "running" },
  // E-Mail (CLAUDE.md "E-Mail als eigener Kanal"): the waitlist and the lifecycle emails bring people back; links carry ?src=email.
  { id: "email", rank: 4, name: "E-Mail", why: "Warteliste und Lebenszyklus-Mails holen Leute zurück – ohne Kosten.", cost: "free", from: "ab der Warteliste", metric: "Gäste und Hosts aus E-Mail-Klicks", source: "Wachstum (?src=email), Marketing › E-Mail", status: "running" },
  { id: "repeat", rank: 5, name: "Wiederkehr", why: "Folgerunden und Gäste, die selbst Host werden.", cost: "free", from: "nach den ersten Runden", metric: "Wiederkehrer", source: "Analyse", status: "planned" },
  { id: "hubEvents", rank: 6, name: "Hub-Events", why: "Dichte vor Ort: Leute treffen, die Houses aufmachen.", cost: "low", from: "jetzt", metric: "Events im Zeitraum", source: "Launch › Vor Ort", status: "running" },
  { id: "hosted", rank: 7, name: "Hosted / Creator-Houses", why: "Hosts mit Publikum bringen Gäste mit.", cost: "low", from: "nach dem Launch", metric: "Hosted Houses online", source: "Houses (mit Host Fee)", status: "planned" },
  { id: "seo", rank: 8, name: "SEO + KI-Suche", why: "Stadtseiten und Antworten werden gefunden.", cost: "time", from: "nach dem Launch", metric: "Besuche aus Suche", source: "Wachstum › Herkunft (Gefunden)", status: "planned" },
  { id: "social", rank: 9, name: "Social Media", why: "Formate zeigen, wie ein House sich anfühlt.", cost: "time", from: "jetzt", metric: "Anfragen aus Social", source: "Wachstum › Herkunft (Deine Posts)", status: "running" },
  { id: "partners", rank: 10, name: "Partner", why: "Colivings und Coworkings bringen Hosts und Gäste.", cost: "low", from: "Phase 2", metric: "Aktive Partner", source: "Marketing › Partner", status: "planned" },
  { id: "ads", rank: 11, name: "Werbung", why: "Erst, wenn die Prüfpunkte erreicht sind.", cost: "budget", from: "nach den Prüfpunkten", metric: "Kosten pro neuem Gast", source: "Launch › Budget, Geld › Kosten", status: "planned" },
];

export const MOTOR_COSTS: readonly MotorCost[] = ["free", "low", "time", "budget"];
export const MOTOR_STATUSES: readonly MotorStatus[] = ["running", "planned"];

export const MOTOR_LABELS = {
  cost: { free: "0 €", low: "gering", time: "Zeit", budget: "Budget" },
  status: { running: "läuft", planned: "geplant" },
  origin: "Herkunft neuer Gäste",
  other: "Direkt / sonstige",
  adsEarly: "Werbung hat Ausgaben, bevor die Prüfpunkte erreicht sind.",
  sheet: { name: "Name", why: "Warum er trägt", cost: "Kosten", from: "Ab wann", metric: "Messgröße", source: "Quelle", status: "Status" },
  card: { running: "laufende Motoren", strongest: "stärkster", none: "–" },
  perGuest: "{amount} pro Gast",
  emailValue: "{guests} Gäste · {hosts} Hosts",
} as const;
