"use client";

// Find my people's two moments (CLAUDE.md "Find my people – Suche und Gefunden"): only transform/opacity, nothing with "reduce motion" (the
// caller then shows a short fade instead).
// · SearchingPulse (MATCHING_ANIMATION_MS, before a result): your face in the middle, the others appearing around it, lines from your answers.
// · FoundTogether (for later – a real match; testable from the Dev menu): the faces fly together onto a House card, then confetti and
//   "You've got people in {place}".
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { HouseCard } from "@/components/HouseCard";
import { Confetti } from "@/components/ui/Confetti";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { FLOAT_AMPLITUDE_PX, ORBIT_DURATION_MS, ORBIT_FACE_PX, ORBIT_RADIUS_PX } from "@/config/go";
import type { Stay, User } from "@/lib/mock";

/** How long the "found" moment plays before the result (ms). */
export const FOUND_MS = 3200;

/** Spots around the middle for up to 8 faces (an ellipse, a little uneven). */
const SPOTS = [
  [-120, -40], [110, -70], [150, 40], [-150, 60], [-40, -110], [60, 105], [-80, 110], [30, -130],
] as const;
/** The orbit's 8 places: evenly on ONE circle (a turning ring needs one radius – mixed radii swung out of the stage). */
const ORBIT = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * 2 * Math.PI - Math.PI / 2;
  return [Math.round(Math.cos(a) * ORBIT_RADIUS_PX), Math.round(Math.sin(a) * ORBIT_RADIUS_PX)] as const;
});
/** The stage: square, 2 × (radius + float + half a face + 8px margin) – the faces move only inside it. */
const STAGE_PX = 2 * (ORBIT_RADIUS_PX + FLOAT_AMPLITUDE_PX + ORBIT_FACE_PX / 2 + 8);

/**
 * The search (CLAUDE.md "Find people – Flow überarbeitet", Apple's setup in spirit): your own face in the middle, the others appearing one after
 * another around it (fade + a slight scale), then all of them circling slowly together (ORBIT_DURATION_MS, linear) – each picture counter-turned so it
 * stays upright – and each bobbing gently up and down (±FLOAT_AMPLITUDE_PX, 3–5 s, its own phase); your own face stays still; under it, lines made from your answers fade in one by one ("Looking in Bali", "12 people free
 * in January" …) over `ms`. "Skip" ends it. With "reduce motion" nothing moves (the caller shows a short fade instead).
 */
export function SearchingPulse({ me, people, lines, ms, onSkip }: { me?: User; people: readonly User[]; lines: readonly string[]; ms: number; onSkip: () => void }) {
  const t = useTranslations("explore.go.find");
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const step = ms / Math.max(1, lines.length + 1);
    const ids = lines.map((_, i) => window.setTimeout(() => setShown(i + 1), 400 + i * step));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [lines, ms]);
  const faces = people.slice(0, ORBIT.length);
  return (
    <div data-find-searching className="flex flex-col items-center gap-(--flow-gap)">
      {/* The stage: its own area above the text, with room for the orbit and the bobbing – nothing reaches the heading or the lines. */}
      <div aria-hidden data-find-stage className="relative shrink-0" style={{ width: STAGE_PX, height: STAGE_PX }}>
        <span className="absolute left-1/2 top-1/2 size-28 -translate-x-1/2 -translate-y-1/2">
          {[0, 900].map((delay) => (
            <span key={delay} className="absolute inset-0 animate-ping rounded-full bg-ink/6" style={{ animationDelay: `${delay}ms`, animationDuration: "2.4s" }} />
          ))}
        </span>
        {/* The ring turns as a whole; each face turns back by the same amount (upright), bobs on its own, and fades in once. */}
        <div className="find-orbit absolute inset-0" style={{ ["--orbit-ms" as string]: `${ORBIT_DURATION_MS}ms`, ["--float-px" as string]: `${FLOAT_AMPLITUDE_PX}px` }}>
          {faces.map((u, i) => (
            <span key={u.id} className="absolute left-1/2 top-1/2" style={{ marginLeft: -ORBIT_FACE_PX / 2, marginTop: -ORBIT_FACE_PX / 2, transform: `translate(${ORBIT[i][0]}px, ${ORBIT[i][1]}px)` }}>
              <span className="find-orbit-upright block">
                <span className="find-float block" style={{ ["--float-ms" as string]: `${3000 + ((i * 670) % 2000)}ms`, animationDelay: `-${(i * 830) % 3000}ms` }}>
                  <span className="block animate-[find-appear_600ms_cubic-bezier(0.32,0.72,0,1)_both] motion-reduce:animate-none" style={{ animationDelay: `${300 + i * Math.round(ms / (ORBIT.length * 2))}ms` }}>
                    <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={ORBIT_FACE_PX} className="size-12 rounded-full ring-2 ring-(--bg)" />
                  </span>
                </span>
              </span>
            </span>
          ))}
        </div>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <PersonPhoto src={me?.photos[0]} alt="" name={me?.name ?? t("anim.you")} size={88} className="size-22 rounded-full ring-4 ring-(--bg) shadow-(--shadow-md)" />
        </span>
      </div>
      <div className="flex min-h-[9rem] flex-col items-center gap-1.5 text-center" aria-live="polite">
        <p className="text-h3 text-ink">{t("looking")}</p>
        {lines.slice(0, shown).map((line) => (
          <p key={line} className="animate-[fade-in_500ms_ease-out] text-body text-muted motion-reduce:animate-none">
            {line}
          </p>
        ))}
      </div>
      <button type="button" data-find-skip onClick={onSkip} className="text-body font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
        {t("anim.skip")}
      </button>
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
