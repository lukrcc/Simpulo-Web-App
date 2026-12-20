// Admin › Marketing › Teilen (CLAUDE.md "Teilen aus der App"): per share card, from the growth events – prompts shown (share_prompt_shown),
// shares (link_shared with the card), the share rate (shares ÷ prompts; the friend card has no prompt), visitors (share_visit – one per page
// load through a card's link) and signups (auth_completed carrying the card), each also per shared link. Pure: the events and a window in.
import { SHARE_CARD_KINDS, type ShareCardKind } from "@/components/share/shareCards";
import type { GrowthEvent } from "@/lib/growth";

export interface ShareCardRow {
  card: ShareCardKind;
  prompts: number;
  shares: number;
  /** shares ÷ prompts, 0–100; null without prompts (friend) */
  rate: number | null;
  visitors: number;
  signups: number;
  visitorsPerLink: number | null;
  signupsPerLink: number | null;
}

export const SHARE_STATS_DAYS = 90;

export function shareCardRows(events: readonly GrowthEvent[], now: number, days = SHARE_STATS_DAYS): ShareCardRow[] {
  const from = new Date(now - days * 86_400_000).toISOString();
  const recent = events.filter((e) => e.at >= from);
  return SHARE_CARD_KINDS.map((card) => {
    const prompts = recent.filter((e) => e.name === "share_prompt_shown" && e.card === card).length;
    const shares = recent.filter((e) => e.name === "link_shared" && e.card === card).length;
    const visitors = recent.filter((e) => e.name === "share_visit" && (e.card ?? e.shareCard) === card).length;
    const signups = recent.filter((e) => e.name === "auth_completed" && e.shareCard === card).length;
    return {
      card,
      prompts,
      shares,
      rate: prompts > 0 ? Math.round((shares / prompts) * 100) : null,
      visitors,
      signups,
      visitorsPerLink: shares > 0 ? Math.round((visitors / shares) * 10) / 10 : null,
      signupsPerLink: shares > 0 ? Math.round((signups / shares) * 100) / 100 : null,
    };
  });
}
