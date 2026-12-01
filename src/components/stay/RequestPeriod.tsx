"use client";

// The flowing House in the request (CLAUDE.md "Fließendes House"): arrive and leave inside a free window, the room it lands in, the share by
// the days, and – if the rules aren't kept – one calm line saying which (lib/houses/rules.ts checkRoomStay).
import { useTranslations } from "next-intl";
import { HOUSE_RULES } from "@/config/houses";
import { useFormat } from "@/i18n/format";
import { daysBetween, type StayProblem } from "@/lib/houses/rules";
import { stayPeriodPrice } from "@/lib/pricing";
import type { Stay } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { formInput } from "@/components/form/FormLayout";

export function RequestPeriod({ stay, from, to, onFrom, onTo, roomLabel, problems }: { stay: Stay; from: string; to: string; onFrom: (d: string) => void; onTo: (d: string) => void; roomLabel: string | null; problems: StayProblem[] }) {
  const t = useTranslations("house.rooms");
  const f = useFormat();
  const currency = usePreferredCurrency() ?? "EUR";
  const days = daysBetween(from, to);
  // The round's price for these days (lib/houses/pricing.ts: the day rent shared by those there, capped) – the payment itself is unchanged.
  const price = days > 0 ? stayPeriodPrice(stay, { from, to }, currency) : null;
  const first = problems[0];
  return (
    <fieldset data-request-period className="flex flex-col gap-3">
      <legend className="mb-2 text-small font-semibold text-ink">{t("period")}</legend>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-small text-muted">
          {t("from")}
          <input type="date" value={from} min={stay.startDate} max={stay.endDate} onChange={(e) => e.target.value && onFrom(e.target.value)} className={formInput} />
        </label>
        <label className="flex flex-col gap-1.5 text-small text-muted">
          {t("to")}
          <input type="date" value={to} min={stay.startDate} max={stay.endDate} onChange={(e) => e.target.value && onTo(e.target.value)} className={formInput} />
        </label>
      </div>
      <p className="text-small text-muted">
        {roomLabel ? `${t("room")}: ${roomLabel}` : ""}
        {roomLabel && price ? " · " : ""}
        {price ? t("periodPrice", { price: f.price(price.amount, currency), cap: f.price(price.cap, currency), days }) : ""}
      </p>
      {first && (
        <p role="status" className="text-small text-ink">
          {t(`problems.${first}`, { days: first === "overlap" ? HOUSE_RULES.minOverlapDays : HOUSE_RULES.minStayDays, people: HOUSE_RULES.minOverlapPeople })}
        </p>
      )}
    </fieldset>
  );
}
