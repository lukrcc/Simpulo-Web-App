// The floating elements' one interaction (CLAUDE.md "Interaktion schwebende Elemente"): the search capsule, "Find my people", "Open a House",
// ♡, the flows' ✕/← and the tab bar's entries – hover a light tint of the surface, pressed scale 0.98 only while held, no bounce, no other
// motion (globals.css .float-press, from 744px).

/** A floating capsule of the top bar: the float surface (.material in the header) and the one interaction (.float-press). */
export const FLOAT_CAPSULE = "material float-press relative flex h-(--float-height) min-w-0 items-center rounded-full px-1.5";
