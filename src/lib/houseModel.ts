// The House model's readers (CLAUDE.md "House-Modell für Nutzer") – one place, so card, House page, filters and Open a House agree.
import { DEFAULT_LIVING, LIFESTYLE_OF_VIBE, MAX_EXTRAS, MAX_TAGS, type HouseType, type Lifestyle, type LivingDuration, type LivingRoom } from "@/config/house-model";
import type { Stay, StayExtra } from "@/lib/mock";

type ModelStay = Pick<Stay, "houseType" | "hostFeePerPerson" | "lifestyle" | "vibe" | "tags" | "offer" | "livingForm" | "startDate" | "endDate"> & Partial<Pick<Stay, "extras">>;

/** Crew or Hosted: its own, else hosted when it has a host fee or an offer. */
export const houseTypeOf = (s: ModelStay): HouseType => s.houseType ?? ((s.hostFeePerPerson ?? 0) > 0 || s.offer ? "hosted" : "crew");
/** Its lifestyle: its own, else its theme's. */
export const lifestyleOf = (s: ModelStay): Lifestyle => s.lifestyle ?? LIFESTYLE_OF_VIBE[s.vibe] ?? "social";
/** Its tags (at most three). */
export const tagsOf = (s: ModelStay): string[] => (s.tags ?? []).slice(0, MAX_TAGS);
/** What a Hosted House's host offers (null: none, or a Crew House). */
export const offerOf = (s: ModelStay): NonNullable<ModelStay["offer"]> | null => (houseTypeOf(s) === "hosted" && s.offer?.text ? s.offer : null);

/** How long and which room: its own, else from the dates (4+ weeks a month, 3 weeks, shorter a short stay), an own room. */
export function livingOf(s: ModelStay): { duration: LivingDuration; room: LivingRoom } {
  if (s.livingForm) return s.livingForm;
  const nights = Math.round((Date.parse(s.endDate) - Date.parse(s.startDate)) / 86_400_000);
  return { duration: nights >= 28 ? "month" : nights >= 21 ? "threeWeeks" : nights > 0 ? "short" : DEFAULT_LIVING.duration, room: DEFAULT_LIVING.room };
}

/**
 * The optional extras a guest can add in the move-in sheet (CLAUDE.md "Move-in-Konfigurator"), at most MAX_EXTRAS: the House's own list,
 * else its offer when that's an optional extra (its price = the host fee). Included offers are never here – they're "Included: …".
 */
export function optionalExtrasOf(s: ModelStay): StayExtra[] {
  if (houseTypeOf(s) !== "hosted") return [];
  if (s.extras?.length) return s.extras.slice(0, MAX_EXTRAS);
  const offer = offerOf(s);
  return offer && !offer.included && (s.hostFeePerPerson ?? 0) > 0 ? [{ id: "offer", text: offer.text, emoji: offer.emoji, details: offer.details, price: s.hostFeePerPerson ?? 0 }] : [];
}

/** What everyone gets: the offer when it's included for everyone (its price is part of each share's host fee). */
export const includedOfferOf = (s: ModelStay) => {
  const offer = offerOf(s);
  return offer?.included ? offer : null;
};

/** How people get in (CLAUDE.md "Beitritts-Modus pro House"): "open" (straight in), "request" (the default – the host says yes) or
 *  "private" (only through an invite link; nowhere public). The old "instant" is "open". */
export type JoinMode = "open" | "request" | "private";
export const JOIN_MODES: readonly JoinMode[] = ["open", "request", "private"];
export const joinModeOf = (s: Pick<Stay, "joinMode">): JoinMode => (s.joinMode === "instant" || s.joinMode === "open" ? "open" : s.joinMode === "private" ? "private" : "request");
export const isPrivateHouse = (s: Pick<Stay, "joinMode">) => joinModeOf(s) === "private";
