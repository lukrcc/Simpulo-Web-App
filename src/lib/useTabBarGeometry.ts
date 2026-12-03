"use client";

import { useEffect, useState } from "react";

export type TabBarGeometry = { left: number; width: number; bottom: number; top: number; height: number };

/**
 * The tab bar's place (left, width, how far its top is from the window's foot, its top and height) – followed on resize; null without a tab
 * bar. One source for whatever sits beside or above it (HouseActionBar, PageActionCapsule) – never a fixed number.
 */
export function useTabBarGeometry(): TabBarGeometry | null {
  const [geo, setGeo] = useState<TabBarGeometry | null>(null);
  useEffect(() => {
    let bar: HTMLElement | null = null;
    let observer: ResizeObserver | null = null;
    let raf = 0;
    const measure = () => {
      if (!bar || !bar.isConnected) return setGeo(null);
      const r = bar.getBoundingClientRect();
      if (r.width === 0) return setGeo(null);
      setGeo({ left: Math.round(r.left), width: Math.round(r.width), bottom: Math.round(window.innerHeight - r.top), top: Math.round(r.top), height: Math.round(r.height) });
    };
    // The tab bar is portaled to <body> once hydrated – look for it a few frames (about 2s); none: logged out, no tab bar here.
    let tries = 0;
    const find = () => {
      bar = document.querySelector<HTMLElement>("nav[data-tab-bar]");
      if (!bar) {
        if (++tries < 120) raf = requestAnimationFrame(find);
        return;
      }
      observer = new ResizeObserver(measure);
      observer.observe(bar);
      measure();
    };
    find();
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return geo;
}

