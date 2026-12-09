"use client";

// A Simpulo Place as a card (CLAUDE.md "Places für Nutzer"): built exactly like Explore's House card (components/HouseCard.tsx) – the same
// notched frame (useNotchClip + CardTab), size 4:5, photo carousel (swipe, ‹ › on hover, dots), stepped blur and darkening in the photo's
// colour, the heart top right, the hover. Differences only in content: the notch holds a location pin and the area (never an owner), the
// capsule slot ("Host lives here" on Houses) says "Curated" – "Example" before the launch – and the text at the foot is the name, the type,
// "from €X pp" (the cheapest room) and either the open Houses here with small faces or "Be the first to open a House".
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { CARD_SIZES, CardStatusChip, MAX_PHOTOS, PHOTO_ARROW, shadeOf } from "@/components/HouseCard";
import { CardTab } from "@/components/ui/CardTab";
import { cardTitle, houseCardTextShadow } from "@/components/ui/glass";
import { IconButton } from "@/components/ui/IconButton";
import { Img } from "@/components/ui/Img";
import { useNotchClip } from "@/components/ui/notch";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SaveButton } from "@/components/ui/SaveButton";
import { useFormat } from "@/i18n/format";
import { useTodayIso } from "@/lib/birthDate";
import { convert, isCurrency } from "@/lib/currency";
import { cheapestRoom, housesAt, placeLocation } from "@/lib/simpuloPlaces";
import { findUser, useStore } from "@/lib/store";
import type { Place } from "@/lib/types";
import { usePhotoDrag } from "@/lib/usePhotoDrag";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { useSnapCarousel } from "@/lib/useSnapCarousel";
import { cn } from "@/lib/utils";

/** A price a month in the viewer's currency, rounded to a calm figure. */
export function usePlacePrice() {
  const viewer = usePreferredCurrency();
  const format = useFormat();
  return (amount: number, from: string) => {
    const value = isCurrency(from) && isCurrency(viewer) ? convert(amount, from, viewer) : amount;
    const step = value >= 100_000 ? 1000 : 10;
    return format.price(Math.round(value / step) * step, isCurrency(viewer) ? viewer : from);
  };
}

/** How many faces the last line shows at most. */
const FACES = 3;

export function PlaceCard({ place, example = false, className }: { place: Place; example?: boolean; className?: string }) {
  const t = useTranslations("simpuloPlaces.card");
  const price = usePlacePrice();
  const store = useStore();
  const today = useTodayIso();
  const l = place.listing;
  const photos = place.photos.slice(0, MAX_PHOTOS);
  const { ref, active, onScroll, scrollTo, step } = useSnapCarousel<HTMLDivElement>(photos.length);
  const drag = usePhotoDrag(ref, active, scrollTo, false);
  const frameRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  useNotchClip(frameRef, clipRef);
  const href = `/places/${place.id}`;
  // The Houses open here (not over yet): their hosts' faces and the count – else the invitation.
  const open = housesAt(store.stays, place.id).filter((s) => !today || s.endDate.slice(0, 10) >= today);
  const hosts = [...new Set(open.map((s) => s.hostId))].map((id) => findUser(store, id)).filter((u) => u !== undefined).slice(0, FACES);
  const capsule = example ? t("example") : l?.curated ? t("curated") : undefined;

  return (
    <article ref={frameRef} data-notch="pending" data-place-card={place.id} className={cn("notch-frame card-hover group relative isolate aspect-4/5", className)}>
      <div className="card-depth h-full w-full">
        <div ref={clipRef} data-notch-clip data-surface="dark" className="relative h-full w-full overflow-hidden rounded-3xl rounded-tl-none bg-surface">
          {/* Photo track – each slide is the card link, so swiping and tapping both work (as on House cards). */}
          <div ref={ref} onScroll={onScroll} {...drag.props} className={cn("no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto", drag.className)}>
            {photos.map((src, i) => (
              <Link
                key={src}
                href={href}
                className="relative block h-full w-full shrink-0 snap-center snap-always overflow-hidden outline-none"
                aria-label={i === 0 ? place.name : undefined}
                aria-hidden={i > 0 || undefined}
                tabIndex={i > 0 ? -1 : undefined}
              >
                <Img src={src} alt={t("photoAlt", { name: place.name, number: i + 1 })} fill sizes={CARD_SIZES} loading="lazy" className="object-cover" />
                {i === active &&
                  [1, 2, 3, 4].map((level) => <Img key={level} src={src} alt="" aria-hidden fill sizes={CARD_SIZES} className={`card-blur-img card-blur-img-${level} object-cover`} />)}
                <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: shadeOf(src) }} />
              </Link>
            ))}
          </div>

          {/* "Curated" (or "Example") where a House card has "Host lives here". */}
          {capsule && (
            <span className="absolute left-4 top-14 z-10 [text-shadow:none]" {...(!example && { "data-tooltip-info": t("curatedInfo") })}>
              <CardStatusChip>{capsule}</CardStatusChip>
            </span>
          )}
          <div className="absolute right-2 top-2 z-10 flex">
            <SaveButton stay={{ id: place.id, title: place.name }} place />
          </div>

          {/* Bottom: the name, the type, the price, the Houses here. Pointer events pass through to the photo links. */}
          <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 text-on-image", houseCardTextShadow)}>
            <h3 className={cn("line-clamp-2 text-card-title", cardTitle)}>{place.name}</h3>
            {l && <p className="mt-1 truncate text-small text-on-image/85">{t(`types.${l.type}`)}</p>}
            <p className="mt-1 truncate text-body font-semibold text-on-image">{t("fromPp", { price: price(cheapestRoom(place), place.currency) })}</p>
            {open.length > 0 ? (
              <p className="mt-3 flex min-w-0 items-center gap-2 text-small text-on-image/85">
                <span className="flex shrink-0 -space-x-2">
                  {hosts.map((u) => (
                    <PersonPhoto key={u.id} src={u.photos[0]} alt="" size={22} className="size-[22px] rounded-full ring-2 ring-[rgba(20,16,14,0.85)]" />
                  ))}
                </span>
                <span className="truncate">{t("housesOpen", { count: open.length })}</span>
              </p>
            ) : (
              <p className="mt-3 truncate text-small text-on-image/75">{t("beFirst")}</p>
            )}
          </div>

          {photos.length > 1 && (
            <>
              {active > 0 && (
                <IconButton variant="onImage" size="sm" onClick={() => step(-1)} aria-label={t("prevPhoto")} className={cn(PHOTO_ARROW, "left-4")}>
                  <ChevronLeft className="size-4.5" strokeWidth={2.5} aria-hidden />
                </IconButton>
              )}
              {active < photos.length - 1 && (
                <IconButton variant="onImage" size="sm" onClick={() => step(1)} aria-label={t("nextPhoto")} className={cn(PHOTO_ARROW, "right-4")}>
                  <ChevronRight className="size-4.5" strokeWidth={2.5} aria-hidden />
                </IconButton>
              )}
              <div className="absolute inset-x-0 bottom-2 flex justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100">
                {photos.map((src, i) => (
                  <button key={src} type="button" onClick={() => scrollTo(i)} aria-label={t("showPhoto", { number: i + 1, count: photos.length })} aria-current={i === active || undefined} data-no-tooltip className="flex h-5 items-center px-0.5">
                    <span className={cn("block h-1 rounded-full transition-all", i === active ? "w-3 bg-on-image" : "w-1 bg-on-image/50")} />
                  </button>
                ))}
              </div>
            </>
          )}
          <svg aria-hidden data-card-edge className="card-edge pointer-events-none absolute inset-0 z-30 size-full overflow-visible">
            <path fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
      {/* The notch: a location pin and the area – never the owner (CLAUDE.md "Places für Nutzer"). */}
      <CardTab location={placeLocation(place)} className="max-w-[calc(100%-64px)]" />
    </article>
  );
}
