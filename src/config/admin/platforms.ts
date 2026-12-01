// Wachstum › Plattformen (CLAUDE.md "Wachstum › Plattformen"): the strategy "iOS as a native app, Android and desktop through the web app".
// The Android app is built only on a signal – these thresholds (editable in Admin, AdminData.platformSignal over them).

export const ANDROID_SIGNAL = {
  /** Android's share of the visits, percent */
  minSharePercent: 30,
  /** iOS's conversion (visit → paid) ÷ Android's – Android loses this many times as many */
  factor: 1.5,
} as const;
