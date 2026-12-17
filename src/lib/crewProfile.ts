// Interests, skills and the kind of crew (CLAUDE.md "Interessen, Skills, Crew-Art"). Pure: what a person is into (`User.into`), what they can
// share (`User.canShare`), the crew's summary (counted from its members' profiles) and "What kind of crew?" (Same focus / Mix it up).
import { BookOpen, ChefHat, Dumbbell, Gamepad2, Music, Trees, type LucideIcon } from "lucide-react";
import { ACTIVITIES, TAXON_ICON, type ActivityKey } from "@/lib/data/taxonomy";
import type { User } from "@/lib/mock";

/** "What kind of crew?": the same focus (shared people/activities weigh more) or a mix (different people categories count positively). */
export const CREW_MIX = ["focus", "mix"] as const;
export type CrewMix = (typeof CREW_MIX)[number];

/** Interests beyond the activities – the same chips, a few more. */
export const INTO_EXTRA = ["outdoor", "gym", "cooking", "music", "reading", "gaming"] as const;
export type IntoKey = ActivityKey | (typeof INTO_EXTRA)[number];
export const INTO: readonly IntoKey[] = [...ACTIVITIES, ...INTO_EXTRA];
export const INTO_ICON: Record<IntoKey, LucideIcon> = { ...(TAXON_ICON as Record<ActivityKey, LucideIcon>), outdoor: Trees, gym: Dumbbell, cooking: ChefHat, music: Music, reading: BookOpen, gaming: Gamepad2 };
export const isInto = (k: string): k is IntoKey => (INTO as readonly string[]).includes(k);
/** Most interests a profile keeps. */
export const INTO_MAX = 8;

/** Skill suggestions (the words in en.ts `profile.skills.suggestions`); anything else is typed (≤ 20 characters). */
export const SKILL_SUGGESTIONS = ["editing", "photography", "coding", "design", "languages", "yoga", "muayThai", "cooking"] as const;
export type SkillSuggestion = (typeof SKILL_SUGGESTIONS)[number];
/** Most skills a profile keeps. */
export const SKILLS_MAX = 6;

export interface Count<T> {
  key: T;
  count: number;
}

/** The crew's interests, most shared first (ties: the list's order). */
export function crewInterests(members: readonly Pick<User, "into">[], top = 5): Count<IntoKey>[] {
  const counts = new Map<IntoKey, number>();
  for (const m of members) for (const k of new Set(m.into ?? [])) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || INTO.indexOf(a.key) - INTO.indexOf(b.key)).slice(0, top);
}

/** The skills the crew can share – each once (case-insensitive), the most frequent first. */
export function sharedSkills(members: readonly Pick<User, "canShare">[], top = 8): Count<string>[] {
  const counts = new Map<string, Count<string>>();
  for (const m of members)
    for (const skill of m.canShare ?? []) {
      const id = skill.trim().toLowerCase();
      if (!id) continue;
      const c = counts.get(id) ?? { key: skill.trim(), count: 0 };
      c.count += 1;
      counts.set(id, c);
    }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, top);
}
