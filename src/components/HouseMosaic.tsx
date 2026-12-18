"use client";

// The House's title picture as a mosaic of its crew (CLAUDE.md "House-Titelbilder als Mosaik der Crew") – for open Houses and ideas alike,
// in place of a photo. One field per spot (lib/mosaic.ts: fixed layouts for 2–8, the host's field the big one); a taken field shows the
// person's photo (or their initials on the category colour), a free field a soft gradient in the main category's colour, varied by House id
// and field. The largest free field carries the category icon and "+N spots" (an idea: "Be the first"). Fine 2px seams in the page colour.
// Who sees which face: the crew in full; signed in, photo + name unless someone turned it off; logged out (and search engines) initials –
// unless the person turned "Show my photo only to signed-in members" off.
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { crewFaceMode, photoPublic } from "@/config/privacy";
import { Img } from "@/components/ui/Img";
import { CATEGORY_COLOR, TAXON_ICON } from "@/lib/data/taxonomy";
import { freeFieldStyle, initialsOf, mainCategoryOf, mosaicLayout, mosaicPeople, type MosaicRect } from "@/lib/mosaic";
import { useExploreCuration } from "@/lib/admin/exploreCurationStore";
import { crewInOf, getCrew, isCrewMember, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export type MosaicSize = "card" | "hero" | "og";

/** What a taken field shows: the photo, the initials, or (someone hidden from this viewer) just the colour. */
export type MosaicFace = { kind: "photo"; src: string; name: string } | { kind: "initials"; text: string } | { kind: "blank" } | { kind: "cover"; src: string; focal?: { x: number; y: number } };

/** How a member appears in the mosaic for this viewer (the share image passes viewer null: the logged-out rules). */
export function mosaicFaceOf(member: User, isHost: boolean, viewer: { id: string | null; inCrew: boolean }): MosaicFace {
  const photo = member.photos[0];
  if (!viewer.id) {
    if (photo && photoPublic(member)) return { kind: "photo", src: photo, name: member.name };
    return { kind: "initials", text: initialsOf(member.name) };
  }
  const mode = crewFaceMode(member, viewer, isHost);
  if (mode === "hidden") return { kind: "blank" };
  return photo ? { kind: "photo", src: photo, name: member.name } : { kind: "initials", text: initialsOf(member.name) };
}

/** The fields with what each shows. An idea (no people) with its own cover: the big field is the picture, the small ones free spots – the
 *  photo gives way to the people once there are any (a real House is always the crew's mosaic). */
export function mosaicFields(stay: Stay, crew: User[], filled: number, faceOf: (member: User, isHost: boolean) => MosaicFace, cover?: { src: string; focal?: { x: number; y: number } }) {
  const rects = mosaicLayout(stay.spotsTotal);
  const people = mosaicPeople(stay, crew, filled, rects.length);
  return rects.map((rect, i) => {
    if (i === 0 && stay.isExample && cover?.src) return { rect, face: { kind: "cover", src: cover.src, focal: cover.focal } as MosaicFace };
    const p = people[i];
    return { rect, face: p ? faceOf(p, p.id === stay.hostId) : p === null ? ({ kind: "blank" } as MosaicFace) : null };
  });
}

/** The largest free field (its index), or -1. */
export function largestFree(fields: { rect: MosaicRect; face: MosaicFace | null }[]): number {
  let best = -1;
  fields.forEach((f, i) => {
    if (f.face) return;
    if (best < 0 || f.rect.w * f.rect.h > fields[best].rect.w * fields[best].rect.h) best = i;
  });
  return best;
}

const pct = (n: number) => `${n}%`;

export function HouseMosaic({ house: stay, size = "card", className }: { house: Stay; size?: MosaicSize; className?: string }) {
  const t = useTranslations("houseMosaic");
  const store = useStore();
  const me = store.currentUserId;
  const viewer = { id: me, inCrew: me !== null && isCrewMember(store, stay, me) };
  const crew = stay.isExample ? [] : getCrew(store, stay);
  const filled = stay.isExample ? 0 : crewInOf(store, stay);
  // An idea's cover: the one swapped in Admin › Explore, else its own (lib/data/ideas.ts).
  const swapped = useExploreCuration().ideaCovers?.[stay.id];
  const cover = stay.isExample ? (swapped ?? stay.coverImage) : undefined;
  const fields = mosaicFields(stay, crew, filled, (member, isHost) => mosaicFaceOf(member, isHost, viewer), cover);
  const category = mainCategoryOf(stay);
  const color = CATEGORY_COLOR[category];
  const Icon = TAXON_ICON[category];
  const free = fields.filter((f) => !f.face).length;
  const big = largestFree(fields);
  const scale = size === "hero" ? 1.15 : 1;
  return (
    <div data-house-mosaic={stay.id} aria-hidden className={cn("absolute inset-0 overflow-hidden bg-(--surface-page) [container-type:size]", className)}>
      {fields.map(({ rect, face }, i) => {
        // The field's short side in the mosaic's own units (the mosaic is a size container: cqw its width, cqh its height).
        const side = `min(${rect.w}cqw, ${rect.h}cqh)`;
        const style = { left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h) };
        return (
          // The seams: each field 1px in from its rect – 2px of page colour between two fields.
          <div key={i} data-mosaic-field={face ? face.kind : "free"} className="absolute p-px" style={style}>
            <div className="relative size-full overflow-hidden" style={face?.kind === "photo" || face?.kind === "cover" ? undefined : face ? { backgroundColor: color.soft } : freeFieldStyle(stay.id, i, category)}>
              {face?.kind === "photo" && <Img src={face.src} alt="" fill sizes={size === "hero" ? "(min-width: 744px) 40vw, 100vw" : "(min-width: 1100px) 25vw, 50vw"} className="object-cover object-[center_22%]" />}
              {face?.kind === "cover" && <Img src={face.src} alt="" fill sizes={size === "hero" ? "(min-width: 744px) 40vw, 100vw" : "(min-width: 1100px) 25vw, 85vw"} className="object-cover" style={face.focal ? { objectPosition: `${face.focal.x}% ${face.focal.y}%` } : undefined} />}
              {face?.kind === "initials" && (
                <span className="absolute inset-0 grid place-items-center font-semibold tracking-tight" style={{ color: color.ink, fontSize: `calc(${side} * ${0.32 * scale})` }}>
                  {face.text}
                </span>
              )}
              {!face && i === big ? (
                // The largest free field: the category icon and "+N spots" (an idea: "Be the first"), at its top so the card's text stays clear.
                <span className="absolute inset-x-0 top-[12%] flex flex-col items-center gap-[0.4em] text-center font-semibold" style={{ color: color.ink, fontSize: `max(11px, calc(${side} * ${0.09 * scale}))` }}>
                  <span className="grid size-[2.4em] place-items-center rounded-full bg-white/55">
                    <Icon aria-hidden className="size-[1.3em]" strokeWidth={1.75} />
                  </span>
                  {stay.isExample ? t("beFirst") : t("spots", { count: free })}
                </span>
              ) : !face ? (
                <span className="absolute inset-0 grid place-items-center" style={{ color: color.ink }}>
                  <Plus aria-hidden className="opacity-45" style={{ width: `calc(${side} * 0.14)`, height: `calc(${side} * 0.14)` }} strokeWidth={1.75} />
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
