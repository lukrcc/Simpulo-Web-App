// Named product flags (CLAUDE.md "Labor Teams (B2B)"). The switchable ones live in lib/featureFlags.ts (Dev menu, per browser); this file names
// their defaults as constants for code outside React.
import { DEFAULT_FLAGS } from "./featureFlags";

/** Teams (B2B): Simpulo for remote companies (Admin › Labore › Teams) – off, no function in the product yet. */
export const TEAMS_B2B: boolean = DEFAULT_FLAGS.teamsB2B;
