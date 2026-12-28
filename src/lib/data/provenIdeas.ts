// Mock ideas for the Explore row "Proven ideas" and /explore/ideas (CLAUDE.md "Explore – Bewährte Ideas"). Only with mock data
// (USES_MOCK_DATA) – in production the row shows the real shared formats (lib/formats formatsOf). Same shape as a CommunityFormat: a creator
// (an existing mock person), how often it ran (seasons = provenRuns, 0 = new), a cover from the neutral home pictures (never a profile photo,
// never twice), rules, the kind of place, spots, a price range as a guide. No source House – "Run this" builds the form from the idea itself.
import type { CommunityFormat } from "@/lib/formats";
import type { PeopleKey } from "@/lib/data/taxonomy";
import type { Vibe } from "@/lib/mock";

export type MockIdea = CommunityFormat & { createdAt: string };

type Row = [id: string, title: string, place: string, hostId: string, category: PeopleKey, theme: Vibe, nights: number, type: string, spots: number, min: number, max: number, cover: string, runs: number, createdAt: string, rules: string[], concept: string];

const ROWS: Row[] = [
  ["mi-focus-canggu", "Deep Work Month Canggu", "Canggu", "u1", "remote", "remote-work", 30, "villa", 6, 650, 850, "desk-1", 5, "2026-03-02", ["Quiet hours 9–13", "Shared dinner on Fridays", "Clean as you go"], "A month of focused mornings, surf in the afternoon, dinners together."],
  ["mi-creators-lisbon", "Creator House Lisbon", "Lisbon", "u3", "creators", "creator", 14, "townhouse", 5, 700, 900, "rooftop-1", 4, "2026-04-11", ["Ask before you film anyone", "No filming in bedrooms", "Edit days are quiet days"], "Film by day, edit at night, push each other's channels."],
  ["mi-yoga-ubud", "Slow Yoga Weeks Ubud", "Ubud", "u4", "wellness", "wellness", 14, "villa", 6, 500, 700, "villa-1", 4, "2026-02-20", ["Morning practice at 7", "No alcohol in the house", "Phones away at dinner"], "Two calm weeks with yoga every morning and long evenings."],
  ["mi-surf-ericeira", "Surf & Work Ericeira", "Ericeira", "u5", "active", "surf-water", 7, "surf-camp", 6, 450, 600, "kitchen-1", 3, "2026-05-09", ["Dawn patrol together", "Boards stay outside", "Cook once a week"], "A week of early surf sessions and laptop afternoons by the sea."],
  ["mi-nomads-chiangmai", "Nomad Month Chiang Mai", "Chiang Mai", "u6", "remote", "remote-work", 30, "house", 5, 400, 550, "desk-2", 3, "2026-01-15", ["Coworking hours 10–17", "Market trip every Sunday", "Shared groceries"], "Old town, cheap noodles, real work – a month with a steady rhythm."],
  ["mi-run-madeira", "Trail Running Madeira", "Madeira", "u7", "active", "fitness", 7, "house", 6, 550, 700, "villa-2", 2, "2026-06-01", ["Runs start at 7", "Rest day on Wednesday", "Early nights"], "Levada trails, ocean views and a crew that gets up early."],
  ["mi-founders-berlin", "Founder Sprint Berlin", "Berlin", "u8", "founders", "founder", 14, "large-apartment", 5, 750, 950, "table-1", 2, "2026-07-03", ["Daily stand-up at 9", "Demo night on Friday", "No pitching at breakfast"], "Two weeks of shipping, honest feedback and a demo night."],
  ["mi-kitchen-koh-phangan", "Calm Kitchen Koh Phangan", "Koh Phangan", "u9", "open", "social", 14, "villa", 6, 450, 650, "kitchen-2", 2, "2026-03-28", ["Everyone cooks once", "Beach at sunset", "Quiet after 23:00"], "Long lunches, island days, a table that's always set."],
  ["mi-cdmx-weekend", "Mexico City Food Weekend", "Mexico City", "u10", "open", "social", 2, "townhouse", 4, 200, 300, "table-2", 1, "2026-08-14", ["Taco crawl on Saturday", "Market breakfast", "Split the bill evenly"], "Two nights, too many tacos, one crew."],
  ["mi-capetown-climb", "Climb & Cook Cape Town", "Cape Town", "u11", "active", "adventure", 7, "house", 5, 500, 650, "rooftop-2", 0, "2026-11-20", ["Climb in the morning", "Braai on Thursday", "Gear stays in the hall"], "A week of crags, sunsets on Lion's Head and long dinners."],
  ["mi-tbilisi-writers", "Writers' Weeks Tbilisi", "Tbilisi", "u12", "creators", "culture", 14, "large-apartment", 4, 400, 550, "desk-3", 0, "2026-12-01", ["Silent mornings", "Read-aloud on Sundays", "Wine only after 18:00"], "Write in the mornings, wander the old town in the afternoons."],
  ["mi-bali-weekend", "Uluwatu Reset Weekend", "Uluwatu", "u13", "wellness", "wellness", 2, "villa", 4, 250, 350, "villa-4", 0, "2026-12-08", ["No laptops", "Sunrise swim", "Early to bed"], "Two nights off everything – ocean, sleep, good food."],
  ["mi-lisbon-remote", "Remote Week Lisbon", "Lisbon", "u14", "remote", "remote-work", 7, "large-apartment", 5, 450, 600, "desk-4", 0, "2026-12-12", ["Focus hours 9–13", "Pastel de nata run daily", "Shared calendar for calls"], "A week of good wifi, sunny terraces and evening walks."],
  ["mi-berlin-studio", "Studio Weekend Berlin", "Berlin", "u16", "creators", "creator", 2, "townhouse", 4, 180, 260, "table-3", 0, "2026-12-18", ["Shoot together on Saturday", "Share your files", "Ask before you post"], "One weekend, one shared studio, everyone leaves with new content."],
  ["mi-madeira-calm", "Ocean Calm Madeira", "Madeira", "u15", "open", "holiday", 30, "villa", 6, 600, 800, "villa-5", 1, "2026-09-01", ["One shared meal a day", "Quiet after 22:00", "Hike together on Sundays"], "A slow month by the ocean, for anyone who wants good company."],
  ["mi-chiangmai-muay", "Muay Thai Weeks Chiang Mai", "Chiang Mai", "u18", "active", "fitness", 14, "training-camp", 6, 400, 550, "kitchen-4", 1, "2026-10-05", ["Training twice a day", "No drinking on training days", "Ice bath together"], "Two weeks of real training with people who push you."],
];

/** The mock ideas, in their order. */
export const MOCK_IDEAS: readonly MockIdea[] = ROWS.map(([id, title, place, hostId, category, theme, nights, type, spots, min, max, cover, runs, createdAt, rules, concept]) => ({
  id,
  title,
  theme,
  category,
  rules,
  notes: [],
  accommodationType: type,
  hostId,
  seasons: runs,
  runs,
  status: "approved" as const,
  extras: [],
  sourceId: "",
  place,
  image: { kind: "stock", src: `/mock/homes/${cover}.webp` },
  concept,
  people: [category],
  nights,
  spots,
  priceGuide: { min, max, currency: "EUR" },
  createdAt,
}));
