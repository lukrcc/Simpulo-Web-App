"use client";

// Open a House: "Places crews loved in {place}" (CLAUDE.md "Unterkunfts-Links auswerten") – listings there with at least LOVED_MIN_FULL
// full Houses, only where the admin switched it on (Admin › Analyse › Orte › Unterkünfte; off by default). A tap takes the link as the
// House's place. Only the link and the link preview's title – nothing else of the other site.
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useAdminData } from "@/lib/admin/store";
import { getHouseOutcomes } from "@/lib/data";
import { listingRecordsOf, lovedListings } from "@/lib/listings";
import { cn } from "@/lib/utils";
import type { FormState } from "./model";

export function LovedPlaces({ form, patch }: { form: FormState; patch: (p: Partial<FormState>) => void }) {
  const t = useTranslations("create.loved");
  const switched = useAdminData().places?.lovedPlaces ?? {};
  const city = form.city.trim();
  const on = Object.entries(switched).find(([place, v]) => v && place.toLowerCase() === city.toLowerCase())?.[0];
  // TODO(backend): from the server's statistics (the records stay on the Houses); the mock reads the analysis' Houses.
  const loved = useMemo(() => (on ? lovedListings(listingRecordsOf(getHouseOutcomes() ?? []), on).slice(0, 4) : []), [on]);
  if (!on || loved.length === 0) return null;
  return (
    <section data-loved-places className="flex flex-col gap-2">
      <h3 className="text-small font-semibold text-ink">{t("title", { place: city })}</h3>
      <ul className="flex flex-col gap-2">
        {loved.map((l) => {
          const picked = form.placeLink.trim() === l.url || form.listingUrl.trim() === l.url;
          return (
            <li key={l.key}>
              <button
                type="button"
                aria-pressed={picked}
                onClick={() => patch({ placeMode: "set", placeLink: l.url, listingUrl: l.url, listingTitle: l.title ?? "", budgetTbd: false })}
                className={cn("flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors duration-150", picked ? "bg-ink text-inverse" : "bg-(--create-option) text-ink hover:bg-(--create-option-hover)")}
              >
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold">{l.title ?? l.domain}</span>
                  <span className={cn("block truncate text-small", picked ? "text-inverse/75" : "text-muted")}>
                    {l.domain} · {t("full", { count: l.full })}
                  </span>
                </span>
                {picked && <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-small text-muted">{t("note")}</p>
    </section>
  );
}
