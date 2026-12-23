"use client";

// The House page's rooms (CLAUDE.md "Preis pro Zimmer über Stufen"): "Rooms from €{min}" and every room – name, tier (Cozy with the capsule
// "Saver"), features, price per person, free or taken. Before the place is picked: one even price and "Room prices follow once the place is
// picked." Only for a House with a room plan.
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import type { Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useRoomPrices } from "./useRoomPrices";

/** `nested`: inside "Rooms & costs" on the House page – a small heading instead of a section title. */
export function HouseRooms({ stay, className, nested = false }: { stay: Stay; className?: string; nested?: boolean }) {
  const t = useTranslations("roomPrices");
  const prices = useRoomPrices(stay);
  if (!prices) return null;
  return (
    <section aria-labelledby="house-rooms" data-house-rooms className={className}>
      <h2 id="house-rooms" className={nested ? "text-body font-semibold text-ink" : "text-subhead text-ink"}>
        {t("from", { price: prices.min.label })}
      </h2>
      {prices.estimate && <p className="mt-1 text-small text-muted">{t("pending")}</p>}
      <ul className="mt-3 flex flex-col">
        {prices.list.map((p) => (
          <li key={p.room.id} data-room={p.room.tier ?? "standard"} className="flex items-start justify-between gap-4 border-t border-line py-3 first:border-t-0">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink">
                {p.room.label}
                <span className="rounded-full bg-(--fill) px-2.5 py-0.5 text-small font-medium text-ink">{t(`tiers.${p.room.tier ?? "standard"}`)}</span>
                {p.room.tier === "cozy" && <span className="rounded-full bg-ink px-2.5 py-0.5 text-small font-medium text-inverse">{t("saver")}</span>}
              </p>
              {p.room.features?.length ? <p className="mt-0.5 text-small text-muted">{p.room.features.map((f) => t(`features.${f}`)).join(" · ")}</p> : null}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-body font-semibold tabular-nums text-ink">{t("perPerson", { price: p.label })}</p>
              <p className={cn("text-small", p.free > 0 ? "text-ink" : "text-muted")}>
                {p.mine ? t("yours") : p.free > 0 ? (p.room.tier === "shared" ? t("free", { count: p.free }) : t("freeOne")) : p.host ? t("host") : t("taken")}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The request sheet: the free rooms with their price – a wish room, or "Any free room" (the host picks first, then by acceptance). */
export function WishRoom({ stay, value, onChange }: { stay: Stay; value: string | null; onChange: (roomId: string | null) => void }) {
  const t = useTranslations("roomPrices");
  const prices = useRoomPrices(stay);
  const free = prices?.list.filter((p) => p.free > 0) ?? [];
  // A Simpulo Place (CLAUDE.md "Preisaufteilung" › Places): the guest picks a room themself – every room shows, taken ones "Taken".
  const place = Boolean(stay.simpuloPlaceId || stay.placeId);
  const firstFree = place ? (free.find((p) => p === prices?.min) ?? free[0])?.room.id : undefined;
  // A Place has no "Any free room": the cheapest free room is picked to start with.
  useEffect(() => {
    if (firstFree && value === null) onChange(firstFree);
  }, [firstFree, value, onChange]);
  if (!prices || free.length === 0) return null;
  const option = (id: string | null, title: string, price?: string, note?: string, taken = false) => (
    <button
      key={id ?? "any"}
      type="button"
      role="radio"
      aria-checked={value === id}
      disabled={taken}
      onClick={() => onChange(id)}
      className={cn("flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50", value === id ? "bg-ink text-inverse" : "bg-(--fill) text-ink enabled:hover:bg-ink/10")}
    >
      <span className="min-w-0">
        <span className="block truncate text-body font-semibold">{title}</span>
        {note && <span className={cn("block truncate text-small", value === id ? "text-inverse/75" : "text-muted")}>{note}</span>}
      </span>
      {taken ? <span className="shrink-0 text-small font-medium">{t("taken")}</span> : price && <span className="shrink-0 text-body font-semibold tabular-nums">{t("perPerson", { price })}</span>}
    </button>
  );
  return (
    <div role="radiogroup" aria-label={t("pickTitle")} className="flex flex-col gap-2">
      <p className="text-small font-semibold text-ink">{t("pickTitle")}</p>
      {!place && option(null, t("anyRoom"))}
      {/* Only the free rooms (CLAUDE.md "Zimmer-Logik vereinfacht") – a Place's prices are fixed by its owner. */}
      {free.map((p) => option(p.room.id, p.room.label, p.label, [t(`tiers.${p.room.tier ?? "standard"}`), ...(p.room.features ?? []).map((f) => t(`features.${f}`))].join(" · ")))}
      <p className="text-small text-muted">{place ? t("pickHintPlace") : prices.estimate ? t("pending") : t("pickHint")}</p>
    </div>
  );
}
