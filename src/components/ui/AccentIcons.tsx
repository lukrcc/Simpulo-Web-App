// Icons with ONE accent detail (CLAUDE.md "Akzentfarbe Orange als System"): Lucide's own paths and stroke, the detail drawn in --accent.
// Orange means "where you are" and "new": in the top bar the detail is always orange (the bar's two ways in); in the tab bar only on the
// page you're on (`active`), and only from 744px – phones keep the plain icon. The detail's colour fades in 150ms.
import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

type Props = SVGProps<SVGSVGElement> & { active?: boolean; strokeWidth?: number };

function Svg({ children, strokeWidth = 1.75, active, ...props }: Props) {
  void active;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...props}>
      {children}
    </svg>
  );
}

/** The accent part: always orange (top bar), or orange from 744px while active (tab bar). */
const always = "text-(--accent)";
const tabAccent = (active?: boolean) => cn("transition-colors duration-150 motion-reduce:transition-none", active && "md:text-(--accent)");

/** Find my people: the front person in the text colour, the second one in --accent. */
export function PeopleAccent(props: Props) {
  return (
    <Svg {...props}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <g className={always}>
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </g>
    </Svg>
  );
}

/** Open a House: the house in the text colour, its plus in --accent (Lucide's house-plus). */
export function HousePlusAccent(props: Props) {
  return (
    <Svg {...props}>
      <path d="M12.35 21H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v2.35" />
      <path d="M14.8 12.4A1 1 0 0 0 14 12h-4a1 1 0 0 0-1 1v8" />
      <g className={always}>
        <path d="M15 18h6" />
        <path d="M18 15v6" />
      </g>
    </Svg>
  );
}

/** Houses (tab): the house, its door the accent. */
export function HouseTab({ active, ...props }: Props) {
  return (
    <Svg {...props}>
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path className={tabAccent(active)} d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    </Svg>
  );
}

/** Places (tab): the map pin, its dot the accent. */
export function PlaceTab({ active, ...props }: Props) {
  return (
    <Svg {...props}>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle className={tabAccent(active)} cx="12" cy="10" r="3" />
    </Svg>
  );
}

/** Manage (tab): the calendar, its tick the accent. */
export function ManageTab({ active, ...props }: Props) {
  return (
    <Svg {...props}>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
      <path className={tabAccent(active)} d="m9 16 2 2 4-4" />
    </Svg>
  );
}

/** Explore (tab, from 744px): the compass, its needle the accent (CLAUDE.md "Obere Leiste final"). */
export function CompassTab({ active, ...props }: Props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="10" />
      <path className={tabAccent(active)} d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
    </Svg>
  );
}

/** People (tab, from 744px – CLAUDE.md "People-Tab"): three people (Lucide's users-round group), the one in the middle the accent. Unlike
 *  Find my people's two people side by side. */
export function PeopleTab({ active, ...props }: Props) {
  return (
    <Svg {...props}>
      <path d="M22 10.5a3.5 3.5 0 0 0-5.507-2.868" />
      <circle cx="18.5" cy="4.5" r="2.5" />
      <path d="M7.507 7.632A3.5 3.5 0 0 0 2 10.5" />
      <circle cx="5.5" cy="4.5" r="2.5" />
      <g className={tabAccent(active)}>
        <path d="M17 21a5 5 0 0 0-10 0" />
        <circle cx="12" cy="13" r="3" />
      </g>
    </Svg>
  );
}
