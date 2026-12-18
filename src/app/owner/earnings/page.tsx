import { redirect } from "next/navigation";

/** /owner/earnings → Payouts (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"). */
export default function OwnerEarningsRedirect() {
  redirect("/owner/payouts");
}
