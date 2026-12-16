"use client";

import { Check, MapPin, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type KeyboardEvent } from "react";
import { formInput } from "@/components/form/FormLayout";
import { worldPlaces } from "@/lib/places";
import type { SearchPlace } from "@/lib/savedSearches";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/ui/Sheet";
import { useIsPhone } from "@/lib/useMediaQuery";

export type PlacePick = { kind: "place"; place: SearchPlace } | { kind: "text"; text: string };

/**
 * Open a House's "Where": cities, regions and countries worldwide (lib/places.ts › worldPlaces), each with the same pin – the place bold,
 * its country muted. Nothing that fits: what was typed can be used as it is (free text).
 */
export function PlaceSearch({ id, onPick, selected }: { id: string; onPick: (pick: PlacePick) => void; /** The place picked before – marked in the list (Start a House "Where?") */ selected?: string }) {
  const t = useTranslations("create.flow");
  const phone = useIsPhone();
  const [open, setOpen] = useState(false);
  if (!phone) return <PlaceSearchInline id={id} onPick={onPick} selected={selected} />;
  // Phones: a field-like button that opens the search as a full-height sheet – the field on top with the keyboard up, the places under it.
  return (
    <>
      <button id={id} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={cn(formInput, "flex items-center gap-2 text-left text-muted")}>
        <Search aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{t("searchPlaceholder")}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("searchLabel")} fullOnPhone>
        <PlaceSearchInline
          id={`${id}-sheet`}
          selected={selected}
          autoFocus
          onPick={(pick) => {
            setOpen(false);
            onPick(pick);
          }}
        />
      </Sheet>
    </>
  );
}

function PlaceSearchInline({ id, onPick, autoFocus = false, selected }: { id: string; onPick: (pick: PlacePick) => void; autoFocus?: boolean; selected?: string }) {
  const t = useTranslations("create.flow");
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const typed = query.trim();
  // Nothing typed: the popular places – the one picked before first when it isn't among them (marked).
  const sel = selected?.trim().toLowerCase() ?? "";
  const popular = worldPlaces.popular();
  const picked = sel && !popular.some((p) => p.name.toLowerCase() === sel) ? worldPlaces.search(selected!.split(",")[0].trim()).find((p) => p.name.toLowerCase() === sel.split(",")[0].trim()) : undefined;
  const hits = typed ? worldPlaces.search(typed) : [...(picked ? [picked] : []), ...popular].slice(0, Math.max(popular.length, 1));
  const isSelected = (name: string) => Boolean(sel) && (name.toLowerCase() === sel || name.toLowerCase() === sel.split(",")[0].trim());
  const exact = hits.some((p) => p.name.toLowerCase() === typed.toLowerCase());
  const rows: PlacePick[] = [...hits.map((place): PlacePick => ({ kind: "place", place })), ...(typed && !exact ? [{ kind: "text", text: typed } as PlacePick] : [])];
  const pick = (row: PlacePick | undefined) => {
    if (!row) return;
    onPick(row);
    setQuery("");
  };
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(rows.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && rows.length > 0) {
      e.preventDefault();
      pick(rows[Math.min(active, rows.length - 1)]);
    }
  }
  return (
    <div>
      <input
        id={id}
        role="combobox"
        aria-expanded={rows.length > 0}
        aria-controls={listId}
        aria-label={t("searchLabel")}
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        placeholder={t("searchPlaceholder")}
        className={formInput}
      />
      <ul id={listId} role="listbox" aria-label={t("searchLabel")} className="mt-2 space-y-0.5">
        {rows.map((row, i) => (
          <li key={row.kind === "place" ? row.place.id : `text:${row.text}`} role="option" aria-selected={row.kind === "place" && isSelected(row.place.name) ? true : i === active}>
            <button
              type="button"
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(row)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150", row.kind === "place" && isSelected(row.place.name) ? "bg-ink/8" : i === active ? "bg-ink/5" : "hover:bg-ink/5")}
            >
              <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
              {row.kind === "place" ? (
                <span className="min-w-0 truncate text-body">
                  <span className="font-semibold text-ink">{row.place.name}</span>
                  {row.place.country && row.place.country !== row.place.name && <span className="text-muted"> · {row.place.country}</span>}
                </span>
              ) : (
                <span className="min-w-0 truncate text-body text-ink">{t("useTyped", { query: row.text })}</span>
              )}
              {row.kind === "place" && isSelected(row.place.name) && <Check aria-label={t("picked")} className="ml-auto size-4 shrink-0 text-ink" />}
            </button>
          </li>
        ))}
      </ul>
      {typed && hits.length === 0 && <p className="mt-1 px-3 text-small text-muted">{t("noMatch")}</p>}
    </div>
  );
}
