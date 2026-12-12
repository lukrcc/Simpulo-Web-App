// One calm colour per theme (CLAUDE.md "Such- und Filter-Panel" › Farbe bei Theme): the values are tokens (styles/tokens.css --theme-<id>,
// light and dark); this file only names them, so the filter panel and later the House cards read the same. Structure only, no words.
export const THEME_COLOR_IDS = ["focus", "active", "social", "build", "calm", "fitness", "surf-water", "remote-work", "founder", "creator", "wellness", "adventure", "culture", "party", "holiday", "students"] as const;

/** A theme's colour as a CSS value – an unknown id falls back to the text colour. */
export const themeColor = (id: string) => `var(--theme-${id}, var(--text))`;
