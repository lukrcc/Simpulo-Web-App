// Admin › Marketing › Marketing-Fundament (CLAUDE.md "Marketing › Marketing-Fundament"): the marketing as a house – read only, German admin
// content as data like lib/data/marketingStrategy.ts. The roof (House Stories), four pillars (Social · Suche · Netzwerk · LinkedIn), the
// ground (Find your people), the phases per pillar, what we deliberately don't do and the numbers. No duplicates: the motors and the
// creator conditions stay in Strategie, the dated plan in Countdown (config/admin/marketing-plan.ts).

export type FoundationPillar = "social" | "search" | "network" | "linkedin";

export const MARKETING_FOUNDATION = {
  roof: { title: "House Stories", text: "Kernformat für alle Kanäle" },
  pillars: [
    { id: "social", title: "Social", text: "Reels, TikTok, Shorts", role: "Aufmerksamkeit" },
    { id: "search", title: "Suche", text: "Stadt-Seiten, House-Seiten", role: "läuft dauerhaft" },
    { id: "network", title: "Netzwerk", text: "Creator-Programm, Communities, Coworkings", role: "Vertrauen" },
    { id: "linkedin", title: "LinkedIn", text: "Gründer-Story, Teams, Eigentümer, Investoren", role: "nicht für Nutzer" },
  ] satisfies readonly { id: FoundationPillar; title: string; text: string; role: string }[],
  ground: { title: "Find your people", text: "Remote Worker · Creator · Hosts · Eigentümer" },
  loop: "Jedes House liefert eine Story, jede Story bringt das nächste House.",
  phases: [
    { id: "now", label: "Jetzt – Jun (Marketing light)", cells: { social: "Building in public (1 h/Woche)", search: "–", network: "Leute in Bangkok/Bali, Creator-Liste", linkedin: "Profil umstellen, 1 Post/Monat" } },
    { id: "soft", label: "Geschlossene Beta Jul", cells: { social: "Erste House Stories aus der Beta", search: "Stadt-Seiten für 1–2 Fokus-Orte", network: "10–20 Creators persönlich", linkedin: "Updates mit Zahlen" } },
    { id: "launch", label: "Launch ~Aug", cells: { social: "Simpulo-Account, Kooperationsposts", search: "House-Seiten indexiert", network: "Creator-Programm selbstständig", linkedin: "Angels, Teams-Angebot" } },
    { id: "growth", label: "Wachstum", cells: { social: "Wöchentliche Stories", search: "Neue Städte = neue Seiten", network: "Coworkings als Partner", linkedin: "Eigentümer gewinnen" } },
  ] satisfies readonly { id: string; label: string; cells: Record<FoundationPillar, string> }[],
  notDoing: ["Erklärvideos zur App", "Feature-Werbung", "Rabattaktionen", "Product Hunt als Hauptkanal"],
  numbers: ["Houses pro Fokus-Ort", "Auslastung", "Wiederbuchung", "Anteil Nutzer über Creator-Codes", "Besucher über Stadt-Seiten"],
} as const;
