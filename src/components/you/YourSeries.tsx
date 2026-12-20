"use client";

// Houses tab › "Your series" (CLAUDE.md "Houses als Serien"): the order Needs you · Your Houses · Your series · Your people. Each series a row:
// the newest season's cover, the series' title, its seasons (season · dates), and "Run it again" from the newest season. Hidden without series.
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { runAgainHref } from "@/components/create/model";
import { Img } from "@/components/ui/Img";
import { ShareFormatSwitch } from "@/components/formats/ShareFormatSwitch";
import { useFormat } from "@/i18n/format";
import { seriesForHost } from "@/lib/data/series";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { housePhotos } from "@/lib/utils";

export function YourSeries({ me }: { me: string }) {
  const t = useTranslations("you.series");
  const f = useFormat();
  const store = useStore();
  const all = seriesForHost(store.stays, me);
  if (all.length === 0) return null;
  return (
    <section data-your-series aria-labelledby="your-series" className="page-grid flex flex-col gap-4">
      <h2 id="your-series" className="text-row text-ink">
        {t("title")}
      </h2>
      <ul className="grid gap-(--card-gap) md:grid-cols-2 split:grid-cols-3">
        {all.map((series) => {
          const seasons = series.seasonIds.map((id) => store.stays.find((s) => s.id === id)).filter((s): s is Stay => Boolean(s));
          const newest = seasons.at(-1)!;
          const photo = housePhotos(newest, findUser(store, newest.hostId))[0];
          return (
            <li key={series.id} className="flex flex-col gap-3 rounded-(--card-radius) bg-(--group-bg) p-4">
              <div className="flex items-center gap-3">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-(--fill)">{photo && <Img src={photo} alt="" fill sizes="56px" className="object-cover" />}</span>
                <div className="min-w-0">
                  <p className="truncate text-body font-semibold text-ink">{series.title}</p>
                  <p className="text-small text-muted">{t("count", { count: seasons.length })}</p>
                </div>
              </div>
              <ul className="flex flex-col gap-1 text-small">
                {seasons.toReversed().map((s) => (
                  <li key={s.id}>
                    <Link href={`/houses/${s.id}`} className="flex justify-between gap-3 text-ink hover:underline">
                      <span>{t("season", { n: s.seasonNumber ?? 1 })}</span>
                      <span className="text-muted">{f.stayDates(s)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <ShareFormatSwitch stay={newest} />
              <Link href={runAgainHref(newest.id)} data-run-again className="press inline-flex h-10 items-center justify-center gap-2 self-start rounded-full bg-ink px-4 text-nav font-semibold text-(--text-inverse) hover:opacity-90">
                <RotateCcw aria-hidden className="size-4" />
                {t("runAgain")}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
