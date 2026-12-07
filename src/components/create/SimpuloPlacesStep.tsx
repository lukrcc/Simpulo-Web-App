"use client";

// Open a House › "Where will you live?" (the part "The place") with two ways (CLAUDE.md "Open a House – Place aus Simpulo Places"): a segmented
// control "Simpulo places" (the default when places are free at the chosen place and dates) | "Bring your own link" (the way so far – the kind
// of place, KindStep). Simpulo places: a grid of place cards (photo, title, rooms, Wi-Fi, the price per person at the chosen crew size),
// filtered by the place, the dates and rooms ≥ the crew; a click picks one (tick + ring), "View" opens its details in a panel. None free: "No
// Simpulo places here yet" and straight to "Bring your own link".
import { Check, Wifi } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PHOTO_BADGE } from "@/components/HouseCard";
import { Img } from "@/components/ui/Img";
import { isCrewReady } from "@/lib/crewReady";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Sheet } from "@/components/ui/Sheet";
import { accommodationOf } from "@/config/accommodation";
import { useFormat } from "@/i18n/format";
import { windowRent } from "@/lib/price";
import { useStore } from "@/lib/store";
import type { Place } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";
import { KindStep, type StepProps } from "./HouseSteps";
import { monthBounds } from "./model";

/** The House's period as the form has it so far (exact dates, else the months' bounds). */
function periodOf(form: StepProps["form"], today: string): { start: string; end: string } {
  return form.datesMode === "exact" && form.startDate && form.endDate ? { start: form.startDate, end: form.endDate } : monthBounds(form.month, today, form.monthEnd);
}

/** Live listed places at the House's place and period with rooms for the crew. */
export function freeSimpuloPlaces(places: readonly Place[], form: StepProps["form"], today: string): Place[] {
  const { start, end } = periodOf(form, today);
  const where = [form.city, form.region].map((s) => s.trim().toLowerCase()).filter(Boolean);
  return places.filter((p) => {
    const l = p.listing;
    if (!l || l.status !== "live") return false;
    const names = [l.location.city, l.location.area, l.location.country].map((s) => s.toLowerCase());
    const here = where.length === 0 || where.some((w) => names.some((n) => n && (w.includes(n) || n.includes(w))));
    const fits = !start || !end || l.availability.some((a) => a.from <= start && a.to >= end);
    return here && fits && l.roomKinds.length >= form.spotsTotal;
  })
    // Crew-ready first (CLAUDE.md "Crew-ready-Standard"), the rest in their order.
    .toSorted((a, b) => Number(isCrewReady(b)) - Number(isCrewReady(a)));
}

export function SimpuloPlacesStep(props: StepProps) {
  const { form, patch } = props;
  const t = useTranslations("create.simpuloPlaces");
  const tCrew = useTranslations("listPlace.crew");
  const f = useFormat();
  const store = useStore();
  const now = useNow();
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const free = freeSimpuloPlaces(store.places, form, today);
  const [way, setWay] = useState<"simpulo" | "own">(form.simpuloPlaceId || free.length > 0 ? "simpulo" : "own");
  const [viewing, setViewing] = useState<Place | null>(null);
  const { start, end } = periodOf(form, today);

  const pick = (place: Place) => {
    const type = accommodationOf(place.accommodationType);
    const total = start && end ? Math.round(windowRent(place, start, end)) : place.monthlyRent;
    patch({
      simpuloPlaceId: place.id,
      placeMode: "set",
      totalPrice: String(total),
      placeLink: "",
      currency: place.currency,
      accommodationType: type?.type.id ?? place.accommodationType,
      accommodationCategory: type?.category.id ?? "",
      photos: form.photos.length > 0 ? form.photos : place.photos.slice(0, 8),
    });
  };
  const switchWay = (next: "simpulo" | "own") => {
    setWay(next);
    // Back to your own place: the Simpulo place is let go.
    if (next === "own" && form.simpuloPlaceId) patch({ simpuloPlaceId: "", placeMode: "", totalPrice: "" });
  };

  return (
    <div className="flex flex-col gap-5">
      <SegmentedControl
        label={t("label")}
        value={way}
        onChange={(v) => switchWay(v as "simpulo" | "own")}
        options={[
          { value: "simpulo", label: t("simpulo") },
          { value: "own", label: t("own") },
        ]}
      />
      {way === "own" ? (
        <KindStep {...props} />
      ) : free.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body text-muted">{t("none")}</p>
          <button type="button" onClick={() => switchWay("own")} className="text-body font-semibold text-ink hover:underline">
            {t("own")} →
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-(--card-gap) sm:grid-cols-2">
          {free.map((place) => {
            const on = form.simpuloPlaceId === place.id;
            const l = place.listing!;
            const perPerson = Math.round(place.monthlyRent / Math.max(1, form.spotsTotal));
            return (
              <li key={place.id}>
                <div className={cn("relative overflow-hidden rounded-(--card-radius) bg-(--create-option) ring-2 transition-shadow duration-150", on ? "ring-(--text)" : "ring-transparent")}>
                  <button type="button" onClick={() => pick(place)} aria-pressed={on} className="block w-full text-left">
                    <span className="relative block aspect-[4/3] bg-ink/5">
                      {place.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="(min-width: 744px) 300px, 100vw" className="object-cover" />}
                      {isCrewReady(place) && <span className={`${PHOTO_BADGE} absolute left-3 top-3`}>{tCrew("badge")}</span>}
                      {on && (
                        <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-ink text-inverse">
                          <Check aria-hidden className="size-4" strokeWidth={2.5} />
                        </span>
                      )}
                    </span>
                    <span className="flex flex-col gap-1 p-4">
                      <span className="text-body font-semibold text-ink">{place.name}</span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted">
                        <span>{t("rooms", { count: l.roomKinds.length })}</span>
                        {l.workspace.wifiMbps && (
                          <span className="inline-flex items-center gap-1">
                            <Wifi aria-hidden className="size-3.5" />
                            {t("wifi", { mbps: l.workspace.wifiMbps })}
                          </span>
                        )}
                      </span>
                      <span className="text-body text-ink">{t("perPerson", { price: f.price(perPerson, place.currency), count: form.spotsTotal })}</span>
                    </span>
                  </button>
                  <button type="button" onClick={() => setViewing(place)} className="absolute bottom-4 right-4 text-small font-semibold text-ink hover:underline">
                    {t("view")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {/* An owner opening a House in their own place: list it on Simpulo instead (CLAUDE.md "List your place"). */}
      <Link href="/list-your-place" className="self-start text-small text-muted underline-offset-4 hover:text-ink hover:underline">
        {t("ownThis")}
      </Link>
      <Sheet variant="panel" open={viewing !== null} onClose={() => setViewing(null)} title={viewing?.name ?? ""}>
        {viewing?.listing && (
          <div className="flex flex-col gap-4">
            <ul className="grid grid-cols-2 gap-2">
              {viewing.photos.slice(0, 6).map((src) => (
                <li key={src} className="relative aspect-square overflow-hidden rounded-2xl bg-ink/5">
                  <Img src={src} alt="" fill sizes="240px" className="object-cover" />
                </li>
              ))}
            </ul>
            <p className="text-body text-ink">{[viewing.listing.location.area, viewing.listing.location.city, viewing.listing.location.country].filter(Boolean).join(", ")}</p>
            <p className="text-body text-muted">{t("rooms", { count: viewing.listing.roomKinds.length })} · {t("minStay", { weeks: viewing.listing.minStayWeeks })}</p>
            {viewing.listing.extras.length > 0 && <p className="text-body text-muted">{viewing.listing.extras.join(" · ")}</p>}
            {viewing.listing.ownerHosts && <p className="text-body text-ink">{t("ownerHosts")}</p>}
            <Link href={`/places/${viewing.id}`} target="_blank" className="text-body font-semibold text-ink hover:underline">
              {t("openPage")} ↗
            </Link>
          </div>
        )}
      </Sheet>
    </div>
  );
}
