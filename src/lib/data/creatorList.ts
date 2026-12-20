// Admin › Marketing › Creator-Liste (CLAUDE.md "Marketing-Fahrplan › Creator-Ansprache"): the outreach table – name, platforms, reach (a
// range), niche, contact, status, notes. Mock seed only in dev/demo (lib/admin/creatorListStore.ts); later Firestore `creatorList/{id}`.
export const CREATOR_LIST_STATUSES = ["found", "contacted", "replied", "call", "agreed", "onboarded"] as const;
export type CreatorListStatus = (typeof CREATOR_LIST_STATUSES)[number];
export const CREATOR_REACH = ["<10k", "10–50k", "50–100k", "100–500k", "500k+"] as const;
export type CreatorReach = (typeof CREATOR_REACH)[number];
export const CREATOR_LIST_PLATFORMS = ["Twitch", "Kick", "YouTube", "Instagram", "TikTok"] as const;

export interface CreatorListEntry {
  id: string;
  name: string;
  platforms: string[];
  reach: CreatorReach;
  niche: string;
  /** A business e-mail first, else the DM handle */
  contact: string;
  status: CreatorListStatus;
  notes: string;
}

/** Invented demo entries – no real people. */
export const MOCK_CREATOR_LIST: readonly CreatorListEntry[] = [
  { id: "cl-1", name: "Nomad Nils", platforms: ["YouTube", "Instagram"], reach: "100–500k", niche: "Reise, Collabs", contact: "business@example.org", status: "call", notes: "Plant Bali im Herbst" },
  { id: "cl-2", name: "IRL Ines", platforms: ["Kick"], reach: "50–100k", niche: "IRL", contact: "ines.biz@example.org", status: "replied", notes: "" },
  { id: "cl-3", name: "Chatty Chen", platforms: ["Twitch"], reach: "10–50k", niche: "Just Chatting", contact: "@chattychen", status: "contacted", notes: "Erst E-Mail suchen" },
  { id: "cl-4", name: "Casa Collective", platforms: ["Instagram", "TikTok"], reach: "50–100k", niche: "Content House", contact: "hello@example.org", status: "agreed", notes: "Founding Creator" },
  { id: "cl-5", name: "Lena Lisbon", platforms: ["Instagram"], reach: "10–50k", niche: "Coliving", contact: "lena@example.org", status: "onboarded", notes: "House für die Launch-Woche geplant" },
  { id: "cl-6", name: "Roadtrip Raf", platforms: ["YouTube"], reach: "500k+", niche: "Reise", contact: "mgmt@example.org", status: "found", notes: "" },
  { id: "cl-7", name: "Bangkok Bea", platforms: ["TikTok", "Instagram"], reach: "100–500k", niche: "Nomad", contact: "bea@example.org", status: "found", notes: "" },
  { id: "cl-8", name: "Dev Dario", platforms: ["Twitch", "YouTube"], reach: "<10k", niche: "Just Chatting", contact: "@devdario", status: "contacted", notes: "" },
];
