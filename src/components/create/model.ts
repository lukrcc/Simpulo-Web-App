import { hasCreatorTheme, type CreatorInfo, type Filming } from "@/lib/creator";
import { HOUSE_EXTRAS_MAX, isHouseExtra, type HouseExtraKey } from "@/config/houseExtras";
import { IDEA_CONSENT_VERSION } from "@/config/ideas";
import { crewMixOf, type CrewMix } from "@/lib/crewMix";
import { legacyVibesOf, migrateThemes, normalizeLayers, taxonomyOf, isActivity, isPeople, ACTIVITIES_MAX, PEOPLE_MAX, type ActivityKey, type PeopleKey } from "@/lib/data/taxonomy";
import { SUGGESTED_HOUSES } from "@/lib/data/suggestedHouses";
import { checkPlaceLink, sourceIdOfUrl, type PlaceChoice } from "@/lib/data/placeSearchSources";
import type { HouseCover } from "@/lib/data/coverFallbacks";
import { suggestedDepth, type Depth } from "@/config/depth";
import { LIFESTYLES, MAX_EXTRAS, type HouseType, type Lifestyle } from "@/config/house-model";
import { houseTypeOf, lifestyleOf, tagsOf } from "@/lib/houseModel";
import type { PhotoInfo } from "@/lib/housePhotos";
import { cleanSpace, spaceAnswered, type HouseSpace } from "@/config/space";
import type { RoomTier } from "@/config/houses";
import { fitPlan, type RoomPlanEntry } from "@/lib/houses/rules";
import { normalizeListing } from "@/lib/listings";
import { WAITLIST_MAX_DEFAULT, waitlistMaxOf } from "@/lib/waitlist";
import { DRAFT_POLICY, INVITE_POLICY, MAX_DRAFTS, STAY_POLICY } from "@/config/policies";
import { DEFAULT_DURATION_STEP, DURATION_STEPS, nearestDurationStep } from "@/config/durations";
import { TEXT_LIMITS, textProblem, validateUserText, type TextProblem, type UserTextKind } from "@/lib/moderation";
import { ACCOMMODATION_CATEGORIES, PRICE_BUDGET_EUR, accommodationOf } from "@/config/accommodation";
import { convert } from "@/lib/currency";
import { houseImagesFor, MOOD_HOUSE_IMAGES } from "@/lib/data/houseImages";
import { placeById, placeByName, placeKindOf } from "@/lib/data/places";
import { datesFromTemplate } from "@/lib/startSuggested";
import { maxHostFee } from "@/lib/fees";
import { openVote } from "@/lib/crewVotes";
import type { SearchPlace } from "@/lib/savedSearches";
import type { PersonEntry } from "@/lib/store";
import type { CrewVote, Currency, NewStayInput, Place, Stay, StayExtra, User, Vibe, VoteOption } from "@/lib/types";
import { insideRental, maxCrewOf } from "@/lib/ownPlaces";
import { windowRent } from "@/lib/price";
import { splitRent, tiersFromPrices } from "@/lib/roomSplit";
import { SIMPULO_PLACE_PARAM, publicPlaces, roomsOf, tiersOf } from "@/lib/simpuloPlaces";
import { LANGUAGES, VIBES, addDays, currencyForCountry, findUrls, languageCode, nightsBetween } from "@/lib/utils";

/*
 * Open a House – the form state and everything derived from it (no React here): four required steps, the optional details,
 * defaults, validation, the draft, templates and what gets saved to the House.
 */

export const DRAFT_KEY = "draftHouse";
export const TEMPLATES_KEY = "simpulo:house-templates";
export const HOST_NOTE_MAX = 60;
/** "Decide with crew": at most this many proposals. */
export const MAX_PROPOSALS = 3;
export const TITLE_MIN = 4;
/** Editing: Houses opened before the 28-character limit keep their longer titles. */
export const TITLE_MAX = 60;
/** A new House's title (the counter in the form shows it). */
export const TITLE_MAX_NEW = TEXT_LIMITS.title;

/** The title limit: 40 for a new House, 60 when editing one. */
export const titleMaxFor = (editing?: Stay) => (editing ? TITLE_MAX : TITLE_MAX_NEW);
export const CUSTOM_VIBE_MAX = TEXT_LIMITS.theme;
export const LOOKING_FOR_MIN = 20;
export const LOOKING_FOR_MAX = 160;
export const MAX_NIGHTS = 120;
export const SPOTS_MIN = 2;
/** Crew size chips 2–8; "More" types any number (no upper limit). */
export const SPOTS_CHIPS_MAX = 8;
/** From this many people a quiet hint: a big House gets a hand setting it up (it blocks nothing). */
export const SPOTS_BIG = 20;
/** The together-budget's top end should stay within this many times its low end (a hint, never an error). */
export const BUDGET_SPREAD_MAX = 2;
/** A new House's size: a range, and the crew is complete at its top end (exact on the edit page). */
export const SPOTS_QUICK = [4, 6, 8, 12] as const;
export const DEFAULT_LANGUAGE = "en";

/** Required: all it takes to open a House – then "extras" (optional, skippable) and "Ready to open?". */
/** "kind": "Where will you live?" – the kind of place (config/accommodation.ts), right after "Got a place?". */
/** "depth": "How deep should this House go?" (config/depth.ts) – only while depth choice is on (config/platform.ts), else skipped (`flowRequired`). */
export const REQUIRED_STEPS = ["vibe", "place", "kind", "where", "crew", "depth", "cover"] as const;
/** The required steps of this flow: without "depth" while the depth choice is off. */
export const flowRequired = <T extends readonly string[]>(steps: T, depthOn: boolean): T[number][] => steps.filter((k) => depthOn || k !== "depth");
/** The new flow's optional step 6: "Make it stand out". */
export const EXTRAS_STEP = "extras" as const;
/** Before the review, only with people to invite: "Invite your crew" (Do it again) / "Invite your people". Optional. */
export const INVITE_STEP = "invite" as const;
/** What "Make it stand out" holds – "Optional details · N of 6 added" on the review. */
export const EXTRAS = ["description", "placePhoto", "languages", "who", "age", "rules"] as const;
export type ExtraKey = (typeof EXTRAS)[number];
/** Editing lists these on top: a House's cover and title are details there, and older Houses may have neither. */
export const EDIT_REQUIRED_STEPS = ["vibe", "houseType", "where", "crew", "depth"] as const;
/** Up to this many photos on "Pick a cover"; the first is the cover. */
export const MAX_COVER_PHOTOS = 8;
/** Optional, one screen each, reached from the "details" list – before or after opening. */
/** "space": "About the space" (config/space.ts) – in a new House also its own optional step right after "Where and when?". */
export const DETAIL_STEPS = ["title", "photos", "why", "dates", "accommodation", "space", "host", "lookingFor", "rules", "languages", "crewGroup"] as const;
/**
 * "Host from your place": before step 1, only for hosts with saved places – "Use a place you live in" (one of them: kind, photos, crew size,
 * rules and price are filled in, the flow starts at the first step still open) or "New place" (the flow as always). Not a required step: it
 * has no answer to check later.
 */
export const SOURCE_STEP = "source" as const;
/** The new flow's own steps (config/open-house-steps.ts): the place's details after "I have a place", "When?" and "Price" on their own. */
export const NEW_FLOW_ONLY = ["start", "placeSave", "houseType", "when", "price", "bedrooms", "housePrefs", "houseExtras", "placeChoice", "placePick", "placeLink", "dateMode", "length", "whichMonth", "houseVibe", "activities", "creatorFormats", "creatorSize", "creatorFilming", "priceRooms", "finishTitle", "finishPhoto", "finishJoin", "finishOffer"] as const;
export const STEPS = [SOURCE_STEP, ...REQUIRED_STEPS, ...NEW_FLOW_ONLY, EXTRAS_STEP, INVITE_STEP, "ready", "details", ...DETAIL_STEPS] as const;
export type StepKey = (typeof STEPS)[number];
export type DetailKey = (typeof DETAIL_STEPS)[number];

/** The details a host can add: "host" only while host experiences are offered (feature flag hostPremium). */
export function detailsFor(hostExperience: boolean): DetailKey[] {
  return DETAIL_STEPS.filter((key) => hostExperience || key !== "host");
}

/** The optional list on "Ready to open?", grouped. Title and photos are step 4 by then. */
export const OPTIONAL_GROUPS = [
  { key: "about", details: ["why", "lookingFor", "rules", "languages"] },
  { key: "place", details: ["dates", "accommodation", "space"] },
  { key: "extras", details: ["host", "crewGroup"] },
] as const satisfies ReadonlyArray<{ key: string; details: readonly DetailKey[] }>;

export const isDetail = (key: StepKey): key is DetailKey => (DETAIL_STEPS as readonly string[]).includes(key);

export type HostExperience = "rent" | "program";
/** "month": only the month is settled · "exact": the host's dates · "crew": the crew votes on proposals */
/** "flexible": a month + how long (dates with crew) · "exact": start and end · "crew" (editing): dates voted on */
export type DatesMode = "flexible" | "exact" | "crew";
/** "later": the host locks a place on the Manage page · "crew": the crew votes on proposals */
export type AccommodationMode = "later" | "crew";
export interface DateProposal {
  id: string;
  start: string;
  end: string;
}
export interface PlaceProposal {
  id: string;
  link: string;
  /** Per person, as typed */
  price: string;
}

/** "set": the host has a place – total price, exact share · "together": city and budget, the crew picks the place. "" = not answered. */
export type PlaceMode = "set" | "together" | "";
/** The crew's age (filters: 18–25 · 25–35 · 35+); "" = any */
export type AgeKey = "" | "18-25" | "25-35" | "35+";
export const AGE_RANGES: Record<Exclude<AgeKey, "">, { min: number; max: number }> = { "18-25": { min: 18, max: 25 }, "25-35": { min: 25, max: 35 }, "35+": { min: 35, max: 99 } };

export interface FormState {
  /** The three layers (CLAUDE.md "Themes in drei Ebenen"): who (at most 2) · what (at most 3, optional); the House vibe is `houseVibe`.
   *  `vibe` / `moreVibes` follow from them (legacyVibesOf, `withLayers`) for the older parts. */
  people: PeopleKey[];
  activities: ActivityKey[];
  /** "What's the House into?" – tag keys (lib/data/taxonomy INTERESTS) or own words, optional, at most 10 */
  into: string[];
  /** "" = not picked yet */
  vibe: Vibe | "";
  placeMode: PlaceMode;
  /** placeMode "set": the whole place, as typed (in the House currency) */
  totalPrice: string;
  /** placeMode "set": optional link to the listing */
  placeLink: string;
  /** "Where will you live?": the category picked (config/accommodation.ts); "unsure" = the crew picks it together; "" = not answered */
  accommodationCategory: string;
  /** The type within it ("villa", "surf-camp"); "" = none yet (or "unsure") */
  accommodationType: string;
  /** "How deep should this House go?" (config/depth.ts); null = not picked – the topic's suggestion (suggestedDepth, mostly Balanced) */
  depth: Depth | null;
  /** Several months in a row: the last one ("" = just `month`) */
  monthEnd: string;
  /** "mixed" (everyone) or "women" (women only) */
  who: "mixed" | "women";
  /** Crew mix by gender (CLAUDE.md "Crew-Mix als Host-Einstellung") and whether diverse people may ask in a women/men House (undefined = default) */
  genderMix: CrewMix;
  genderMixDiverse?: boolean;
  ageKey: AgeKey;
  /** The host's own vibe label – non-null means "+ Custom" is the pick (saved as vibe "social") */
  customVibe: string | null;
  /** More themes (the new flow: up to 3 together with the main one) */
  moreVibes: Vibe[];
  /** The own theme was picked first – it's the House's main theme */
  ownThemeFirst: boolean;
  /** "Bali, Indonesia" */
  region: string;
  /** The area ("Canggu"); "" = still open */
  city: string;
  /** "2027-03" */
  month: string;
  datesMode: DatesMode;
  /** With datesMode "exact" */
  startDate: string;
  endDate: string;
  dateProposals: DateProposal[];
  /** YYYY-MM-DD, optional: the last day to vote */
  datesDeadline: string;
  accommodationMode: AccommodationMode;
  placeProposals: PlaceProposal[];
  accommodationDeadline: string;
  spotsTotal: number;
  /** Bedrooms needed ("Anyone sharing a room?"); 0 = one per person (bedroomsNeededOf) */
  bedroomsNeeded: number;
  /** "House preferences" (optional): the crew's budget a person a month, EUR – null: none */
  crewBudget: { min: number; max: number | null } | null;
  /** The House's extras (config/houseExtras, at most 6) → Stay.houseExtras */
  houseExtras: HouseExtraKey[];
  /** Places on the waitlist once the House is full, 0–5 (src/lib/waitlist.ts) */
  waitlistMax: number;
  /** Spots for friends per link, 0–3 (Stay.friendSpotsMax) */
  friendSpotsMax: number;
  /** Only ID-verified guests can request */
  verifiedGuestsOnly: boolean;
  /** Optional: the host's own photo of the place, for when the link has none ("" = none) */
  accommodationPhoto: string;
  /** "" = default from the host's country */
  currency: Currency | "";
  budgetMin: string;
  budgetMax: string;
  /** "Decide together": no budget on the card ("Budget TBD") */
  budgetTbd: boolean;
  title: string;
  lookingForText: string;
  hostExperience: HostExperience;
  /** Per guest, with "With a program" ("" = none yet) */
  hostFee: string;
  // Make it better (optional)
  whyText: string;
  dayText: string;
  hostNote: string;
  /** One rule per line */
  rulesText: string;
  /** Theme photos; the first is the cover */
  photos: string[];
  /** The cover's source (CLAUDE.md "Cover-Bilder"): Unsplash, an upload or a fallback – its url is photos[0]; null = the photos as they are */
  cover: HouseCover | null;
  /** Optional WhatsApp / Telegram invite link for the crew ("" = none) */
  crewGroupUrl: string;
  /** English names ("German"); none = the host's first language */
  languages: string[];
  /** People the host lived with, invited on publish ("Open again", "Invite to a House") */
  inviteIds: string[];
  /** "Invite by link": a link that holds a spot for 48h, made with the House and copied on the success screen */
  inviteLink: boolean;
  /** "Open again": the completed House this one repeats ("" = a new one) */
  againFrom: string;
  /** CLAUDE.md "Houses als Serien": "Run it again" – the series ("" = none; new ones get `sr-<source id>`) and the season this House is */
  seriesId: string;
  seasonNumber: number;
  /** CLAUDE.md "Content house": "This House films or streams" */
  contentHouse: boolean;
  /** CLAUDE.md "Community-Formate": "Run this" – the format and its original host ("" = none) */
  formatFrom: string;
  formatHostId: string;
  /** "Share as an idea" in the last step (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): off by default; on only with the ticked
   *  OK – `ideaConsentAt` is when it was ticked ("" = not given). The House then goes out with Stay.idea pending. */
  shareIdea: boolean;
  ideaConsentAt: string;
  /** "Host from your place": the first step's answer – "own" a saved place, "new" a new one; "" = not asked (no saved places) or not answered */
  source: "" | "own" | "new";
  /** The saved place this House is a window of ("" = none) – Stay.placeId */
  placeId: string;
  /** A Simpulo place picked in "Where will you live?" ("" = none) – Stay.simpuloPlaceId (CLAUDE.md "Open a House – Place aus Simpulo Places") */
  simpuloPlaceId: string;
  /** "I have a place" + "I live here": save it to Your places on publish (with the rental period, the rent and the statement below) */
  savePlace: boolean;
  /** "I'm allowed to host guests here (sublet or guests allowed by my landlord and local rules)" – required to save a place */
  allowedToHost: boolean;
  /** "About the space" (config/space.ts): every answer optional */
  space: HouseSpace;
  /** Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen"): the rooms in order, each with its tier; empty = every room Standard */
  roomTiers: RoomTier[];
  /** The host's rental period (YYYY-MM-DD) of a place to save */
  rentFrom: string;
  rentTo: string;
  /** The host's rent per month for a place to save, as typed (in the House currency) */
  monthlyRent: string;
  /** The window's rent as last filled in from the place's rent ("" = none): while the price still equals it, it follows the dates */
  autoTotal: string;
  /** The House model (CLAUDE.md "House-Modell für Nutzer"): "Just live together" (crew, the default) or "I offer something" (hosted) */
  houseType: HouseType;
  /** Hosted: what the host offers ("daily surf lessons") and whether it's in the price */
  offerText: string;
  offerIncluded: boolean;
  /** The offer's emoji and one line "What's included" (the move-in sheet, the House page, Payouts – CLAUDE.md "Move-in-Blatt") */
  offerEmoji: string;
  offerDetails: string;
  /** "Link to your work" (Instagram, a website) of a Hosted House's host – Stay.offer.link */
  offerLink: string;
  /**
   * More optional extras (CLAUDE.md "Move-in-Konfigurator"): emoji, name, price per person as typed. Together with the offer – when that's an
   * optional extra – at most MAX_EXTRAS.
   */
  offerExtras: { emoji: string; text: string; price: string }[];
  /** One of five, required ("" = not picked yet) */
  lifestyle: Lifestyle | "";
  /** Up to three free tags */
  tags: string[];
  /** Cover & title (CLAUDE.md "Bildquellen für Houses"): "own" your photos · "link" a link to the place · "area" area photos; "" = by default */
  coverMode: "" | "own" | "link" | "area";
  /** "Link to the place": the listing – a link only, never its pictures */
  listingUrl: string;
  listingTitle: string;
  /** Where each photo came from (by src): own uploads or the area library */
  photoSources: Record<string, PhotoInfo>;
  /** The link's preview as read (title, image URL, domain, when) – saved with the House */
  linkPreview: { title: string; imageUrl: string; domain: string; fetchedAt: string } | null;
  // ── The new flow (CLAUDE.md "Open-a-House-Flow neu") ──
  /** "House vibe": each does their thing · balanced · together (we cook and plan together) */
  houseVibe: "own" | "balanced" | "together";
  /** "What kind of crew?" (CLAUDE.md "Interessen, Skills, Crew-Art"): Same focus · Mix it up – null: not said */
  crewMix: import("@/lib/crewProfile").CrewMix | null;
  /** Creator steps (CLAUDE.md "Creator-Unterschritte"): only with the theme Creator – what they make and their size; null without */
  creator: CreatorInfo | null;
  /** Filming in the House (null: not answered – only asked with Creator) */
  filming: Filming | null;
  /** Step 4 "The place": your places · a Simpulo Place · a link · the crew decides ("" = not answered) */
  placeSource: "" | "own" | "simpulo" | "link" | "crew";
  /** Step 3: how long ("" = the dates typed) – short 2–7 nights · 2 weeks · 1 month · 2 months · 3 months */
  /** Flexible: the step of how long (index into config/durations.ts DURATION_STEPS – CLAUDE.md "Start a House – Schritt 1 Where & when") */
  durationStep: number;
  /** The title was typed by the user (else it's made by itself and follows place, theme and length) */
  titleEdited: boolean;
  /** How long in days: flexible the step's days, exact the nights between start and end */
  durationDays: number;
  /** "I have a link": how many rooms (as typed) */
  linkRooms: string;
  /** "Find a place": bathrooms (optional, "" = not given) */
  linkBaths: string;
  /** "Are the rooms about the same?" – yes: an even split */
  roomsSame: boolean;
  /** No: each room's size and bath; Advanced: a rent by hand */
  roomSplit: { tier: "small" | "standard" | "large"; ownBath: boolean; manual: string }[];
  /** Advanced: the rents typed by hand */
  roomsManual: boolean;
  /** The host's own room (index) */
  hostRoom: number;
  /** Started from a Suggested House (?template=, CLAUDE.md "Suggested Houses haben keine eigene Seite"): its id ("" = none) – Stay.templateId */
  templateId: string;
  /** How people join (CLAUDE.md "Beitritts-Modus pro House"): straight in · a request (the default) · invite link only – Stay.joinMode */
  joinMode: "open" | "request" | "private";
  /** The picture was picked by hand ("Change photo") – it stays, whatever the place or theme does (CLAUDE.md "Start a House – Bild automatisch") */
  photoPicked: boolean;
  /** The picked cover from the image API with photographer/source (CLAUDE.md "Karten: ein großes Foto") – stored on the House */
  coverImage?: import("@/lib/data/ideas").IdeaCover | null;
}

export const initialForm: FormState = {
  people: [],
  activities: [],
  into: [],
  vibe: "",
  // Start a House: the crew decides the place by default (CLAUDE.md "Start a House – vier Schritte"), the price follows from it.
  placeMode: "together",
  totalPrice: "",
  placeLink: "",
  accommodationCategory: "",
  accommodationType: "",
  depth: null,
  monthEnd: "",
  who: "mixed",
  genderMix: "open",
  ageKey: "",
  customVibe: null,
  moreVibes: [],
  ownThemeFirst: false,
  region: "",
  city: "",
  month: "",
  datesMode: "flexible",
  startDate: "",
  endDate: "",
  dateProposals: [],
  datesDeadline: "",
  accommodationMode: "later",
  placeProposals: [],
  accommodationDeadline: "",
  spotsTotal: 4,
  bedroomsNeeded: 0,
  crewBudget: null,
  houseExtras: [],
  waitlistMax: WAITLIST_MAX_DEFAULT,
  friendSpotsMax: INVITE_POLICY.maxSpotsPerLink,
  verifiedGuestsOnly: false,
  accommodationPhoto: "",
  currency: "",
  budgetMin: "",
  budgetMax: "",
  budgetTbd: true,
  title: "",
  lookingForText: "",
  hostExperience: "rent",
  hostFee: "",
  whyText: "",
  dayText: "",
  hostNote: "",
  rulesText: "",
  photos: [],
  cover: null,
  crewGroupUrl: "",
  languages: [],
  inviteIds: [],
  inviteLink: false,
  againFrom: "",
  seriesId: "",
  seasonNumber: 0,
  contentHouse: false,
  formatFrom: "",
  formatHostId: "",
  shareIdea: false,
  ideaConsentAt: "",
  source: "",
  placeId: "",
  simpuloPlaceId: "",
  savePlace: false,
  allowedToHost: false,
  space: {},
  roomTiers: [],
  rentFrom: "",
  rentTo: "",
  monthlyRent: "",
  autoTotal: "",
  houseType: "crew",
  offerText: "",
  offerIncluded: true,
  offerEmoji: "✨",
  offerDetails: "",
  offerLink: "",
  offerExtras: [],
  lifestyle: "",
  tags: [],
  coverMode: "",
  listingUrl: "",
  listingTitle: "",
  photoSources: {},
  linkPreview: null,
  houseVibe: "balanced",
  crewMix: null,
  creator: null,
  filming: null,
  placeSource: "crew",
  durationStep: DEFAULT_DURATION_STEP,
  titleEdited: false,
  durationDays: 30,
  linkRooms: "",
  linkBaths: "",
  roomsSame: true,
  roomSplit: [],
  roomsManual: false,
  hostRoom: 0,
  templateId: "",
  joinMode: "request",
  photoPicked: false,
  coverImage: null,
};

/** The edit page (and "Open again") start from the House as it is. */
export function formFromStay(stay: Stay): FormState {
  const budget = stay.budgetPerPerson ?? (stay.pricePerPerson ? { min: stay.pricePerPerson, max: stay.pricePerPerson } : undefined);
  const datesVote = openVote(stay, "dates");
  const placeVote = openVote(stay, "accommodation");
  const nameOf = (code: string) => LANGUAGES.find((l) => l.code === code)?.name;
  const ageKey = (Object.entries(AGE_RANGES).find(([, r]) => stay.ageRange && r.min === stay.ageRange.min && r.max === stay.ageRange.max)?.[0] ?? "") as AgeKey;
  return {
    ...initialForm,
    placeMode: stay.accommodationStatus === "locked" ? "set" : "together",
    totalPrice: stay.totalPrice ? String(stay.totalPrice) : "",
    placeLink: stay.accommodationLink ?? "",
    accommodationType: accommodationOf(stay.accommodationType)?.type.id ?? "",
    accommodationCategory: accommodationOf(stay.accommodationType)?.category.id ?? "",
    depth: stay.depth ?? null,
    who: stay.who === "women" || stay.audience === "women" ? "women" : "mixed",
    genderMix: crewMixOf(stay),
    genderMixDiverse: stay.genderMixDiverse,
    houseExtras: stay.houseExtras ?? [],
    ageKey,
    month: stay.startDate.slice(0, 7),
    monthEnd: stay.datesOpen && stay.endDate.slice(0, 7) !== stay.startDate.slice(0, 7) ? stay.endDate.slice(0, 7) : "",
    datesMode: datesVote ? "crew" : stay.datesOpen ? "flexible" : "exact",
    dateProposals: datesVote?.options.map((o) => ({ id: o.id, start: o.startDate ?? "", end: o.endDate ?? "" })) ?? [],
    datesDeadline: datesVote?.deadline ?? "",
    accommodationMode: placeVote ? "crew" : "later",
    placeProposals: placeVote?.options.map((o) => ({ id: o.id, link: o.link ?? "", price: String(o.pricePerPerson ?? "") })) ?? [],
    accommodationDeadline: placeVote?.deadline ?? "",
    rulesText: stay.houseRules.join("\n"),
    contentHouse: Boolean(stay.contentHouse),
    seriesId: stay.seriesId ?? "",
    seasonNumber: stay.seasonNumber ?? 0,
    space: stay.space ?? {},
    roomTiers: stay.roomPlan?.map((r) => r.tier) ?? [],
    photos: stay.photos ?? [],
    languages: [stay.language, ...(stay.languages ?? [])].flatMap((code) => nameOf(code) ?? []),
    ...(() => {
      const t = taxonomyOf(stay);
      return { people: t.people, activities: t.activities };
    })(),
    vibe: stay.vibe,
    customVibe: stay.customVibe ?? null,
    ownThemeFirst: Boolean(stay.customVibe),
    moreVibes: stay.moreVibes ?? [],
    houseType: houseTypeOf(stay),
    offerText: stay.offer?.text ?? "",
    offerIncluded: stay.offer?.included ?? true,
    offerEmoji: stay.offer?.emoji ?? "✨",
    offerDetails: stay.offer?.details ?? "",
    offerLink: stay.offer?.link ?? "",
    offerExtras: (stay.extras ?? []).filter((x) => x.id !== "offer").map((x) => ({ emoji: x.emoji ?? "✨", text: x.text, price: String(x.price) })),
    lifestyle: lifestyleOf(stay),
    tags: tagsOf(stay),
    listingUrl: stay.listing?.url ?? "",
    listingTitle: stay.listing?.title ?? "",
    photoSources: stay.photoInfo ?? {},
    linkPreview: stay.linkPreview ?? null,
    region: stay.region,
    city: stay.city,
    startDate: stay.startDate,
    endDate: stay.endDate,
    spotsTotal: stay.spotsTotal,
    waitlistMax: waitlistMaxOf(stay),
    friendSpotsMax: stay.friendSpotsMax ?? INVITE_POLICY.maxSpotsPerLink,
    verifiedGuestsOnly: Boolean(stay.verifiedGuestsOnly),
    accommodationPhoto: stay.accommodationPhoto ?? "",
    currency: stay.currency,
    budgetMin: budget ? String(budget.min) : "",
    budgetMax: budget ? String(budget.max) : "",
    budgetTbd: !budget,
    title: stay.title,
    lookingForText: stay.lookingForText,
    hostExperience: stay.hostFeePerPerson ? "program" : "rent",
    hostFee: stay.hostFeePerPerson ? String(stay.hostFeePerPerson) : "",
    whyText: stay.whyText,
    dayText: stay.dayText,
    hostNote: stay.hostNote ?? "",
    crewGroupUrl: stay.crewGroupUrl ?? "",
    placeId: stay.placeId ?? "",
    simpuloPlaceId: stay.simpuloPlaceId ?? "",
    source: stay.placeId ? "own" : "",
  };
}

/**
 * "Do it again": the House that ended as the start – category, place, crew size, cover, the title as "{Title} again" – with dates and
 * price left empty, and its crew (minus the host) chosen to invite.
 */
export function againForm(source: Stay, crewIds: string[]): FormState {
  return {
    ...formFromStay(source),
    // "{Title} again", shortened so it still fits a new House's title.
    title: `${source.title.slice(0, TITLE_MAX_NEW - 6).trimEnd()} again`,
    totalPrice: "",
    placeLink: "",
    budgetMin: "",
    budgetMax: "",
    budgetTbd: false,
    hostFee: "",
    month: "",
    monthEnd: "",
    datesMode: "flexible",
    startDate: "",
    endDate: "",
    dateProposals: [],
    datesDeadline: "",
    accommodationMode: "later",
    placeProposals: [],
    accommodationDeadline: "",
    inviteIds: crewIds.slice(0, Math.max(0, source.spotsTotal - 1)),
    againFrom: source.id,
  };
}

/**
 * "Run it again" (CLAUDE.md "Houses als Serien"): the next season of a series – theme, rules, kind of place, cover taken over, new dates,
 * the earlier crew picked first in "Fill your House" ("Join Season N?"), the title "<Series> · Season N".
 */
export function runAgainForm(source: Stay, crewIds: string[], seriesTitle: string, seriesId: string, season: number): FormState {
  const base = againForm(source, crewIds);
  const suffix = ` · Season ${season}`;
  return { ...base, title: `${seriesTitle.slice(0, TITLE_MAX_NEW - suffix.length).trimEnd()}${suffix}`, titleEdited: true, seriesId, seasonNumber: season, photoPicked: true, contentHouse: Boolean(source.contentHouse) };
}

/**
 * "Run this" (CLAUDE.md "Community-Formate"): a House from someone's format – theme, rules, flow, kind of place, the format's title; place,
 * dates and crew chosen new; the format's picture as cover (a typographic card has none – then the host adds a photo). Credit "Format by".
 */
export function formatForm(source: Stay, format: { id: string; title: string; hostId: string; image: { kind: string; src?: string }; nights?: number; priceGuide?: { min: number; max: number; currency: string } | null }): FormState {
  const base = againForm(source, []);
  const src = format.image.kind !== "type" ? format.image.src : undefined;
  const step = nearestDurationStep(format.nights ?? 30);
  return {
    ...base,
    title: format.title.slice(0, TITLE_MAX_NEW),
    titleEdited: true,
    // The place stays (city, region) – the exact accommodation, its link and price never (CLAUDE.md "Ideas aus Houses").
    placeId: "",
    simpuloPlaceId: "",
    placeMode: "together",
    // The length as a suggestion, the dates new.
    datesMode: "flexible",
    durationStep: step,
    durationDays: DURATION_STEPS[step].days,
    // Never taken over (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): the price, the link to the place, its photos and preview,
    // the crew's group link, the dates – only title, category, length, group size, rules, extras and cover.
    budgetMin: "",
    budgetMax: "",
    budgetTbd: true,
    hostFee: "",
    hostExperience: "rent",
    offerExtras: [],
    listingUrl: "",
    listingTitle: "",
    linkPreview: null,
    photoSources: {},
    accommodationPhoto: "",
    crewGroupUrl: "",
    inviteIds: [],
    againFrom: "",
    seriesId: "",
    seasonNumber: 0,
    // The idea's picture, filled in – "Add a photo" replaces it.
    photos: src ? [src] : [],
    coverImage: src ? { src } : null,
    photoPicked: Boolean(src),
    formatFrom: format.id,
    formatHostId: format.hostId,
  };
}

/**
 * "Run this" for an idea without a source House (the mock ideas of "Proven ideas", lib/data/provenIdeas): the same takeover as formatForm,
 * read from the idea itself – title, concept, theme and who it's for, city, house rules, kind of place, spots, the length and a price guide.
 */
export function ideaForm(idea: { id: string; title: string; hostId: string; theme: string; people: string[]; place: string; rules: string[]; extras?: string[]; accommodationType?: string; spots: number; concept: string; image: { kind: string; src?: string }; nights?: number; priceGuide?: { min: number; max: number; currency: string } | null }): FormState {
  const kind = accommodationOf(idea.accommodationType);
  const src = idea.image.kind !== "type" ? idea.image.src : undefined;
  const step = nearestDurationStep(idea.nights ?? 30);
  return {
    ...initialForm,
    title: idea.title.slice(0, TITLE_MAX_NEW),
    titleEdited: true,
    whyText: idea.concept,
    vibe: idea.theme as FormState["vibe"],
    people: idea.people as FormState["people"],
    city: idea.place,
    rulesText: idea.rules.join("\n"),
    houseExtras: (idea.extras ?? []).filter(isHouseExtra).slice(0, HOUSE_EXTRAS_MAX),
    accommodationType: kind?.type.id ?? "",
    accommodationCategory: kind?.category.id ?? "",
    spotsTotal: idea.spots,
    placeMode: "together",
    datesMode: "flexible",
    durationStep: step,
    durationDays: DURATION_STEPS[step].days,
    // No price taken over (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe").
    budgetTbd: true,
    photos: src ? [src] : [],
    coverImage: src ? { src } : null,
    photoPicked: Boolean(src),
    formatFrom: idea.id,
    formatHostId: idea.hostId,
  };
}

/** The rules a Content house starts with (CLAUDE.md "Content house") – the host can change them. */
export const CONTENT_HOUSE_RULES = ["No filming in bedrooms", "Filming only with everyone's OK", "Camera-free hours: 22:00–09:00"] as const;

/** "Host again" on step 0 (CLAUDE.md "Start a House – Schritt 0 in zwei Reihen"): a past House the person hosted, copied as a new draft – the
 *  dates and the crew empty, everything else taken over (its own title too). */
export function hostAgainForm(source: Stay): FormState {
  return { ...againForm(source, []), title: source.title.slice(0, TITLE_MAX_NEW), titleEdited: true, inviteIds: [] };
}

/**
 * "Host from your place" – "Use a place you live in" and "Open a window": the place's kind, photos, rules, city and currency, its crew size
 * (the free rooms + the host), the place as set. With an earlier window, also its theme, title and texts. Dates, spots and price stay to
 * set (the price fills in from the rent once the dates are known: placeRent).
 */
export function placeForm(place: Place, last?: Stay): FormState {
  const base: FormState = last ? { ...againForm(last, []), title: last.title.slice(0, TITLE_MAX_NEW), againFrom: "" } : initialForm;
  const kind = accommodationOf(place.accommodationType);
  return {
    ...base,
    source: "own",
    placeId: place.id,
    placeMode: "set",
    accommodationType: kind?.type.id ?? "",
    accommodationCategory: kind?.category.id ?? "unsure",
    spotsTotal: maxCrewOf(place),
    photos: place.photos.slice(0, MAX_COVER_PHOTOS),
    region: place.address.region,
    city: place.address.city,
    rulesText: place.rules.join("\n"),
    // "About the space" was saved with the place: the next House starts with it.
    space: place.space ?? base.space,
    currency: place.currency,
    totalPrice: "",
    autoTotal: "",
    placeLink: "",
    budgetMin: "",
    budgetMax: "",
    budgetTbd: false,
    savePlace: false,
    allowedToHost: false,
  };
}

/** Where the window's rent comes from: the saved place, or the place being saved in this flow (its typed rent and rental period). */
export function rentSourceOf(form: FormState, place?: Place): Pick<Place, "monthlyRent" | "rentFrom" | "rentTo"> | null {
  if (form.placeId) return place ?? null;
  const monthlyRent = Math.round(Number(form.monthlyRent));
  if (form.placeMode !== "set" || !form.savePlace || !(monthlyRent > 0)) return null;
  return { monthlyRent, rentFrom: form.rentFrom, rentTo: form.rentTo };
}

/**
 * Into "Crew and price" with a rent behind the place: the window's total from the rent, pro rata by nights (lib/price.ts windowRent – the one
 * rounding rule). Only while the price is empty or still the one filled in before (a typed price is the host's); changeable.
 */
export function placeRent(form: FormState, today: string, place?: Place): Partial<FormState> {
  const source = rentSourceOf(form, place);
  if (!source || (form.totalPrice !== "" && form.totalPrice !== form.autoTotal)) return {};
  const { start, end } = form.datesMode === "exact" ? { start: form.startDate, end: form.endDate } : monthBounds(form.month, today, form.monthEnd);
  const total = windowRent(source, start, end);
  return total > 0 ? { totalPrice: String(total), autoTotal: String(total) } : {};
}

/** The invites as they'll go out: only people offered (the host's People), no more than the spots besides the host's. */
export function invitesOf(form: FormState, people: PersonEntry[]): string[] {
  const offered = new Set(people.map((p) => p.user.id));
  return form.inviteIds.filter((id) => offered.has(id)).slice(0, Math.max(0, form.spotsTotal - 1));
}

/** The own theme is the House's main theme: picked first, or the only theme (CLAUDE.md "Start a House – eine Frage pro Bildschirm"). */
export function customIsMain(form: Pick<FormState, "customVibe" | "vibe" | "ownThemeFirst">): boolean {
  return form.customVibe !== null && (form.ownThemeFirst || !form.vibe);
}

/** The main theme's words ("" none yet): the own theme, else the picked one's name (the caller formats it). */
export function mainThemeOf(form: Pick<FormState, "customVibe" | "vibe" | "ownThemeFirst">): { custom: string } | { vibe: Vibe } | null {
  if (customIsMain(form)) return { custom: (form.customVibe ?? "").trim() };
  return form.vibe ? { vibe: form.vibe } : null;
}

/** The vibe whose suggestions (titles, starters) apply: a custom vibe uses the "social" ones. */
export function suggestionVibe(form: FormState): Vibe {
  return customIsMain(form) || !form.vibe ? "social" : form.vibe;
}

/** The House language as saved: the host's pick, else their first language, else English. */
export function languageOf(form: FormState, me?: User): string {
  return form.languages.map(languageCode).find(Boolean) ?? me?.languages.map(languageCode).find(Boolean) ?? DEFAULT_LANGUAGE;
}

/**
 * The House currency as it will be saved: the host's pick; else the currency of the place's country ("Bali, Indonesia" → IDR); without a
 * place yet the host's own (profile, then browser), else their country's.
 */
export function currencyOf(form: FormState, me?: User, preferred?: Currency | null): Currency {
  if (form.currency) return form.currency;
  const country = form.region.split(",").at(-1)?.trim() ?? "";
  if (country) return currencyForCountry(country);
  return preferred || currencyForCountry(me?.country ?? "");
}

/** A single http(s) link and nothing else. */
export const isLink = (value: string) => findUrls(value)[0] === value;

/** A month's first and last day, the start no earlier than tomorrow (a House still has to lie ahead). */
export function monthBounds(month: string, today: string, monthEnd = ""): { start: string; end: string } {
  if (!month) return { start: "", end: "" };
  const { from } = monthRange(month);
  const { to } = monthRange(monthEnd && monthEnd > month ? monthEnd : month);
  const earliest = earliestStart(today);
  const start = earliest && from < earliest ? earliest : from;
  return { start, end: to > start ? to : addDays(start, 1) };
}

/** The proposals as a vote; anyone who already voted keeps their vote. */
function voteOf(options: Array<Omit<VoteOption, "voterIds">>, deadline: string, previous?: CrewVote): CrewVote | undefined {
  if (options.length === 0) return undefined;
  return {
    ...previous,
    deadline: deadline || undefined,
    options: options.map((option) => ({ ...option, voterIds: previous?.options.find((o) => o.id === option.id)?.voterIds ?? [] })),
  };
}

type BudgetScale = { min: number; max: number; step: number; start: [number, number] };

/** A round number near `n` (two significant digits): 7_350_000 → 7_400_000. */
const round2 = (n: number) => {
  const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.round(n / magnitude) * magnitude;
};

/** The budget's starting range in a currency: the hand-picked one, or €400–600 converted (src/lib/currency.ts) and rounded. */
export function budgetScaleOf(currency: Currency): BudgetScale {
  const own = BUDGET_SCALE[currency];
  if (own) return own;
  const eur = BUDGET_SCALE.EUR!;
  const at = (n: number) => round2(convert(n, "EUR", currency));
  return { min: at(eur.min), max: at(eur.max), step: Math.max(1, at(eur.step)), start: [at(eur.start[0]), at(eur.start[1])] };
}

/** Starting ranges per currency: about €100–3000 per person, in round steps (the others follow from the rates). */
const BUDGET_SCALE: Partial<Record<Currency, BudgetScale>> = {
  EUR: { min: 100, max: 3000, step: 50, start: [400, 600] },
  USD: { min: 100, max: 3000, step: 50, start: [400, 650] },
  GBP: { min: 100, max: 2500, step: 50, start: [350, 500] },
  AUD: { min: 150, max: 5000, step: 50, start: [650, 1000] },
  THB: { min: 4000, max: 110_000, step: 1000, start: [15_000, 22_000] },
  IDR: { min: 1_500_000, max: 50_000_000, step: 500_000, start: [7_000_000, 10_000_000] },
};

/** A set place: its total and the equal share (everyone in the crew, the host too). */
export function placeShare(form: FormState): { total: number; share: number } | null {
  const total = Math.round(Number(form.totalPrice));
  if (form.placeMode !== "set" || !(total > 0) || form.spotsTotal < 1) return null;
  return { total, share: Math.round(total / form.spotsTotal) };
}

/** The budget as saved: both ends set and in order, unless it's decided together. */
function budgetOf(form: FormState): { min: number; max: number } | undefined {
  if (form.budgetTbd || form.placeMode === "set") return undefined;
  const min = Math.round(Number(form.budgetMin));
  const max = Math.round(Number(form.budgetMax));
  return min > 0 && max >= min ? { min, max } : undefined;
}

/**
 * The share the 30 % host programme cap is measured against: the locked price, else the low end of the budget
 * (undefined = no budget yet – the cap applies when the place is locked).
 */
export function hostFeeBase(form: FormState, editing?: Stay): number | undefined {
  if (editing?.accommodationStatus === "locked" && editing.pricePerPerson) return editing.pricePerPerson;
  return placeShare(form)?.share ?? budgetOf(form)?.min;
}

/** The host fee as saved: "With a program", a whole amount > 0. Any host may add one (step "Crew and price"). */
function hostFeeOf(form: FormState): number | undefined {
  const fee = Math.round(Number(form.hostFee));
  return form.hostExperience === "program" && fee > 0 ? fee : undefined;
}

/** Whether an optional detail has been added – its check in the list. */
export function detailDone(key: DetailKey, form: FormState): boolean {
  switch (key) {
    case "title":
      return form.title.trim() !== "" || form.hostNote.trim() !== "";
    case "photos":
      return form.photos.length > 0;
    case "why":
      return form.whyText.trim() !== "" || form.dayText.trim() !== "";
    case "dates":
      return form.datesMode !== "flexible";
    case "accommodation":
      return form.accommodationMode === "crew";
    case "host":
      return form.hostExperience === "program";
    case "lookingFor":
      return form.lookingForText.trim() !== "";
    case "rules":
      return form.rulesText.trim() !== "";
    case "languages":
      return form.languages.length > 0;
    case "crewGroup":
      return form.crewGroupUrl.trim() !== "";
    case "space":
      return spaceAnswered(form.space) > 0;
  }
}

/**
 * The House as it will be saved. A new House goes out with the place open (the host locks it on the Manage page, or the crew
 * votes); editing keeps the stay's lock (price, link, status). With only a month, or dates still to be voted on, the dates are the
 * month's bounds and `datesOpen` shows them as the month. An empty title takes `fallbackTitle` (the first suggestion).
 */
export function toInput(form: FormState, { me, editing, today = "", fallbackTitle = "", preferredCurrency, depthOn = false, place }: { me?: User; editing?: Stay; today?: string; fallbackTitle?: string; preferredCurrency?: Currency | null; depthOn?: boolean; place?: Place } = {}): NewStayInput {
  const locked = editing?.accommodationStatus === "locked";
  // A new House with its place already found: booked from the start, the share exact.
  const set = !locked && placeShare(form);
  const exact = form.datesMode === "exact";
  const bounds = monthBounds(form.month, today, form.monthEnd);
  const languages = form.languages.map(languageCode).filter((code): code is string => Boolean(code));
  return {
    title: form.title.trim() || fallbackTitle,
    city: form.city.trim(),
    region: form.region.trim(),
    startDate: exact ? form.startDate : bounds.start,
    // A new House with only a month (dates with crew): from the month's start, as long as chosen; editing keeps the month's bounds.
    endDate: exact ? form.endDate : !editing && bounds.start && form.durationDays > 0 ? addDays(bounds.start, form.durationDays) : bounds.end,
    datesOpen: !exact,
    datesVote:
      form.datesMode === "crew"
        ? voteOf(form.dateProposals.filter((p) => p.start && p.end).map((p) => ({ id: p.id, startDate: p.start, endDate: p.end })), form.datesDeadline, editing?.datesVote)
        : undefined,
    accommodationVote: locked
      ? editing?.accommodationVote
      : form.accommodationMode === "crew"
        ? voteOf(form.placeProposals.filter((p) => isLink(p.link.trim())).map((p) => ({ id: p.id, link: p.link.trim(), pricePerPerson: Math.round(Number(p.price)) })), form.accommodationDeadline, editing?.accommodationVote)
        : undefined,
    spotsTotal: form.spotsTotal,
    waitlistMax: form.waitlistMax,
    friendSpotsMax: form.friendSpotsMax,
    verifiedGuestsOnly: form.verifiedGuestsOnly || undefined,
    accommodationPhoto: form.accommodationPhoto || undefined,
    // The main theme (the first picked); the others as more themes, an own theme that isn't the main one as a tag.
    vibe: customIsMain(form) || !form.vibe ? "social" : form.vibe,
    customVibe: customIsMain(form) ? form.customVibe?.trim() || undefined : undefined,
    moreVibes: (() => {
      const more = [...(customIsMain(form) && form.vibe ? [form.vibe] : []), ...form.moreVibes];
      return more.length > 0 ? more.slice(0, 2) : undefined;
    })(),
    // The House model (CLAUDE.md "House-Modell für Nutzer"): crew or hosted (with what's offered), the lifestyle, the tags.
    houseType: form.houseType,
    offer:
      form.houseType === "hosted" && form.offerText.trim()
        ? { text: form.offerText.trim(), included: form.offerIncluded, ...(form.offerEmoji && { emoji: form.offerEmoji }), ...(form.offerDetails.trim() && { details: form.offerDetails.trim() }), ...(isLink(form.offerLink.trim()) && { link: form.offerLink.trim() }) }
        : undefined,
    extras: extrasOf(form),
    lifestyle: form.lifestyle || undefined,
    tags: (() => {
      const own = !customIsMain(form) && form.customVibe?.trim() ? [form.customVibe.trim()] : [];
      const all = [...form.tags, ...own.filter((x) => !form.tags.includes(x))];
      return all.length > 0 ? all : undefined;
    })(),
    // Where the photos came from: own (no label) or area library ("Area photo"); a link to the place is only a link.
    photoInfo: photoInfoOf(form),
    placeChoice: editing ? editing.placeChoice : placeChoiceOf(form),
    listing: isLink(form.listingUrl.trim()) ? { url: form.listingUrl.trim(), ...(form.listingTitle.trim() && { title: form.listingTitle.trim() }) } : undefined,
    linkPreview: isLink(form.listingUrl.trim()) && form.linkPreview ? form.linkPreview : undefined,
    language: languageOf(form, me),
    languages: languages.length > 1 ? languages.slice(1) : undefined,
    photos: form.photos.length > 0 ? form.photos : editing?.photos,
    cover: form.cover && form.photos[0] === form.cover.url ? form.cover : editing?.cover,
    coverImage: form.coverImage && form.photos[0] === form.coverImage.src ? form.coverImage : editing?.coverImage,
    currency: locked && editing ? editing.currency : currencyOf(form, me, preferredCurrency),
    pricePerPerson: set ? set.share : editing?.pricePerPerson,
    totalPrice: set ? set.total : editing?.totalPrice,
    budgetPerPerson: locked || set ? editing?.budgetPerPerson : budgetOf(form),
    accommodationLink: set ? form.placeLink.trim() || undefined : editing?.accommodationLink,
    // The rooms and their tiers, fitted to the crew size (a shared room sleeps two); all Standard saves none – an even split.
    // A Simpulo Place: its own rooms – name and photo from the owner (CLAUDE.md "Preisaufteilung" › Places); the guest picks a free one.
    roomPlan: placeRoomPlan(roomPlanOf(form, editing), form.simpuloPlaceId ? place : undefined),
    // The link to the place, normalised (domain, listing id, clean URL) – for Admin › Analyse › Orte › Unterkünfte.
    listingRef: normalizeListing(isLink(form.listingUrl.trim()) ? form.listingUrl.trim() : set ? form.placeLink.trim() : "") ?? editing?.listingRef,
    // The kind of place (data point create.accommodationType); "Not sure yet" saves none.
    accommodationType: accommodationOf(form.accommodationType)?.type.id ?? editing?.accommodationType,
    // "About the space" (data points create.space.*): only what was answered.
    space: cleanSpace(form.space),
    // The social depth (data point create.depth): what was picked, else the topic's suggestion – only while the choice is on (otherwise nothing is
    // saved and the House counts as Balanced); fixed after the first booking (depthLocked).
    depth: depthOn ? (form.depth ?? editing?.depth ?? suggestedDepth(form.vibe || null)) : editing?.depth,
    // The crew mix; "women" is also the older women-only audience (requests, Find people's matching read it).
    who: form.genderMix === "women" || form.who === "women" ? "women" : "mixed",
    audience: form.genderMix === "women" || form.who === "women" ? "women" : null,
    genderMix: form.genderMix === "open" && form.who === "women" ? "women" : form.genderMix === "open" ? undefined : form.genderMix,
    genderMixDiverse: form.genderMix === "women" || form.genderMix === "men" ? form.genderMixDiverse : undefined,
    ...(form.crewBudget && { crewBudget: form.crewBudget }),
    ...(form.houseExtras.length > 0 && { houseExtras: form.houseExtras.filter(isHouseExtra).slice(0, HOUSE_EXTRAS_MAX) }),
    ageRange: form.ageKey ? AGE_RANGES[form.ageKey] : undefined,
    crewGroupUrl: normalizeGroupUrl(form.crewGroupUrl) || undefined,
    accommodationStatus: set ? "locked" : (editing?.accommodationStatus ?? "open"),
    description: editing ? editing.description : form.whyText.trim(),
    whyText: form.whyText.trim(),
    dayText: form.dayText.trim(),
    lookingForText: form.lookingForText.trim(),
    hostNote: form.hostNote.trim() || undefined,
    hostFeePerPerson: hostFeeOf(form),
    // "Host from your place": the window's place (a place saved on publish gets its id there, CreateStayForm).
    placeId: form.placeId || editing?.placeId || undefined,
    // A Simpulo place (Simpulo Places): booked through Simpulo – no outside platform; its owner hosts when they live there (the store).
    simpuloPlaceId: form.simpuloPlaceId || editing?.simpuloPlaceId || undefined,
    interests: editing?.interests ?? [],
    ...(form.into.length > 0 ? { into: form.into } : editing?.into ? { into: editing.into } : {}),
    houseRules: form.rulesText.split("\n").map((rule) => rule.trim()).filter(Boolean),
    // The new flow (CLAUDE.md "Open-a-House-Flow neu"): the vibe, where the place comes from, its honest status (never "booked" on opening),
    // the rooms with rent and what each pays.
    houseVibe: form.houseVibe,
    ...(form.crewMix && { crewMix: form.crewMix }),
    // The three layers (CLAUDE.md "Themes in drei Ebenen"); editing keeps the old theme list – the layers follow from it.
    ...(() => {
      const t = editing ? migrateThemes([customIsMain(form) || !form.vibe ? "social" : form.vibe, ...form.moreVibes]) : { people: form.people, activities: form.activities };
      return { people: t.people, activities: t.activities };
    })(),
    // A Creator House (CLAUDE.md "Creator-Unterschritte"): what the host makes, their size, filming – only with the theme Creator.
    ...(hasCreatorTheme([form.vibe, ...form.moreVibes]) && form.creator ? { creator: form.creator, filming: form.filming ?? "none" } : { creator: undefined, filming: undefined }),
    // From a Suggested House: a real House that remembers its proposal (Explore then shows it instead of the proposal for its dates).
    ...(form.templateId && { kind: "real" as const, templateId: form.templateId }),
    // "Run it again" (CLAUDE.md "Houses als Serien"): the season of a series.
    ...(form.seriesId && form.seasonNumber > 0 && { seriesId: form.seriesId, seasonNumber: form.seasonNumber }),
    contentHouse: form.contentHouse || undefined,
    ...(form.formatFrom && form.formatHostId && { formatFrom: form.formatFrom, formatHostId: form.formatHostId }),
    // Shared as an idea – only with the OK (time + text version); the store sets it pending whatever comes in.
    ...(!editing && form.shareIdea && form.ideaConsentAt && { idea: { status: "pending" as const, consent: { at: form.ideaConsentAt, textVersion: IDEA_CONSENT_VERSION }, runs: 0, sharedAt: form.ideaConsentAt } }),
    joinMode: form.joinMode,
    placeSource: form.placeSource || editing?.placeSource || (form.simpuloPlaceId ? "simpulo" : form.placeId ? "own" : form.placeMode === "together" ? "crew" : form.placeMode === "set" ? "link" : undefined),
    placeStatus: editing?.placeStatus ?? (form.placeMode === "together" || form.placeSource === "crew" ? "crew_decides" : form.placeMode === "set" ? "chosen" : undefined),
    roomPrices: roomPricesOf(form) ?? editing?.roomPrices,
  };
}

/** The rooms as saved: each with its rent and what its person pays (lib/roomSplit.ts); none while the crew decides. */
export function roomPricesOf(form: FormState): NonNullable<Stay["roomPrices"]> | undefined {
  const total = Math.round(Number(form.totalPrice));
  if (form.placeMode !== "set" || !(total > 0)) return undefined;
  const rooms = roomsInputOf(form);
  const shares = splitRent(total, rooms, { same: form.roomsSame, manual: form.roomsManual, hostRoom: form.hostRoom });
  return shares.length > 0 ? shares : undefined;
}

/** One room per person: the typed sizes, filled up with Standard rooms. */
export function roomsInputOf(form: Pick<FormState, "roomSplit" | "spotsTotal">) {
  return Array.from({ length: Math.max(1, form.spotsTotal) }, (_, i) => form.roomSplit[i] ?? { tier: "standard" as const, ownBath: false, manual: "" });
}

/** Hosts a crew group link may point to: WhatsApp (wa.me, chat.whatsapp.com) and Telegram (t.me). */
const GROUP_HOSTS = new Set(["wa.me", "chat.whatsapp.com", "t.me"]);

/** The crew group link as saved: trimmed, https:// added when it was left out ("" = none). */
export function normalizeGroupUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

/** A WhatsApp or Telegram invite link (wa.me/…, chat.whatsapp.com/…, t.me/…) with something after the host. */
export function isValidGroupUrl(raw: string): boolean {
  try {
    const url = new URL(normalizeGroupUrl(raw));
    return GROUP_HOSTS.has(url.hostname.replace(/^www\./, "")) && url.pathname.length > 1;
  } catch {
    return false;
  }
}

/** Fields that can be invalid – also their DOM ids (`create-<key>`) for jumping to them. */
export type FieldKey = "creator" | "source" | "rentPeriod" | "monthlyRent" | "allowedToHost" | "placeMode" | "accommodationType" | "totalPrice" | "photos" | "vibe" | "region" | "month" | "startDate" | "endDate" | "spotsTotal" | "budget" | "title" | "lookingForText" | "hostFee" | "crewGroupUrl" | "dateProposals" | "placeProposals" | "lifestyle" | "offerText" | "listingUrl" | "offerLink";

/** A field's problem: the key of its `create.errors` message. */
export type FieldError =
  | { key: "cover" | "vibe" | "region" | "startDate" | "startPast" | "endDate" | "dateOrder" | "minNights" | "budget" | "budgetOrder" | "hostFee" | "crewGroupUrl" | "lookingForUnfinished" | "month" | "dateProposal" | "placeProposal" | "creatorFormats" | "creatorSize" | "creatorFilming" | "people" }
  | { key: "tooLong"; max: number }
  | { key: "titleLength"; min: number; max: number }
  | { key: "spots"; min: number }
  | { key: "source" | "rentPeriod" | "monthlyRent" | "allowedToHost" | "outsideRental" }
  | { key: "spotsRooms"; max: number }
  | { key: "placeMode" | "totalPrice" | "accommodationType" }
  | { key: "lifestyle" | "offerText" | "listingUrl" | "placeNeeded" | "searchLink" }
  | { key: "hostFeeTooHigh"; max: number }
  | { key: "roomsSum"; total: number }
  /** A free-typed text that fails the one check (lib/moderation.ts) */
  | { key: "userText"; problem: TextProblem; max: number };

export type FieldErrors = Partial<Record<FieldKey, FieldError>>;

/** DOM id of a field. */
export const fieldId = (key: string) => `create-${key}`;

export interface ValidationContext {
  form: FormState;
  me?: User;
  minSpots: number;
  /** YYYY-MM-DD, local */
  today: string;
  editing?: Stay;
  /** The tap-to-insert starters of "Who I'm looking for" – a starter alone isn't a pitch yet */
  starters?: string[];
  /** "Host from your place": the saved place picked (form.placeId) – its rental period and free rooms bound the window */
  place?: Place;
}

/** "Who I'm looking for" without the starters it begins with – what the host wrote themselves. */
export function ownWords(text: string, starters: string[]): string {
  let rest = text.trim();
  for (const starter of starters) {
    const s = starter.trim();
    if (s && rest.startsWith(s)) rest = rest.slice(s.length).trim();
  }
  return rest;
}

/** The earliest start: tomorrow ("" while today is unknown). */
export const earliestStart = (today: string) => (today ? addDays(today, 1) : "");

/** Today as YYYY-MM-DD in the host's time zone. */
export function todayString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The host's exact dates. */
function datesErrors({ form, today, editing }: ValidationContext): FieldErrors {
  const errors: FieldErrors = {};
  // A House that already started can still be edited without moving its start.
  const startChanged = !editing || form.startDate !== editing.startDate;
  if (!form.startDate) errors.startDate = { key: "startDate" };
  // Houses start tomorrow at the earliest ("" = clock not read yet, before hydration).
  else if (startChanged && today && form.startDate <= today) errors.startDate = { key: "startPast" };
  if (!form.endDate) errors.endDate = { key: "endDate" };
  else if (form.startDate) {
    const nights = nightsBetween(form.startDate, form.endDate);
    // Before the start: the order; the same day (or fewer nights than the minimum): "A House needs at least one night together."
    if (nights < 0) errors.endDate = { key: "dateOrder" };
    else if (nights < STAY_POLICY.minNights) errors.endDate = { key: "minNights" };
    else if (nights > MAX_NIGHTS) errors.endDate = { key: "tooLong", max: MAX_NIGHTS };
  }
  return errors;
}

/** What blocks leaving a step, per field. Details never block – unless what's typed is wrong. */
export function stepErrors(step: StepKey, context: ValidationContext): FieldErrors {
  const { form, minSpots, today, editing, starters = [], place } = context;
  const errors: FieldErrors = {};
  switch (step) {
    case SOURCE_STEP:
      if (!form.source) errors.source = { key: "source" };
      break;
    case "vibe":
      // The new flow asks who the House is for (CLAUDE.md "Themes in drei Ebenen") – at least one.
      if (!editing) {
        if (form.people.length === 0) errors.vibe = { key: "people" };
        break;
      }
      // Editing: up to 3 themes (the new flow) – at least one; an own theme picked needs its words.
      if (!form.vibe && form.customVibe === null) errors.vibe = { key: "vibe" };
      else if (form.customVibe !== null && !form.customVibe.trim()) errors.vibe = { key: "vibe" };
      // An own theme through the one text check (lib/moderation.ts validateUserText).
      else if (form.customVibe !== null && textProblem(form.customVibe, "theme")) errors.vibe = userTextError(form.customVibe, "theme");
      // The new flow asks no lifestyle (CLAUDE.md "Open-a-House-Flow neu"); editing keeps it.
      if (editing && !form.lifestyle) errors.lifestyle = { key: "lifestyle" };
      break;
    case "houseType":
      if (form.houseType === "hosted" && !form.offerText.trim()) errors.offerText = { key: "offerText" };
      else if (form.houseType === "hosted" && textProblem(form.offerText, "offer")) errors.offerText = userTextError(form.offerText, "offer");
      // A Hosted House: its price per person (the host fee) in the new flow.
      if (!editing && form.houseType === "hosted" && !(Math.round(Number(form.hostFee)) > 0)) errors.hostFee = { key: "hostFee" };
      break;
    case "where":
    case "when": {
      // A new House asks "Where?" and "When?" one at a time; editing keeps them together.
      if (step !== "when" && !form.region.trim()) errors.region = { key: "region" };
      // Start a House: "Dates" – start and end; "Flexible" – a month (how long always has a step).
      // Start a House (CLAUDE.md "Start a House – eine Frage pro Bildschirm"): "Where?" asks only the place; the dates come after.
      if (step === "where" && !editing) break;
      if (form.datesMode === "exact") Object.assign(errors, datesErrors(context));
      else if (!form.month) errors.month = { key: "month" };
      // A window of the host's own place lies inside their rental period.
      const rental = rentSourceOf(form, place);
      const { start, end } = form.datesMode === "exact" ? { start: form.startDate, end: form.endDate } : monthBounds(form.month, today, form.monthEnd);
      if (rental?.rentFrom && rental.rentTo && start && end && !errors.month && !errors.startDate && !errors.endDate && !insideRental(rental, start, end)) {
        errors[form.datesMode === "exact" ? "startDate" : "month"] = { key: "outsideRental" };
      }
      break;
    }
    case "length":
    case "whichMonth": {
      // "How long?" / the dates, and "Which month?" (flexible only).
      if (step === "length" && form.datesMode === "exact") Object.assign(errors, datesErrors(context));
      if (step === "whichMonth" && !form.month) errors.month = { key: "month" };
      if (step === "length" && form.datesMode !== "exact") break;
      const rental = rentSourceOf(form, place);
      const { start, end } = form.datesMode === "exact" ? { start: form.startDate, end: form.endDate } : monthBounds(form.month, today, form.monthEnd);
      if (rental?.rentFrom && rental.rentTo && start && end && !errors.month && !errors.startDate && !errors.endDate && !insideRental(rental, start, end)) {
        errors[form.datesMode === "exact" ? "startDate" : "month"] = { key: "outsideRental" };
      }
      break;
    }
    // The creator steps (only with the theme Creator): at least one format, a size, an answer about filming.
    case "creatorFormats":
      if (!form.creator?.formats.length) errors.creator = { key: "creatorFormats" };
      break;
    case "creatorSize":
      if (!form.creator?.size) errors.creator = { key: "creatorSize" };
      break;
    case "creatorFilming":
      if (!form.filming) errors.creator = { key: "creatorFilming" };
      break;
    case "dateMode":
    case "houseVibe":
    case "priceRooms":
      // A choice with a default / optional numbers – always answered.
      break;
    case "place":
      // "The place" (CLAUDE.md "Open-a-House-Flow neu"): one of four ways, each with what it needs.
      if (!form.placeSource) errors.placeMode = { key: "placeMode" };
      else if (form.placeSource === "own" && !form.placeId) errors.placeMode = { key: "placeMode" };
      else if (form.placeSource === "simpulo" && !form.simpuloPlaceId) errors.placeMode = { key: "placeMode" };
      else if (form.placeSource === "link") {
        if (!isLink(form.listingUrl.trim())) errors.listingUrl = { key: "listingUrl" };
        if (!(Number(form.totalPrice) > 0)) errors.totalPrice = { key: "totalPrice" };
      } else if (form.placeSource === "crew") {
        const min = Number(form.budgetMin);
        const max = Number(form.budgetMax);
        if (!(min > 0) || !(max > 0)) errors.budget = { key: "budget" };
        else if (max < min) errors.budget = { key: "budgetOrder" };
      }
      break;
    case "placeSave":
      // A place to save: the rental period, the rent and the host's statement that they may host guests there.
      if (form.placeMode === "set" && form.savePlace && !form.placeId) {
        if (!form.rentFrom || !form.rentTo || form.rentTo <= form.rentFrom) errors.rentPeriod = { key: "rentPeriod" };
        if (!(Number(form.monthlyRent) > 0)) errors.monthlyRent = { key: "monthlyRent" };
        if (!form.allowedToHost) errors.allowedToHost = { key: "allowedToHost" };
      }
      break;
    case "kind":
      // "Bring a link" (CLAUDE.md "Unterkunfts-Links"): a link typed in must be one.
      if (!form.simpuloPlaceId && form.listingUrl.trim() && !normalizeListing(form.listingUrl)) errors.listingUrl = { key: "listingUrl" };
      // A type, or "Not sure yet" – a category alone isn't an answer yet.
      if (form.accommodationCategory !== "unsure" && !accommodationOf(form.accommodationType)) errors.accommodationType = { key: "accommodationType" };
      break;
    case "crew": {
      if (!(form.spotsTotal >= Math.max(SPOTS_MIN, minSpots))) errors.spotsTotal = { key: "spots", min: Math.max(SPOTS_MIN, minSpots) };
      // The host lives there and counts as one of the crew: at most the free rooms + the host.
      else if (form.placeId && place && form.spotsTotal > maxCrewOf(place)) errors.spotsTotal = { key: "spotsRooms", max: maxCrewOf(place) };
      // A new House: "I have a link" needs a link (CLAUDE.md "Start a House – vier Schritte"); hand-typed rents (Advanced) must add up.
      if (!editing) {
        const total = Math.round(Number(form.totalPrice));
        if (form.placeMode === "set" && !form.roomsSame && form.roomsManual && total > 0) {
          const typed = roomsInputOf(form).map((r) => Math.round(Number(r.manual)));
          if (typed.every((n) => n > 0) && typed.reduce((a, b) => a + b, 0) !== total) errors.totalPrice = { key: "roomsSum", total };
        }
        break;
      }
      Object.assign(errors, stepErrors("price", context));
      break;
    }
    case "placeChoice":
      // "I have a place" or "Crew decides" – always answered (Crew decides by default).
      break;
    case "placePick":
      // A Simpulo Place picked, or "Bring my own link" (its link is the next step).
      if (form.placeSource === "simpulo" && !form.simpuloPlaceId) errors.placeMode = { key: "placeMode" };
      break;
    case "placeLink":
      // The link pasted (http/https) – CLAUDE.md "Start a House – Place in Einzelschritten".
      if (form.placeSource === "link" && !form.listingUrl.trim()) errors.listingUrl = { key: "placeNeeded" };
      else if (form.placeSource === "link") {
        // Judged from the address alone (lib/data/placeSearchSources.ts): only http/https; a search page isn't a place yet.
        const check = checkPlaceLink(form.listingUrl);
        if (check.kind === "invalid") errors.listingUrl = { key: "listingUrl" };
        else if (check.kind === "search") errors.listingUrl = { key: "searchLink" };
      }
      break;
    case "finishTitle":
    case "finishPhoto":
    case "finishJoin":
    case "finishOffer":
    case "ready":
      // Finish (CLAUDE.md "Start a House – Finish in Einzelschritten"): "Offer something?" (a Hosted House) – the offer's name and its price per person.
      if (!editing && form.houseType === "hosted" && (step === "finishOffer" || step === "ready")) {
        if (!form.offerText.trim()) errors.offerText = { key: "offerText" };
        else if (textProblem(form.offerText, "offer")) errors.offerText = userTextError(form.offerText, "offer");
        if (!(Math.round(Number(form.hostFee)) > 0)) errors.hostFee = { key: "hostFee" };
        // "Link to your work" is optional – typed in, it must be a link (http/https).
        if (form.offerLink.trim() && !isLink(form.offerLink.trim())) errors.offerLink = { key: "listingUrl" };
      }
      // The title: the suggested one until it's changed – a typed one through the one text check.
      if (!editing && (step === "finishTitle" || step === "ready") && form.title.trim() && textProblem(form.title, "title")) errors.title = userTextError(form.title, "title");
      break;
    case "price": {
      // The optional host fee: at most the share itself.
      const hostFee = Math.round(Number(form.hostFee));
      const feeBase = hostFeeBase(form, editing);
      if (form.hostExperience === "program" && hostFee > 0 && feeBase !== undefined && hostFee > maxHostFee(feeBase)) errors.hostFee = { key: "hostFeeTooHigh", max: maxHostFee(feeBase) };
      // "I offer something" on (CLAUDE.md "Move-in-Blatt"): the offer needs its name.
      if (form.houseType === "hosted" && !form.offerText.trim()) errors.offerText = { key: "offerText" };
      if (editing?.accommodationStatus === "locked") break;
      if (form.placeMode === "set") {
        if (!(Number(form.totalPrice) > 0)) errors.totalPrice = { key: "totalPrice" };
        break;
      }
      if (form.budgetTbd) break;
      const min = Number(form.budgetMin);
      const max = Number(form.budgetMax);
      if (!(min > 0) || !(max > 0)) errors.budget = { key: "budget" };
      else if (max < min) errors.budget = { key: "budgetOrder" };
      break;
    }
    case "dates":
      if (form.datesMode === "exact") Object.assign(errors, datesErrors(context));
      else if (form.datesMode === "crew") {
        const earliest = earliestStart(today);
        const valid = (p: DateProposal) => p.start && p.end && nightsBetween(p.start, p.end) >= STAY_POLICY.minNights && (!earliest || p.start >= earliest);
        if (form.dateProposals.length === 0 || !form.dateProposals.every(valid)) errors.dateProposals = { key: "dateProposal" };
      }
      break;
    case "accommodation":
      if (form.accommodationMode === "crew" && (form.placeProposals.length === 0 || !form.placeProposals.every((p) => isLink(p.link.trim()) && Number(p.price) > 0))) errors.placeProposals = { key: "placeProposal" };
      break;
    case "cover": {
      if (editing) break;
      if (form.photos.length === 0) errors.photos = { key: "cover" };
      const length = form.title.trim().length;
      if (length < TITLE_MIN || length > TITLE_MAX_NEW) errors.title = { key: "titleLength", min: TITLE_MIN, max: TITLE_MAX_NEW };
      break;
    }
    case "title": {
      // Empty is fine: the House takes the first suggestion.
      const title = form.title.trim().length;
      const max = titleMaxFor(editing);
      if (title > 0 && (title < TITLE_MIN || title > max)) errors.title = { key: "titleLength", min: TITLE_MIN, max };
      break;
    }
    case "lookingFor":
      // Optional – but a starter alone isn't an answer yet.
      if (form.lookingForText.trim() && ownWords(form.lookingForText, starters).length < 3) errors.lookingForText = { key: "lookingForUnfinished" };
      break;
    case "host": {
      if (form.hostExperience !== "program") break;
      const fee = Math.round(Number(form.hostFee));
      const base = hostFeeBase(form, editing);
      if (!(fee > 0)) errors.hostFee = { key: "hostFee" };
      else if (base !== undefined && fee > maxHostFee(base)) errors.hostFee = { key: "hostFeeTooHigh", max: maxHostFee(base) };
      break;
    }
    case "crewGroup":
      if (form.crewGroupUrl.trim() && !isValidGroupUrl(form.crewGroupUrl)) errors.crewGroupUrl = { key: "crewGroupUrl" };
      break;
  }
  return errors;
}

/** Where a form with some answers starts: the first required step not done yet, or "Ready to open?". */
export function firstOpenStep(context: ValidationContext, steps: readonly StepKey[] = REQUIRED_STEPS): StepKey {
  return steps.find((key) => Object.keys(stepErrors(key, context)).length > 0) ?? "ready";
}

// ─── Draft ─────────────────────────────────────────────────────────────────────

/** A draft of a new House – several may wait (CLAUDE.md "Start a House – mehrere Drafts"); in this browser while it's a mock. */
export interface Draft {
  /** Its own id – "From scratch" always starts a new one */
  id: string;
  form: FormState;
  step: StepKey;
  /** When it last changed ("" for older drafts) */
  savedAt: string;
  /** Who started it; null: not logged in yet */
  ownerId: string | null;
}

/** All drafts, a list (later Firebase `drafts/{id}`, one per House being built). */
export const DRAFTS_KEY = "draftHouses";

/** The old themes stored beside the three layers (people first, then activities); an own theme isn't part of the new flow. */
export function withLayers<T extends Pick<FormState, "people" | "activities">>(form: T): T & Pick<FormState, "vibe" | "moreVibes" | "customVibe" | "ownThemeFirst"> {
  const people = form.people.filter(isPeople).slice(0, PEOPLE_MAX);
  const activities = form.activities.filter(isActivity).slice(0, ACTIVITIES_MAX);
  const legacy = legacyVibesOf(people, activities);
  return { ...form, people, activities, vibe: legacy[0] ?? "", moreVibes: legacy.slice(1), customVibe: null, ownThemeFirst: false };
}

/** Only the keys this form knows, with their defaults – older drafts and templates may carry others or miss some. */
function cleanForm(input: object): FormState {
  // Older drafts: "month" is now "flexible"; how long came as a word + days – now a step.
  const old = input as { datesMode?: unknown; durationStep?: unknown; durationDays?: unknown; customVibe?: unknown; ownThemeFirst?: unknown; people?: unknown; activities?: unknown; vibe?: unknown; moreVibes?: unknown };
  // Older drafts: their themes into the three layers (CLAUDE.md "Themes in drei Ebenen").
  // Stored layers into today's categories (CLAUDE.md "Find my people – 8 Kategorien": travelers → adventurers, surf/fitness → active …).
  const layers = Array.isArray(old.people) || Array.isArray(old.activities)
    ? normalizeLayers((Array.isArray(old.people) ? old.people : []) as string[], (Array.isArray(old.activities) ? old.activities : []) as string[])
    : normalizeLayers(...((l) => [l.people, l.activities] as const)(migrateThemes([typeof old.vibe === "string" ? old.vibe : null, ...(Array.isArray(old.moreVibes) ? old.moreVibes : [])])));
  const raw: object = {
    ...input,
    ...(layers && { people: layers.people, activities: layers.activities }),
    ...(old.datesMode === "month" && { datesMode: "flexible" }),
    // The old "instant" is "open" (CLAUDE.md "Beitritts-Modus pro House").
    ...((input as { joinMode?: unknown }).joinMode === "instant" && { joinMode: "open" }),
    // Before several themes an own theme was always the main one.
    ...(typeof old.ownThemeFirst !== "boolean" && typeof old.customVibe === "string" && { ownThemeFirst: true }),
    ...(typeof old.durationStep !== "number" && typeof old.durationDays === "number" && old.durationDays > 0 && { durationStep: nearestDurationStep(old.durationDays) }),
  };
  const fits = (key: string, value: unknown) =>
    key === "customVibe" ? value === null || typeof value === "string" : typeof value === typeof initialForm[key as keyof FormState];
  const known = Object.entries(raw).filter(([key, value]) => key in initialForm && fits(key, value));
  return { ...initialForm, ...Object.fromEntries(known) };
}

/** Anything typed or picked yet – an untouched form isn't worth offering as a draft. */
export function hasContent(form: FormState): boolean {
  return (Object.keys(initialForm) as Array<keyof FormState>).some((key) => JSON.stringify(form[key]) !== JSON.stringify(initialForm[key]));
}

/** A new draft's id, unique (only called from event handlers and after the mount): crypto.randomUUID where there is one (a secure
 *  context – CLAUDE.md "Im lokalen Netzwerk testen"), else time + randomness. */
export function newDraftId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return `d-${crypto.randomUUID()}`;
  } catch {
    // not in a secure context
  }
  return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Set once the one draft of older builds has moved into the list – it never moves twice. */
const DRAFTS_MIGRATED_KEY = "simpulo:drafts-migrated";

/**
 * A draft's picture made right (CLAUDE.md "Start a House – Schritt 0"): its own photo (uploaded) or a place's stays; a library picture
 * picked by hand stays only while it belongs to the draft's place – anything else (an older build's neutral rooftop, another place's picture)
 * goes, and the card takes the place's own again.
 */
function fitPhoto(form: FormState): FormState {
  const first = form.photos[0];
  if (!first || form.simpuloPlaceId || form.placeId) return form;
  // Not a library picture (an upload: data:/https:) – the host's own.
  if (!first.startsWith("/")) return form;
  const place = form.city.trim() || form.region.trim();
  if (form.photoPicked && (form.coverImage?.src === first || [...houseImagesFor(place, Infinity), ...MOOD_HOUSE_IMAGES].some((i) => i.src === first))) return form;
  return { ...form, photos: [], photoPicked: false };
}

/** One stored draft made safe (older forms, local preview links gone); null when empty or malformed. */
function cleanDraft(value: unknown, fallbackId: string): Draft | null {
  if (!value || typeof value !== "object") return null;
  const draft = value as { id?: unknown; form?: object; step?: unknown; savedAt?: unknown; ownerId?: unknown };
  const stored = cleanForm(draft.form ?? {});
  // A local preview link doesn't outlive the page.
  const form = { ...stored, photos: stored.photos.filter((photo) => !photo.startsWith("blob:")) };
  if (!hasContent(form)) return null;
  const step = STEPS.find((key) => key === draft.step) ?? "vibe";
  return { id: typeof draft.id === "string" && draft.id ? draft.id : fallbackId, form: fitPhoto(form), step, savedAt: typeof draft.savedAt === "string" ? draft.savedAt : "", ownerId: typeof draft.ownerId === "string" ? draft.ownerId : null };
}

/** A draft's content for merging: the owner and the answers – without what the flow fills in by itself. */
function contentKeyOf(d: Draft): string {
  const f = d.form;
  return JSON.stringify({
    owner: d.ownerId ?? "",
    form: {
      ...f,
      title: f.titleEdited ? f.title : "",
      photos: f.photoPicked || f.simpuloPlaceId || f.placeId ? f.photos : [],
      totalPrice: f.autoTotal && f.totalPrice === f.autoTotal ? "" : f.totalPrice,
      autoTotal: "",
    },
  });
}

/** One draft per place and owner (CLAUDE.md "Start a House – Einstieg-Fixes"): whatever else it says, the same place is the same draft. */
export function placeKeyOf(d: Pick<Draft, "form" | "ownerId">): string | null {
  const place = (d.form.city || d.form.region).split(",")[0].trim().toLowerCase();
  return place ? `${d.ownerId ?? ""}|${place}` : null;
}

/** The owner's draft already open with that place – replaced by the newer one instead of making a second. */
export function findPlaceDraft(form: FormState, ownerId: string | null): Draft | null {
  const key = placeKeyOf({ form, ownerId });
  return key ? (readDrafts().find((d) => placeKeyOf(d) === key) ?? null) : null;
}

/** Untouched for DRAFT_POLICY.keepDays: gone (read in the browser only, after the mount). */
const stale = (draft: Draft) => {
  const savedAt = Date.parse(draft.savedAt);
  return Number.isFinite(savedAt) && Date.now() - savedAt > DRAFT_POLICY.keepDays * 86_400_000;
};

function storeDrafts(drafts: Draft[]) {
  try {
    if (drafts.length) localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    else localStorage.removeItem(DRAFTS_KEY);
  } catch {
    // storage full or blocked – the drafts just won't survive a refresh
  }
}

/**
 * Every draft, the last edited first. The one draft of older builds ("draftHouse") moves into the list exactly once (a flag); ids are unique
 * (an older "d-legacy-…" gets a new one); duplicates – the same id, or the same content – are merged (the newest kept); stale ones go.
 */
export function readDrafts(): Draft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    const list: unknown[] = raw ? (JSON.parse(raw) as unknown[]) : [];
    const legacy = localStorage.getItem(DRAFT_KEY);
    let changed = false;
    if (legacy) {
      if (!localStorage.getItem(DRAFTS_MIGRATED_KEY)) list.push(JSON.parse(legacy));
      localStorage.removeItem(DRAFT_KEY);
      changed = true;
    }
    if (!localStorage.getItem(DRAFTS_MIGRATED_KEY)) localStorage.setItem(DRAFTS_MIGRATED_KEY, "1");
    const all = (Array.isArray(list) ? list : []).map((d) => cleanDraft(d, "")).filter((d): d is Draft => d !== null);
    const byKey = new Map<string, Draft>();
    const perOwner = new Map<string, number>();
    const ids = new Set<string>();
    for (const d of all.toSorted((a, b) => b.savedAt.localeCompare(a.savedAt))) {
      if (stale(d)) {
        changed = true;
        continue;
      }
      // The same content twice (an older build's repeated migration, the same link opened twice): one of them – what a draft makes by
      // itself (the auto title, the place's picture, the price from a rent) doesn't count as different content.
      // Place-only drafts with the same place count as one too (the newest stays).
      // One draft per place too (the newest kept) – the old "House in Bangkok" ×2 – and at most MAX_DRAFTS per owner (the newest).
      const content = placeKeyOf(d) ?? contentKeyOf(d);
      const owner = d.ownerId ?? "";
      if (byKey.has(content) || (perOwner.get(owner) ?? 0) >= MAX_DRAFTS) {
        changed = true;
        continue;
      }
      perOwner.set(owner, (perOwner.get(owner) ?? 0) + 1);
      // No id, an old "d-legacy-…" one or an id seen already: a new, unique one.
      let { id } = d;
      if (!id || id.startsWith("d-legacy-") || ids.has(id)) {
        id = newDraftId();
        changed = true;
      }
      ids.add(id);
      byKey.set(content, { ...d, id });
    }
    const kept = [...byKey.values()];
    // Anything made right on reading (a picture too) is stored back once.
    if (changed || JSON.stringify(kept) !== raw) storeDrafts(kept);
    return kept;
  } catch {
    return [];
  }
}

/** The last edited draft (step 0's "Continue" card, the top bar's toast, Needs you). */
export function readDraft(): Draft | null {
  return readDrafts()[0] ?? null;
}

/** One draft by its id. */
export function draftById(id: string): Draft | null {
  return readDrafts().find((d) => d.id === id) ?? null;
}

/** Saves a draft (a new one, or over the one with its id). */
/** Saves a draft. At most MAX_DRAFTS (1) per owner (CLAUDE.md "Start a House – Einstiegsseite wie Explore"): a new one replaces the owner's
 *  older one – step 0 asks first ("Continue your draft?"). */
export function writeDraft(draft: Draft): boolean {
  const all = readDrafts();
  const others = all.filter((d) => d.id !== draft.id);
  const mine = others.filter((d) => !d.ownerId || d.ownerId === draft.ownerId);
  const keep = new Set(mine.slice(0, Math.max(0, MAX_DRAFTS - 1)).map((d) => d.id));
  storeDrafts([draft, ...others.filter((d) => !mine.includes(d) || keep.has(d.id))]);
  return true;
}

/** Deletes one draft (opened, started over, deleted in Manage). */
export function clearDraft(id: string) {
  storeDrafts(readDrafts().filter((d) => d.id !== id));
}

/** The steps still open from a draft's step to the review (start not counted, the review counted as the last one). */
export function stepsLeftOf(draft: Draft, flow: readonly string[]): number {
  const steps = flow.filter((k) => k !== "start");
  const at = steps.indexOf(draft.step);
  return at < 0 ? steps.length : steps.length - at;
}

// ─── Templates ("Save as template") ────────────────────────────────────────────

export interface HouseTemplate {
  id: string;
  savedAt: string;
  /** Everything but the dates and the invites */
  form: FormState;
}

const withoutDates = (form: FormState): FormState => ({ ...form, totalPrice: form.autoTotal && form.totalPrice === form.autoTotal ? "" : form.totalPrice, autoTotal: "", savePlace: false, allowedToHost: false, month: "", datesMode: "flexible", startDate: "", endDate: "", dateProposals: [], datesDeadline: "", photos: [], inviteIds: [], inviteLink: false, againFrom: "" });

export function readTemplates(): HouseTemplate[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(TEMPLATES_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((t: Partial<HouseTemplate>) => (t && typeof t.id === "string" && t.form ? [{ id: t.id, savedAt: String(t.savedAt ?? ""), form: withoutDates(cleanForm(t.form)) }] : []));
  } catch {
    return [];
  }
}

function writeTemplates(templates: HouseTemplate[]) {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // not kept – the House itself is published either way
  }
}

/** Newest first; a template with the same title is replaced. At most 6 are kept. */
export function saveTemplate(form: FormState, now: Date): HouseTemplate[] {
  const template: HouseTemplate = { id: `tpl-${now.getTime()}`, savedAt: now.toISOString(), form: withoutDates(form) };
  const title = form.title.trim().toLowerCase();
  const next = [template, ...readTemplates().filter((t) => t.form.title.trim().toLowerCase() !== title)].slice(0, 6);
  writeTemplates(next);
  return next;
}

export function removeTemplate(id: string): HouseTemplate[] {
  const next = readTemplates().filter((t) => t.id !== id);
  writeTemplates(next);
  return next;
}

// ─── Prefill links ("Open one", "Open your own House", "Host your own next trip") ──────────────────

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** /create with a place, dates and a category filled in – the flow picks them up (see prefillOf). */
export function createHref({ region, city, from, to, vibe }: { region?: string; city?: string; from?: string; to?: string; vibe?: Vibe | null }): string {
  const params = new URLSearchParams();
  if (region?.trim()) params.set("region", region.trim());
  if (city?.trim()) params.set("city", city.trim());
  if (from && ISO_DATE.test(from)) params.set("from", from);
  if (to && ISO_DATE.test(to)) params.set("to", to);
  if (vibe) params.set("vibe", vibe);
  const query = params.toString();
  return query ? `/create?${query}` : "/create";
}

/** "Open again": /create?again=<the completed House> – every field but the dates, its crew invited on publish. */
export function againHref(stayId: string, withIds?: readonly string[]): string {
  const base = `/create?${AGAIN_PARAM}=${encodeURIComponent(stayId)}`;
  return withIds?.length ? `${base}&${WITH_PARAM}=${withIds.map(encodeURIComponent).join(",")}` : base;
}

export const AGAIN_PARAM = "again";
/** "Run it again" (CLAUDE.md "Houses als Serien"): ?again=<id>&season=1 – the next season of the House's series. */
export const SEASON_PARAM = "season";

/** "Run it again" → /create?again=<House>&season=1 */
export function runAgainHref(stayId: string): string {
  return `${againHref(stayId)}&${SEASON_PARAM}=1`;
}
/** "Open the next one together" (the arc's Do it again): only these of the old crew are picked in "Fill your House" – the ones you chose each other with. */
export const WITH_PARAM = "with";

/** "Invite to a House" without an open House: /create?invite=<user> – that person is invited on publish. */
export function inviteHref(userId: string): string {
  return `/create?${INVITE_PARAM}=${encodeURIComponent(userId)}`;
}

/** "2027-03" → its first and last day. */
export function monthRange(month: string): { from: string; to: string } {
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** Open a House with what a search asked for (see prefillOf). A world region says too little to fill in the place. */
export function createHrefOf({ place, month, category }: { place: SearchPlace | null; month: string | null; category?: Vibe | null }): string {
  const params = new URLSearchParams();
  if (place && placeKindOf(place.id) !== "world") params.set("place", place.id);
  if (month) params.set("month", month);
  if (category) params.set("category", category);
  const query = params.toString();
  return query ? `/create?${query}` : "/create";
}

/** A place from the search, as the form's region and city ("Lisbon" + "Portugal"; a region or country has no city yet). */
export function formPlaceOf(place: SearchPlace): Pick<FormState, "region" | "city"> {
  const name = place.name.split(",")[0].trim();
  const kind = placeKindOf(place.id);
  if (kind === "city") return { region: place.country, city: name };
  return { region: kind === "country" ? place.country : `${name}, ${place.country}`, city: "" };
}

export const INVITE_PARAM = "invite";

/** "Open a window" (Your houses › Your places): /create?window=<place id> – Open a House filled in from that place (placeForm). */
export const WINDOW_PARAM = "window";
export function windowHref(placeId: string): string {
  return `/create?${WINDOW_PARAM}=${encodeURIComponent(placeId)}`;
}

/**
 * What a /create link fills in: ?place=<id>&month=YYYY-MM&category=<vibe> (from a search) or ?region=…&city=…&from=…&to=…&vibe=… (the same
 * trip again). A start before the earliest allowed one moves to it; an end that's no longer after the start is dropped. null when the
 * link carries nothing.
 */
export function prefillOf(search: string, today: string, places: readonly Place[] = [], stays: readonly Stay[] = []): Partial<FormState> | null {
  const params = new URLSearchParams(search);
  // "Open a House here" on a Simpulo Place's page: the place comes picked – its rooms, prices, town (CLAUDE.md "Places für Nutzer").
  const simpulo = publicPlaces(places).find((p) => p.id === params.get(SIMPULO_PLACE_PARAM));
  if (simpulo) {
    const picked = simpuloPick(simpulo, { photos: [] });
    const month = params.get("month") ?? "";
    return { ...picked, ...(/^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month >= today.slice(0, 7) && { month }), totalPrice: String(simpulo.monthlyRent) };
  }
  const place = placeById(params.get("place"));
  const named = place && placeKindOf(place.id) !== "world" ? formPlaceOf(place) : null;
  const region = named?.region ?? params.get("region")?.trim().slice(0, 80) ?? "";
  const city = named?.city ?? params.get("city")?.trim().slice(0, 80) ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const earliest = earliestStart(today);
  const start = ISO_DATE.test(from) ? (earliest && from < earliest ? earliest : from) : "";
  const end = ISO_DATE.test(to) && start && to > start ? to : "";
  const linkedMonth = params.get("month") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(linkedMonth) && linkedMonth >= today.slice(0, 7) ? linkedMonth : start.slice(0, 7);
  // Find my people's "Start it together" (CLAUDE.md "Find my people – Ablauf und Ergebnis"): up to three themes, how long, the House vibe.
  const themes = (params.get("themes") ?? "").split(",").flatMap((k) => VIBES.find((v) => v.key === k)?.key ?? []).slice(0, 3);
  const vibe = VIBES.find((v) => v.key === (params.get("category") ?? params.get("vibe")))?.key ?? themes[0];
  // The three layers (CLAUDE.md "Themes in drei Ebenen"): ?people=&acts= (Find my people), else from an old theme in the link.
  const linked = normalizeLayers((params.get("people") ?? "").split(",").filter(Boolean), (params.get("acts") ?? "").split(",").filter(Boolean));
  const old = vibe ? migrateThemes([vibe, ...themes]) : null;
  const layers = linked.people.length || linked.activities.length ? linked : old ? normalizeLayers(old.people, old.activities) : null;
  const durIndex = DURATION_STEPS.findIndex((d) => d.key === params.get("dur"));
  const hvParam = params.get("hv");
  const houseVibe = hvParam === "own" || hvParam === "balanced" || hvParam === "together" ? hvParam : undefined;
  const mixParam = params.get("mix");
  const crewMix = mixParam === "focus" || mixParam === "mix" ? mixParam : undefined;
  // A copy of a House (CLAUDE.md "Einstiege in Open a House"): its lifestyle and price range per person (found together, in its currency).
  const lifeParam = params.get("life");
  const lifestyle = (LIFESTYLES as readonly string[]).includes(lifeParam ?? "") ? (lifeParam as Lifestyle) : undefined;
  const min = Math.round(Number(params.get("min")));
  const max = Math.round(Number(params.get("max")));
  const budget = min > 0 && max >= min ? { min, max } : null;
  const currencyParam = params.get("cur") ?? "";
  // "Add a place" (Your houses › Your places, CLAUDE.md "Your houses – Nächster Schritt"): Open a House with "I have a place" and "I live
  // here – save it to Your places" ticked.
  const own = params.get("own") === "1";
  // "Edit details" from a Suggested House (CLAUDE.md "Suggested → Start this House"): its title, photos, text and crew size come along
  // (the proposals are a static file – lib/data/suggestedHouses.ts); the place, dates, vibe and budget come as their own parameters.
  const templateParam = params.get("template");
  const template = templateParam ? (SUGGESTED_HOUSES.find((t) => t.id === templateParam) ?? stays.find((t) => t.id === templateParam && t.isExample)) : undefined;
  const spotsParam = Math.round(Number(params.get("spots")));
  const fromTemplate: Partial<FormState> = template ? templateForm(template, today, spotsParam) : {};
  if (!region && !city && !month && !vibe && !layers && !lifestyle && !budget && !own && !template && durIndex < 0 && !houseVibe && !crewMix) return null;
  return {
    ...fromTemplate,
    ...(region && { region }),
    ...(city && { city }),
    ...(month && { month }),
    ...(start && end && { datesMode: "exact" as const, startDate: start, endDate: end }),
    ...(layers && withLayers({ people: layers.people, activities: layers.activities })),
    ...(durIndex >= 0 && { datesMode: "flexible" as const, durationStep: durIndex, durationDays: DURATION_STEPS[durIndex].days }),
    ...(houseVibe && { houseVibe }),
    ...(crewMix && { crewMix }),
    ...(lifestyle && { lifestyle }),
    ...(own && { placeMode: "set" as const, savePlace: true }),
    ...(budget && { placeMode: "together" as const, budgetMin: String(budget.min), budgetMax: String(budget.max), budgetTbd: false, ...(/^[A-Z]{3}$/.test(currencyParam) && { currency: currencyParam as Currency }) }),
  };
}

/**
 * Everything a Suggested House brings (CLAUDE.md "Suggested Houses haben keine eigene Seite"): an idea without a place – title, picture,
 * description, tags, vibe, lifestyle, city, dates (a past one moves on month by month, datesFromTemplate), spots and the budget range per person
 * ("est."); the place is picked after publishing, alone or with the crew.
 */
/**
 * The House's cover (CLAUDE.md "Start a House – eigenes Cover statt Stock"): the host's own uploaded photo, or – started from an idea – the
 * idea's picture, as long as it's the first photo. Without one a draft saves, but the House doesn't open.
 */
export function hasCoverPhoto(form: Pick<FormState, "photos" | "coverImage" | "templateId" | "seriesId" | "formatFrom">): boolean {
  const cover = form.coverImage;
  if (cover?.src && form.photos[0] === cover.src && (cover.source === "upload" || form.templateId || form.formatFrom)) return true;
  // "Run it again": the series keeps its cover (the earlier season's first photo).
  return Boolean(form.seriesId && form.photos[0]);
}

export function templateForm(template: Stay, today: string, spots = 0): Partial<FormState> {
  const named = placeByName(template.location?.city ?? template.city ?? "");
  const where = named && placeKindOf(named.id) !== "world" ? formPlaceOf(named) : { region: template.region ?? "", city: template.city ?? "" };
  const { start, end } = datesFromTemplate(template, today);
  const nights = nightsBetween(start, end);
  const budget = template.budgetPerPerson;
  return {
    templateId: template.id,
    title: template.title,
    ...(template.photos?.length && { photos: template.photos.slice(0, 8) }),
    // The idea's picture is the cover, chosen and publishable; the host's own photo replaces it (CLAUDE.md "Start a House – eigenes Cover").
    ...((): Partial<FormState> => {
      const src = template.coverImage?.src ?? template.photos?.[0];
      return src ? { photos: [src, ...(template.photos ?? []).filter((p) => p !== src)].slice(0, 8), photoPicked: true, coverImage: template.coverImage ?? { src } } : {};
    })(),
    whyText: template.whyText || template.description || "",
    tags: (template.tags ?? []).slice(0, 3),
    // The three layers (CLAUDE.md "Themes in drei Ebenen"); the old theme follows from them.
    ...(() => {
      const t = taxonomyOf({ vibe: template.vibe, moreVibes: template.moreVibes });
      return withLayers({ people: t.people, activities: t.activities });
    })(),
    ...(template.lifestyle && { lifestyle: template.lifestyle }),
    // A creator template (e.g. "IRL Stream House · Bangkok"): its formats, size and filming come along.
    ...(template.creator && { creator: { formats: [...template.creator.formats], size: template.creator.size } }),
    ...(template.filming && { filming: template.filming }),
    region: where.region,
    city: where.city,
    // A template opens flexible (CLAUDE.md "Start a House – Schritt 1"): its month and the step nearest to its length.
    datesMode: "flexible",
    startDate: start,
    endDate: end,
    month: start.slice(0, 7),
    durationStep: nearestDurationStep(nights),
    durationDays: DURATION_STEPS[nearestDurationStep(nights)].days,
    spotsTotal: spots >= 2 && spots <= 30 ? spots : template.spotsTotal,
    houseType: "crew",
    placeSource: "crew",
    placeMode: "together",
    accommodationCategory: "unsure",
    ...(budget && budget.min > 0 && { budgetMin: String(Math.round(budget.min)), budgetMax: String(Math.round(Math.max(budget.min, budget.max))), budgetTbd: false }),
    ...(template.currency && { currency: template.currency }),
  };
}

/**
 * "Love this vibe? Open the next one." (a full House page): Open a House with its place, lifestyle, theme and price range per person – not
 * its dates, title or photos.
 */
export function copyHref(stay: Stay): string {
  const params = new URLSearchParams();
  if (stay.region) params.set("region", stay.region);
  if (stay.city) params.set("city", stay.city);
  params.set("vibe", stay.vibe);
  params.set("life", lifestyleOf(stay));
  const budget = stay.budgetPerPerson ?? (stay.pricePerPerson ? { min: stay.pricePerPerson, max: stay.pricePerPerson } : undefined);
  if (budget && budget.min > 0) {
    params.set("min", String(Math.round(budget.min)));
    params.set("max", String(Math.round(Math.max(budget.min, budget.max))));
    params.set("cur", stay.currency);
  }
  return `/create?${params.toString()}`;
}

/** The steps a start answered: done with these values and not done on an empty form – the flow skips them (and doesn't count them). */
export function answeredSteps(context: ValidationContext, empty: ValidationContext, steps: readonly StepKey[]): StepKey[] {
  const done = (c: ValidationContext, key: StepKey) => Object.keys(stepErrors(key, c)).length === 0;
  return steps.filter((key) => done(context, key) && !done(empty, key));
}

/**
 * Picking months in a row: a first click picks one; a click right after the end or before the start extends the run; a click on an end of
 * a longer run takes that end off; on the only month picked, clears it; anywhere else starts over there. Always one run of months.
 */
export function nextMonthRun(clicked: string, start: string, end: string, months: readonly string[]): { month: string; monthEnd: string } {
  const last = end || start;
  if (!start) return { month: clicked, monthEnd: "" };
  const i = months.indexOf(clicked);
  const s = months.indexOf(start);
  const e = months.indexOf(last);
  if (clicked === start && clicked === last) return { month: "", monthEnd: "" };
  if (i === e + 1) return { month: start, monthEnd: clicked };
  if (i === s - 1) return { month: clicked, monthEnd: last };
  if (clicked === last && e > s) return { month: start, monthEnd: e - 1 > s ? months[e - 1] : "" };
  if (clicked === start && e > s) return { month: months[s + 1], monthEnd: e > s + 1 ? last : "" };
  return { month: clicked, monthEnd: "" };
}

/** "Where will you live?" picked: the crew size starts at the category's typical lower end (changeable on "Crew and price"). */
export function kindPick(categoryId: string, typeId: string): Partial<FormState> {
  const category = ACCOMMODATION_CATEGORIES.find((c) => c.id === categoryId);
  return { accommodationCategory: categoryId, accommodationType: typeId, ...(category ? { spotsTotal: Math.max(SPOTS_MIN, category.crew.min) } : {}) };
}

/**
 * Entering "Crew and price" with a kind of place and no budget yet: the budget per person from its price level (PRICE_BUDGET_EUR, in the
 * House currency, rounded) – only while the crew picks the place together; changeable.
 */
export function kindBudget(form: FormState, currency: Currency): Partial<FormState> {
  const category = ACCOMMODATION_CATEGORIES.find((c) => c.id === form.accommodationCategory);
  if (!category || form.placeMode !== "together" || form.budgetMin || form.budgetMax || form.budgetTbd) return {};
  const [min, max] = PRICE_BUDGET_EUR[category.price].map((eur) => {
    const step = budgetScaleOf(currency).step;
    return Math.max(step, Math.round(convert(eur, "EUR", currency) / step) * step);
  });
  return { budgetMin: String(min), budgetMax: String(max) };
}

/** The photos' sources as saved on the House: only for the photos kept, only area photos need saying (own is the default). */
export function photoInfoOf(form: Pick<FormState, "photos" | "photoSources">): Record<string, PhotoInfo> | undefined {
  const out = Object.fromEntries(form.photos.flatMap((src) => (form.photoSources[src] && form.photoSources[src].source !== "own" ? [[src, form.photoSources[src]]] : [])));
  return Object.keys(out).length ? out : undefined;
}

/** Cover & title's default: "Your photos" when the host has the place (and lives there), else "Area photos". */
export const defaultCoverMode = (form: Pick<FormState, "placeMode" | "savePlace" | "placeId">): "own" | "area" => (form.placeMode === "set" && (form.savePlace || Boolean(form.placeId)) ? "own" : "area");

/** The House's room plan from the form: the tiers fitted to the crew size; none when every room is Standard (keeps a room's name and features). */
export function roomPlanOf(form: Pick<FormState, "roomTiers" | "spotsTotal">, editing?: Pick<Stay, "roomPlan">): RoomPlanEntry[] | undefined {
  if (form.roomTiers.length === 0) return undefined;
  const plan = fitPlan(form.roomTiers.map((tier, i) => ({ ...editing?.roomPlan?.[i], tier })), form.spotsTotal);
  return plan.every((r) => r.tier === "standard" && !r.name && !r.features?.length) ? undefined : plan;
}

/**
 * The House's optional extras from the form (CLAUDE.md "Move-in-Konfigurator"): the offer first when it's an optional extra (its price = the
 * host fee), then the extra rows with a name and a price – at most MAX_EXTRAS. None: undefined (a lone optional offer is read from `offer`).
 */
export function extrasOf(form: FormState): StayExtra[] | undefined {
  if (form.houseType !== "hosted") return undefined;
  const rows = form.offerExtras.filter((x) => x.text.trim() && Number(x.price) > 0);
  if (rows.length === 0) return undefined;
  const main: StayExtra[] = !form.offerIncluded && form.offerText.trim() && Number(form.hostFee) > 0 ? [{ id: "offer", text: form.offerText.trim(), price: Number(form.hostFee), ...(form.offerEmoji && { emoji: form.offerEmoji }), ...(form.offerDetails.trim() && { details: form.offerDetails.trim() }) }] : [];
  return [...main, ...rows.map((x, i) => ({ id: `x${i + 1}`, text: x.text.trim(), price: Number(x.price), ...(x.emoji && { emoji: x.emoji }) }))].slice(0, MAX_EXTRAS);
}

// Simpulo Places in Open a House (CLAUDE.md "Places für Nutzer").
/** The House's period as the form has it so far (exact dates, else the months' bounds). */
export function periodOf(form: Pick<FormState, "datesMode" | "startDate" | "endDate" | "month" | "monthEnd">, today: string): { start: string; end: string } {
  return form.datesMode === "exact" && form.startDate && form.endDate ? { start: form.startDate, end: form.endDate } : monthBounds(form.month, today, form.monthEnd);
}

/** A Simpulo Place's rooms on the House's plan: each entry takes the room's name and first photo (in the place's order). */
export function placeRoomPlan(plan: RoomPlanEntry[] | undefined, place: Place | undefined): RoomPlanEntry[] | undefined {
  if (!place?.listing?.rooms?.length) return plan;
  const rooms = roomsOf(place);
  const tiers = tiersOf(place);
  return rooms.map((r, i) => ({ ...plan?.[i], tier: plan?.[i]?.tier ?? tiers[i] ?? "standard", name: r.name, ...(r.photos?.[0] && { photo: r.photos[0] }) }));
}

/** What a pick sets on the form: the place, its currency, kind, photos, crew (its rooms) and room tiers. */
export function simpuloPick(place: Place, form: Pick<FormState, "photos">): Partial<FormState> {
  const type = accommodationOf(place.accommodationType);
  const l = place.listing;
  return {
    simpuloPlaceId: place.id,
    placeSource: "simpulo",
    placeMode: "set",
    // Crew & rooms comes prefilled: the tiers from the rooms' prices (CLAUDE.md "Open-a-House-Flow neu").
    roomsSame: new Set(roomsOf(place).map((r) => r.pricePerMonth)).size <= 1,
    roomSplit: tiersFromPrices(roomsOf(place).map((r) => r.pricePerMonth)).map((tier, i) => ({ tier, ownBath: Boolean(roomsOf(place)[i]?.ensuite), manual: "" })),
    placeLink: "",
    currency: place.currency,
    accommodationType: type?.type.id ?? place.accommodationType,
    accommodationCategory: type?.category.id ?? "",
    photos: form.photos.length > 0 ? form.photos : place.photos.slice(0, 8),
    spotsTotal: roomsOf(place).length,
    roomTiers: tiersOf(place),
    ...(l && { city: l.location.city, region: l.location.region ?? l.location.country }),
  };
}

/** The rent for the period, from the place's rooms (the sum of the rooms a month, pro rata – lib/price.ts). "" before a period. */
export function simpuloRent(place: Place, form: Pick<FormState, "datesMode" | "startDate" | "endDate" | "month" | "monthEnd">, today: string): string {
  const { start, end } = periodOf(form, today);
  return start && end ? String(Math.round(windowRent(place, start, end))) : String(place.monthlyRent);
}


/** The place as one shape (CLAUDE.md "Start a House – Schritt 3"): a Simpulo Place, an outside link, or none yet (the crew decides). */
export function placeChoiceOf(form: Pick<FormState, "placeSource" | "simpuloPlaceId" | "listingUrl" | "linkRooms" | "linkBaths">): PlaceChoice {
  const rooms = { ...(Number(form.linkRooms) > 0 && { bedrooms: Math.round(Number(form.linkRooms)) }), ...(Number(form.linkBaths) > 0 && { bathrooms: Math.round(Number(form.linkBaths)) }) };
  if (form.placeSource === "simpulo" && form.simpuloPlaceId) return { type: "simpulo", placeId: form.simpuloPlaceId, ...rooms };
  const url = form.listingUrl.trim();
  if (form.placeSource === "link" && isLink(url)) return { type: "external", url, sourceId: sourceIdOfUrl(url), ...rooms };
  return { type: "none" };
}

/** The field error of a free-typed text (the one check, lib/moderation.ts). */
function userTextError(text: string, kind: UserTextKind): FieldError {
  const result = validateUserText(text, kind);
  return { key: "userText", problem: result.ok ? "characters" : result.problem, max: TEXT_LIMITS[kind] };
}

/** The bedrooms a House needs (CLAUDE.md "Start a House – vorgefilterte Unterkunfts-Links"): as set, never more than the people – unset one each. */
export function bedroomsNeededOf(form: Pick<FormState, "spotsTotal"> & { bedroomsNeeded?: number }): number {
  const people = Math.max(1, form.spotsTotal);
  return form.bedroomsNeeded && form.bedroomsNeeded > 0 ? Math.min(form.bedroomsNeeded, people) : people;
}
