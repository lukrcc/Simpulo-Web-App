// ⚠ DEMO DATA: the content plan (Admin › Marketing › Content) – the start grid as given, a few posts in the weekly plan, UGC creators and the
// b-roll stock. Hooks English. Fixed, no randomness.
import type { ContentPiece, UgcCreator } from "./data/adapter";
import type { ContentFormat, ContentPlatform, ContentSource, ContentStage } from "@/config/content-plan";
import { trackingLinkOf } from "./contentPlan";

const ALL: ContentPlatform[] = ["tiktok", "reels", "shorts"];

function piece(n: number, title: string, format: ContentFormat, source: ContentSource, hook: string, stage: ContentStage, extra: Partial<ContentPiece> = {}): ContentPiece {
  const id = `cpc-demo${n}`;
  return { id, title, format, source, audience: null, hook, stage, pinned: false, gridPos: null, date: null, platforms: ALL, trackingLink: trackingLinkOf(id), note: "", ...extra };
}

/** The pre-launch set (Admin › Launch › Beiträge): three pinned Simpulo videos and the series "Alone vs. crew" as stock for phase 4. Host cards
 *  come per confirmed Founding Host (mock-admin.ts builds them for the demo contacts). */
export function mockContentPieces(): ContentPiece[] {
  return [
    piece(1, "Why I'm building Simpulo", "founder", "you", "I left my flat to live with strangers – here's why.", "live", { pinned: true, gridPos: 1, date: "2026-11-23", account: "simpulo", madeBy: "self", cost: 0, steps: ["Me on the balcony – the one sentence", "The flat I gave up, the House I found", "Why it has to exist"], material: "Selfie-Video mit Lukas, 2 B-Roll", length: "30–45 s" }),
    piece(2, "How a House works", "appDemo", "app", "How a House works – in 30 seconds.", "edit", { pinned: true, gridPos: 2, date: "2026-12-04", account: "simpulo", madeBy: "self", cost: 0, steps: ["A House on Explore", "Request, the host says yes", "Pay, move in, the crew chat"], material: "Bildschirmaufnahme", length: "20–30 s" }),
    piece(3, "Looking for 100 Founding Hosts", "callout", "faceless", "We're looking for 100 Founding Hosts.", "script", { pinned: true, gridPos: 3, date: "2026-12-11", account: "simpulo", madeBy: "freelancer", cost: 40, steps: ["Who we're looking for", "What a Founding Host gets", "Link in bio – apply"], material: "Text + B-Roll", length: "15–20 s" }),
    // "Alone vs. crew" – the machine's series (phase 4): ideas with the prices, no date yet.
    ...([
      [11, "Bali", 1400, 520],
      [12, "Lisbon", 1650, 610],
      [13, "Bangkok", 900, 380],
      [14, "Ericeira", 1200, 470],
    ] as const).map(([n, place, alone, perPerson]) =>
      piece(n, `Alone vs. crew: ${place}`, "priceCompare", "faceless", `A month in ${place}: alone €${alone}, with a crew €${perPerson}.`, "idea", { account: "simpulo", series: { name: "aloneVsCrew", place, priceAlone: alone, pricePerPerson: perPerson } }),
    ),
  ];
}

export function mockUgcCreators(): UgcCreator[] {
  return [
    { id: "ugc-demo1", name: "Mira", hub: "Bangkok", tier: "A", clipsPerMonth: 6, deliveredThisMonth: 4, contractUntil: "2027-02-28" },
    { id: "ugc-demo2", name: "Tomás", hub: "Lisbon", tier: "B", clipsPerMonth: 4, deliveredThisMonth: 4, contractUntil: "2027-05-31" },
    { id: "ugc-demo3", name: "Kai", hub: "Bali", tier: "A", clipsPerMonth: 8, deliveredThisMonth: 3, contractUntil: "2027-01-31" },
    { id: "ugc-demo4", name: "Lea", hub: "Ericeira", tier: "C", clipsPerMonth: 2, deliveredThisMonth: 1, contractUntil: "2027-06-30" },
  ];
}

export function mockBrollStock(): Record<string, number> {
  return { Bangkok: 24, Bali: 31, Lisbon: 18, Ericeira: 9, Tbilisi: 4 };
}
