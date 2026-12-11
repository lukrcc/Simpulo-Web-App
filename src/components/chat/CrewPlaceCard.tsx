"use client";

// The pinned card of a crew in the making (CLAUDE.md "I'm in → Crew in the making"): "Next step: pick a place" – members add places (from
// Simpulo Places or a link), the first starts a 48 h vote, one vote each; after it the place with the most votes is picked and "Open as
// House" starts Open a House filled in (where, month, theme, the crew invited). Data: the group in lib/intents (mock). Dark glass like the
// other pinned cards in the chat (.chat-dark-card), no popup – adding opens inline.
import { Check, Link2, MapPin, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { placeByName } from "@/lib/data/places";
import { voteState } from "@/lib/intents/match";
import { addShortlistPlace, useIntentState, voteShortlist } from "@/lib/intents/store";
import type { GroupForming } from "@/lib/intents/types";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";

/** Open a House filled in from the crew: where, the month, the theme, the others invited (create/model prefillOf). */
function openHouseHref(group: GroupForming, me: string): string {
  const q = new URLSearchParams();
  const place = group.criteria.where.type !== "open" ? placeByName(group.criteria.where.label) : null;
  if (place) q.set("place", place.id);
  if (group.criteria.months[0]) q.set("month", group.criteria.months[0]);
  if (group.criteria.vibes[0]) q.set("vibe", group.criteria.vibes[0]);
  const others = group.memberIds.filter((id) => id !== me);
  if (others.length) q.set("invite", others.join(","));
  q.set("entry", "planWith");
  return `/create?${q.toString()}`;
}

export function CrewPlaceCard({ groupId }: { groupId: string }) {
  const t = useTranslations("messages.crewChat");
  const store = useStore();
  const me = getCurrentUser(store);
  const now = useNow();
  const { groups } = useIntentState();
  const group = groups.find((g) => g.id === groupId);
  const [adding, setAdding] = useState(false);
  const [link, setLink] = useState({ title: "", url: "" });
  if (!group || !me || now === null) return null;

  const vote = voteState(group, now);
  const list = group.shortlist ?? [];
  // Simpulo Places where the crew wants to go (city, area or region), live only.
  const label = group.criteria.where.label.toLowerCase();
  const places = publicPlaces(store.places).filter(
    (p) => group.criteria.where.type === "open" || [p.listing?.location.city, p.listing?.location.area, p.listing?.location.region, p.listing?.location.country].some((x) => x?.toLowerCase() === label),
  );
  const hoursLeft = group.voteEndsAt ? Math.max(1, Math.ceil((Date.parse(group.voteEndsAt) - now) / 3_600_000)) : null;
  const add = (entry: { title: string; placeId?: string; url?: string }) => {
    addShortlistPlace(group.id, { ...entry, addedBy: me.id }, now);
    setAdding(false);
    setLink({ title: "", url: "" });
  };
  const validUrl = /^https?:\/\/\S+\.\S+/.test(link.url.trim());

  return (
    <section data-crew-place-card className="band-dark chat-dark-card pointer-events-auto mx-4 flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <div>
        <p className="text-body font-semibold text-ink">{vote.winner ? t("picked", { title: vote.winner.title }) : t("stepTitle")}</p>
        {!vote.winner && <p className="text-small text-muted">{hoursLeft !== null && vote.open ? t("endsIn", { hours: hoursLeft }) : t("stepSub")}</p>}
      </div>

      {list.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {list.map((p) => {
            const mine = p.votes.includes(me.id);
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-ink/6 px-3 py-2">
                {p.url ? <Link2 aria-hidden className="size-4 shrink-0 text-muted" /> : <MapPin aria-hidden className="size-4 shrink-0 text-muted" />}
                <span className="min-w-0 flex-1 truncate text-body text-ink">
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                      {p.title}
                    </a>
                  ) : p.placeId ? (
                    <Link href={`/places/${p.placeId}`} className="underline-offset-4 hover:underline">
                      {p.title}
                    </Link>
                  ) : (
                    p.title
                  )}
                </span>
                <span className="shrink-0 text-small tabular-nums text-muted">{t("votes", { count: p.votes.length })}</span>
                {vote.open &&
                  (mine ? (
                    <span className="flex shrink-0 items-center gap-1 text-small font-semibold text-ink">
                      <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
                      {t("yourVote")}
                    </span>
                  ) : (
                    <PanelCapsule onClick={() => voteShortlist(group.id, p.id, me.id, now)}>{t("vote")}</PanelCapsule>
                  ))}
                {vote.winner?.id === p.id && <Check aria-label={t("picked", { title: p.title })} className="size-4 shrink-0 text-ink" strokeWidth={2.5} />}
              </li>
            );
          })}
        </ul>
      )}

      {vote.winner ? (
        <Button href={openHouseHref(group, me.id)} size="sm" className="w-fit">
          {t("openAsHouse")}
        </Button>
      ) : adding ? (
        <div className="flex flex-col gap-3">
          <p className="text-small font-semibold text-ink">{t("fromPlaces")}</p>
          {places.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {places.slice(0, 6).map((p) => (
                <PanelCapsule key={p.id} disabled={list.some((x) => x.placeId === p.id)} onClick={() => add({ title: p.name, placeId: p.id })}>
                  {p.name}
                </PanelCapsule>
              ))}
            </div>
          ) : (
            <p className="text-small text-muted">{t("noPlaces")}</p>
          )}
          <p className="text-small font-semibold text-ink">{t("orLink")}</p>
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
            <Input aria-label={t("linkTitle")} placeholder={t("linkTitle")} value={link.title} onChange={(e) => setLink((l) => ({ ...l, title: e.target.value.slice(0, 80) }))} />
            <Input type="url" inputMode="url" aria-label={t("linkUrl")} placeholder={t("linkUrl")} value={link.url} onChange={(e) => setLink((l) => ({ ...l, url: e.target.value.trim() }))} />
            <Button size="sm" disabled={!validUrl || link.title.trim() === ""} onClick={() => add({ title: link.title.trim(), url: link.url.trim() })} className="self-center">
              {t("add")}
            </Button>
          </div>
          <button type="button" onClick={() => setAdding(false)} className="w-fit text-small text-muted hover:text-ink">
            {t("cancel")}
          </button>
        </div>
      ) : (
        vote.open || list.length === 0 ? (
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)} className="w-fit">
            <Plus aria-hidden className="size-4" />
            {t("addPlace")}
          </Button>
        ) : null
      )}
    </section>
  );
}
