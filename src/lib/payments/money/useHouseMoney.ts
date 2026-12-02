"use client";

// The screens' way to a House's money (CLAUDE.md "Geld-Oberflächen"): HouseMoney for a House, seeded from the store the first time, with
// the deposit rule from Admin and the tier factors. Null in the first render (the store's mock data come after hydration).
import { useAdminData } from "@/lib/admin/store";
import { clockNow } from "@/lib/clock";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { moneyOf, useMoneyVersion } from "./client";
import { moneyPlanOf } from "./index";

export function useHouseMoneyCtx() {
  const store = useStore();
  const factors = useRoomFactors();
  const depositPercent = useAdminData().depositPercent;
  const hydrated = useHydrated();
  useMoneyVersion();
  const ready = hydrated && store.sessionRestored;
  return {
    ready,
    of: (stay: Stay) => moneyOf(stay, moneyPlanOf(stay, { factors, ...(depositPercent !== undefined && { depositPercent }) }), { payments: store.payments, requests: store.joinRequests, factors, now: new Date(clockNow()).toISOString() }),
  };
}

export function useHouseMoney(stay: Stay | undefined) {
  const ctx = useHouseMoneyCtx();
  return stay && ctx.ready ? ctx.of(stay) : null;
}
