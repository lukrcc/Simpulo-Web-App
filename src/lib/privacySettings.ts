import { PRIVACY_DEFAULTS, showsOnHousePages } from "@/config/privacy";
import { hidesPhotoUntilAccepted } from "@/lib/privacy";
import { openToNewCrews } from "@/lib/suggestions";
import type { User } from "./types";

type Privacy = NonNullable<User["privacy"]>;

/**
 * Settings › Privacy & safety (CLAUDE.md "Settings › Privacy & safety – stark vereinfacht"): few controls, each writing the older keys it
 * replaces – everything that reads privacy (lib/privacy.ts, config/privacy.ts, lib/suggestions.ts, lib/nearby.ts) keeps working unchanged:
 *   profileVisibleTo  "members" | "crews"  → showOnHousePages, hidePhotoUntilAccepted, photoSignedInOnly (logged out / Google: initials)
 *   showOnProfile.age                      → showAge
 *   showOnProfile.socials                  → socialsPublic
 *   showOnProfile.people                   → showPeople, onProfilesLived, onProfilesFriends (and the old showOnProfiles stays as it was)
 *   hostPage                               → hostPageInSearch
 *   foundBySamePlans                       → showPlans, openToNewCrews.through, openToNewCrews.plans
 *   showWhere "off" | "country" | "city"   → showWhere ("hidden" · unset · "city") and nearby (on only with "city")
 *   messages "everyone" | "house"          → messages (unset = afterRequest · "crew")
 */
export type ProfileVisibleTo = "members" | "crews";
export type WhereLevel = "off" | "country" | "city";

export interface PrivacyControls {
  profileVisibleTo: ProfileVisibleTo;
  age: boolean;
  socials: boolean;
  people: boolean;
  foundBySamePlans: boolean;
  showWhere: WhereLevel;
  messages: "everyone" | "house";
}

export function privacyControlsOf(me: User): PrivacyControls {
  const p = me.privacy;
  return {
    profileVisibleTo: !showsOnHousePages(me) || hidesPhotoUntilAccepted(me) ? "crews" : "members",
    age: p?.showAge ?? PRIVACY_DEFAULTS.showAge,
    socials: Boolean(p?.socialsPublic),
    people: p?.onProfilesLived ?? p?.showPeople ?? true,
    foundBySamePlans: p?.showPlans !== false && openToNewCrews(me).plans,
    showWhere: p?.showWhere === "hidden" ? "off" : p?.showWhere === "city" ? "city" : "country",
    messages: p?.messages === "crew" ? "house" : "everyone",
  };
}

/** The patch for User.privacy when one control changes. */
export function privacyPatch(me: User, change: Partial<PrivacyControls>): Privacy {
  const p: Privacy = { ...me.privacy };
  if (change.profileVisibleTo) {
    const crews = change.profileVisibleTo === "crews";
    p.showOnHousePages = !crews;
    p.hidePhotoUntilAccepted = crews;
    // Both: logged out and search engines (Google) only see initials – the photo needs a signed-in member.
    p.photoSignedInOnly = true;
  }
  if (change.age !== undefined) p.showAge = change.age;
  if (change.socials !== undefined) p.socialsPublic = change.socials;
  if (change.people !== undefined) {
    p.showPeople = change.people;
    p.onProfilesLived = change.people;
    p.onProfilesFriends = change.people;
  }
  if (change.foundBySamePlans !== undefined) {
    p.showPlans = change.foundBySamePlans;
    p.openToNewCrews = { through: change.foundBySamePlans, plans: change.foundBySamePlans };
  }
  if (change.showWhere) {
    p.showWhere = change.showWhere === "off" ? "hidden" : change.showWhere === "city" ? "city" : undefined;
    p.nearby = change.showWhere === "city";
  }
  if (change.messages) p.messages = change.messages === "house" ? "crew" : undefined;
  return p;
}
