// Who may crawl Simpulo (CLAUDE.md "Gefunden werden"): the usual search engines and AI search crawlers, each switchable on its own –
// `allowed: false` gives it "Disallow: /" in robots.txt. Every allowed crawler gets the public site minus the private paths (the pages
// there are noindex as well). The sitemap is linked once for all.
export type CrawlerKind = "search" | "ai";

export interface Crawler {
  /** The user agent token in robots.txt */
  userAgent: string;
  /** Who it belongs to (for Admin › Marketing › Suche) */
  owner: string;
  kind: CrawlerKind;
  allowed: boolean;
}

export const CRAWLERS: readonly Crawler[] = [
  { userAgent: "Googlebot", owner: "Google", kind: "search", allowed: true },
  { userAgent: "Bingbot", owner: "Microsoft", kind: "search", allowed: true },
  { userAgent: "DuckDuckBot", owner: "DuckDuckGo", kind: "search", allowed: true },
  { userAgent: "Applebot", owner: "Apple", kind: "search", allowed: true },
  { userAgent: "YandexBot", owner: "Yandex", kind: "search", allowed: true },
  { userAgent: "Google-Extended", owner: "Google (Gemini)", kind: "ai", allowed: true },
  { userAgent: "OAI-SearchBot", owner: "OpenAI (ChatGPT search)", kind: "ai", allowed: true },
  { userAgent: "ChatGPT-User", owner: "OpenAI (ChatGPT)", kind: "ai", allowed: true },
  { userAgent: "GPTBot", owner: "OpenAI", kind: "ai", allowed: true },
  { userAgent: "ClaudeBot", owner: "Anthropic", kind: "ai", allowed: true },
  { userAgent: "Claude-SearchBot", owner: "Anthropic (search)", kind: "ai", allowed: true },
  { userAgent: "Claude-User", owner: "Anthropic (Claude)", kind: "ai", allowed: true },
  { userAgent: "PerplexityBot", owner: "Perplexity", kind: "ai", allowed: true },
  { userAgent: "Perplexity-User", owner: "Perplexity", kind: "ai", allowed: true },
  { userAgent: "Applebot-Extended", owner: "Apple (AI)", kind: "ai", allowed: true },
  { userAgent: "CCBot", owner: "Common Crawl", kind: "ai", allowed: true },
];

/** Logged-in areas and flows – never crawled (their pages are noindex as well). */
export const PRIVATE_PATHS = ["/dev", "/messages", "/notifications", "/manage", "/houses", "/h/", "/network", "/people", "/saved", "/profile", "/settings", "/create", "/welcome", "/admin", "/claim", "/checkout", "/invite", "/notices", "/places/", "/owner", "/go", "/house/*/pay", "/api/"];
