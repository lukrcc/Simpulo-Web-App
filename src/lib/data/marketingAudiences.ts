// Admin › Marketing › Zielgruppen (CLAUDE.md "Marketing › Zielgruppen"): for whom Simpulo's content is made – three groups with their
// question, what interests them, the channel and the share of the content, plus "Hinter den Kulissen". Admin-only content in German, kept as
// data so it can become editable (Firestore later: marketingAudiences/{id}). The posted mix is mock until posts carry their group.

export type MarketingAudienceId = "participants" | "hosts" | "owners";

export interface MarketingAudience {
  id: MarketingAudienceId;
  title: string;
  /** Who they are, in a few words */
  who: string;
  question: string;
  interests: readonly string[];
  channels: readonly string[];
  /** The target share of the content (0–1); null = a side channel without a share */
  share: number | null;
}

export const MARKETING_AUDIENCES: readonly MarketingAudience[] = [
  {
    id: "participants",
    title: "Teilnehmer",
    who: "Remote-Worker 25–40",
    question: "Will ich da einen Monat leben?",
    interests: ["Häuser", "Crews", "Remote-Einsamkeit", "Lebenswechsel"],
    channels: ["Simpulo-Account (Hauptinhalt)"],
    share: 0.7,
  },
  {
    id: "hosts",
    title: "Hosts",
    who: "Pro-Hosts, Creator, Nomaden",
    question: "Kann ich dem vertrauen, und lohnt es sich für mich?",
    interests: ["Ablauf", "was sie verdienen", "wer dahintersteht"],
    channels: ["DMs", "einzelne Posts", "Highlight „For Hosts“", "angepinntes Gründer-Video"],
    share: 0.2,
  },
  {
    id: "owners",
    title: "Owner",
    who: "Besitzer von Häusern und Wohnungen",
    question: "Bringt mir das zuverlässig Gäste?",
    interests: ["Zahlen", "Ablauf", "persönlicher Kontakt"],
    channels: ["persönlich", "Owner-Seite /owners", "E-Mail nach Bewerbung", "Highlight „For Owners“"],
    share: null,
  },
];

/** "Hinter den Kulissen": the rest of the content – calm and factual, a face optional. */
export const BEHIND_THE_SCENES = { share: 0.1, text: "Ruhig und sachlich, Gesicht optional." } as const;

/** The mix's slices in order (the three groups and behind the scenes). */
export type ContentMixKey = MarketingAudienceId | "backstage";
export const CONTENT_MIX_KEYS: readonly ContentMixKey[] = ["participants", "hosts", "owners", "backstage"];

/** ⚠ MOCK: posted pieces by group, until posts carry their group. */
export const MOCK_POSTED_BY_AUDIENCE: Record<ContentMixKey, number> = { participants: 13, hosts: 6, owners: 1, backstage: 3 };

/** The target share of a slice (owners: a side channel – 0). */
export const targetShareOf = (key: ContentMixKey): number =>
  key === "backstage" ? BEHIND_THE_SCENES.share : (MARKETING_AUDIENCES.find((a) => a.id === key)?.share ?? 0);
