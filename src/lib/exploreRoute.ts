// The one place that says where the logo pill searches (CLAUDE.md "Logo-Pille einheitlich"): only on Explore's own route ("/" and "/houses",
// the feed without a scope). Everywhere else – You, Find people, Start a House, Messages, Profile, detail pages, Places, See-all pages – the
// pill is the plain "simpulo" → Explore. No other component decides this.
export const EXPLORE_SEARCH_ROUTES: readonly string[] = ["/", "/houses"];

export function isExploreSearchRoute(pathname: string | null): boolean {
  return pathname !== null && EXPLORE_SEARCH_ROUTES.includes(pathname);
}
