// The light mode's one page ground (CLAUDE.md "Ein einheitlicher Seitenhintergrund"): three tones to compare, one is live. The values sit in
// src/styles/tokens.css (--surface-page under :root[data-page-tone]); the root layout puts the choice on <html>. Dark mode doesn't read it.
export type PageTone = "a" | "b" | "c" | "d";

/** a #FAF9F7 almost white · b #F7F6F3 paper, slightly warm · c #F3F1ED a little warmer · d #F5F5F7 neutral, Apple-like (default) */
export const pageTone: PageTone = "d";
/** The bottom bars (tab bar, page action capsule, the House's booking bar): always dark glass (test) or the earlier look ("auto"). */
export const bottomBarStyle: "dark" | "auto" = "auto";

export const PAGE_TONES: Record<PageTone, string> = { a: "#faf9f7", b: "#f7f6f3", c: "#f3f1ed", d: "#f5f5f7" };
