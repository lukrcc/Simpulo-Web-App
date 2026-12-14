"use client";

// A Suggested House's page (CLAUDE.md "Suggested Houses"): no host, no crew, no chat, plan or payment, no join. Where a host would be: the
// orange "o" + "Suggested" and "Nobody has started this House yet." Then city, month, how long, vibe, crew size, the budget per person, the
// line and the photo – and two equal actions: "Start this House" (the sheet, components/stay/StartHouseSheet.tsx) and "Find my people for this" (/go, ?template=;
// the interested counter +1 in the mock). Guests are asked to join only when they tap one.
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { HouseCard } from "@/components/HouseCard";
import { BackText } from "@/components/ui/BackButton";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import { useFormat } from "@/i18n/format";
import { useFormatLocale } from "@/i18n/formatLocale";
import { placeByName } from "@/lib/data/places";
import type { Stay } from "@/lib/types";
import { findUser, useStore } from "@/lib/store";
import { startedFor } from "@/lib/data/visibleHouses";
import { useStartHouse } from "@/components/stay/StartHouseSheet";
import Link from "next/link";
import { planSaved } from "@/lib/exploreEvents";

const monthsOf = (stay: Stay) => Math.max(1, Math.round((Date.parse(`${stay.endDate}T00:00:00Z`) - Date.parse(`${stay.startDate}T00:00:00Z`)) / (30 * 86_400_000)));

/** The flows' prefill for this proposal (their own parameters – the flows don't read ?template= yet). */
function templateParams(stay: Stay) {
  const q = new URLSearchParams({ template: stay.id });
  const place = placeByName(stay.location?.city ?? stay.city ?? "");
  if (place) q.set("place", place.id);
  q.set("month", stay.startDate.slice(0, 7));
  q.set("vibe", stay.vibe);
  return q;
}

export function SuggestedHouse({ stay }: { stay: Stay }) {
  const t = useTranslations("suggested");
  const tStart = useTranslations("startHouse");
  const tModel = useTranslations("house.model");
  const format = useFormat();
  const locale = useFormatLocale();
  const store = useStore();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const months = monthsOf(stay);
  const month = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${stay.startDate}T00:00:00Z`));
  const budget = stay.budgetPerPerson ? format.priceRange(stay.budgetPerPerson.min, stay.budgetPerPerson.max, stay.currency ?? "EUR") : null;
  const place = [stay.location?.city ?? stay.city, stay.location?.country].filter(Boolean).join(", ");
  const lifestyle = stay.lifestyle ? tModel(`lifestyles.${stay.lifestyle}.name` as "lifestyles.calm.name") : null;

  // "Start this House" (CLAUDE.md "Suggested → Start this House"): the sheet over this page – no page change.
  const startHouse = useStartHouse();
  const start = () => startHouse(stay.id);
  // Someone started it for an overlapping time: "Lukas started this for Mar 1–31 → Join instead?"
  const started = startedFor(store.stays, stay);
  const starter = started ? findUser(store, started.hostId) : undefined;
  const findPeople = () =>
    requireAuth(
      () => {
        store.interestSuggested(stay.id);
        // Measured (CLAUDE.md "Explore-Kuration"): a plan saved from this House – with the Explore card it came from, if any.
        planSaved(stay.id);
        router.push(`/go?${templateParams(stay)}`);
      },
      { reason: "save" },
    );

  const facts: [string, string][] = [
    [t("facts.where"), place],
    [t("facts.when"), month],
    [t("facts.howLong"), t("facts.months", { count: months })],
    [t("facts.vibe"), [lifestyle, format.vibe(stay.vibe)].filter(Boolean).join(" · ")],
    [t("facts.crew"), t("facts.people", { count: stay.spotsTotal })],
    ...(budget ? ([[t("facts.budget"), t("facts.perPerson", { budget })]] as [string, string][]) : []),
  ];

  return (
    <div className="page-grid pb-(--section-gap) pt-(--section-gap)">
      <BackText fallback="/" className="mb-6" />
      <div className="grid gap-(--section-gap) md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="mx-auto w-full max-w-[min(100%,440px)] md:mx-0">
          <HouseCard stay={stay} gallery notch="none" />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex items-start gap-3">
            <SimpuloO size={28} className="mt-0.5 size-7" />
            <div className="min-w-0">
              <p className="text-nav font-semibold text-ink">{t("label")}</p>
              <p className="text-small text-muted">{t("nobody")}</p>
            </div>
          </div>
          <div>
            <h1 className="text-h1 text-ink">{stay.title}</h1>
            {stay.description && <p className="mt-3 max-w-[60ch] text-body-lg text-muted">{stay.description}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-small text-muted">{label}</dt>
                <dd className="mt-0.5 text-body font-medium text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {started && starter && (
            <p data-started-instead className="rounded-2xl bg-(--fill) px-4 py-3 text-body text-ink">
              {tStart("started", { name: starter.name.split(" ")[0], dates: format.stayDates(started) })}{" "}
              <Link href={`/house/${started.slug}`} className="font-semibold underline underline-offset-4">
                {tStart("joinInstead")} →
              </Link>
            </p>
          )}
          <p className="text-small text-muted">{stay.interested ? t("interested", { count: stay.interested }) : t("beFirst")}</p>
          <div className="grid gap-3 sm:grid-cols-2 sm:max-w-[560px]">
            <button type="button" onClick={start} className="flex h-12 items-center justify-center rounded-full bg-ink px-5 text-body font-semibold text-(--text-inverse) transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-(--focus-ring)">
              {t("start")}
            </button>
            <button type="button" onClick={findPeople} className="flex h-12 items-center justify-center rounded-full bg-ink px-5 text-body font-semibold text-(--text-inverse) transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-(--focus-ring)">
              {t("findPeople")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
