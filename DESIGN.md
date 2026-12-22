# DESIGN.md – feste UI-Regeln

Kurz und verbindlich. Details und Messwerte stehen in CLAUDE.md. Bei Widerspruch zwischen dieser Datei, CLAUDE.md und dem Code: nachfragen, nicht ändern.

## Flächen und Farben
- Farben nur über Tokens (`src/styles/tokens.css`), keine Hex-/rgba-Werte in Komponenten.
- **Dunkle Streifen** (`.band-dark`, `.row-strip`, `ui/RowTile.tsx`, `ui/DarkBand.tsx`): IMMER randlos über die volle Fensterbreite, keine Rundung, kein Rahmen. Der Inhalt steht auf `--page-gutter`. Farbe `--surface-dark`, Schrift `--on-dark` / `--on-dark-muted`.
- Keine weißen Boxen auf dunklem Grund.
- Keine Popups mit Blur: Panels und Menüs legen keine Unschärfe über die Seite, die Seite dahinter bleibt scharf.

## Navigation
- **Tab-Leiste** überall identisch und zentriert aufs Fenster: Houses · Places · Manage · Messages · Profile · Mond/Sonne (Hell/Dunkel). Telefone: Hell/Dunkel in Settings.
- **Such-Kapsel** nur auf `/houses` (auch `/`) und `/places` – eine Allowlist über die Marke `[data-search-page]`, kein Pfad-Vergleich in JS. Höhe = Tab-Leiste (`--bar-h`). Ab 744px eine Zeile, zentriert: [simpulo. 🔍] (öffnet Suche und Filter) · eine geteilte Kapsel „Find my people · Open a House“ (zwei gleiche Hälften; Places: „Find a place · Open a House here“) · ♡ – alle `--float-height` hoch, deckend, ohne Rand und Glanzkante, ein gemeinsamer Schatten. Ausgefüllt zeigt die erste Kapsel die Reise mit Zahl und ✕. Telefone: eine Kapsel unten über der Tab-Leiste (ohne Wortlogo, kurze Labels).
- **Saved ♡** nicht mehr in der Navigation: „Saved“ ist ein Bereich im Houses-Tab (`/you#saved`); das Herz nur auf Karten (oben rechts, bei Hover/Fokus oder wenn gemerkt) und in der Kopfzeile der House-Seite (CLAUDE.md „Merken als Beobachten“).
- **Keine Header auf anderen Seiten.** Detailseiten haben oben links einen runden Glas-Zurück-Button (44px, `BackCircle`) und mittig eine Kontext-Kapsel (z. B. die Orts-Kapsel auf `/places/[id]`, die Buchungs-Kapsel auf der House-Seite).

## Karten
- House-Karten tragen oben links die Aussparung (Cutout) – darin immer eine Person (Host, Besitzer bzw. Menschen, die hinwollen).
- **Places-Karten**: breit (16:9), 2 pro Reihe ab 744px, darunter 1; kein Herz, keine Badges, kein Hover-Zoom.
- **Hover:** Spotlight-Karten scale 0.98, alle anderen House-Karten scale 0.995 (mit leicht stärkerem Schatten). „Bewegung reduzieren“: keine Skalierung.

## Sprache
- App-Texte englisch (`src/lib/i18n/en.ts`), Admin-Texte deutsch (`src/lib/i18n/admin.de.ts`). Kein sichtbarer Text direkt im JSX.

## Abweichungen zum Code (Stand 11. Dez 2026, zu klären)
- Zurück-Button: im Code 48px (`--bar-h`-Höhe der Kopf-Kapseln), hier 44px vorgegeben.
