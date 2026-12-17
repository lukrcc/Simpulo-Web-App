// The one place that says which route is Explore's own (CLAUDE.md "Logo-Pille überall gleich"): "/" and "/houses". There the pill, ⌘K and "/"
// open the search panel in place; on every other route they go to Explore with the panel already open (components/explore/useOpenSearch.ts).
export const EXPLORE_SEARCH_ROUTES: readonly string[] = ["/", "/houses"];

export function isExploreSearchRoute(pathname: string | null): boolean {
  return pathname !== null && EXPLORE_SEARCH_ROUTES.includes(pathname);
}
