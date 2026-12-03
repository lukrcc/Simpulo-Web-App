// The House model for users (CLAUDE.md "House-Modell für Nutzer"): every House is a Crew House (people just live together; the host earns
// nothing) or a Hosted House (the host offers something – lessons, coaching, a programme, time with a creator). On top a lifestyle (one of
// five, for matching) and up to three free tags; the living form is one month in an own room by default. Structure only – the words in
// lib/i18n/en.ts (house.model.*). Internal terms of the admin's pyramid never show here.

export const HOUSE_TYPES = ["crew", "hosted"] as const;
export type HouseType = (typeof HOUSE_TYPES)[number];

export const LIFESTYLES = ["focus", "active", "social", "build", "calm"] as const;
export type Lifestyle = (typeof LIFESTYLES)[number];

/** A House without its own lifestyle takes the one of its theme (older Houses, the mock's live data). */
export const LIFESTYLE_OF_VIBE: Readonly<Record<string, Lifestyle>> = {
  "remote-work": "focus",
  culture: "focus",
  fitness: "active",
  "surf-water": "active",
  adventure: "active",
  social: "social",
  party: "social",
  holiday: "social",
  students: "social",
  founder: "build",
  creator: "build",
  wellness: "calm",
};

/** Up to this many free tags. */
export const MAX_TAGS = 3;
/** A House offers at most this many optional extras (CLAUDE.md "Move-in-Konfigurator") – guests choose faster. */
export const MAX_EXTRAS = 4;
/** A tag's length. */
export const TAG_MAX_LENGTH = 24;
/** Tags offered as a start (free tags are allowed). */
export const SUGGESTED_TAGS = ["Vlogging", "Creator", "Surf", "Crypto", "Startup", "Fitness", "Yoga", "Remote team", "Muay Thai", "Coding", "Writing", "Diving"] as const;

/** The living form: how long, which room. Default one month, an own room. */
export type LivingDuration = "month" | "threeWeeks" | "short";
export type LivingRoom = "own" | "shared";
export const DEFAULT_LIVING: { duration: LivingDuration; room: LivingRoom } = { duration: "month", room: "own" };
