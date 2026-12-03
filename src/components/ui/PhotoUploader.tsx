"use client";

import { ImagePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { cn } from "@/lib/utils";
import { Img } from "./Img";

const DEFAULT_SLOTS = 3;
const slotLabel = (slot: number) => (slot === 0 ? "slotFace" : "slotActivity");

interface PhotoUploaderProps {
  /** Filled slots in order (no gaps); [0] is the face photo. */
  photos: string[];
  onChange: (photos: string[]) => void;
  /** Number of slots (3 in the create stepper, 5 on Edit profile) */
  slots?: number;
  /** "profile": "Face" as a glass chip on the first photo, "Add photo" on empty (dashed) ones, all slots in one row. "house": "Add photo" on empty ones, none required */
  labels?: "stepper" | "profile" | "house";
}

const isObjectUrl = (url: string) => url.startsWith("blob:");

/**
 * 4:5 photo slots (three by default): tap to pick (or replace), × to remove, drag to reorder on desktop.
 * Mock: files are only read via URL.createObjectURL and kept in state – nothing is uploaded.
 */
export function PhotoUploader({ photos, onChange, slots = DEFAULT_SLOTS, labels = "stepper" }: PhotoUploaderProps) {
  const profile = labels === "profile";
  const house = labels === "house";
  const t = useTranslations("common.ui.photoUploader");
  const inputRef = useRef<HTMLInputElement>(null);
  /** Which slot the file picker was opened for. */
  const targetSlot = useRef(0);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  function pick(slot: number) {
    targetSlot.current = slot;
    inputRef.current?.click();
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    const url = URL.createObjectURL(file);
    const next = [...photos];
    const slot = targetSlot.current;
    if (slot < next.length) {
      if (isObjectUrl(next[slot])) URL.revokeObjectURL(next[slot]);
      next[slot] = url; // replace
    } else {
      next.push(url); // fill the next free slot
    }
    onChange(next.slice(0, slots));
  }

  function remove(slot: number) {
    if (isObjectUrl(photos[slot])) URL.revokeObjectURL(photos[slot]);
    onChange(photos.filter((_, i) => i !== slot));
  }

  function drop(e: DragEvent, slot: number) {
    e.preventDefault();
    if (dragFrom === null) return;
    const to = Math.min(slot, photos.length - 1);
    if (to !== dragFrom) {
      const next = [...photos];
      const [moved] = next.splice(dragFrom, 1);
      next.splice(to, 0, moved);
      onChange(next);
    }
    setDragFrom(null);
  }

  return (
    <div>
      <div className={cn("grid gap-3", profile ? (slots === 1 ? "grid-cols-1" : "grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))] items-end") : cn("grid-cols-3", slots > 3 && "sm:grid-cols-5"))}>
        {Array.from({ length: slots }, (_, slot) => {
          const src = photos[slot];
          return (
            <div
              key={slot}
              onDragOver={(e) => dragFrom !== null && e.preventDefault()}
              onDrop={(e) => drop(e, slot)}
              className="min-w-0"
            >
              <div
                draggable={Boolean(src)}
                onDragStart={() => setDragFrom(slot)}
                onDragEnd={() => setDragFrom(null)}
                className={cn(
                  "group relative aspect-4/5 overflow-hidden rounded-2xl",
                  src ? "cursor-grab bg-line active:cursor-grabbing" : "border-2 border-dashed",
                  !src && (house || profile ? "border-ink/15" : slot === 0 ? "border-line bg-bg" : "border-line bg-surface"),
                  dragFrom === slot && "opacity-50",
                )}
              >
                {src ? (
                  <>
                    <Img src={src} alt={house ? "" : t(slotLabel(slot))} fill sizes="200px" className="pointer-events-none object-cover" />
                    <button
                      type="button"
                      onClick={() => pick(slot)}
                      aria-label={t("replace", { index: slot + 1 })}
                      className="absolute inset-0"
                    />
                    <button
                      type="button"
                      onClick={() => remove(slot)}
                      aria-label={t("remove", { index: slot + 1 })}
                      className="on-image absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full"
                    >
                      <X className="size-3.5" />
                    </button>
                    {/* Profile: "Face" as a small glass chip on the first photo. */}
                    {profile && slot === 0 && <span className="on-image pointer-events-none absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-small text-on-image">{t("face")}</span>}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => pick(slot)}
                    className="flex size-full flex-col items-center justify-center gap-1.5 p-2 text-center text-muted"
                  >
                    <ImagePlus className={cn("size-6", slot === 0 && !house && "text-ink")} aria-hidden />
                    {/* Profile (CLAUDE.md "Profil: Wie ist es …"): slot 1 "Your face", slots 2–3 "Show your life" (optional). */}
                    <span className="text-small font-medium">{profile ? t(slot === 0 ? "slotFace" : "slotLife") : house ? t("addPhoto") : t(slotLabel(slot))}</span>
                    {profile && slot > 0 && <span className="text-small text-muted">{t("optional")}</span>}
                    {slot === 0 && !profile && !house && <span className="text-eyebrow uppercase text-ink/55">{t("required")}</span>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!profile && photos.length > 1 && <p className="mt-2 hidden text-small text-muted md:block">{t("reorderHint")}</p>}
      <input ref={inputRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
    </div>
  );
}
