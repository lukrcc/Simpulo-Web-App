// Mock Ist numbers for Admin › Vision › Launch-Strategie – only in dev and demo (USES_MOCK_DATA); production shows 0 until intents exist.
// TODO(backend): count intents, villas, forming groups and paid Houses of Season 1 from the data.
import type { LaunchStrategyKey } from "@/config/admin/launchStrategy";
import { USES_MOCK_DATA } from "@/lib/appMode";

const MOCK: Record<LaunchStrategyKey, number> = { intents: 186, villas: 6, groups: 4, houses: 0 };
const NONE: Record<LaunchStrategyKey, number> = { intents: 0, villas: 0, groups: 0, houses: 0 };

export const launchStrategyNumbers = (): Record<LaunchStrategyKey, number> => (USES_MOCK_DATA ? MOCK : NONE);
