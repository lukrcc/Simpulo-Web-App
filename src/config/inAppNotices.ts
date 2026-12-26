// In-app notifications (CLAUDE.md "In-App-Benachrichtigungen", mock – no real push).
/** The same type for the same House within this window becomes ONE notice ("3 new requests"). */
export const NOTICE_BUNDLE_MS = 15 * 60_000;
/** How long the toast stays before it hides by itself. */
export const NOTICE_TOAST_MS = 6000;
/** How many notices are kept in this tab (no inbox – the toast shows the newest). */
export const NOTICE_KEEP = 30;
