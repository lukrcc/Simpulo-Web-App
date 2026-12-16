// How long a House lasts (CLAUDE.md "Start a House – Schritt 1 Where & when"): the fixed steps of the flexible stepper, also the words a card
// uses for its length (the nearest step to its nights). Words in en.ts `common.durationSteps.<key>`.
export const DURATION_STEPS = [
  { key: "weekend", days: 2 },
  { key: "w1", days: 7 },
  { key: "w2", days: 14 },
  { key: "w3", days: 21 },
  { key: "m1", days: 30 },
  { key: "w6", days: 42 },
  { key: "m2", days: 61 },
  { key: "m3", days: 91 },
  { key: "m4", days: 122 },
  { key: "m6", days: 183 },
] as const;

export type DurationStepKey = (typeof DURATION_STEPS)[number]["key"];

/** The default: 1 month. */
export const DEFAULT_DURATION_STEP = 4;

/** The step nearest to a number of nights (a template's length, exact dates, an older draft). */
export function nearestDurationStep(nights: number): number {
  let best = DEFAULT_DURATION_STEP;
  DURATION_STEPS.forEach((step, i) => {
    if (Math.abs(step.days - nights) < Math.abs(DURATION_STEPS[best].days - nights)) best = i;
  });
  return best;
}
