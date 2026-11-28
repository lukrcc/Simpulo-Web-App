"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { useFormat } from "@/i18n/format";
import { completedStaysOf } from "@/lib/metrics/profile";
import { shortNameOf } from "@/lib/shortName";
import { findUser, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { countryFlag, housePhotos } from "@/lib/utils";

/**
 * Countries (CLAUDE.md "Netzwerk – Navigation vereinfacht"): a small window – the countries of the Houses you lived in, each with its flag and
 * how many Houses; a country opens the Houses there as small cards, a card opens the House.
 */
export function CountriesSheet({ user, today, open, onClose }: { user: User; today: string; open: boolean; onClose: () => void }) {
  const t = useTranslations("people.countries");
  const store = useStore();
  const f = useFormat();
  const [country, setCountry] = useState<string | null>(null);
  const stays = completedStaysOf(store, user.id, today);
  const byCountry = [...stays.reduce((m, s) => m.set(s.location.country, [...(m.get(s.location.country) ?? []), s]), new Map<string, typeof stays>()).entries()].filter(([c]) => c).toSorted((a, b) => b[1].length - a[1].length);
  const houses = country ? (byCountry.find(([c]) => c === country)?.[1] ?? []) : [];
  const close = () => {
    setCountry(null);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={country ? `${countryFlag(country)} ${country}` : t("title")}>
      {country ? (
        <>
          <button type="button" onClick={() => setCountry(null)} className="-ml-1.5 mb-3 inline-flex min-h-10 items-center gap-0.5 text-body text-ink">
            <ChevronLeft aria-hidden className="size-5" />
            {t("back")}
          </button>
          <ul data-country-houses className="flex flex-col gap-2">
            {houses.map((s) => {
              const photo = housePhotos(s, findUser(store, s.hostId))[0];
              return (
                <li key={s.id}>
                  <Link href={`/h/${s.id}`} onClick={close} className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-ink/4">
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-surface-2">{photo && <Img src={photo} alt="" fill sizes="48px" className="object-cover" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-semibold text-ink">{shortNameOf(s)}</span>
                      <span className="block truncate text-small text-muted">{f.stayDates(s)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <ul data-country-list className="flex flex-col">
          {byCountry.map(([c, list]) => (
            <li key={c}>
              <button type="button" onClick={() => setCountry(c)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left transition-colors hover:bg-ink/4">
                <span aria-hidden className="text-h3">{countryFlag(c)}</span>
                <span className="flex-1 text-body text-ink">{c}</span>
                <span className="text-small text-muted">{t("houses", { count: list.length })}</span>
                <ChevronRight aria-hidden className="size-4 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
