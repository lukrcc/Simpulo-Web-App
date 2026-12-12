"use client";

// Three overlapping faces and a number (CLAUDE.md "Such-Kapsel als Einstieg"): the search capsule and /go's live counter. The faces are real
// people whose intent fits (else any three with a photo); the number rolls softly to its new value (useAnimatedNumber).
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useStore } from "@/lib/store";
import { useAnimatedNumber } from "@/lib/useAnimatedNumber";
import { cn } from "@/lib/utils";

export function MatchFaces({ count, userIds, size = 24, label, ring = "var(--surface)", className }: { count: number; userIds: readonly string[]; size?: 24 | 28; /** After the number ("people match") – none: the number alone */ label?: (n: number) => string; ring?: string; className?: string }) {
  const store = useStore();
  const shown = useAnimatedNumber(count);
  const people = [...userIds.flatMap((id) => store.users.find((u) => u.id === id && u.photos[0]) ?? []), ...store.users.filter((u) => u.photos[0])]
    .filter((u, i, all) => all.findIndex((x) => x.id === u.id) === i)
    .slice(0, 3);
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="flex" style={{ ["--ring" as string]: ring }}>
        {people.map((u, i) => (
          <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={size} className={cn(size === 28 ? "size-7" : "size-6", "rounded-full ring-2 ring-(--ring)", i > 0 && "-ml-2")} />
        ))}
      </span>
      <span className="tabular-nums">{label ? label(Math.round(shown)) : Math.round(shown)}</span>
    </span>
  );
}
