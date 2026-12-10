"use client";

// Open a House › "Where will you live?" (the part "The place", CLAUDE.md "Places für Nutzer"): two capsules – "Simpulo Place" (the default
// when places are listed) · "Bring a link" (the way so far – the kind of place, KindStep). Simpulo Place: a search by place and a compact
// list of the live places (photo, name, "City, Region", rooms, "from €X / room", the free months); a place not free in the months picked so
// far is shown but can't be picked. A pick takes over the rooms and prices (the crew = its rooms, the tiers from the room prices, the rent
// from the rooms for the period – CreateStayForm keeps it in step with the dates). From "Open a House here" the place comes picked.
import { Check } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePlacePrice } from "@/components/places/PlaceCard";
import { useMonthName } from "@/components/explore/SearchFields";
import { PlacePhoto } from "@/components/places/PlacePhoto";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { availableMonthsOf, cheapestRoom, placeLocation, publicPlaces, roomsOf } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import type { Place } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";
import { KindStep, type StepProps } from "./HouseSteps";
import { FindOwnPlace } from "@/components/places/FindOwnPlace";
import { WhereToLook } from "@/components/places/WhereToLook";
import { fieldId, simpuloPick, simpuloRent, type FormState } from "./model";
import { linkSourceOf, normalizeListing } from "@/lib/listings";

/** The months the form has picked (YYYY-MM). */
export function pickedMonths(form: Pick<FormState, "month" | "monthEnd">): string[] {
  if (!form.month) return [];
  const out: string[] = [];
  let [y, m] = form.month.split("-").map(Number);
  const last = form.monthEnd || form.month;
  for (let guard = 0; guard < 24; guard++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > last) break;
    out.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

/** Is the place free in every month picked so far (nothing picked yet: yes)? */
export function freeFor(place: Place, form: Pick<FormState, "month" | "monthEnd">): boolean {
  const free = new Set(availableMonthsOf(place));
  return pickedMonths(form).every((m) => free.has(m));
}

export function SimpuloPlacesStep(props: StepProps & { /** The new flow's "The place" (CLAUDE.md "Open-a-House-Flow neu"): only the list – no capsules, only places free in the months picked */ only?: boolean }) {
  const { form, patch, only = false } = props;
  const t = useTranslations("simpuloPlaces.pick");
  const tCard = useTranslations("simpuloPlaces.card");
  const tOld = useTranslations("create.simpuloPlaces");
  const price = usePlacePrice();
  const monthName = useMonthName();
  const store = useStore();
  const now = useNow();
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const places = publicPlaces(store.places);
  const [way, setWay] = useState<"simpulo" | "link" | "find">(only || form.simpuloPlaceId || places.length > 0 ? "simpulo" : "link");
  const [query, setQuery] = useState(() => (form.simpuloPlaceId ? "" : form.city.trim()));
  const q = query.trim().toLowerCase();
  const shown = places
    .filter((p) => !q || [p.name, p.listing?.location.city, p.listing?.location.area, p.listing?.location.region, p.listing?.location.country].some((s) => s?.toLowerCase().includes(q)))
    // Free in the months picked first, the rest after.
    .filter((p) => !only || freeFor(p, form) || form.simpuloPlaceId === p.id)
    .toSorted((a, b) => Number(freeFor(b, form)) - Number(freeFor(a, form)));

  const pick = (place: Place) => {
    const next = { ...form, ...simpuloPick(place, form) };
    patch({ ...simpuloPick(place, form), totalPrice: simpuloRent(place, next, today) });
  };
  const switchWay = (next: "simpulo" | "link" | "find") => {
    setWay(next);
    // A link instead: the Simpulo Place is let go.
    if (next !== "simpulo" && form.simpuloPlaceId) patch({ simpuloPlaceId: "", placeMode: "", totalPrice: "", roomTiers: [] });
  };
  const freeLine = (place: Place) => {
    const months = availableMonthsOf(place);
    return months.length ? t("notFree", { months: months.length > 1 ? `${monthName(months[0], true)} – ${monthName(months.at(-1)!, true)}` : monthName(months[0], true) }) : "";
  };

  return (
    <div className="flex flex-col gap-5">
      {!only && <div role="group" aria-label={t("label")} className="flex flex-wrap gap-2">
        <PanelCapsule on={way === "simpulo"} aria-pressed={way === "simpulo"} onClick={() => switchWay("simpulo")}>
          {t("simpulo")}
        </PanelCapsule>
        <PanelCapsule on={way === "link"} aria-pressed={way === "link"} onClick={() => switchWay("link")}>
          {t("link")}
        </PanelCapsule>
        <PanelCapsule on={way === "find"} aria-pressed={way === "find"} onClick={() => switchWay("find")}>
          {t("find")}
        </PanelCapsule>
      </div>}
      {way === "find" ? (
        <>
          {/* "Find your own place" (CLAUDE.md): search the big sites, paste what you find – it lands on this House's shortlist. */}
          <FindOwnPlace stayId={null} city={form.city} month={form.month} people={form.spotsTotal} />
          <KindStep {...props} />
        </>
      ) : way === "link" ? (
        <>
          <LinkField {...props} />
          {/* Where to look for this place (CLAUDE.md "Where to look"). */}
          <WhereToLook city={form.city} month={form.month} people={form.spotsTotal} />
          <KindStep {...props} />
        </>
      ) : (
        <>
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} />
          {shown.length === 0 ? (
            <p className="text-body text-muted">{t("none")}</p>
          ) : (
            <ul className="flex max-h-[min(52svh,440px)] flex-col gap-2 overflow-y-auto overscroll-contain">
              {shown.map((place) => {
                const on = form.simpuloPlaceId === place.id;
                const free = freeFor(place, form);
                return (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => pick(place)}
                      disabled={!free && !on}
                      aria-pressed={on}
                      className={cn(
                        "flex w-full items-center gap-4 rounded-(--card-radius) bg-(--create-option) p-3 text-left ring-2 transition-shadow duration-150 disabled:opacity-45",
                        on ? "ring-(--text)" : "ring-transparent",
                      )}
                    >
                      <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-(--surface-page)">
                        <PlacePhoto src={place.photos[0]} sizes="64px" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-body font-semibold text-ink">{place.name}</span>
                        <span className="truncate text-small text-muted">
                          {placeLocation(place)} · {tCard("rooms", { count: roomsOf(place).length })}
                        </span>
                        <span className="truncate text-small text-muted">
                          {tCard("from", { price: price(cheapestRoom(place), place.currency) })} · {freeLine(place)}
                        </span>
                      </span>
                      {on && (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-inverse">
                          <Check aria-hidden className="size-4" strokeWidth={2.5} />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {form.simpuloPlaceId && <p className="text-small text-muted">{t("months")}</p>}
        </>
      )}
      {/* An owner opening a House in their own place: list it on Simpulo instead (CLAUDE.md "List your place"). */}
      {!only && <Link href="/list-your-place" className="self-start text-small text-muted underline-offset-4 hover:text-ink hover:underline">
        {tOld("ownThis")}
      </Link>}
    </div>
  );
}

/**
 * "Bring a link" (CLAUDE.md "Unterkunfts-Links"): a calm help card above the field – where to find a place (words only, no logos, no links)
 * and the one tip – then the field; once pasted, the site is named quietly ("Airbnb link"). An invalid link shows only after Next or leaving
 * the field. Nothing is fetched from the other site here; the link is stored normalised with the House (Stay.listingRef).
 */
function LinkField({ form, patch, errorOf, touch }: StepProps) {
  const t = useTranslations("create.bringLink");
  const ref = normalizeListing(form.listingUrl);
  const error = errorOf("listingUrl");
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-(--card-radius) bg-(--create-option) p-5">
        <p className="text-body font-semibold text-ink">{t("helpTitle")}</p>
        <p className="mt-1 text-body text-ink">{t("sites")}</p>
        <p className="mt-2 text-small text-muted">{t("tip")}</p>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-small font-semibold text-ink">{t("label")}</span>
        <Input
          id={fieldId("listingUrl")}
          type="url"
          inputMode="url"
          value={form.listingUrl}
          onChange={(e) => patch({ listingUrl: e.target.value })}
          onBlur={() => touch("listingUrl")}
          placeholder={t("placeholder")}
          aria-invalid={Boolean(error)}
        />
      </label>
      {error ? <p role="alert" className="text-small text-danger">{error}</p> : ref && <p className="text-small text-muted">{t(`source.${linkSourceOf(ref.domain)}`, { domain: ref.domain })}</p>}
    </div>
  );
}
