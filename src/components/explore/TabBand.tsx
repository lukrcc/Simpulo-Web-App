"use client";

// Explore's sideways rows (CLAUDE.md "Explore – Bänder mit Reiter"): ONE shape for all of them – a full-width dark band (--tab-band-bg) that
// starts ~24px over the cards, with a higher "tab" on the left carrying the title (the same language as the House cards' tab, mirrored): from the
// window's left edge to just after the title (which stands on the page edge), a soft convex corner on top, then a concave corner down into the
// band's lower top edge. Right of the tab the page stays light – room for the row's aside ("See all →", the greeting), bottom-aligned with the
// band's top edge. Drawn as one SVG path from the measured sizes (ResizeObserver), so it scales cleanly.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { tabSCurve } from "@/components/ui/notch";
import { cn } from "@/lib/utils";

/** Room after the title inside the tab (px), before the S-curve begins. */
const TAB_PAD = 20;

/** The tab and band as one path: flat over the tab, then the House cards' S-curve (tabSCurve, scaled to the step) down into the band's top. */
function tabPath(width: number, height: number, tabRight: number, lowTop: number): string {
  if (width <= 0 || height <= 0 || lowTop <= 0) return "";
  const c = lowTop / 2;
  return [`M0,0`, `H${tabRight - c}`, tabSCurve(tabRight, 0, lowTop), `H${width}`, `V${height}`, `H0`, "Z"].join(" ");
}

export function TabBand({ id, title, icon, aside, children, className }: { id: string; title: string; icon?: string; /** Right of the tab, on the light page, bottom-aligned with the band's top */ aside?: ReactNode; children: ReactNode; className?: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [geo, setGeo] = useState({ w: 0, h: 0, tab: 0, low: 0 });
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const t = titleRef.current?.getBoundingClientRect();
      const hd = head.current?.getBoundingClientRect();
      if (!t || !hd) return;
      setGeo({ w: box.width, h: box.height, tab: Math.round(t.right - box.left + TAB_PAD), low: Math.round(hd.bottom - box.top) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (titleRef.current) ro.observe(titleRef.current);
    if (head.current) ro.observe(head.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={frame}
      data-tab-band={id}
      className={cn("relative w-[calc(100vw-var(--scrollbar-w,0px))]", "mx-[calc(50%_-_(100vw_-_var(--scrollbar-w,0px))/2)]", className)}
    >
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" width={geo.w} height={geo.h}>
        <path d={tabPath(geo.w, geo.h, geo.tab, geo.low)} fill="var(--tab-band-bg)" />
      </svg>
      <section aria-labelledby={`shelf-${id}`} className="page-container explore-width relative">
        {/* The head: the title in the tab (light type), the aside right on the light page – both end on the band's top edge. */}
        <div ref={head} className="flex min-h-11 items-end justify-between gap-4">
          <h2 ref={titleRef} id={`shelf-${id}`} className="on-dark-band flex min-w-0 flex-wrap items-baseline gap-x-2.5 self-center py-1.5 text-h3 text-ink">
            <span>{title}</span>
            {icon && <span aria-hidden>{icon}</span>}
          </h2>
          {aside && <div className="shrink-0 pb-1.5">{aside}</div>}
        </div>
        {/* The cards: 24px under the band's top, ~28px room under them. */}
        <div className="on-dark-band pb-7 pt-6">{children}</div>
      </section>
    </div>
  );
}
