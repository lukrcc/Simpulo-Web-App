"use client";

// "This place" at the foot of a House page (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): the place lives over rounds – the earlier ones
// (host, month, how many lived there) and the moments collected. The photos only for someone who was in one of its rounds (the album is
// the crew's); everyone else sees the number. Nothing when the place has just this one round.
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/format";
import { publicName } from "@/config/privacy";
import { roomsOf } from "@/lib/houses/rules";
import { peopleOf, placeIdOf, roundsOfPlace } from "@/lib/houses/rounds";
import { albumOf, memoryCountOf } from "@/lib/memories";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { Img } from "@/components/ui/Img";
import { cn } from "@/lib/utils";

export function ThisPlace({ stay }: { stay: Stay }) {
  const t = useTranslations("house.rounds.place");
  const f = useFormat();
  const store = useStore();
  const now = useNow();
  const rounds = roundsOfPlace(store, placeIdOf(stay));
  if (rounds.length < 2) return null;
  const at = now ?? 0;
  const seen = rounds.flatMap((r) => albumOf(store, r, at)).filter((m) => m.kind === "photo" && m.src).slice(-8);
  const count = rounds.reduce((n, r) => n + memoryCountOf(store, r, at), 0);
  const month = (iso: string) => f.stayDates({ startDate: iso.slice(0, 7) + "-01", endDate: iso.slice(0, 7) + "-28", datesOpen: true });
  return (
    <section aria-labelledby="this-place" data-this-place>
      <h2 id="this-place" className="text-subhead text-ink">
        {t("title")}
      </h2>
      <p className="mt-1 text-body text-muted">{t("intro", { count: rounds.length })}</p>
      <ul className="mt-4 flex flex-col">
        {rounds.map((round) => {
          const host = findUser(store, round.hostId);
          const line = (
            <>
              <span className="min-w-0 truncate text-body text-ink">{t("round", { name: host ? publicName(host, store.currentUserId) : "", month: month(round.startDate) })}</span>
              <span className="shrink-0 text-small text-muted">{round.id === stay.id ? t("now") : t("people", { count: peopleOf(round, roomsOf(round, store.joinRequests)) })}</span>
            </>
          );
          return (
            <li key={round.id}>
              {round.id === stay.id ? (
                <span className="flex items-center justify-between gap-4 py-2.5 font-semibold">{line}</span>
              ) : (
                <Link href={`/house/${round.slug}`} className={cn("flex items-center justify-between gap-4 py-2.5 transition-colors hover:text-ink")}>
                  {line}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {seen.length > 0 ? (
        <>
          <p className="mt-6 text-small font-semibold text-ink">{t("momentsSeen")}</p>
          <ul className="mt-2 grid grid-cols-4 gap-2 md:grid-cols-8">
            {seen.map((m) => (
              <li key={m.id} className="relative aspect-square overflow-hidden rounded-xl bg-ink/6">
                <Img src={m.src!} alt="" fill sizes="96px" className="object-cover" />
              </li>
            ))}
          </ul>
        </>
      ) : (
        count > 0 && <p className="mt-4 text-small text-muted">{t("moments", { count })}</p>
      )}
    </section>
  );
}
