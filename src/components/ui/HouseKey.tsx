// "Your rentals" (CLAUDE.md "Eigentümer-Onboarding vereinfacht"): a house with a key – lucide has no such icon, so lucide's House with a small
// key drawn in the door, same 24 grid, same stroke (currentColor), sized like any lucide icon by its className.
import type { SVGProps } from "react";

export function HouseKey({ strokeWidth = 2, ...props }: SVGProps<SVGSVGElement> & { strokeWidth?: number | string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <circle cx="10" cy="14.5" r="2" />
      <path d="m11.5 16 3 3" />
      <path d="m13.5 18 1-1" />
    </svg>
  );
}
