"use client";

// Opens the move-in sheet from the address (CLAUDE.md "Move-in-Blatt"): ?movein={House id} – every "Pay" link leads to the House area with
// it (never the public House page: an old link there opens nothing, CLAUDE.md "Beitreten und Bezahlen getrennt") (lib/checkout.ts checkoutHref); &rest=1 the rest, &pi= back from a redirecting payment method, &card= a Dev test card.
// Closing takes the parameters away again. Once, in AppShell.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { MoveInSheet } from "./MoveInSheet";

const KEYS = ["movein", "rest", "pi", "payment_intent", "payment_intent_client_secret", "redirect_status", "card"];

export function MoveInHost() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const store = useStore();
  const id = params.get("movein");
  const stay = id ? store.stays.find((s) => s.id === id || s.slug === id) : undefined;
  if (!stay || !store.sessionRestored || !store.currentUserId || pathname.startsWith("/house/")) return null;
  const close = () => {
    const next = new URLSearchParams(params.toString());
    for (const key of KEYS) next.delete(key);
    const query = next.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  };
  return <MoveInSheet key={`${stay.id}-${params.get("rest") ?? ""}`} stay={stay} open onClose={close} rest={params.get("rest") === "1"} returnedIntent={params.get("pi") ?? params.get("payment_intent")} prefillCard={params.get("card")} />;
}
