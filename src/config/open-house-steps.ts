// Open a House – one step, one question, no scrolling (CLAUDE.md "Open a House: ein Schritt, eine Frage"). The steps of a NEW House in order,
// in three parts; each with the key under create.questions for its title, whether it must be answered, and the component that renders it
// (create/HouseSteps.tsx). Editing a House keeps its own list (create/model.ts EDIT_REQUIRED_STEPS + the details).
// Everything else (About the space, description, photos of the place, languages, who, crew age, house rules) comes after opening, in Manage.

/** The four chapters of the progress bar (CLAUDE.md "Start a House – eine Frage pro Bildschirm"); "idea" is step 0 (no segment). */
export const OPEN_HOUSE_PARTS = ["idea", "where", "about", "crew", "review"] as const;
export type OpenHousePart = (typeof OPEN_HOUSE_PARTS)[number];
/** The chapters the bar shows, in order. */
export const BAR_PARTS = ["where", "about", "crew", "review"] as const;

export interface OpenHouseStep {
  id: "start" | "where" | "dateMode" | "length" | "whichMonth" | "vibe" | "activities" | "creatorFormats" | "creatorSize" | "creatorFilming" | "houseVibe" | "crew" | "bedrooms" | "housePrefs" | "houseExtras" | "placeChoice" | "placePick" | "placeLink" | "priceRooms" | "depth" | "finishTitle" | "finishPhoto" | "finishJoin" | "finishOffer" | "ready";
  part: OpenHousePart;
  /** Key under create.questions */
  title: string;
  required: boolean;
  component: string;
  /** Only sometimes: depth – while the depth choice is on · hasPlace – after "I have a place" · linkPlace – "Bring my own link" ·
   *  flexible – flexible dates only · creator – only with the theme Creator (CLAUDE.md "Creator-Unterschritte") */
  when?: "depth" | "hasPlace" | "linkPlace" | "flexible" | "creator" | "offer" | "hidden";
  /** A single choice: picking it moves on by itself (~300ms) */
  autoAdvance?: boolean;
}

// Start a House: one question a screen, in four chapters (CLAUDE.md "Start a House – eine Frage pro Bildschirm"):
// 0 Start · 1 Where & when (Where? · Flexible or exact dates? · How long? / the dates · Which month?) · 2 About (themes · vibe) ·
// 3 Crew & place (how many · the place · find it · price & rooms) · 4 Review. Everything else has a default, changeable later.
export const OPEN_HOUSE_STEPS: readonly OpenHouseStep[] = [
  { id: "start", part: "idea", title: "start", required: false, component: "StartStep" },
  { id: "where", part: "where", title: "whereOnly", required: true, component: "WherePickStep", autoAdvance: true },
  { id: "dateMode", part: "where", title: "dateMode", required: true, component: "DateModeStep", autoAdvance: true },
  { id: "length", part: "where", title: "length", required: true, component: "LengthStep" },
  { id: "whichMonth", part: "where", title: "whichMonth", required: true, component: "MonthStep", when: "flexible" },
  // The three layers (CLAUDE.md "Themes in drei Ebenen"): who (people, step id "vibe" – the old theme step's place) · with creators the
  // creator steps · what (activities, optional) · how (the House vibe) · with creators: filming.
  { id: "vibe", part: "about", title: "whoFor", required: true, component: "PeopleStep" },
  // The creator questions are no longer asked (CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt": the size comes later from
  // connected social accounts); the data stays. "What's the House into?" (the tags, optional) keeps the old step id "activities" – drafts.
  { id: "creatorFormats", part: "about", title: "creatorFormats", required: true, component: "CreatorFormatsStep", when: "hidden" },
  { id: "creatorSize", part: "about", title: "creatorSize", required: true, component: "CreatorSizeStep", when: "hidden", autoAdvance: true },
  { id: "activities", part: "about", title: "houseInto", required: false, component: "InterestsStep" },
  // The vibe block also asks "What kind of crew?" (CLAUDE.md "Interessen, Skills, Crew-Art") – two choices on one screen, so Next stays.
  // Optional with "Skip" (CLAUDE.md "Karten radikal vereinfacht"); "What kind of crew?" under it is hidden.
  { id: "houseVibe", part: "about", title: "houseVibe", required: false, component: "HouseVibeStep" },
  // Hidden for now (the field `filming` stays, default unset = "none").
  { id: "creatorFilming", part: "about", title: "creatorFilming", required: true, component: "CreatorFilmingStep", when: "hidden", autoAdvance: true },
  { id: "crew", part: "crew", title: "howMany", required: true, component: "YourCrewStep" },
  // "Anyone sharing a room?" – bedrooms needed, one per person unless couples or friends share (the searches ask for at least that many).
  { id: "bedrooms", part: "crew", title: "bedroomsNeeded", required: false, component: "BedroomsStep" },
  // "House preferences" (CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only"): the crew's budget, languages, women only – optional.
  { id: "housePrefs", part: "crew", title: "housePrefs", required: false, component: "HousePrefsStep" },
  // What the place has (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): optional, several, at most 6.
  { id: "houseExtras", part: "crew", title: "houseExtras", required: false, component: "HouseExtrasStep" },
  { id: "placeChoice", part: "crew", title: "thePlace", required: true, component: "PlaceChoiceStep", autoAdvance: true },
  // 3.3 Simpulo Places in exactly this place + "Bring my own link" · 3.4 the link (open a site, copy, paste) · 3.5 price & rooms – only with a place.
  { id: "placePick", part: "crew", title: "placePick", required: true, component: "PlacePickStep", when: "hasPlace", autoAdvance: true },
  { id: "placeLink", part: "crew", title: "placeLink", required: true, component: "PlaceLinkStep", when: "linkPlace" },
  { id: "priceRooms", part: "crew", title: "priceRooms", required: false, component: "PriceRoomsStep", when: "hasPlace" },
  { id: "depth", part: "crew", title: "depth", required: true, component: "DepthStep", when: "depth" },
  // 4 Finish (CLAUDE.md "Start a House – Finish in Einzelschritten"): title · photo · who may join · offer something? · the review.
  { id: "finishTitle", part: "review", title: "finishTitle", required: false, component: "FinishTitleStep" },
  { id: "finishPhoto", part: "review", title: "finishPhoto", required: false, component: "FinishPhotoStep" },
  { id: "finishJoin", part: "review", title: "finishJoin", required: false, component: "FinishJoinStep", autoAdvance: true },
  { id: "finishOffer", part: "review", title: "finishOffer", required: false, component: "FinishOfferStep", when: "offer" },
  { id: "ready", part: "review", title: "review", required: false, component: "ReviewStep" },
];

/** About how long a step takes – "about M min left" */
export const SECONDS_PER_STEP = 20;
/** The crew stepper's bounds (the host included) */
export const PEOPLE_MIN = 2;
export const PEOPLE_MAX = 30;
/** A new House's crew stepper (CLAUDE.md "Start a House – eine Frage pro Bildschirm"): at most 12 */
export const NEW_CREW_MAX = 12;

/** The steps that apply: all seven (the depth only while its choice is on). */
export function openHouseSteps({ depthOn, hasPlace = false, linkPlace = false, flexible = true, creator = false, offer = false }: { /** The theme Creator is picked */ creator?: boolean; /** "Offer something" – only behind the flag `offerSomething` (off) */ offer?: boolean; placeMode?: string; ownPlace?: boolean; simpuloPlace?: boolean; depthOn: boolean; /** "I have a place" (a link or a Simpulo Place to find) */ hasPlace?: boolean; /** "Bring my own link" */ linkPlace?: boolean; /** Flexible dates (a month to pick) */ flexible?: boolean }): OpenHouseStep[] {
  return OPEN_HOUSE_STEPS.filter((s) => (s.when === "depth" ? depthOn : s.when === "hasPlace" ? hasPlace : s.when === "linkPlace" ? linkPlace : s.when === "flexible" ? flexible : s.when === "creator" ? creator : s.when === "offer" ? offer : s.when === "hidden" ? false : true));
}
