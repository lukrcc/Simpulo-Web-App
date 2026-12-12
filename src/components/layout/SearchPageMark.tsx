// Marks a page that carries the header's search capsule (CLAUDE.md "Header-Kapseln nur auf Houses/Places"). Rendered by the route on the
// server, so CSS decides – before any JavaScript, identical on server and client – whether the floating capsules show and how much room the
// page keeps on top (globals.css: :root:has([data-search-page])). "houses" also shows "+ Open a House"; "places" only the search.
// "go" and "create" (CLAUDE.md "Obere Leiste in den Abläufen", "Tab-Leiste in den Abläufen"): the flows show the same bar (FlowBar), the
// tab bar stays; phones hide it in Open a House. "people" (CLAUDE.md "Drei Ebenen"): the same bar on the People tab (PeopleBar).
export function SearchPageMark({ page }: { page: "houses" | "places" | "go" | "create" | "people" }) {
  return <span hidden data-search-page={page} />;
}
