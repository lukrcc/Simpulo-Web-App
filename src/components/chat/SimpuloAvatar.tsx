// Simpulo as a sender (CLAUDE.md "Messages – Kopfzeile, ausklappbare Leiste, System-Karten leichter"): a black circle with a white "S" in
// Simpulo's display type – the Support chat's picture and the sender of every system message and card. No wordmark there any more.
import { cn } from "@/lib/utils";

export function SimpuloAvatar({ size, className }: { size: number; className?: string }) {
  return (
    <span
      aria-hidden
      data-simpulo-mark
      className={cn("flex shrink-0 select-none items-center justify-center rounded-full bg-(--surface-dark) font-bold leading-none text-(--on-dark)", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5), fontFamily: "var(--font-display), var(--font-sans)" }}
    >
      S
    </span>
  );
}
