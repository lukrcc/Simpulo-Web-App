"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { needIconOf } from "@/config/needIcons";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNeedEntries } from "@/lib/useNeedEntries";
import { checkoutHref } from "@/lib/checkout";
import { houseHref, hubHref } from "@/lib/houseTasks";

/** Never throws (CLAUDE.md "Sprachen und Währungen formatieren ohne Absturz"): an unknown currency code shows the number with the code. */
const money = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
};

export type NeedRow = {
  key: string;
  stay?: Stay;
  text: string;
  people?: { id: string; src?: string; name?: string }[];
  icon: LucideIcon;
  /** One pending request: answered right in the line */
  requestId?: string;
  href: string;
  /** "pay" – the line's action opens the pay sheet; "requests" – more than one request, a link to the House page's #house-requests */
  kind: "request" | "requests" | "pay" | "other";
  due?: string;
};

/**
 * The Needs-you rows, ONE list for the Houses badge, its dropdown and the Houses tab (CLAUDE.md "Houses-Tab auf zwei Bereiche"): the entries
 * of lib/useNeedEntries.ts with their text, faces and target. Most urgent first (overdue → today → the rest).
 */
export function useNeedRows(): NeedRow[] {
  const t = useTranslations("navNeeds");
  const store = useStore();
  return useNeedEntries().map((e): NeedRow => {
    if (!e.stay) return { key: e.key, text: t("verify"), icon: needIconOf("verify"), href: "/settings/verification", kind: "other" };
    const { stay, need: n } = e;
    // Each line to its place (CLAUDE.md "Houses-Tab auf zwei Bereiche"): requests → #house-requests, the place (choose, book) → #house-place,
    // pay → the pay sheet, paid claims → #house-costs, room lottery and picks → the House chat; ID → Verification (above).
    const href =
      n.kind === "joinRequest" ? houseHref(stay, "requests")
      : n.kind === "pay" ? checkoutHref(stay)
      : n.kind === "lottery" || n.kind === "roomPick" ? hubHref(stay, "chat")
      : n.kind === "confirmPaid" ? houseHref(stay, "costs")
      : houseHref(stay, "place");
    const icon = needIconOf(n.kind);
    if (n.kind === "joinRequest") {
      const people = n.userIds.map((id) => {
        const u = findUser(store, id);
        return { id, src: u?.photos[0], name: u?.name };
      });
      return n.count === 1 && n.requestId
        ? { key: e.key, stay, text: t("request", { name: people[0]?.name?.split(" ")[0] ?? "" }), people, icon, requestId: n.requestId, href, kind: "request", due: e.due }
        : { key: e.key, stay, text: t("requests", { count: n.count }), people, icon, href, kind: "requests", due: e.due };
    }
    if (n.kind === "pay") return { key: e.key, stay, text: t("pay", { amount: money(n.amount, n.currency) }), icon, href, kind: "pay" };
    if (n.kind === "confirmPaid") return { key: e.key, stay, text: t("confirmPaid", { count: n.count }), icon, href, kind: "other" };
    if (n.kind === "choosePlace" || n.kind === "book" || n.kind === "lottery" || n.kind === "roomPick") return { key: e.key, stay, text: t(n.kind), icon, href, kind: "other", due: e.due };
    return { key: e.key, stay, text: "", icon, href, kind: "other" };
  });
}
