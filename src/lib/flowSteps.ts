"use client";

// The flows' steps in the browser's history (CLAUDE.md "Obere Leiste Feinschliff" › Zurück-Logik): Find my people (/go) and Open a House
// (/create) write their step into the address (?at=<step>), one history entry per step forward – so the browser's back goes step by step –
// and tell the top bar whether there is a step to go back to (useFlowBack): then its button top left is ←, at the first step ✕.
import { useEffect, useRef, useSyncExternalStore } from "react";

const PARAM = "at";

type Back = (() => void) | null;
let current: Back = null;
const listeners = new Set<() => void>();

/** The open flow says how to go one step back (null at its first step). */
export function setFlowBack(back: Back) {
  if (current === back) return;
  current = back;
  for (const l of listeners) l();
}

/** The top bar's ✕/←: one step back, or null (leave the flow). Server and hydration: null. */
export function useFlowBack(): Back {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}

/**
 * Keeps a flow's step in the address and the history: a step forward pushes an entry, the browser's back (popstate) brings the step back
 * through `apply`. Returns `stepBack(target)`: the history's back when the entry before is that step, else straight to it (replacing the
 * current entry – the history never grows backwards).
 */
export function useStepHistory(step: string, apply: (step: string) => void, enabled = true): (target: string) => void {
  const prev = useRef<string | null>(null);
  const replace = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const url = new URL(window.location.href);
    const before = prev.current;
    prev.current = step;
    if (url.searchParams.get(PARAM) === step) return;
    url.searchParams.set(PARAM, step);
    if (before === null || replace.current) {
      replace.current = false;
      window.history.replaceState(window.history.state, "", url);
      return;
    }
    window.history.pushState({ ...window.history.state, simpuloPrev: before }, "", url);
  }, [step, enabled]);
  const onPop = useRef(apply);
  useEffect(() => {
    onPop.current = apply;
  });
  useEffect(() => {
    if (!enabled) return;
    const pop = () => {
      const raw = new URL(window.location.href).searchParams.get(PARAM);
      if (raw === null) return;
      prev.current = raw;
      onPop.current(raw);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [enabled]);
  return (target: string) => {
    if (!enabled) return apply(target);
    if ((window.history.state as { simpuloPrev?: string } | null)?.simpuloPrev === target) window.history.back();
    else {
      replace.current = true;
      apply(target);
    }
  };
}
