// Open a House – one step, one question, no scrolling (CLAUDE.md "Open a House: ein Schritt, eine Frage"). The steps of a NEW House in order,
// in three parts; each with the key under create.questions for its title, whether it must be answered, and the component that renders it
// (create/HouseSteps.tsx). Editing a House keeps its own list (create/model.ts EDIT_REQUIRED_STEPS + the details).
// Everything else (About the space, description, photos of the place, languages, who, crew age, house rules) comes after opening, in Manage.

export const OPEN_HOUSE_PARTS = ["idea", "place", "crew"] as const;
export type OpenHousePart = (typeof OPEN_HOUSE_PARTS)[number];

export interface OpenHouseStep {
  id: "vibe" | "houseType" | "where" | "place" | "crew" | "depth" | "cover" | "ready";
  part: OpenHousePart;
  /** Key under create.questions */
  title: string;
  required: boolean;
  component: string;
  /** Only sometimes: "set" – only with "I have a place" (a new one); "notOwn" – not for a window of the host's own place; "depth" – only while the depth choice is on */
  when?: "set" | "notOwn" | "depth";
}

// The new flow (CLAUDE.md "Open-a-House-Flow neu"): three parts, seven steps, every question once – the idea (theme + vibe, Crew or Hosted),
// where & when (place, month, duration → dates; the place: your places · a Simpulo Place · a link · the crew decides), crew & price (people
// and rooms with the rent per room; cover and title; check and open).
export const OPEN_HOUSE_STEPS: readonly OpenHouseStep[] = [
  { id: "vibe", part: "idea", title: "vibe", required: true, component: "VibeStep" },
  { id: "houseType", part: "idea", title: "houseTypeNew", required: true, component: "HouseTypeStep" },
  { id: "where", part: "place", title: "whereWhen", required: true, component: "WhereWhenStep" },
  { id: "place", part: "place", title: "thePlace", required: true, component: "PlaceSourceStep" },
  { id: "crew", part: "crew", title: "crewRooms", required: true, component: "CrewRoomsStep" },
  { id: "depth", part: "crew", title: "depth", required: true, component: "DepthStep", when: "depth" },
  { id: "cover", part: "crew", title: "cover", required: true, component: "CoverStep" },
  { id: "ready", part: "crew", title: "ready", required: false, component: "ReadySummary" },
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
