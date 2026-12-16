"use client";

// Find my people's two moments (CLAUDE.md "Find my people – Suche und Gefunden"): only transform/opacity, nothing with "reduce motion" (the
// caller then shows a short fade instead).
// · SearchingPulse (~2s, before the result): an orange radar pulse in the middle, the matching people's faces appear one after another
//   around it, "Looking for your people…" with a number counting down to the matches.
// · FoundTogether (for later – a real match; testable from the Dev menu): the faces fly together onto a House card, then confetti and
//   "You've got people in {place}".
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { HouseCard } from "@/components/HouseCard";
import { Confetti } from "@/components/ui/Confetti";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import type { Stay, User } from "@/lib/mock";

/** How long the search plays (ms). */
export const SEARCH_MS = 2000;
/** How long the "found" moment plays before the result (ms). */
export const FOUND_MS = 3200;

/** A number from `from` down to `to` over `ms` (ease-out) – rAF, no state per frame beyond the shown value. */
function useCountDown(from: number, to: number, ms: number): number {
  const [value, setValue] = useState(from);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - p) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms]);
  return value;
}

/** Spots around the middle for up to 8 faces (an ellipse, a little uneven). */
const SPOTS = [
  [-120, -40], [110, -70], [150, 40], [-150, 60], [-40, -110], [60, 105], [-80, 110], [30, -130],
] as const;

export function SearchingPulse({ people, from, to }: { people: readonly User[]; from: number; to: number }) {
  const t = useTranslations("explore.go.find");
  const shown = useCountDown(from, to, SEARCH_MS - 300);
  return (
    <div className="flex flex-col items-center gap-(--flow-gap)">
      <div aria-hidden className="relative h-72 w-[22rem] max-w-full">
        {/* The radar: three orange rings pulsing out of the middle, one after another. */}
        <span className="absolute left-1/2 top-1/2 size-28 -translate-x-1/2 -translate-y-1/2">
          {[0, 500, 1000].map((delay) => (
            <span key={delay} className="absolute inset-0 animate-ping rounded-full bg-(--accent)/30" style={{ animationDelay: `${delay}ms`, animationDuration: "1.6s" }} />
          ))}
          <span className="absolute inset-[30%] rounded-full bg-(--accent)" />
        </span>
        {people.slice(0, SPOTS.length).map((u, i) => (
          <span
            key={u.id}
            className="absolute left-1/2 top-1/2 -ml-6 -mt-6 animate-[fade-in_300ms_ease-out_both]"
            style={{ transform: `translate(${SPOTS[i][0]}px, ${SPOTS[i][1]}px)`, animationDelay: `${200 + i * Math.round((SEARCH_MS - 700) / SPOTS.length)}ms` }}
          >
            <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={48} className="size-12 rounded-full ring-2 ring-(--bg)" />
          </span>
        ))}
      </div>
      <div className="text-center" aria-live="polite">
        <p className="text-h3 text-ink">{t("looking")}</p>
        <p className="mt-1 text-small tabular-nums text-muted">{t("matches", { count: shown })}</p>
      </div>
    </div>
  );
}

export function FoundTogether({ people, stay, host, crew, place }: { people: readonly User[]; stay?: Stay; host?: User; crew?: User[]; place: string }) {
  const t = useTranslations("explore.go.find");
  const [phase, setPhase] = useState<"spread" | "together" | "done">("spread");
  useEffect(() => {
    const a = requestAnimationFrame(() => requestAnimationFrame(() => setPhase("together")));
    const b = window.setTimeout(() => setPhase("done"), 900);
    return () => {
      cancelAnimationFrame(a);
      window.clearTimeout(b);
    };
  }, []);
  const faces = people.slice(0, 6);
  return (
    <div className="relative flex flex-col items-center gap-(--flow-gap) overflow-x-clip">
      <div className="relative mb-8 w-[clamp(200px,18vw,260px)]">
        {stay && host ? <HouseCard variant="shelf" stay={stay} host={host} crew={crew ?? []} preview /> : <div className="aspect-4/5 rounded-(--card-radius) bg-(--fill)" />}
        {/* The faces fly from all sides onto the card's bottom edge and line up there. */}
        {faces.map((u, i) => {
          const [x, y] = SPOTS[i];
          const line = (i - (faces.length - 1) / 2) * 30;
          return (
            <span
              key={u.id}
              aria-hidden
              className="absolute bottom-0 left-1/2 -ml-6 translate-y-1/2 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
              style={{ transform: phase === "spread" ? `translate(${x * 2}px, ${y * 2 - 200}px)` : `translate(${line}px, 50%)` }}
            >
              <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={48} className="size-12 rounded-full ring-2 ring-(--bg)" />
            </span>
          );
        })}
        {phase === "done" && <Confetti />}
      </div>
      <p className={phase === "done" ? "animate-[fade-in_300ms_ease-out] text-h3 text-ink" : "invisible text-h3"}>{t("found", { place })}</p>
    </div>
  );
}
