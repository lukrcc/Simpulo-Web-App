// Find people's and Start a House's extra preferences (CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only"): structure only,
// the words in en.ts `findPrefs.*`. The same shapes on a saved search (lib/findSearches.ts) and in Start a House's form.

/** The budget a person a month, in EUR – the slider's range and step; the top means "and more". */
export const MONTHLY_BUDGET = { min: 300, max: 2000, step: 50 } as const;

/** The languages offered as capsules first (English preselected); "+ Add" shows the rest. */
export const COMMON_LANGUAGES = ["English", "German", "Spanish", "French", "Portuguese"] as const;
export const MORE_LANGUAGES = ["Italian", "Dutch", "Russian", "Polish", "Thai", "Indonesian", "Vietnamese", "Japanese", "Korean", "Chinese", "Arabic", "Hindi", "Turkish", "Hebrew", "Swedish"] as const;

/** Remote workers' work hours – in their own time zone (taken from the browser). */
export const WORK_HOURS = ["morning", "daytime", "evening", "night"] as const;
export type WorkHours = (typeof WORK_HOURS)[number];

/** Active's sports (the category's extra question). */
export const SPORTS = ["surf", "gym", "running", "yoga", "martialArts", "cycling", "climbing", "hiking", "diving", "football"] as const;
export type Sport = (typeof SPORTS)[number];

/** A budget a person a month (EUR); `max` null = no upper end ("€2,000+"). */
export interface MonthlyBudget {
  min: number;
  max: number | null;
}

/** The browser's time zone ("Europe/Berlin") – "" where it can't tell. Only after mount (never on the server). */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

/** A stay under a month: the budget is per month, the stay's share is worked out from it. */
export const SHORT_STAY_WEEKS = 4;
