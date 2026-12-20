// "Invite a friend" (CLAUDE.md "Teilen aus der App – Freund einladen"): both get a credit worth REFERRAL_SHARE of the friend's first
// booking's Simpulo fee, at most REFERRAL_CAP (EUR) – booked only once that stay has begun. Mock: counted and offset at checkout, no money moves.
// (The prompt says "lib/config" – this project keeps its constants in src/config.)
export const REFERRAL_SHARE = 0.25;
export const REFERRAL_CAP = 25;
