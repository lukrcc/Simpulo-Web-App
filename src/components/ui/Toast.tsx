"use client";

import { Bell, CircleCheck } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { GlassPanel } from "@/components/ui/GlassPanel";

type ToastTone = "done" | "notify";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
  /** The message is a link to here */
  href?: string;
  action?: ToastAction;
  placement: "top" | "bottom";
  /** Shown only while the path starts with this (e.g. "/create") – leaving the page takes it away at once */
  onlyOn?: string;
}

/** A small text button after the message, e.g. "Undo"; pressing it closes the toast. */
interface ToastAction {
  label: string;
  onClick: () => void;
}

/**
 * `href`: the message links there. `options.action`: "Declined · Undo"; `options.ms`: how long it stays (default 4s); `options.placement`:
 * "bottom" – centred at the bottom, for a quiet confirmation (Settings' "Saved").
 */
type ShowToast = (message: string, tone?: ToastTone, href?: string, options?: { action?: ToastAction; ms?: number; placement?: "top" | "bottom"; onlyOn?: string }) => void;

const ToastContext = createContext<ShowToast | null>(null);

const TOAST_MS = 4000;

/**
 * One toast at a time, answering what you just did: top right under the header, glass, gone after 4s; a new one takes its place. What
 * happens elsewhere goes to the bell (and in dev to the Dev menu's log), never here.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = useCallback<ShowToast>((message, tone = "done", href, options) => {
    nextId.current += 1;
    setToast({ id: nextId.current, message, tone, href, action: options?.action, placement: options?.placement ?? "top", onlyOn: options?.onlyOn });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), options?.ms ?? TOAST_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* usePathname suspends on dynamic routes during the prerender ("Blocking Route") – the toast reads it in its own boundary; the
          fallback is nothing (no toast before the page is there). */}
      <Suspense fallback={null}>
        <ToastView toast={toast} onDismiss={dismiss} />
      </Suspense>
    </ToastContext.Provider>
  );
}

/** The toast itself. A toast bound to a page (onlyOn) is never shown anywhere else (CLAUDE.md "Draft restored nur im Open-a-House-Flow"). */
function ToastView({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  const pathname = usePathname();
  const shown = toast && (!toast.onlyOn || pathname.startsWith(toast.onlyOn)) ? toast : null;
  return (
      <div
        aria-live="polite"
        className={
          shown?.placement === "bottom"
            ? "pointer-events-none fixed bottom-[calc(var(--bottom-clear)+24px)] left-1/2 z-[80] flex w-[min(380px,calc(100vw-2*var(--page-margin)))] -translate-x-1/2 justify-center"
            : "pointer-events-none fixed right-(--page-margin) top-[calc(var(--header-total)+8px)] z-[80] w-[min(380px,calc(100vw-2*var(--page-margin)))]"
        }
      >
        {shown && (
          <GlassPanel key={shown.id} className="animate-toast-in flex items-start gap-2 rounded-[20px]! px-4 py-3 text-body font-medium text-ink">
            {shown.tone === "notify" ? <Bell className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />}
            {shown.href ? (
              <a href={shown.href} className="pointer-events-auto min-w-0 underline underline-offset-4">
                {shown.message}
              </a>
            ) : (
              <span className="min-w-0">{shown.message}</span>
            )}
            {shown.action && (
              <>
                <span aria-hidden className="text-muted">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    shown.action?.onClick();
                  }}
                  className="pointer-events-auto -my-1 -mr-1 rounded-full px-2 py-1 font-semibold text-ink transition-colors duration-150 hover:bg-ink/6 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
                >
                  {shown.action.label}
                </button>
              </>
            )}
          </GlassPanel>
        )}
      </div>
  );
}

export function useToast(): ShowToast {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error("useToast must be used inside <ToastProvider>");
  return showToast;
}
