// Admin › System › Einstellungen › Freigaben (CLAUDE.md "Link-Vorschau für Unterkunfts-Links"): product features switched on by the admin,
// each off by default. The state in AdminData.releases (Firestore config/releases); read through lib/releases.ts useRelease.

export const RELEASES = [
  /** The listing's preview image may become the cover (shown with "Photo: {domain}" and its link) */
  { id: "previewImageAsCover", default: false },
] as const;
export type ReleaseId = (typeof RELEASES)[number]["id"];
