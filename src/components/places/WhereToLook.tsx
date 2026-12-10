"use client";

// "Where to look" (CLAUDE.md "Where to look"): the links the team keeps for the place (Admin › Owner › Quellen) – its city's, else its
// country's – grouped by category; each row the name, a short note and ↗ (a new tab). Nothing loaded from those sites. A platform's row
// is its own search, prefiltered with the month and the people when known. Nothing for the place: the section isn't there.
import { SiAirbnb, SiBookingdotcom, SiFacebook, SiWhatsapp } from "@icons-pack/react-simple-icons";
import { ArrowUpRight, Globe } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { countSourceClick, useAdminData } from "@/lib/admin/store";
import { canSaveSource, isWhatsApp, mockPlaceSources, SOURCE_CATEGORIES, sourceHref, sourcesFor, type PlaceSource } from "@/lib/placeSources";
import { cn } from "@/lib/utils";

export function WhereToLook({ city, country, month = "", people = 0, className, compact = false }: { city: string; country?: string; month?: string; people?: number; className?: string; /** The chat's info column: one column */ compact?: boolean }) {
  const t = useTranslations("whereToLook");
  const all = useAdminData().placeSources ?? mockPlaceSources();
  const found = sourcesFor(all, { city, country });
  if (found.length === 0) return null;
  const groups = SOURCE_CATEGORIES.map((c) => [c, found.filter((s) => s.category === c)] as const).filter(([, list]) => list.length > 0);
  return (
    <section data-where-to-look className={className}>
      <h3 className="text-body font-semibold text-ink">{t("title")}</h3>
      <p className="mt-1 text-small text-muted">{t("sub", { place: city || country || "" })}</p>
      <div className={cn("mt-4 grid gap-x-8 gap-y-5", !compact && "md:grid-cols-2")}>
        {groups.map(([category, list]) => (
          <div key={category}>
            <p className="mb-1.5 text-small font-semibold text-muted">{t(`categories.${category}`)}</p>
            <ul className="flex flex-col">
              {list.map((s) => (
                <li key={s.id}>
                  <a
                    href={sourceHref(s, { city, month, people })}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => countSourceClick(s.id)}
                    className="group flex items-baseline gap-2 rounded-lg py-1.5"
                  >
                    <span className="shrink-0 text-body font-medium text-ink group-hover:underline">{s.name}</span>
                    {s.note && <span className="min-w-0 truncate text-small text-muted">{s.note}</span>}
                    <ArrowUpRight aria-label={t("newTab")} className="ml-auto size-4 shrink-0 self-center text-muted" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

type Query = { city: string; month: string; people: number };

/** A source's mark: Airbnb and Booking from Simple Icons, Facebook for groups, WhatsApp, otherwise the globe. */
function SourceMark({ source }: { source: PlaceSource }) {
  const url = source.url.toLowerCase();
  const cls = "size-4 shrink-0";
  if (source.site === "airbnb" || url.includes("airbnb.")) return <SiAirbnb aria-hidden color="default" className={cls} />;
  if (source.site === "booking" || url.includes("booking.com")) return <SiBookingdotcom aria-hidden color="default" className={cls} />;
  if (url.includes("facebook.com")) return <SiFacebook aria-hidden color="default" className={cls} />;
  if (isWhatsApp(source.url)) return <SiWhatsapp aria-hidden color="default" className={cls} />;
  return <Globe aria-hidden className={cn(cls, "text-muted")} strokeWidth={1.75} />;
}

/**
 * The sources as one horizontal row of light capsules (CLAUDE.md "Places – Where to look als Kapseln"): the filter chips' look (.panel-cap),
 * the mark left, the name, "↗"; a new tab; the note ("Private group") as the capsule's tooltip. A platform's search prefiltered (`q`).
 */
export function SourceCapsules({ sources, q, className }: { sources: readonly PlaceSource[]; q: Query; className?: string }) {
  const t = useTranslations("whereToLook");
  if (sources.length === 0) return null;
  return (
    <ul className={cn("flex gap-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
      {sources.map((s) => (
        <li key={s.id} className="shrink-0">
          <a
            href={sourceHref(s, q)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => countSourceClick(s.id)}
            data-tooltip-info={s.note || undefined}
            aria-label={`${s.name} – ${t("newTab")}`}
            className="panel-cap inline-flex items-center gap-2 whitespace-nowrap"
          >
            <SourceMark source={s} />
            {s.name}
            <ArrowUpRight aria-hidden className="size-3.5 text-muted" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** A place chosen in the search: "More in {place}" and its sources (the city's first, then the country's). */
export function MoreIn({ place, country, q, className }: { place: string; country?: string; q: Query; className?: string }) {
  const t = useTranslations("whereToLook");
  const all = useAdminData().placeSources ?? mockPlaceSources();
  const found = sourcesFor(all, { city: place, country });
  if (found.length === 0) return null;
  return (
    <div data-more-in className={cn("flex min-w-0 items-center gap-3", className)}>
      <span className="shrink-0 text-small font-semibold text-muted">{t("moreIn", { place })}</span>
      <SourceCapsules sources={found} q={q} className="min-w-0 flex-1" />
    </div>
  );
}

/** No place chosen: the countries that have sources as capsules; one picked opens a row of its link capsules under them. */
export function CountrySources({ q, className }: { q: Omit<Query, "city">; className?: string }) {
  const t = useTranslations("whereToLook");
  const all = (useAdminData().placeSources ?? mockPlaceSources()).filter((s) => s.active && canSaveSource(s));
  const countries = [...new Set(all.map((s) => s.country))].sort();
  const [open, setOpen] = useState<string | null>(null);
  if (countries.length === 0) return null;
  return (
    <div data-country-sources className={className}>
      <p className="text-small font-semibold text-muted">{t("byCountry")}</p>
      <div role="group" aria-label={t("byCountry")} className="mt-2 flex flex-wrap gap-2">
        {countries.map((c) => (
          <button key={c} type="button" aria-expanded={open === c} data-on={open === c || undefined} onClick={() => setOpen(open === c ? null : c)} className="panel-cap">
            {c}
          </button>
        ))}
      </div>
      {open && <SourceCapsules className="mt-3" sources={all.filter((s) => s.country === open).toSorted((a, b) => Number(Boolean(b.city)) - Number(Boolean(a.city)))} q={{ ...q, city: "" }} />}
    </div>
  );
}
