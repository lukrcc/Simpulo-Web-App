// The owners' area flag (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): on in dev and demo, off in production. Server-safe (no client module)
// – server pages (/owner, /places/new) read it too. config/platform.ts OWNER_PLACES_ENABLED and lib/flags.ts PLACES_OWNER point here.
import { APP_MODE } from "./appMode";

export const PLACES_OWNER: boolean = APP_MODE !== "production";
