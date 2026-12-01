"use client";

// /checkout/[stayId] is no page of its own any more (CLAUDE.md "Move-in-Blatt"): it leads to the House page with the move-in sheet open –
// for older links and notifications that still point here.
import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect } from "react";
import { useStore } from "@/lib/store";

export function CheckoutRedirect({ params }: { params: Promise<{ stayId: string }> }) {
  const { stayId } = use(params);
  const router = useRouter();
  const search = useSearchParams();
  const store = useStore();
  const stay = store.stays.find((s) => s.id === stayId || s.slug === stayId);
  useEffect(() => {
    if (!store.sessionRestored) return;
    const rest = search.get("rest") === "1" ? "&rest=1" : "";
    router.replace(stay ? `/house/${stay.slug}?movein=${stay.id}${rest}` : "/your-houses");
  }, [store.sessionRestored, stay, search, router]);
  return null;
}
