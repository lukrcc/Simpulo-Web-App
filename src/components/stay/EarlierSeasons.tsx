"use client";

// "Earlier seasons" on the House page (CLAUDE.md "Houses als Serien"): the series' other seasons – season, dates, crew size and, where someone
// shared one with consent, their 30-day story (lib/pastCrews.ts). Nothing for a House without a series or without earlier seasons.
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Img } from "@/components/ui/Img";
import { useFormat } from "@/i18n/format";
import { useArcClock } from "@/lib/arc";
import { seriesOf } from "@/lib/data/series";
import { pastCrewsOf } from "@/lib/pastCrews";
import { crewInOf, findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { housePhotos } from "@/lib/utils";

export function EarlierSeasons({ stay }: { stay: Stay }) {
  const t = useTranslations("house.seasons");
  const f = useFormat();
  const store = useStore();
  const clock = useArcClock();
  const series = seriesOf(store.stays, stay.seriesId);
  const earlier = (series?.seasonIds ?? [])
    .map((id) => store.stays.find((s) => s.id === id))
    .filter((s): s is Stay => Boolean(s) && s!.id !== stay.id && (s!.seasonNumber ?? 0) < (stay.seasonNumber ?? Infinity))
    .toReversed();
  if (!series || earlier.length === 0) return null;
  const stories = pastCrewsOf(store, stay.hostId, clock).stories;
  return (
    <section data-earlier-seasons aria-labelledby="earlier-seasons" className="max-w-[760px]">
      <h2 id="earlier-seasons" className="text-subhead text-ink">
        {t("title")}
      </h2>
      <ul className="mt-3 flex flex-col gap-3">
        {earlier.map((s) => {
          const story = stories.find((x) => x.house.id === s.id);
          const photo = housePhotos(s, findUser(store, s.hostId))[0];
          return (
            <li key={s.id}>
              <Link href={`/house/${s.slug}?archive=1`} className="flex items-start gap-3 rounded-2xl p-2 transition-colors hover:bg-ink/5">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-(--fill)">{photo && <Img src={photo} alt="" fill sizes="56px" className="object-cover" />}</span>
                <span className="min-w-0">
                  <span className="block text-body font-semibold text-ink">{t("season", { n: s.seasonNumber ?? 1 })}</span>
                  <span className="block text-small text-muted">{[f.stayDates(s), t("crew", { count: crewInOf(store, s) })].join(" · ")}</span>
                  {story && <span className="mt-1 block text-small text-ink">“{story.text}” – {story.user.name.split(" ")[0]}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
