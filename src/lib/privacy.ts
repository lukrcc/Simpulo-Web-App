// Who sees how much of a person – the ONE place for profiles (CLAUDE.md "Privatsphäre der Profile"): private, not anonymous. Nobody can be
// searched for (only Houses can); profiles live under an id that can't be guessed; logged out nobody sees a guest's face or name; signed in
// the crew shows first name, photo and interests; the full profile only to people of the same House and to a host the person asked to join.
// Hosts are public with first name, photo and a short profile. Last names never. With a real backend the same rules run on the server: what
// a viewer may not see never reaches their browser. The crew on cards and House pages: config/privacy.ts crewFaceMode (built on these rules).
import { isUnlisted } from "@/lib/launch";
import { PRIVACY_DEFAULTS } from "@/config/privacy";
import { sharesCrew } from "./profilePrivacy";
import type { StoreData } from "./store";
import type { Stay, User } from "./types";

/**
 * How much of a profile a viewer gets:
 * - full: themselves; someone who shares a House with them (host or crew); a host they asked to join (any request to that host's House)
 * - host: they host (an open or upcoming House) – first name, photo, short profile and their Houses, for everyone (logged out too)
 * - basic: signed in – first name, photo, interests (only if they show on House pages)
 * - private: logged out, or they turned "Show me on House pages" off – nothing but "This profile is private"
 */
export type ProfileVisibility = "full" | "host" | "basic" | "private";

/** Hosts publicly: an open, upcoming or past House on Explore (not only by link). Their host page is public. */
export const hostsPublicly = (data: Pick<StoreData, "stays">, userId: string) => data.stays.some((s) => s.hostId === userId && (s.status === "published" || s.status === "booked" || s.status === "completed") && !isUnlisted(s));

/** A request from `guestId` to a House `hostId` hosts – the host sees the full profile of who asks (also once declined: they asked). */
const askedHost = (data: StoreData, guestId: string, hostId: string) =>
  data.joinRequests.some((r) => r.userId === guestId && data.stays.some((s) => s.id === r.stayId && s.hostId === hostId) && r.status !== "invited");

export function getProfileVisibility(data: StoreData, subject: Pick<User, "id" | "privacy">, viewerId: string | null): ProfileVisibility {
  if (viewerId === subject.id) return "full";
  // A paused account (Settings › Your data › Pause account): nobody else sees the profile until it's back.
  if (subject.privacy?.paused) return "private";
  if (viewerId && (sharesCrew(data, subject.id, viewerId) || askedHost(data, subject.id, viewerId))) return "full";
  if (hostsPublicly(data, subject.id)) return "host";
  if (!viewerId) return "private";
  return (subject.privacy?.showOnHousePages ?? PRIVACY_DEFAULTS.showOnHousePages) ? "basic" : "private";
}

/** "Hide my photo until I'm accepted" (Settings › Privacy, default off): a host sees no photo on a request until they said yes. */
export const hidesPhotoUntilAccepted = (user: Pick<User, "privacy">) => user.privacy?.hidePhotoUntilAccepted ?? PRIVACY_DEFAULTS.hidePhotoUntilAccepted;

/**
 * The photo stays hidden from a host who has only a request from them (not yet accepted, no shared House) while "Hide my photo until I'm
 * accepted" is on – on the request and on the profile.
 */
export function photoHiddenFor(data: StoreData, subject: Pick<User, "id" | "privacy">, viewerId: string | null): boolean {
  if (!viewerId || viewerId === subject.id || !hidesPhotoUntilAccepted(subject)) return false;
  return askedHost(data, subject.id, viewerId) && !sharesCrew(data, subject.id, viewerId);
}

/** "Show my host page in search engines" (hosts only): off by default, on by default for Anchor creators. Everyone else: never indexed. */
export function hostPageInSearch(user: Pick<User, "privacy" | "hostTier">): boolean {
  return user.privacy?.hostPageInSearch ?? user.hostTier === "anchor";
}

// ─── Profile URLs: an id that can't be guessed ─────────────────────────────────────────────────────────────────────────────────

/** Salt of the mock's profile ids. TODO backend: a random id per account, stored with it (never derived from the account id). */
const PROFILE_SALT = "simpulo-profile-v1";

/** FNV-1a, 32 bit – twice with different seeds for 16 hex characters. */
function fnv(text: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** The profile's public id: 16 hex characters, no running number, no name ("/u/3f9c0a…"). */
export const profileIdOf = (userId: string) => fnv(`${PROFILE_SALT}:${userId}`, 0x811c9dc5) + fnv(`${userId}:${PROFILE_SALT}`, 0x9e3779b9);

/** The link to someone's profile – always this, never /u/{account id}. Your own is /profile. */
export const profileHref = (userId: string) => `/u/${profileIdOf(userId)}`;

/** The person behind a profile id; account ids (u5) don't open profiles. */
export function userByProfileId<T extends Pick<User, "id">>(users: readonly T[], profileId: string): T | undefined {
  return users.find((u) => profileIdOf(u.id) === profileId);
}

/**
 * A profile's page for search engines and link previews (logged out): a host's page is public – indexed only with "Show my host page in
 * search engines" –; a guest's profile shares nothing and is never indexed (noindex, nofollow).
 */
export function publicProfileMeta(user: Pick<User, "id" | "privacy" | "hostTier">, stays: readonly Pick<Stay, "hostId" | "status" | "visibility">[]): { host: boolean; index: boolean } {
  const host = hostsPublicly({ stays: stays as Stay[] }, user.id);
  return { host, index: host && hostPageInSearch(user) };
}

/**
 * The Houses someone hosts that this viewer may see (open or coming, published or booked, never unlisted) – from the profile's own view
 * (lib/profilePrivacy.ts profileViewFor, which already leaves out what this viewer mustn't see). The ONE count behind "Hosts {n} Houses"
 * on the profile and the hosted rows of its "Hosting & going" – so the two always agree.
 */
export function visibleHostedHouses(view: { hostingNow: readonly Stay[] }, userId: string, today: string): Stay[] {
  return view.hostingNow.filter((s) => s.hostId === userId && (s.status === "published" || s.status === "booked") && !isUnlisted(s) && s.endDate >= today);
}

/**
 * Private until a decision needs it (CLAUDE.md "Sichtbarkeit aller Profil-Angaben"). Who looks at a profile, the closest tie first:
 * self · sameHouseCrew (a House together, host or crew) · friend · livedWith · hostReviewingRequest (they asked to join your House) ·
 * signedIn · anonymous. Every profile, card and list asks `canSee` – nothing else decides.
 */
export type ViewContext = "anonymous" | "signedIn" | "hostReviewingRequest" | "livedWith" | "friend" | "sameHouseCrew" | "self";
export type ProfileField = "firstName" | "photo" | "bio" | "living" | "numbers" | "verified" | "sharedPeople" | "socials" | "location" | "beenTo" | "peopleList" | "lastName" | "exactAge";

const livedWithEachOther = (data: StoreData & { livedWith?: Array<{ userId: string; otherUserId: string }> }, a: string, b: string) => (data.livedWith ?? []).some((l) => (l.userId === a && l.otherUserId === b) || (l.userId === b && l.otherUserId === a));
const friendsWith = (data: StoreData, a: string, b: string) => Boolean(data.users.find((u) => u.id === a)?.friendIds?.includes(b) || data.users.find((u) => u.id === b)?.friendIds?.includes(a));

export function viewContextOf(data: StoreData & { livedWith?: Array<{ userId: string; otherUserId: string }> }, subjectId: string, viewerId: string | null): ViewContext {
  if (!viewerId) return "anonymous";
  if (viewerId === subjectId) return "self";
  if (sharesCrew(data, subjectId, viewerId)) return "sameHouseCrew";
  if (friendsWith(data, subjectId, viewerId)) return "friend";
  if (livedWithEachOther(data, subjectId, viewerId)) return "livedWith";
  if (askedHost(data, subjectId, viewerId)) return "hostReviewingRequest";
  return "signedIn";
}

/** The Dev menu's "View as" as a context (host = a host reviewing their request, crew = the same House). */
export const viewAsContext = (viewAs: "anonymous" | "signedIn" | "host" | "crew" | "friend" | null): ViewContext | null =>
  viewAs === "host" ? "hostReviewingRequest" : viewAs === "crew" ? "sameHouseCrew" : viewAs;

const CLOSE: readonly ViewContext[] = ["self", "sameHouseCrew", "livedWith", "friend"];

export function canSee(data: Pick<StoreData, "stays">, subject: Pick<User, "id" | "privacy" | "hostTier">, field: ProfileField, ctx: ViewContext): boolean {
  if (subject.privacy?.paused && ctx !== "self") return field === "verified";
  const publicHost = hostsPublicly(data, subject.id);
  switch (field) {
    case "verified":
      return true;
    case "firstName":
    case "photo":
    case "bio":
    case "living":
    case "numbers":
      // A public host: signed-in people see the profile (logged out only with "Show my host page in search engines"); else from a request on.
      if (ctx === "anonymous") return publicHost && hostPageInSearch(subject);
      if (ctx === "signedIn") return publicHost;
      return true;
    case "sharedPeople":
      return ctx !== "anonymous";
    case "socials":
      return CLOSE.includes(ctx) || (publicHost && Boolean(subject.privacy?.socialsPublic) && ctx !== "anonymous");
    case "location":
      return CLOSE.includes(ctx) && (ctx === "self" || subject.privacy?.showWhere !== "hidden");
    case "beenTo":
    case "peopleList":
      return ctx === "self";
    case "lastName":
    case "exactAge":
      return false;
  }
}

/** "Now in …" as the person allows it: the city, the country (default) or nothing – only for close ties (canSee "location"). */
export function locationLabel(subject: Pick<User, "privacy" | "country">, ctx: ViewContext, city: string | null): string | null {
  const mode = subject.privacy?.showWhere ?? "country";
  if (ctx !== "self" && mode === "hidden") return null;
  return mode === "city" || ctx === "self" ? (city ?? subject.country) : subject.country;
}

/** Whether a person may appear on someone else's profile (their face in "people you both know"): as Lived with only if they allow it (default
 *  off), as a friend unless they turned it off (default on). */
export const appearsOnProfiles = (person: Pick<User, "privacy">, tie: "livedWith" | "friend") =>
  tie === "friend" ? (person.privacy?.onProfilesFriends ?? person.privacy?.showOnProfiles ?? true) : (person.privacy?.onProfilesLived ?? person.privacy?.showPeople ?? true);

/**
 * THE profile photo a viewer sees of someone (CLAUDE.md "House-Seite + Profil-Popup"): the crew list and the profile pop-up read this one
 * rule, so both always show the same picture – the photo when the field is visible and not hidden until accepted, else none (initials).
 */
export function profilePhotoFor(data: StoreData & { livedWith?: Array<{ userId: string; otherUserId: string }> }, user: Pick<User, "id" | "privacy" | "hostTier" | "photos">, viewerId: string | null, ctx?: ViewContext): string | undefined {
  const c = ctx ?? viewContextOf(data, user.id, viewerId);
  return canSee(data, user, "photo", c) && !photoHiddenFor(data, user, viewerId) ? user.photos[0] : undefined;
}
