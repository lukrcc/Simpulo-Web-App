"use client";

// The House's shortlist (CLAUDE.md "Find your own place"), in the House chat's info column: the places the crew found elsewhere – the
// House's theme image (never the other site's photo), title, price per person, the crew-ready result, "View ↗"; 👍 / 👎 per member, sorted
// by votes. The host can make one the "Chosen place".
import { ArrowUpRight, Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Img } from "@/components/ui/Img";
import { useFormat } from "@/i18n/format";
import { coversFromHouses } from "@/lib/coverSuggestions";
import { crewMissingOf, perPersonOf, scoreOf, shortlistOf } from "@/lib/findOwnPlace";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WhereToLook } from "./WhereToLook";

export function Shortlist({ stay, className }: { stay: Stay; className?: string }) {
  const t = useTranslations("findOwnPlace.shortlist");
  const tCheck = useTranslations("findOwnPlace");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId;
  const list = shortlistOf(store.foundPlaces, stay.id);
  // Nothing on the list and the place already fixed: no section.
  if (list.length === 0 && stay.accommodationStatus === "locked") return null;
  const isHost = me === stay.hostId;
  const image = coversFromHouses(store.stays, { vibe: stay.vibe, city: "", region: "" })[0] ?? stay.photos?.[0];
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      {list.length > 0 && <h3 className="text-small font-semibold text-muted">{t("title", { count: list.length })}</h3>}
      <ul className="flex flex-col gap-3">
        {list.map((p) => {
          const missing = crewMissingOf(p);
          const mine = me ? p.votes[me] : undefined;
          const up = Object.values(p.votes).filter((v) => v === 1).length;
          const down = Object.values(p.votes).filter((v) => v === -1).length;
          return (
            <li key={p.id} className={cn("overflow-hidden rounded-2xl bg-(--surface) ring-2", p.chosen ? "ring-(--text)" : "ring-transparent")}>
              <div className="relative aspect-[16/7] w-full bg-line">
                {image && <Img src={image} alt="" fill sizes="300px" className="object-cover" />}
                {p.chosen && <span className="absolute left-2 top-2 rounded-full bg-ink px-2.5 py-1 text-small font-semibold text-inverse">{t("chosen")}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3">
                <p className="truncate text-body font-semibold text-ink">{p.title}</p>
                <p className="text-small text-muted">{p.priceTotal > 0 ? t("pp", { price: f.price(perPersonOf(p), p.currency) }) : t("noPrice")}</p>
                <p className="text-small text-ink">{missing.length === 0 ? tCheck("crewReady") : tCheck("checkLine", { points: missing.map((k) => tCheck(`short.${k}`)).join(" · ") })}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <button type="button" aria-pressed={mine === 1} aria-label={t("up")} onClick={() => store.voteFoundPlace(p.id, 1)} className={cn("inline-flex h-8 items-center gap-1 rounded-full px-3 text-small font-semibold tabular-nums", mine === 1 ? "bg-ink text-inverse" : "bg-(--fill) text-ink")}>
                    <ThumbsUp aria-hidden className="size-3.5" /> {up}
                  </button>
                  <button type="button" aria-pressed={mine === -1} aria-label={t("down")} onClick={() => store.voteFoundPlace(p.id, -1)} className={cn("inline-flex h-8 items-center gap-1 rounded-full px-3 text-small font-semibold tabular-nums", mine === -1 ? "bg-ink text-inverse" : "bg-(--fill) text-ink")}>
                    <ThumbsDown aria-hidden className="size-3.5" /> {down}
                  </button>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-small font-semibold text-ink hover:underline">
                    {t("view")}
                    <ArrowUpRight aria-hidden className="size-3.5" />
                  </a>
                </div>
                {isHost && (
                  <button type="button" onClick={() => store.chooseFoundPlace(p.id)} className="inline-flex items-center gap-1.5 self-start text-small font-semibold text-ink underline-offset-4 hover:underline">
                    {p.chosen && <Check aria-hidden className="size-3.5" />}
                    {p.chosen ? t("unchoose") : t("choose")}
                  </button>
                )}
                <span className="sr-only">{t("score", { score: scoreOf(p) })}</span>
              </div>
            </li>
          );
        })}
      </ul>
      {/* Where to look for the House's place (CLAUDE.md "Where to look"), folded – the info column stays short. */}
      <details className="group">
        <summary className="cursor-pointer list-none text-small font-semibold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
          {t("whereToLook")} <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
        </summary>
        <WhereToLook compact className="mt-3" city={stay.location?.area || stay.location?.city || stay.city} country={stay.location?.country} month={stay.startDate.slice(0, 7)} people={stay.spotsTotal} />
      </details>
    </section>
  );
}
