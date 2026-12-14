// The interest chips on the House page (CLAUDE.md "House-Detail"): an emoji per interest – structure, not words (the interests are the
// House's own words). Unknown ones get ✨.
const EMOJI: Record<string, string> = {
  surf: "🏄", yoga: "🧘", fitness: "💪", creator: "🎥", vlogging: "📹", crypto: "🪙", startup: "🚀", founder: "🚀", "remote work": "💻",
  "remote team": "💻", coding: "💻", writing: "✍️", diving: "🤿", "muay thai": "🥊", wellness: "🌿", hiking: "🥾", culture: "🏛️",
  nightlife: "🎉", beach: "🏖️", dinners: "🍝", studying: "📚", cooking: "🍳", music: "🎶", climbing: "🧗", ski: "⛷️",
};

export const interestEmoji = (interest: string): string => EMOJI[interest.trim().toLowerCase()] ?? "✨";
