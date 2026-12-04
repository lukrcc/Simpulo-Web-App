// Short place names for tight lines (CLAUDE.md "Spotlight als gemischte Inspiration"): at most PLACE_SHORT_MAX characters, never cut with
// "…". The data keeps a short form for the long ones; everything else: the part before a comma, else the words that fit.
export const PLACE_SHORT_MAX = 12;

/** Hand-kept short forms (the mock's places and the common long ones). */
const PLACE_SHORT: Record<string, string> = {
  "rio de janeiro": "Rio",
  "san francisco": "SF",
  "playa del carmen": "Playa",
  "puerto escondido": "Puerto",
  "ho chi minh city": "Saigon",
  "kuala lumpur": "KL",
  "cape town": "Cape Town",
  "buenos aires": "Buenos Aires",
  "las palmas de gran canaria": "Las Palmas",
  "santa teresa": "Santa Teresa",
  "fuerteventura": "Fuerte",
  "costa rica": "Costa Rica",
  "koh phangan": "Koh Phangan",
  "mexico city": "Mexico City",
  "copenhagen": "Copenhagen",
  "amsterdam": "Amsterdam",
  "united kingdom": "UK",
  "united states": "USA",
  "zillertal valley": "Zillertal",
  "canary islands": "Canaries",
  "lake como": "Como",
};

export function shortPlace(name: string): string {
  const first = name.split(",")[0].trim();
  const known = PLACE_SHORT[first.toLowerCase()];
  if (known) return known;
  if (first.length <= PLACE_SHORT_MAX) return first;
  // The words that fit (never a cut word).
  const words = first.split(/\s+/);
  let out = words[0];
  for (const w of words.slice(1)) {
    if (`${out} ${w}`.length > PLACE_SHORT_MAX) break;
    out = `${out} ${w}`;
  }
  return out;
}
