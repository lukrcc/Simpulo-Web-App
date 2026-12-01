"use client";

// Runs the checkout's clock for the signed-in person (CLAUDE.md "Bezahlen im Stripe-Testmodus"): their rest on the start check's day, and –
// for a host – each guest's transfer 24 h after move-in. Once a minute, each step once. TODO(backend): scheduled Cloud Functions.
import { useEffect, useRef } from "react";
import { useCheckoutActions } from "@/lib/payments/useCheckoutActions";
import { useStore } from "@/lib/store";

export function CheckoutBridge() {
  const store = useStore();
  const { startCheck, transfer } = useCheckoutActions();
  const tried = useRef(new Set<string>());
  const me = store.currentUserId;
  const ready = store.sessionRestored;
  const latest = useRef({ store, startCheck, transfer });
  latest.current = { store, startCheck, transfer };
  useEffect(() => {
    if (!ready || !me) return;
    const run = () => {
      const { store: s, startCheck: check, transfer: send } = latest.current;
      for (const p of s.payments) {
        if (!p.checkout) continue;
        const stay = s.stays.find((x) => x.id === p.stayId);
        if (p.userId === me && p.checkout.restStatus === "scheduled" && !tried.current.has(`rest-${p.id}`)) {
          tried.current.add(`rest-${p.id}`);
          void check(p.id).then((r) => r === "skipped" && tried.current.delete(`rest-${p.id}`));
        }
        if (stay?.hostId === me && !p.checkout.transfer && !tried.current.has(`tr-${p.id}`)) {
          tried.current.add(`tr-${p.id}`);
          void send(p.id).then((err) => err === null && tried.current.delete(`tr-${p.id}`));
        }
      }
    };
    run();
    const timer = window.setInterval(run, 60_000);
    return () => window.clearInterval(timer);
  }, [ready, me]);
  return null;
}
