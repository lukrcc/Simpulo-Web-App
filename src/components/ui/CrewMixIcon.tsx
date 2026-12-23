// The crew mix's small mark (CLAUDE.md "Crew-Mix als Host-Einstellung"): one line icon per mix – the cards, the House page, the filter.
import { Scale, UserRound, UsersRound } from "lucide-react";
import type { CrewMix } from "@/lib/crewMix";

export function CrewMixIcon({ mix, className }: { mix: CrewMix; className?: string }) {
  const Icon = mix === "balanced" ? Scale : mix === "open" ? UsersRound : UserRound;
  return <Icon aria-hidden className={className} strokeWidth={2} />;
}
