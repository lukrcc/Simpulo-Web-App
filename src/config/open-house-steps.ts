// Open a House – one step, one question, no scrolling (CLAUDE.md "Open a House: ein Schritt, eine Frage"). The steps of a NEW House in order,
// in three parts; each with the key under create.questions for its title, whether it must be answered, and the component that renders it
// (create/HouseSteps.tsx). Editing a House keeps its own list (create/model.ts EDIT_REQUIRED_STEPS + the details).
// Everything else (About the space, description, photos of the place, languages, who, crew age, house rules) comes after opening, in Manage.

export const OPEN_HOUSE_PARTS = ["idea", "place", "crew"] as const;
export type OpenHousePart = (typeof OPEN_HOUSE_PARTS)[number];

export interface OpenHouseStep {
  id: "start" | "vibe" | "houseType" | "where" | "place" | "crew" | "depth" | "cover" | "ready";
  part: OpenHousePart;
  /** Key under create.questions */
  title: string;
  required: boolean;
  component: string;
  /** Only sometimes: "depth" – only while the depth choice is on */
  when?: "set" | "notOwn" | "depth";
}

// Start a House in four steps (CLAUDE.md "Start a House – vier Schritte"): as few questions as it takes – where, when, what about, how many.
// 0 Start (from scratch; templates follow) · 1 Where & when (place, month, how long) · 2 What's it about (theme, House vibe) · 3 Crew & place
// (people, a link or the crew decides) · 4 Review (title, join, "Offer something?", open). Everything else has a default, changeable later.
export const OPEN_HOUSE_STEPS: readonly OpenHouseStep[] = [
  { id: "start", part: "idea", title: "start", required: false, component: "StartStep" },
  { id: "where", part: "place", title: "whereWhen", required: true, component: "WhereWhenStep" },
  { id: "vibe", part: "idea", title: "vibe", required: true, component: "VibeStep" },
  { id: "crew", part: "crew", title: "crewPlace", required: true, component: "CrewPlaceStep" },
  { id: "depth", part: "crew", title: "depth", required: true, component: "DepthStep", when: "depth" },
  { id: "ready", part: "crew", title: "review", required: false, component: "ReviewStep" },
];

/** About how long a step takes – "about M min left" */
export const SECONDS_PER_STEP = 20;
/** The crew stepper's bounds (the host included) */
export const PEOPLE_MIN = 2;
export const PEOPLE_MAX = 30;

/** The steps that apply: all seven (the depth only while its choice is on). */
export function openHouseSteps({ depthOn }: { placeMode?: string; ownPlace?: boolean; simpuloPlace?: boolean; depthOn: boolean }): OpenHouseStep[] {
  return OPEN_HOUSE_STEPS.filter((s) => (s.when === "depth" ? depthOn : true));
}
