// The referral credit (CLAUDE.md "Teilen aus der App – Freund einladen"), pure: who you brought (settings.referredBy = you) and who brought
// you, each pair worth min(REFERRAL_CAP, REFERRAL_SHARE × the friend's first paid booking's fee) – earned once that stay has begun, pending
// before. Spent credit (settings.creditUsed) is taken off. All in EUR. Later the same rule as a Cloud Function on the start check.
import { REFERRAL_CAP, REFERRAL_SHARE } from "@/config/referral";
import { convert, isCurrency } from "./currency";
import type { Payment, Stay, User } from "./mock";

export interface ReferralEntry {
  /** The friend whose first booking it hangs on */
  friendId: string;
  /** The other person of the pair (the friend, or who brought you) */
  otherId: string;
  amount: number;
  state: "earned" | "pending" | "noBooking";
}

export interface ReferralCredit {
  entries: ReferralEntry[];
  earned: number;
  pending: number;
  used: number;
  available: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function pairValue(data: { payments: readonly Payment[]; stays: readonly Stay[] }, friendId: string, today: string): Omit<ReferralEntry, "friendId" | "otherId"> {
  const first = data.payments.filter((p) => p.userId === friendId && p.status === "paid" && p.paidAt).toSorted((a, b) => (a.paidAt ?? "").localeCompare(b.paidAt ?? ""))[0];
  const stay = first && data.stays.find((s) => s.id === first.stayId);
  if (!first || !stay) return { amount: 0, state: "noBooking" };
  const feeEur = isCurrency(stay.currency) ? convert(first.fee, stay.currency, "EUR") : first.fee;
  const amount = round2(Math.min(REFERRAL_CAP, REFERRAL_SHARE * feeEur));
  return { amount, state: stay.startDate <= today ? "earned" : "pending" };
}

export function referralCreditOf(data: { users: readonly User[]; payments: readonly Payment[]; stays: readonly Stay[] }, userId: string, today: string): ReferralCredit {
  const me = data.users.find((u) => u.id === userId);
  const entries: ReferralEntry[] = [];
  const by = me?.settings?.referredBy;
  if (by) entries.push({ friendId: userId, otherId: by, ...pairValue(data, userId, today) });
  for (const u of data.users) if (u.settings?.referredBy === userId && u.id !== userId) entries.push({ friendId: u.id, otherId: u.id, ...pairValue(data, u.id, today) });
  const earned = round2(entries.filter((e) => e.state === "earned").reduce((n, e) => n + e.amount, 0));
  const pending = round2(entries.filter((e) => e.state === "pending").reduce((n, e) => n + e.amount, 0));
  const used = round2(me?.settings?.creditUsed ?? 0);
  return { entries, earned, pending, used, available: Math.max(0, round2(earned - used)) };
}
