"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * The card's whole silhouette as one path: a rounded rectangle (corner radius `r`) with the host tab's notch cut out
 * of the top-left – the tab is `tabW` × `tabH`, its own bottom-right corner and the two concave corners next to it
 * are tabH / 2 round (20px for the 40px tab). No tab (tabW 0): a plain rounded rectangle; a tab too wide for the card:
 * the notch spans the whole top edge.
 */
/**
 * The tab's S-curve (CLAUDE.md "Explore – Bänder mit Reiter"): from (x − c, yFrom) a quarter round to (x, middle), then the opposite quarter to
 * (x + c, yTo), c = half the step – convex at the tab's corner, concave into the lower edge (or the other way round going up). The House cards'
 * notch and Explore's tab bands both draw it, only scaled.
 */
export function tabSCurve(x: number, yFrom: number, yTo: number): string {
  const n = (v: number) => Math.round(v * 100) / 100;
  const c = Math.abs(yTo - yFrom) / 2;
  const down = yTo > yFrom;
  return `A${n(c)},${n(c)} 0 0 ${down ? 1 : 0} ${n(x)},${n((yFrom + yTo) / 2)} A${n(c)},${n(c)} 0 0 ${down ? 0 : 1} ${n(x + c)},${n(yTo)}`;
}

export function notchPath(w: number, h: number, tabW: number, tabH: number, r: number): string {
  const n = (v: number) => Math.round(v * 100) / 100;
  if (tabW <= 0 || tabH <= 0) {
    return `M${n(r)},0 H${n(w - r)} A${n(r)},${n(r)} 0 0 1 ${n(w)},${n(r)} V${n(h - r)} A${n(r)},${n(r)} 0 0 1 ${n(w - r)},${n(h)} H${n(r)} A${n(r)},${n(r)} 0 0 1 0,${n(h - r)} V${n(r)} A${n(r)},${n(r)} 0 0 1 ${n(r)},0 Z`;
  }
  const c = tabH / 2;
  // A tab as wide as the card (tiny previews): the notch takes the whole top – the card starts below the tab.
  if (tabW + c >= w - r) {
    return `M${n(c)},${n(tabH)} H${n(w - r)} A${n(r)},${n(r)} 0 0 1 ${n(w)},${n(tabH + r)} V${n(h - r)} A${n(r)},${n(r)} 0 0 1 ${n(w - r)},${n(h)} H${n(r)} A${n(r)},${n(r)} 0 0 1 0,${n(h - r)} V${n(tabH + c)} A${n(c)},${n(c)} 0 0 1 ${n(c)},${n(tabH)} Z`;
  }
  return [
    `M${n(tabW + c)},0`,
    `H${n(w - r)}`,
    `A${n(r)},${n(r)} 0 0 1 ${n(w)},${n(r)}`,
    `V${n(h - r)}`,
    `A${n(r)},${n(r)} 0 0 1 ${n(w - r)},${n(h)}`,
    `H${n(r)}`,
    `A${n(r)},${n(r)} 0 0 1 0,${n(h - r)}`,
    // Up the left edge, round the card's corner below the tab (convex for the card, concave for the page) …
    `V${n(tabH + c)}`,
    `A${n(c)},${n(c)} 0 0 1 ${n(c)},${n(tabH)}`,
    // … along the tab's bottom and around its bottom-right corner (concave for the card) …
    `H${n(tabW - c)}`,
    // … and round the card's corner right of the tab into the top edge – the S-curve.
    tabSCurve(tabW, tabH, 0),
    "Z",
  ].join(" ");
}

/**
 * Clips `clipRef` (the card's image, gradient and overlays – one element) to the notched silhouette around the host
 * tab ([data-card-tab]) inside `frameRef`. The tab is a sibling of the clipped element, on the page background; the
 * frame is what scales on hover, so card and notch always move as one. Measured (and re-measured on resize) in the
 * frame's own, untransformed coordinates (offset sizes, so a scale or 3D rotation on the way doesn't count). Until then (server render,
 * before hydration) `data-notch` is "pending" and the card leaves its top 40px out (globals.css) – nothing page-coloured covers anything.
 */
export function useNotchClip(
  frameRef: RefObject<HTMLElement | null>,
  clipRef: RefObject<HTMLElement | null>,
  /** Changes when a different tab is shown (another host, another name width) – measure again */
  tabKey?: string,
) {
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const clip = clipRef.current;
    if (!frame || !clip) return;
    const tab = frame.querySelector<HTMLElement>("[data-card-tab]");
    const update = () => {
      const w = clip.offsetWidth;
      const h = clip.offsetHeight;
      if (w === 0 || h === 0) return;
      const radius = parseFloat(getComputedStyle(clip).borderBottomRightRadius) || 0;
      let tabW = 0;
      let tabH = 0;
      // A hidden tab (md:hidden) has no box: then the card is a plain rounded rectangle.
      if (tab && tab.getClientRects().length > 0) {
        tabW = tab.offsetWidth;
        tabH = tab.offsetHeight;
      }
      const path = notchPath(w, h, tabW, tabH, Math.min(radius, w / 2, h / 2));
      clip.style.clipPath = `path("${path}")`;
      // The same path as a mask (CLAUDE.md "Aussparung der House-Karten ist eine echte Maske"): a mask also cuts composited content inside
      // the card (the photo scroller, the blurred copies) while the frame scales on hover – the notch never shows the card's own surface.
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'><path d='${path}'/></svg>`;
      const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      clip.style.setProperty("mask-image", mask);
      clip.style.setProperty("-webkit-mask-image", mask);
      clip.style.setProperty("mask-size", "100% 100%");
      clip.style.setProperty("-webkit-mask-size", "100% 100%");
      clip.style.setProperty("mask-repeat", "no-repeat");
      clip.style.setProperty("-webkit-mask-repeat", "no-repeat");
      // The card's inner edge (HouseCard's [data-card-edge]): the same outline, in the same pixels.
      const edge = clip.querySelector<SVGSVGElement>(":scope > [data-card-edge]");
      if (edge) {
        edge.setAttribute("viewBox", `0 0 ${w} ${h}`);
        edge.firstElementChild?.setAttribute("d", path);
      }
      frame.dataset.notch = "ready";
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(clip);
    if (tab) observer.observe(tab);
    return () => observer.disconnect();
  }, [frameRef, clipRef, tabKey]);
}
