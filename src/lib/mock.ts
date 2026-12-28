import { convert, currencyForCountry, type CurrencyCode } from './currency';
import { storedCoverOf } from "./covers/getHouseCover";
import { withMockListing } from "./mock-listings";
import { withEverydayWhy, withHouseExtras } from "./mock-houseExtras";
import { WHY_MAX } from "@/config/policies";
import type { HouseExtraKey } from "@/config/houseExtras";
import { withHouseDetail } from "./mock-houseDetail";
import { withFoundation } from "./mock-foundation";
import { withCreatorInfo, withTaxonomy } from "./mock-creator";
import { withSeries } from "./data/series";
import { withRoomPlan } from "./mock-roomPlans";
import type { HouseSpace } from "@/config/space";

/** Admin › Houses › Host helfen: what Simpulo suggests, from the comparison with similar full Houses (lib/houseHelp.ts) */
export type HostHelpItem = "price" | "photos" | "text" | "answers";
import { SHORT_NAME_MAX, shortNameOf } from './shortName';
// src/lib/mock.ts – Simpulo mock data (no backend)
// Images: local WebP files in public/mock, fetched once from Pixabay by scripts/fetch-mock-images.ts (queries and
// paths in ./mock-images). Map placeholders still come from picsum.photos (next.config: images.remotePatterns).
import { CONSENT_DOCS, type ConsentKind } from "@/config/consent";
import type { QuietHours } from "@/config/notifications";
import type { ChatThemeId } from "@/config/chat-themes";
import type { ThemePref } from "./themeScript";
import type { Locale } from "@/i18n/config";
import FETCHED_FRIEND_FACES from './data/mockFriendFaces.json';
import { FACE_QUERIES, FRIEND_FACE_QUERY, isWoman, THEME_QUERIES, THEME_QUERY_FIXES, houseThemePath, userFacePath as userFace, userPhotoPath } from './mock-images';
import { extraHosts, extraHouses, type ExtraHost, type ExtraHouse } from './mock-houses-extra';
import { VIBES, locationOf } from './catalog';

export { VIBES, locationOf };

/** A top theme's id – from the one list config/themes.ts ('social' is also the key of Houses with a host's own label, Stay.customVibe). */
export type Vibe = import("@/config/themes").TopThemeId;
export type AccommodationStatus = 'open' | 'locked';
/** Currencies a host can price a House in. */
/** ISO 4217 – every common one (src/lib/currency.ts). */
export type Currency = CurrencyCode;

// booked = paid + booking confirmed; closed = host ended it early; draft_unclaimed = prepared by Simpulo for someone
// who hasn't claimed it yet (no host, never listed – see Stay.claim)
export type StayStatus = 'draft_unclaimed' | 'draft' | 'published' | 'booked' | 'completed' | 'closed';
// invited = the host asked them (from a past crew) – it holds a spot until they accept (→ accepted) or decline
/** 'waitlist_requested' → 'waitlisted': the waitlist behind a full House (src/lib/waitlist.ts) */
/** One optional extra of a House (Stay.extras) */
export interface StayExtra {
  id: string;
  text: string;
  emoji?: string;
  details?: string;
  /** Per person, in the House's currency */
  price: number;
}

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'invited' | 'waitlist_requested' | 'waitlisted';

/**
 * Where someone came from: the `ref` (the user whose share link they opened) and the UTM tags of their first visit
 * (first touch, see src/lib/growth.ts). Copied onto the user at signup and onto every request and payment.
 */
export interface Attribution {
  refUserId?: string;
  /** A share card's link (?card=, CLAUDE.md "Teilen aus der App"): which card it came from – house · going · crew · recap · friend */
  shareCard?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

/** Hosting privately or as a business (Settings › Payments & payouts); a business shows "Hosted by a business" on its Houses. */
export interface HostBusiness {
  kind: 'private' | 'business';
  name?: string;
  address?: string;
  register?: string;
  updatedAt: string;
}

export type VerificationLevel = 'none' | 'verified' | 'payouts_ready';
export interface Verification {
  level: VerificationLevel;
  /** ISO – the ID check went through */
  verifiedAt?: string;
  /** The payout account's state (HostPayoutAccount) */
  payoutStatus?: 'not_started' | 'pending' | 'verified' | 'restricted';
  /** The consent to compare the ID photo and a selfie (biometric data), ISO */
  biometricConsentAt?: string;
  /** Hosted hosts: the tax ID given in the payout setup (only the provider and Simpulo's admin see it) */
  taxId?: string;
}

export interface User extends Attribution {
  /** Stripe Connect account of a host (acct_…) – set by the backend; Admin › Hosts links to it („Stripe-Konto“, config/tools.ts) */
  stripeAccountId?: string;
  id: string;
  name: string;
  /** "Looking for" on the profile (CLAUDE.md "Profil – final"): short phrases, edited in Edit profile › About; the profile shows at most 3 */
  lookingFor?: string[];
  /** Interests (CLAUDE.md "Interessen, Skills, Crew-Art"): optional, chips – the activities and a few more (lib/crewProfile.ts INTO) */
  into?: import("@/lib/crewProfile").IntoKey[];
  /** Skills they can share: free short chips (≤ 20 characters, validateUserText "skill") */
  canShare?: string[];
  age: number;
  /** YYYY-MM-DD, private – Edit profile asks for it and derives `age` (the only thing shown) */
  birthDate?: string;
  country: string;          // plain text, no flag
  languages: string[];      // ISO-ish labels shown as text: "English", "German"
  bio: string;
  photos: string[];         // [0] = face, then the theme photos of their House (see the photo pass at the end)
  /** One short line per photo, shown at the bottom of it on the profile (index-aligned with photos, at most 40 characters each) */
  photoCaptions?: string[];
  /** Each photo's colour (hex, index-aligned) – computed on upload (TODO backend); the mock reads it from data/image-meta.json */
  photoAccents?: string[];
  facePhotoQuery?: string;  // Pixabay search for the face photo (mock only)
  imageQueries?: string[];  // Pixabay searches (mock only): [0] portrait (= facePhotoQuery), [1..2] lifestyle photos
  verified: boolean;
  /** The ID was checked (the profile card's ✓ "ID verified" – only when true) */
  idVerified?: boolean;
  /**
   * "Verified" in two steps (CLAUDE.md "Verifizierung in zwei Stufen"): verified = the ID check is done (the first request, move-in or
   * House opened asks for it); payouts_ready = the payout account is set up too (asked once the first deposit reaches the host). Unset:
   * from `verified` (lib/verification.ts). `verified` stays in step with it – the badges read it.
   */
  verification?: Verification;
  /** From the profile – only used for audience Houses (women only); unset = not given */
  gender?: 'woman' | 'man' | 'other';
  /** Professional host: runs hosted experiences ("Pro host" label – feature flag hostPremium) */
  isPro: boolean;
  /** May add a host fee to their Houses (feature flag hostPremium) */
  canChargeHostFee: boolean;
  /** One line on pro profiles, e.g. "Surf coach · ISA Level 2" */
  proTitle?: string;
  /** Public links, at most 4, in the order the host added them. Contact happens in Messages – no phone, WhatsApp,
   *  FaceTime or email fields. URLs are built from the handle (see src/lib/socialLinks.ts). */
  socials?: SocialLink[];
  /** What they're into, from the categories */
  interests?: Vibe[];
  /** How long their latest replies took, in minutes, latest first (mock: later from the messages) */
  replyMinutes?: number[];
  /** How they live in a House, each from 1 to 3 (config/houseVibe.ts): early bird ↔ night owl, quiet ↔ social, active ↔ chill, tidy ↔ relaxed */
  houseVibe?: HouseVibe;
  /** How they live (CLAUDE.md "Profil: Wie ist es, mit dieser Person zu wohnen?", config/living.ts) – the profile's "Living with {name}" */
  living?: Living;
  /** Known for: positive labels from the people who lived with them, with how many gave each (config/living.ts KNOWN_FOR) */
  knownFor?: Partial<Record<import("@/config/living").KnownForTag, number>>;
  /** How many people gave them a label (the line "from {n} people who lived with {name}") */
  knownForFrom?: number;
  /** Onboarding / Edit profile › Vibe: "How much community do you need?" 1 a little · 2 some · 3 a lot (config/depth.ts; Explore's order) */
  communityNeed?: 1 | 2 | 3;
  preferredCurrency?: Currency; // for approximate conversions only; unset = €
  savedStayIds?: string[];  // hearted Houses ("Saved" on the Houses page)
  hostAlerts?: string[];    // host ids: notify me when they open a House ("Notify me" on profiles; no counts anywhere)
  email?: string;           // account email (mock) – shown in Settings
  /** The account phone (Settings › Profile & sign-in, set after a code) – never shown to others */
  phone?: string;
  signInMethod?: 'apple' | 'google' | 'email';
  /** Settings › General › Region › Time zone: the person's pick (IANA) – unset = the device's (lib/timeZone.ts); quiet hours follow it */
  timeZone?: string;
  /** Settings › Profile & sign-in › Connected: the ways in (at least one stays) – unset = just `signInMethod` */
  signInProviders?: ('apple' | 'google' | 'email')[];
  /** Settings › Devices › "Log out of all other devices": when (⚠ MOCK – the other sessions in lib/devices.ts drop out) */
  otherDevicesLoggedOutAt?: string;
  settings?: UserSettings;  // unset = defaults (everything on, nobody blocked)
  /** Who sees them (config/privacy.ts): on House pages (default on), their age (default off) */
  /** Settings › Privacy (config/privacy.ts, lib/privacy.ts): House pages, age, the photo until accepted, the host page in search engines */
  /** `paused`: Settings › Privacy & safety › Your data › Pause account – profile and Houses invisible to others, nothing deleted (pausedAt: when) */
  /** `nearby`: Your people see when you're in the same city (lib/nearby.ts) – consent, off by default */
  /** `messages`: who can start a direct chat (lib/messagePermission.ts) – none: "Everyone after a request" */
  privacy?: { /** "Show my plans to others" (CLAUDE.md "Intent im Profil + Sichtbarkeit") – unset = on */ showPlans?: boolean; showOnHousePages?: boolean; showAge?: boolean; hidePhotoUntilAccepted?: boolean; /** "Show my photo only to signed-in members" – unset = on */ photoSignedInOnly?: boolean; hostPageInSearch?: boolean; paused?: boolean; pausedAt?: string; nearby?: boolean; messages?: "crew" | "people" | "afterRequest"; /** Others see your full lists of people on your profile (Lived with, Friends) – default off: only shared acquaintances and a number */ showPeople?: boolean; /** "Show me on profiles": your face may appear on others' profiles (Lived with, Friends) – unset = yes */ showOnProfiles?: boolean; /** Show me on profiles, split (CLAUDE.md "Sichtbarkeit aller Profil-Angaben"): to people who know them as Lived with (default off) and as Friends (default on) */ onProfilesLived?: boolean; onProfilesFriends?: boolean; /** "Show where I am": city · country (default) · hidden – only to crew, Lived with, friends */ showWhere?: "city" | "country" | "hidden"; /** Hosts: "Show socials publicly" (default off) */ socialsPublic?: boolean; /** "Open to new crews" (CLAUDE.md "Your people: vier Kreise"): be suggested to people through your people (default on) and to people with the same plans (default off) */ openToNewCrews?: { through?: boolean; plans?: boolean }; /** Edit profile › Your Houses: Houses hidden from your profile's cover row (CLAUDE.md "Profil: gestapelte House-Cover") – they don't count either */ hiddenHouses?: string[] };
  /** Friends: connected by hand through an invite (CLAUDE.md "Profil als Netzwerk-Seite") – both ways, unlike Lived with (from shared Houses) */
  friendIds?: string[];
  deletedAt?: string;       // mock "Delete account"
  suspendedAt?: string;     // Admin › Posteingang › Sicherheit "Konto sperren" (moderation)
  /** CLAUDE.md "Eigentümer-Onboarding": the owner's phone, confirmed by SMS (mock code) – only the team sees it */
  ownerPhone?: { number: string; verifiedAt: string };
  /** 'admin' opens /admin (lib/admin/access.ts useIsAdmin); unset = 'user'. ⚠ Real protection comes in phase 4: a Firebase custom claim,
   *  Security Rules and a check in every Function – this field only decides what the UI shows. */
  role?: 'user' | 'admin';
  /** A founding host of the beta (admin › Applications "Yes") */
  foundingHost?: boolean;
  /** Their place among the accepted hosts (1 = the first) – the badge for the first FOUNDING_HOST.limit (lib/founding.ts) */
  foundingHostNo?: number;
  /** Host brings host (HOST_REFERRAL, prepared): the host whose link brought this one – one level only */
  hostReferredBy?: string;
  /** Admin only: the host tier set by hand (unset = the suggestion from config/admin.ts HOST_TIER_RULES) */
  hostTier?: HostTier;
  /** Followers across their social links (mock values; later from the platforms' APIs) – admin only */
  audienceSize?: number;
  /** Admin only: the target group (config/audiences.ts id) – mock distribution now, captured later */
  audience?: string;
  /** Private or business host (Settings › Payments & payouts) – none: not asked yet, counts as private */
  hostBusiness?: HostBusiness;
}

/** Admin › Hosts: share (supply) · pro (core revenue) · anchor (a creator with reach) */
export type HostTier = 'share' | 'pro' | 'anchor';

/** The fixed living fields (config/living.ts); languages are User.languages. Each can be left out. */
export interface Living {
  rhythm?: "early" | "night" | "flexible";
  order?: "tidy" | "relaxed";
  social?: "social" | "quiet" | "balanced";
  work?: "nineToFive" | "early" | "late" | "flexible" | "off";
  /** The time zone the work hours are in ("CET", "WITA") */
  workTz?: string;
  cooking?: "cook" | "sometimes" | "out";
  /** Work hours as the person wrote them ("Works 9–5 CET") – the profile card's editor; it wins over `work` */
  workText?: string;
  smoking?: "no" | "yes";
}

/** 1 = the left word, 2 = in between, 3 = the right word (config/houseVibe.ts). */
/** Each question can be skipped (onboarding): an unanswered one is simply missing. */
export interface HouseVibe {
  rhythm?: 1 | 2 | 3;
  social?: 1 | 2 | 3;
  energy?: 1 | 2 | 3;
  tidy?: 1 | 2 | 3;
}

/** Why something is reported (the report sheet, Admin › Posteingang › Sicherheit). */
/** The app's report sheet uses the first five; the public form (/report-content) adds illegal, privacy and ip. */
export type ReportReason = 'harassment' | 'safety' | 'scam' | 'inappropriate' | 'other' | 'illegal' | 'privacy' | 'ip';
/** removed: out of the House (a guest) · houseRemoved: a House taken down · photoRemoved: an album photo taken down */
export type ReportOutcome = 'warned' | 'removed' | 'suspended' | 'unfounded' | 'houseRemoved' | 'photoRemoved';

/**
 * A statement of reasons (CLAUDE.md "Plattform-Pflichten"): whenever Simpulo acts against someone – a warning, out of a House, a House or
 * photo taken down, an account suspended – that person gets one, with the reason, the rule (a link) and "Appeal". The appeal lands in Admin ›
 * Posteingang; its decision reaches the person too.
 */
export interface ModerationNotice {
  id: string;
  userId: string;
  action: Exclude<ReportOutcome, 'unfounded'>;
  reason: ReportReason;
  reportId: string;
  stayId?: string;
  memoryId?: string;
  at: string;
  appeal?: { text: string; at: string; decision?: { outcome: 'upheld' | 'reversed'; at: string } };
}

/** Mock moderation queue entry (Report sheet). */
/**
 * A report (CLAUDE.md "Melden und Moderation"): a person, a House, a message or an album photo. `subjectId` – the person it is about (a
 * message's sender, a photo's uploader, a House's host). `excerpt` – for a message only the reported one with up to 3 before and after,
 * copied at the moment of the report: the admin never sees the whole chat. `decision` – what the admin did.
 */
export interface Report {
  id: string;
  /** null: sent through the public form without an account (then `reporterEmail`) */
  reporterId: string | null;
  /** The public form (/report-content): the email the confirmation and the result go to */
  reporterEmail?: string;
  /** app – the report sheet; form – /report-content */
  source?: 'app' | 'form';
  /** The form: what was reported, as given (a link) */
  link?: string;
  /** "link": the form named something that isn't a House or profile here */
  target: { kind: 'user' | 'stay' | 'message' | 'memory' | 'link'; id: string };
  reason: ReportReason;
  text?: string;
  createdAt: string;
  subjectId?: string;
  /** The House it happened in, if any */
  stayId?: string;
  /** The reporter also blocked the person */
  blocked?: boolean;
  excerpt?: { id: string; senderId: string; text: string; at: string; reported?: true }[];
  /** A photo's file (the demo's) – the admin sees the reported photo, not the album */
  memorySrc?: string;
  decision?: { outcome: ReportOutcome; at: string; by: string };
}

/** The switchable notification groups (config/notifications.ts); "bookings" is always on and has no entry here. */
export type NotificationGroup = 'messages' | 'arc' | 'people' | 'nearby' | 'news';

/** One agreement: what (config/consent.ts), which version (none for "18 or older"), when (ISO). */
export interface ConsentRecord {
  kind: ConsentKind;
  version: string | null;
  at: string;
}

export interface UserSettings {
  /** Push and email per switchable group; in-app is always on */
  notifications: Record<NotificationGroup, { push: boolean; email: boolean; inApp: boolean }>;
  /** Quiet hours (Settings › Notifications): push waits until they end – config/notifications.ts */
  quietHours?: QuietHours;
  /** Notices about your plans (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"), each unset = on */
  intentAlerts?: { groups?: boolean; houses?: boolean; weekly?: boolean };
  /** Email consents (config/email.ts): lifecycle on by default, news only after an opt-in; transactional always. Unset = the defaults. */
  emailConsent?: import("@/config/email").EmailConsent;
  /**
   * Onboarding (CLAUDE.md "Onboarding"): the guest's (Edit profile ?setup=1) and the host's (/welcome/host) – started or done; steps a host
   * skipped; whether the "Finish your profile" card was shown (once).
   */
  onboarding?: { guest?: "started" | "done"; host?: "started" | "done"; hostSkipped?: string[]; finishCardSeen?: boolean; hostCardSeen?: boolean };
  blockedUserIds: string[];
  /** Taken out of "Your people" – silently, nobody is told (lib/yourPeople.ts) */
  removedPeopleIds?: string[];
  /** "Save" on someone's profile – private, nobody is told; Your houses › Saved people, first in the invite sheet */
  savedPeopleIds?: string[];
  /** "Save" on a Simpulo Place – private */
  savedPlaceIds?: string[];
  /** "Don't invite me again": invites from these people don't reach me */
  noInvitesFrom?: string[];
  /** "Not interested" on an invite from someone new, counted per sender – the second time hides them for good (noInvitesFrom) */
  declinedInvitesFrom?: Record<string, number>;
  /** Chat background for every chat (config/chat-themes.ts; none: "house") – this person's only, on every device */
  chatTheme?: ChatThemeId;
  /** …and per chat ({ [threadId]: theme }), over the one for all */
  chatThemes?: Record<string, ChatThemeId>;
  /** Chats this person muted ("…" › Mute): they don't count as unread in the tab bar's badge */
  mutedThreads?: string[];
  /**
   * What this person agreed to (config/consent.ts): every agreement with its version and time – the latest of a kind counts, older ones stay
   * as the history (Settings › Privacy & safety › Agreements). Legal basis: contract (config/data-points.ts consent.*).
   */
  consents?: ConsentRecord[];
  /** One-time hints this person has seen ("chatTheme": "New: pick your chat background") – never shown again, on any device */
  seenHints?: string[];
  /** CLAUDE.md "Houses-Badge = neue Needs-you-Einträge": when the Houses tab was last opened, and its entries then (key → signature, lib/needsSeen.ts) */
  lastSeenNeedsAt?: string;
  seenNeeds?: Record<string, string>;
  /** CLAUDE.md "Teilen aus der App": "Don't suggest sharing" – no share prompts any more (Settings › General too) */
  sharePromptsOff?: boolean;
  /** "Invite a friend": credit from friends who signed up through the personal link (EUR, mock – config/referral.ts) */
  /** "Invite a friend": who brought this account (their link, ?src=friend) – set once at sign-up (lib/referral.ts) */
  referredBy?: string;
  /** Referral credit spent at checkout, EUR (mock) */
  creditUsed?: number;
  /** Light or dark: System (none) · Light · Dark – Settings › Appearance; on every device (this device also keeps it in a cookie, lib/theme.ts) */
  appearance?: ThemePref;
  /** The interface language (i18n/config.ts locales; none = "en"). Prepared, not shown in Settings yet (SHOW_LANGUAGE_SETTING). */
  language?: Locale;
  /** The arc (config/arc.ts): per House, each step this person did or skipped (open: missing) – Simpulo reads only these signals */
  arc?: Record<string, Record<string, "done" | "skipped">>;
  /** Private notes from arc steps ("write" with visibility private: the intention, who you'd live with again) – only this person sees them */
  arcNotes?: Record<string, Record<string, string>>;
  /** "Mute Simpulo tips" (House area › Me): no Simpulo cards in any House chat; the Arc bar stays */
  arcMuted?: boolean;
  /** The arc's intention per House (config/arc.ts "intention"): the crew sees it on the Crew page – never public, never analysed */
  intentions?: Record<string, ArcIntention>;
  /** How this person gets to each House (Plan › Getting there): the crew sees it – nothing is booked */
  arrivals?: Record<string, ArcArrival>;
  /** "I'm here" per House (when, ISO): the crew sees who has arrived */
  arrived?: Record<string, string>;
  /** Halftime per House: how close to the intention (1–5) and what would help – private; a Pro host sees only the crew's average */
  halftime?: Record<string, { score: number; help?: string; at?: string }>;
  /** The day after each House (config/arc.ts "again"): private – see ArcAfter */
  after?: Record<string, ArcAfter>;
  /** 30 days after each House: what you still do since, still in touch (a signal); private – public as a story only with `story` */
  thirty?: Record<string, ArcThirty>;
}

/** 30 days after a House: what you still do since (private), still in touch with someone of the crew (yes/no), shared as a story (consent). */
export interface ArcThirty {
  still?: string;
  inTouch?: boolean;
  story?: boolean;
  at: string;
}

/**
 * The day after a House, for one person. `again`: who they'd live with again – private for ever; only a mutual choice is ever shown (to the
 * two of them, lib/arc.ts mutualChoices). `intention` private. `ratings` and `note` (guests only): the House's rating 1–5 and one sentence for
 * the host only – never public without consent. `tip` for the next crew – public only with `tipPublic`. `idea` for the next House – private,
 * a signal for matching. Simpulo reads only signals (data points after.*), never the free text.
 */
export interface ArcAfter {
  again: string[];
  intention?: "yes" | "partly" | "no";
  ratings?: Partial<Record<"overall" | "mood" | "tidiness" | "noise", number>>;
  note?: string;
  /** A Pro host's House: how the programme was (1–5) and one sentence about it – only for the host, without names */
  programme?: number;
  programmeNote?: string;
  tip?: string;
  tipPublic?: boolean;
  idea?: string;
  at: string;
}

/**
 * One photo or clip in a House's album (House Memories). Only the crew sees it. `crewConsent` – "Everyone in this photo is okay with the
 * crew seeing it" – is required to upload; `simpuloUse` – "Simpulo may use this for Simpulo's own posts" – optional, off by default. Removed
 * by its uploader or by anyone of the crew in it ("Remove me", no reason asked): kept only as `removedAt` so it never comes back.
 * `src`: a public file (the demo) – an upload's file lives in this browser (lib/memoryMedia.ts) until there is a storage backend.
 */
export interface HouseMemory {
  id: string;
  houseId: string;
  userId: string;
  kind: "photo" | "clip";
  src?: string;
  at: string;
  crewConsent: true;
  simpuloUse: boolean;
  removedAt?: string;
  removedBy?: "uploader" | "pictured" | "moderation";
}

/** "Your intention": one question (skippable) and two optional ones. */
export interface ArcIntention {
  /** "When you leave this House, what do you want to be true that isn't true today?" */
  main?: string;
  /** "What could you teach someone here in one evening?" */
  teach?: string;
  /** "What do you want people to ask you about?" */
  askMe?: string;
  at?: string;
}

/** One arrival: the day and local time, how, and where (an airport, a station, "by car"). */
export interface ArcArrival {
  date: string;
  time: string;
  mode: "plane" | "train" | "bus" | "car" | "ferry" | "other";
  place: string;
}

/** The platforms a profile can link to. */
export type SocialPlatform = 'instagram' | 'tiktok' | 'youtube' | 'twitch' | 'kick' | 'x' | 'linkedin' | 'website'
  | 'threads' | 'github' | 'behance' | 'dribbble' | 'vimeo' | 'substack' | 'soundcloud' | 'spotify' | 'polarsteps' | 'strava';

/** One public link: the handle as typed (without "@") – or, for a website, the full https URL. */
export interface SocialLink {
  platform: SocialPlatform;
  value: string;
  /** Connected (signed in with the account) – shown with ✓ on the profile; a typed handle isn't */
  connected?: boolean;
}

export interface StayLocation {
  city: string;
  country: string;
  area?: string;
}

/** "Decide with crew": one proposal – a place (link + price per person) or a date range. */
export interface VoteOption {
  id: string;
  voterIds: string[];
  link?: string;
  pricePerPerson?: number;
  startDate?: string;
  endDate?: string;
}

/** The crew's vote on the place or the dates (src/lib/crewVotes.ts). */
export interface CrewVote {
  options: VoteOption[];
  /** YYYY-MM-DD, optional: the last day to vote */
  deadline?: string;
  /** The host ended it early */
  closedAt?: string;
  decidedOptionId?: string;
}

export type VoteKind = 'accommodation' | 'dates';

/** One station of a House's typical day: "07:00" · "Gym". */
export interface TypicalDayStop {
  time: string;
  label: string;
}

/** One item of a Pro host's day plan (Manage › Programme): a House day (1 = the first), a time, a title, where, a few words – and maybe one of
 *  the arc's moments (config/program.ts: kickoff · peak · closing), which replaces Simpulo's card for it. The order in the list is the host's. */
export interface ProgramItem {
  id: string;
  day: number;
  time?: string;
  title: string;
  place?: string;
  text?: string;
  moment?: "kickoff" | "peak" | "closing";
}

/** What the host fills in before the House (Manage › Host tasks; Plan › Practical): check-in, what to bring, the Pro host's programme. */
/** One of the crew's shared to-dos (Plan › Tasks, CLAUDE.md "Zentrale House-Seite"). */
export interface HouseTodo {
  id: string;
  title: string;
  /** Who took it on (unset: nobody yet) */
  assigneeId?: string;
  done: boolean;
  createdBy: string;
  createdAt: string;
}

export interface StayPractical {
  /** The exact address, when the host shared it (a check-in card in the chat) – else Plan › Practical shows the area */
  address?: string;
  checkIn?: string;
  /** The times of the first and last day ("15:00", "11:00") – Your houses' Overview reads "Check-in 15:00 · {House}" */
  checkInTime?: string;
  checkOutTime?: string;
  /** The Wi-Fi (name and password) – Key info in the House area, from the House being confirmed on */
  wifi?: string;
  bring?: string;
  /** Pro hosts: the day's programme */
  programme?: string;
  updatedAt?: string;
}

import type { CreatorInfo, Filming } from "@/lib/creator";
import type { ActivityKey, PeopleKey } from "@/lib/data/taxonomy";
/** The memory group photo (CLAUDE.md "Andenken-Gruppenfoto"): taken or uploaded by one of the crew, the people in it tagged; each tagged
 * person confirms (or declines – then they aren't part of the memory). Private by default: the crew sees it in the House and on their
 * own profiles; sharing it is a choice (the memory share card, only when everyone tagged has confirmed). */
export interface GroupPhoto {
  /** Mock: a data URL (scaled, no location data); TODO(storage): the House's private folder */
  src: string;
  by: string;
  at: string;
  tagged: string[];
  confirmed: string[];
  declined: string[];
}

/** A House shared as an idea (lib/formats.ts reads the idea from the House – no second source). Never taken over: the address or listing
 *  link, the crew's names, the price, the dates. */
export interface StayIdea {
  status: "pending" | "approved" | "withdrawn";
  /** The host's OK – when and which consent text (config/ideas.ts IDEA_CONSENT_VERSION) */
  consent: { at: string; textVersion: string };
  /** How many Houses were started from it */
  runs: number;
  sharedAt: string;
  /** "Ablehnen" in Admin › Explore-Kuration – withdrawn by Simpulo, not by the host */
  rejectedAt?: string;
}

export interface Stay {
  id: string;
  /** Stripe: the transfer of the crew's money to the host (tr_…) – set by the backend; Admin › Geld › Auszahlungen links to it (config/tools.ts) */
  stripeTransferId?: string;
  /** "unlisted": works through its link but isn't on Explore (before the launch, src/lib/launch.ts). */
  visibility?: 'unlisted' | 'listed';
  /** ISO. Until then only the people whose search it answers see it (src/lib/launch.ts). */
  priorityUntil?: string;
  /** Taken down by Simpulo after a report (Admin › Posteingang): gone from Explore and its page for everyone but the host; an appeal can bring it back */
  takenDownAt?: string;
  /** ISO. When the host cancelled it ("Cancel this House", status closed) – Admin › Houses › Abgesagt */
  cancelledAt?: string;
  slug: string;
  title: string;
  /** Short name for small places, at most 14 characters ("Surf Bali"); without it, shortNameOf derives one */
  shortName?: string;
  hostId: string;
  vibe: Vibe;
  language: string;         // ISO 639-1 code the House runs in ('en', 'de', 'ja') – one of the host's languages
  city: string;
  region: string;           // "Bali, Indonesia"
  /** What's shown: "Stadt, Land" everywhere; `area` (the neighbourhood, "Ari") only on the House page */
  location: StayLocation;
  lat: number;
  lng: number;
  mapPreviewUrl: string;    // static map placeholder
  /** The flowing House (lib/houses/rules.ts): rooms with their own stays; unset = read from the crew (one room per spot, everyone the whole time) */
  rooms?: import("./houses/rules").Room[];
  /** "Who lived here?" (the host's card on moving out, CLAUDE.md "Profile luftiger"): the people the host unticked – no Lived with from this House */
  notLivedHere?: string[];
  /** Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen"): the House's rooms in order – name, tier (cozy · standard · best ·
   * shared), features, photo. Unset: every room Standard (an even split). A shared room sleeps two, each paying the shared factor. */
  roomPlan?: import("./houses/rules").RoomPlanEntry[];
  /** The link to the place, normalised when it's saved (CLAUDE.md "Unterkunfts-Links auswerten") – domain, listing id, clean URL */
  listingRef?: import("./listings").ListingRef;
  // A House is a ROUND of a place (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt", lib/houses/rounds.ts): its own fixed time and host.
  /** Someone of the crew the host named (Manage › Crew): on site, welcomes the new ones – the payments stay with the host */
  coHostId?: string;
  /** The rent of the whole place per month, in `currency` – the base of the round's price (lib/houses/pricing.ts); unset = derived */
  rentPerMonth?: number;
  /** The most a person pays per month (pro rata by days) – above it the host carries the gap; unset = derived */
  priceCapPerPersonMonth?: number;
  /** Confirmed rooms needed to start; unset = HOUSE_RULES.minRoomsToStart */
  minRoomsToStart?: number;
  /** The money system (CLAUDE.md "Geldsystem"): the start check this many days before the start; unset = CHECKOUT_POLICY.restDaysBefore (7) */
  startCheckDays?: number;
  /** The host's answer to the start check (too few rooms a week before): start anyway (they cover the gap) – cancelling closes the round */
  startDecision?: 'anyway';
  /** "Keep the House going?" (lib/houses/rounds.ts): the host's way – and with "pass", who's asked, their answer and the next round */
  handover?: { decision: 'extend' | 'pass' | 'end'; toId?: string; askedAt?: string; declinedAt?: string; acceptedAt?: string; nextRoundId?: string };
  /** The round before this one at the same place (a handover or an extension) */
  previousRoundId?: string;
  startDate: string;        // ISO
  endDate: string;
  spotsTotal: number;
  spotsFilled: number;
  /** Invites from past crews still waiting for an answer – each holds a spot, so Explore shows only the rest as open */
  spotsInvited?: number;
  /** Open invite links (HouseInvite, pending and not expired) – each reserves a spot: not free, not taken yet. Derived. */
  spotsReserved?: number;
  budgetPerPerson?: { min: number; max: number };
  /** A variable price's ceiling per person (the rent share, before the service fee): the most anyone pays, whatever the crew – "You never pay more than …" (lib/pricing.ts). Without it, no promise. */
  priceCap?: number;
  pricePerPerson?: number;  // only when locked
  currency: Currency;       // everything on the House is stored and charged in this currency
  accommodationStatus: AccommodationStatus;
  accommodationLink?: string;
  /** "Decide with crew": the shortlist and who voted for which; the price stays a range until it's decided */
  accommodationVote?: CrewVote;
  /** "Decide with crew" on the dates */
  datesVote?: CrewVote;
  /** Only the month is settled: startDate and endDate are the month's bounds, shown as "March 2027" */
  datesOpen?: boolean;
  /** More languages spoken in the House, besides `language` (ISO 639-1) */
  languages?: string[];
  description: string;
  whyText: string;
  dayText: string;
  /** The day as stations; without it, derived from dayText (typicalDayOf) */
  typicalDay?: TypicalDayStop[];
  lookingForText: string;
  houseRules: string[];
  /** Who may start a vote in the House's Plan (CLAUDE.md "Zentrale House-Seite"): the host only, or everyone in (unset: everyone) */
  votesBy?: 'host' | 'all';
  /** The crew's shared to-dos (Plan › Tasks): anyone in adds one, takes it on, ticks it off */
  tasks?: HouseTodo[];
  /** "Wahl-Reihenfolge verlosen" (lib/lottery.ts): who tapped Ready, when the first did, the drawn order, who asked for a re-draw */
  /** "Wer wählt zuerst?" (lib/lottery.ts, CLAUDE.md "Preise, Zimmer & Los"): each member's answer (draw · sort it out ourselves), when the
   *  first answered, the drawn order (empty with mode "self"), who asked for a re-draw */
  lottery?: { choices: Record<string, "draw" | "self">; firstAt?: string; mode?: "draw" | "self"; order?: string[]; drawnAt?: string; redraw?: string[] };
  /** On arrival: who took which room (0…spots−1 – one room per spot, the same price for all) */
  roomPicks?: Record<string, number>;
  interests: string[];
  /** "What's the House into?" (CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt") – tag keys or own words */
  into?: string[];
  status: StayStatus;
  acceptingRequests: boolean; // host's "Taking requests" switch – never flipped automatically
  featured: boolean;        // shown in Spotlight (later: boosted)
  /** Pre-launch and beta (config/platform.ts): a sample House that shows what Simpulo looks like – no host, no crew, not bookable. Absent: false. */
  isExample?: boolean;
  /** CLAUDE.md "Suggested Houses": a proposal without people ("suggested", lib/data/suggestedHouses.ts) or a real House (unset = real) */
  kind?: 'real' | 'suggested';
  /** A real House started from a Suggested House ("Start this House"): the proposal's id. While their dates overlap, Explore shows this House
   *  instead of the proposal (lib/data/visibleHouses.ts), and the proposal's page points here. */
  templateId?: string;
  /** CLAUDE.md "Houses als Serien": the series this House is a season of (lib/data/series.ts) and its number (1 = the first). Unset: a single House. */
  seriesId?: string;
  seasonNumber?: number;
  /** Shared as an idea (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): the host's consent and the review. Unset: never shared.
   *  Pending until the admin approves – only "approved" is public. On a series every season of the host carries the same. */
  idea?: StayIdea;
  /** A House run from someone's format ("Run this"): the format's id and its original host – "Format by <Host>" on card and page. */
  formatFrom?: string;
  formatHostId?: string;
  /** CLAUDE.md "Content house": the House films or streams – a badge on card and page, joining needs "I'm OK being filmed in shared spaces". */
  contentHouse?: boolean;
  /** The cover (CLAUDE.md "Cover-Bilder"): where it comes from – Unsplash (hotlinked, the photographer credited), an upload or a fallback. Its
   *  url is also photos[0]. Unset: the House's own photos as before. */
  cover?: import("./data/coverFallbacks").HouseCover;
  /** A Suggested House: how many said "Find my people for this" (mock state; starts at 0) */
  interested?: number;
  /** A Suggested House ("Ideas for you", CLAUDE.md "Explore – Ideas for you"): who said "I'm in" – the faces in its notch; the count is its length */
  interestedIds?: string[];
  /** A Suggested House (CLAUDE.md "Ideen: Reihenfolge, active, pinned"): false – hidden everywhere (unset = true). Later Admin › Explore. */
  active?: boolean;
  /** A Suggested House: pinned – right after the real Houses, the first of the ideas, in every section */
  pinned?: boolean;
  /** The cover photo's colour (hex) – the stage takes a breath of it (lib/stageTint.ts). Computed on upload (TODO backend); the mock reads it
   *  from data/image-meta.json. */
  accentColor?: string;
  /** The cover's palette { main, dark } (hex) – the House page's mood (lib/stageTint.ts). Computed by a Cloud Function on upload (TODO
   *  backend); the mock reads it from data/image-meta.json. */
  accentPalette?: { main: string; dark: string };
  /** Beta: a real House of a founding host. Absent: false. */
  isFounding?: boolean;
  /** Reserved: a manual Spotlight pick. No effect yet – the hero rotation picks by its own rules (src/lib/heroRotation.ts). */
  spotlight?: boolean;
  hostNote?: string;        // short personal line from the host, max 60 chars (shown on cards)
  customVibe?: string;      // host's own vibe label (max 20 chars); `vibe` is then 'social'
  themeQueries?: string[];  // Pixabay searches for the House's theme photos (mock only)
  imageQueries?: string[];  // the same searches, as listed in the data: [0] cover, then the gallery
  photos?: string[];        // theme photos – the gallery is the host's face, then these (none for Houses opened in the app)
  /** Where the cover's crop centres, in % of the image (object-position) */
  focalPoint?: { x: number; y: number };
  /** The work setup in one line ("Fast Wi-Fi · desk in every room") – the card's 💻 line when there's no host offer (CLAUDE.md "Mock-Houses am Fundament") */
  workSetup?: string;
  /** Mock: the foundation House's home photo (lib/mock-foundation.ts) – its cover */
  homePhoto?: string;
  /** An idea's own cover (CLAUDE.md "Kuratierte Ideas mit festem Bild"): the big field of its mosaic until people join. */
  coverImage?: import("./data/ideas").IdeaCover;
  coverImageOverride?: string; // pins the House's cover (the first theme photo) to this image, e.g. '/mock/houses/x8/2.webp'
  createdAt: string;
  // Set when the host locks the accommodation (payments are created then):
  lockedAt?: string;
  totalPrice?: number;      // whole place, in `currency`
  payByDate?: string;       // YYYY-MM-DD
  // After everyone paid and the host uploaded the booking:
  bookingConfirmedAt?: string;
  bookingProofUrl?: string;
  /** Optional host fee on top of the stay share ("Host experience": coaching, guestlists …): per person, ≤ 30 % of the
   *  share, hosts with canChargeHostFee only. Feature flag hostPremium – off, the store hides it. */
  hostFeePerPerson?: number;
  /** The House model (config/house-model.ts): Crew House – people just live together – or Hosted House – the host offers something.
   *  Unset: hosted with a host fee, else crew (lib/houseModel.ts houseTypeOf). */
  houseType?: import("@/config/house-model").HouseType;
  /** Hosted: what the host offers ("daily surf lessons") and whether it's in the price */
  offer?: { text: string; included: boolean; /** one emoji for the offer (the move-in sheet, the House page) */ emoji?: string; /** one line: what's included */ details?: string; /** the host's work (Instagram, a website) */ link?: string };
  /**
   * Optional extras a guest can add in the move-in sheet (CLAUDE.md "Move-in-Konfigurator"), at most 4 – each with its price per person (in
   * the House's currency). Unset: from `offer` when it's an optional extra (lib/houseModel.ts optionalExtrasOf).
   */
  extras?: StayExtra[];
  /** One of five (focus · active · social · build · calm), for matching; unset: from the theme */
  lifestyle?: import("@/config/house-model").Lifestyle;
  /** Up to three free tags ("Vlogging", "Surf") */
  tags?: string[];
  /** How long and which room; unset: from the dates, an own room */
  livingForm?: { duration: import("@/config/house-model").LivingDuration; room: import("@/config/house-model").LivingRoom };
  /** Where each photo comes from (CLAUDE.md "Bildquellen für Houses"), by its src: "own" (the place – no label) or "area_library" (an
   *  area photo from Simpulo's library – labelled "Area photo"); unset: own. */
  photoInfo?: Record<string, import("@/lib/housePhotos").PhotoInfo>;
  /** "Link to the place": the listing (Airbnb, Booking …) – shown as a card "The place", never its pictures */
  listing?: { url: string; title?: string };
  /** Who sees an outside House's listing link (CLAUDE.md "Externe Houses – ein Bild, Link-Sichtbarkeit"): "members" (default – host and
   *  accepted crew) or "public" (everyone). The host switches it in Manage House › Settings. */
  linkVisibility?: "members" | "public";
  /** Sharing the House as an idea (CLAUDE.md "Ideas aus Houses"): may the idea card use this House's cover? Asked while sharing, on by default
   *  (undefined = yes). */
  formatCover?: boolean;
  /** The host lets the crew set the cover from the album */
  crewCanSetCover?: boolean;
  /** The accommodation link's preview (CLAUDE.md "Link-Vorschau"): title, image URL (never copied), domain, when it was read */
  linkPreview?: { title: string; imageUrl: string; domain: string; fetchedAt: string };
  /** The kind of place (config/accommodation.ts type id: "villa", "surf-camp" …) – admin and data only so far */
  accommodationType?: string;
  /** "About the space" (config/space.ts, optional): rooms, shared spaces, table, light … – the House page shows PUBLIC_SPACE only */
  space?: HouseSpace;
  /** Admin › Houses › "Im Explore hervorheben": until then (ISO) the House sits higher in Explore's default order (config/policies.ts HIGHLIGHT_POLICY) */
  boostUntil?: string;
  /** Admin › Houses › Host helfen: Simpulo's tips for this House (lib/houseHelp.ts) – a checklist in the host's Manage tab, ticked by the host */
  hostHelp?: { items: HostHelpItem[]; at: string; done: HostHelpItem[] };
  /** Social depth (config/depth.ts): easy · balanced · deep; none = Balanced. Only counts while config/platform.ts depthChoiceEnabled is on. */
  depth?: 'easy' | 'balanced' | 'deep';
  /** What the host fee pays for – a checklist on the House page */
  hostOffer?: string[];
  /** The ages the host is aiming for ("Looking for 27–38") – shown only, no filter */
  ageRange?: { min: number; max: number };
  /** Crew complete and the place chosen: everyone's share is due by this moment (48h), then an unpaid spot opens up again */
  paymentDueAt?: string;
  /** Everyone paid: the money is with the host, who confirms the booking within 48h; otherwise it all goes back */
  allPaidAt?: string;
  /** Who the House is for; unset = mixed */
  who?: 'mixed' | 'women';
  /** Crew mix by gender (CLAUDE.md "Crew-Mix als Host-Einstellung", lib/crewMix): open (unset) · balanced · women · men */
  genderMix?: 'open' | 'balanced' | 'women' | 'men';
  /** May diverse people ask in a women/men House? Unset = the default (lib/crewMix diverseAllowed) */
  genderMixDiverse?: boolean;
  /** "House preferences" (CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only"): the crew's budget a person a month in EUR (max null = open) */
  crewBudget?: { min: number; max: number | null };
  /** An audience House: only people whose profile fits can ask (women only); null/unset = everyone */
  audience?: 'women' | null;
  /** Prepared on behalf of someone (admin): who it's for and the claim link. Kept after the claim, with claimedAt. */
  claim?: StayClaim;
  /** "Do it again?": the House this draft was copied from */
  duplicatedFrom?: string;
  /** Optional WhatsApp / Telegram invite link (wa.me, chat.whatsapp.com, t.me) – shown to confirmed members once the
   *  crew is complete ("Open crew group") */
  crewGroupUrl?: string;
  /** Places the host suggested when opening it – the House thread starts with them once it exists */
  accommodationIdeas?: string[];
  /** Places on the waitlist (requested + waitlisted), 0–5; unset = 3 (src/lib/waitlist.ts) */
  waitlistMax?: number;
  /** "Spots for friends": how many spots one link may hold (0–3, INVITE_POLICY.maxSpotsPerLink when unset) – the host sets it when editing */
  friendSpotsMax?: number;
  /** Spots offered to someone on the waitlist (24h) – held, like reserved ones. Derived (syncWaitlist). */
  spotsOffered?: number;
  /** "Request shares" (CLAUDE.md "Beitreten und Bezahlen getrennt"): when the host asked the members for their shares – from then on each owes it */
  sharesRequestedAt?: string;
  /** The share per person the host asked for (a newcomer after the request owes the same) */
  sharePerPerson?: number;
  /** ⚠ MOCK: an overdue share that stays open for the demo – settlePayments doesn't release the spot (Founder House Lisbon) */
  demoOverdue?: true;
  /** Only ID-verified guests can request (the host's choice; voluntary verification, see CLAUDE.md "Verifizierung") */
  verifiedGuestsOnly?: boolean;
  /** The host's own photo of the place – the accommodation tile uses it when the link has no picture */
  accommodationPhoto?: string;
  /** "Host from your place": the saved Place (lib/types.ts) this House is a window of – the host lives there ("Host lives here") */
  placeId?: string;
  /** A Simpulo place (CLAUDE.md "Open a House – Place aus Simpulo Places"): a listed place it's booked in, through Simpulo */
  simpuloPlaceId?: string;
  /** The place, one shape for a Simpulo Place and an outside link (CLAUDE.md "Start a House – Schritt 3"): only the type differs */
  placeChoice?: import("@/lib/data/placeSearchSources").PlaceChoice;
  /** More themes besides the main one (Start a House: up to 3 together) */
  moreVibes?: Vibe[];
  /** Open a House (CLAUDE.md "Open-a-House-Flow neu"): how the crew lives together – each their own thing · balanced · together */
  houseVibe?: "own" | "balanced" | "together";
  /** "What kind of crew?" – the same focus or a mix (CLAUDE.md "Interessen, Skills, Crew-Art"); unset = no preference */
  crewMix?: import("@/lib/crewProfile").CrewMix;
  /** A Creator House (CLAUDE.md "Creator-Unterschritte"): what the host makes and their (self-reported) size */
  creator?: CreatorInfo;
  /** Filming in the House: none · some · stream (a "Stream House") */
  filming?: Filming;
  /** The three layers (CLAUDE.md "Themes in drei Ebenen", lib/data/taxonomy.ts): who (at most 2) and what (at most 3); the how is houseVibe */
  people?: PeopleKey[];
  activities?: ActivityKey[];
  /** Where the place comes from: a Simpulo Place · a link · one of the host's own places · the crew decides */
  placeSource?: "simpulo" | "link" | "own" | "crew";
  /** Honest status: chosen (not booked yet) · the crew decides · booked (only after the confirmation). New Houses never start "booked". */
  placeStatus?: "chosen" | "crew_decides" | "booked";
  /** How people get in (CLAUDE.md "Beitritts-Modus pro House"): "open" straight in · "request" the host says yes (the default) · "private"
   *  only through an invite link, nowhere public. Older data says "instant" for open – always read through joinModeOf. */
  joinMode?: "open" | "request" | "private" | "instant";
  /** Auto-started from matching searches (CLAUDE.md "Find people – Auto-Start"): "Forming" – private (members only) until a member opens it
   *  ("Open it" → joinMode request, on Explore). `formingFrom` – the search ids it was made from (one House per search). */
  forming?: boolean;
  formingFrom?: string[];
  /** What the place has (public on the House page; the exact place stays in the House chat) */
  amenities?: Array<"wifi" | "ac" | "washer" | "kitchen" | "pool" | "workspace" | "parking">;
  /** The House's extras from ONE fixed list (config/houseExtras, at most 6) – Gym, Pool, Coworking … with icon and hue on the House page */
  houseExtras?: HouseExtraKey[];
  /** The rooms with their rent and what each person pays (incl. the guests' fee) – the sum of the rents is the whole rent */
  roomPrices?: { tier: "small" | "standard" | "large"; ownBath: boolean; rent: number; pays: number; host?: boolean }[];
  /** Practical things the host shares before the House (check-in, what to bring, the programme) */
  practical?: StayPractical;
  /** The arc's first night: when the host started it – the only thing kept of it (a signal, nothing that was said) */
  firstNightStartedAt?: string;
  /** The House agreement (config/arc.ts AGREEMENT_QUESTIONS): each person's vote per question; the host confirms the result */
  agreement?: { votes: Record<string, Record<string, string>>; confirmedAt?: string };
  /** The moment of the day: per proposal day (YYYY-MM-DD, House time) who's in (true) or out (false) */
  dayMoments?: Record<string, Record<string, boolean>>;
  /** The high point: the Pro host's own (then no proposal) – or the crew's votes on the proposal (true = in) */
  peak?: { hostText?: string; hostDate?: string; votes?: Record<string, boolean> };
  /** The Pro host leads the closing circle themselves: no "Closing circle" card */
  closingLed?: boolean;
  /** The memory group photo of the last evening (CLAUDE.md "Andenken-Gruppenfoto") – only the crew sees it */
  groupPhoto?: GroupPhoto;
  /** A Pro host's programme (Manage › Programme): the day plan, in the host's order; guests see it in full from 2 days before */
  program?: ProgramItem[];
  /** "Leave a few words for the crew" after the closing circle: written, only the crew sees it (Moments) */
  crewWords?: Record<string, { text: string; at: string }>;
}

/**
 * Who lived together: written when a House reaches 'completed' – the host plus everyone accepted at that moment.
 * Never changes afterwards (people leaving or deleting their account later don't rewrite who was there).
 */
export interface Crew {
  houseId: string;
  /** Host first, then the accepted members */
  memberIds: string[];
  /** When the House ended (ISO) */
  endedAt: string;
}

/**
 * Two people who lived in the same House – written when it completes, one entry per person and housemate (so each user
 * finds theirs by userId). The base for "Lived with" and inviting them to the next House. On a public profile only once
 * both sides have confirmed it (src/lib/profilePrivacy.ts).
 */
export interface LivedWith {
  userId: string;
  otherUserId: string;
  houseId: string;
  /** When the House ended (ISO) */
  endedAt: string;
  /** `userId` confirmed having lived with `otherUserId` */
  confirmedAt?: string;
}

/** A House Simpulo prepared for a creator from their own post – they claim it via /claim/{token}. */
export interface StayClaim {
  token: string;
  name: string;             // who it's for, shown until claimed
  photoUrl: string;
  sourceLink: string;       // the original post the House was prepared from
  createdAt: string;
  claimedAt?: string;
  claimedBy?: string;
  /** Admin › Launch › Onboarding: the Akquise contact it was built for (path B/C) */
  contactId?: string;
  /** One use, CLAIM_LINK_DAYS (14) days from createdAt; unset = no limit (older prepared Houses) */
  expiresAt?: string;
}

export type PaymentRecordStatus = 'pending' | 'paid' | 'refunded';

/** One crew member's share of a locked place. Fee rules: src/lib/fees.ts. */
export type HouseInviteStatus = 'pending' | 'used' | 'expired' | 'cancelled';

/**
 * A host's invite link to their House (House URL + ?invite=token), for someone by name or email. While pending and
 * not expired it reserves a spot; joining through it (after paying, if the place is locked) makes them a member.
 */
export interface HouseInvite {
  token: string;
  houseId: string;
  invitedName?: string;
  /** With an email the invite is also mailed (mock) – otherwise the host copies the link */
  email?: string;
  createdAt: string;
  /** createdAt (or the last resend) + 48h */
  expiresAt: string;
  /** When the (mock) mail last went out */
  emailedAt?: string;
  /** A saved search's head start, not the host's invite: for one person, holds no spot until it's used, the host doesn't see it */
  priority?: true;
  invitedUserId?: string;
  status: HouseInviteStatus;
  /** The last person who used it (a link for several: see `usedByAll`) */
  usedBy?: string;
  /** "Spots for friends": how many spots this link holds (1–3, default 1); each use takes one, the rest stay held until it expires */
  spots?: number;
  /** Everyone who joined through it */
  usedByAll?: string[];
  /** Who made the link (host or crew) – "{Name} saved you a spot", and the referrer of whoever joins through it (mkt.referral) */
  invitedBy?: string;
  /** Signed-in people who opened the link (/invite/[token]) – they hear it too when the spots run out */
  openedBy?: string[];
  /** The deadline steps taken (lib/deadlines.ts, flow "invite"): step id → when */
  deadlines?: Partial<Record<string, string>>;
}

export interface Payment extends Attribution {
  id: string;
  /** Stripe's PaymentIntent (pi_…) – set by the backend; the admin links to it (config/tools.ts stripeUrl) */
  stripePaymentIntentId?: string;
  stayId: string;
  userId: string;
  share: number;
  hostFee?: number;         // the host programme (Stay.hostFeePerPerson) – 0 / unset for the host's own share
  fee: number;              // guest fee: 10 % of the share, min 10, max 50 (house currency)
  total: number;            // share + hostFee + fee – what the guest pays
  status: PaymentRecordStatus;
  /** Refunded: how much went back, when less than `total` (a paid spot that went to the waitlist keeps Simpulo's fee) */
  refundedAmount?: number;
  paidAt?: string;
  /** The deadline steps already taken (lib/deadlines.ts, config/policies.ts DEADLINES): step id → when */
  deadlines?: Partial<Record<string, string>>;
  /** "Mark as paid" (CLAUDE.md "House-Verwaltung als Kachel-Seite" › Costs): the guest says it's paid outside – the host confirms it */
  claimedPaidAt?: string;
  /** "Remind" by hand – once: the host reminded this guest to pay */
  remindedAt?: string;
  /** Paid through the checkout with a deposit (CLAUDE.md "Bezahlen im Stripe-Testmodus") */
  checkout?: CheckoutRecord;
}

/**
 * The checkout's record of one guest's share, in the House's currency: the deposit today, the rest at the start check (off-session, with the
 * saved payment method), the host's transfer 24 h after move-in, refunds by the rules (lib/checkout.ts). Test mode only – Stripe test ids or
 * the mock's own.
 */
export interface CheckoutRecord {
  /** "stripe" – Stripe test mode; "mock" – no keys, the same screens */
  mode: 'stripe' | 'mock';
  total: number;
  fee: number;
  hostFee: number;
  max: number | null;
  estimated: boolean;
  deposit: number;
  depositPaidAt: string;
  intentId: string;
  customerId?: string;
  methodId?: string;
  method: { kind: string; brand?: string; last4?: string };
  /** Can the rest be charged without the guest (setup_future_usage off_session)? Else the rest goes out as a link. */
  reusable: boolean;
  /** The start check's day (YYYY-MM-DD) */
  restOn: string;
  rest?: number;
  restStatus: 'scheduled' | 'paid' | 'failed' | 'link';
  restPaidAt?: string;
  restIntentId?: string;
  transfer?: { id: string; amount: number; at: string };
  refunds?: { id: string; amount: number; at: string; rule: string }[];
  /** "Card test" in the Dev menu: this card's later charges fail (4000 0000 0000 0341) */
  failsLater?: boolean;
}

/** One traveller in a group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): by account, or an invite link's token until someone opens it. */
export type GroupMemberStatus = 'confirmed' | 'pending' | 'declined';
export interface GroupMember {
  userId?: string;
  inviteToken?: string;
  status: GroupMemberStatus;
  /** When they answered */
  at?: string;
}

export interface JoinRequest extends Attribution {
  id: string;
  stayId: string;
  userId: string;
  message: string;
  status: RequestStatus;
  /** When it was sent – also the requestedAt that orders the waitlist */
  createdAt: string;
  /** When the host said yes (ISO) – from then the share is due within INVITE_HOLD_H hours ("Needs you: Pay your share") */
  acceptedAt?: string;
  /** Waitlisted: a spot is offered until then (24h) – take it, or the next one gets it */
  offerExpiresAt?: string;
  /** Joined the waitlist while every free spot had an open request: those requests (ids) – they go first */
  coveredBy?: string[];
  /** An invite from Open a House: its spot is held until then (48h, "Reserved for Anna"), then it's open to anyone */
  reservedUntil?: string;
  /** Invited (status "invited"): by whom – the host or someone in the crew */
  invitedBy?: string;
  /** "Request with a friend": asks for two spots; the friend confirms through a link (their own request, pairedWith this one) */
  withFriend?: true;
  /** Beta (config/platform.ts): a spot reserved without payment – accepted, "Reserved" in Your houses, no pay step until launch */
  reserved?: true;
  /** A friend's request: the request (id) that brought them along */
  pairedWith?: string;
  /**
   * Out of the House after being in (status "declined"): the host removed them, or the 48 hours to pay ran out. Kept (not deleted), so the
   * guest still sees their House area with its own note in "Me" – and a line in Messages (the direct chat with the host).
   */
  endedReason?: "removed" | "paymentLapsed" | "moderation";
  /** The flowing House (lib/houses/rules.ts): the room asked for and its own dates (arrival, departure); unset = the whole House, any room */
  roomId?: string;
  from?: string;
  to?: string;
  /** Removed by the host: the reason they gave (optional) – the guest sees it in the notification and the Me tab */
  endedNote?: string;
  endedAt?: string;
  /** The deadline steps already taken (lib/deadlines.ts, config/policies.ts DEADLINES): step id → when */
  deadlines?: Partial<Record<string, string>>;
  /** "Remind" by hand – once: the guest reminded the host (from 24 hours on) */
  remindedAt?: string;
  /** A group request (lib/groupRequest.ts): everyone coming, the requester first and always confirmed – each has their own account and pays their own share */
  members?: GroupMember[];
  /** The group's 48 hours to confirm (createdAt + 48 h) – a member still pending then didn't confirm */
  expiresAt?: string;
}

export type MessageType = 'text' | 'image' | 'link' | 'system';

export interface Attachment {
  kind: 'image' | 'file';
  url: string;
  name?: string;
  size?: number;            // bytes
}

export interface Reaction {
  emoji: string;
  userIds: string[];
}

/** What a "lock" message carries: the booked place and what everyone pays by when. */
export interface LockDetails {
  link: string;
  title: string;
  total: number;
  perPerson: number;
  spots: number;
  payBy: string;            // ISO date
}

export interface Message {
  id: string;
  /** The thread it belongs to */
  threadId: string;
  /** Who wrote it – 'system' for app lines (joined, crew complete …), shown centred and muted */
  senderId: string | 'system';
  text: string;
  createdAt: string;
  type?: MessageType;       // missing = derived: system → 'system', images → 'image', has a link → 'link', else 'text'
  attachments?: Attachment[];
  replyToId?: string;
  reactions?: Reaction[];
  /** Contact details were taken out when it was sent (src/lib/contactFilter.ts) */
  contactsHidden?: boolean;
  /** The sender removed the link preview before sending ("×" in the composer) – the first URL then shows as text only */
  noPreview?: boolean;
  event?: MessageEvent;     // app-generated lines (joined, crew complete …) – rendered from translations; text stays ''
  /** A Simpulo card of the arc (config/arc.ts step id) – never stored: added to the House chat when it's due (lib/arc.ts), sender "simpulo" */
  arcStep?: string;
  /** An action card in the chat (CLAUDE.md "Chat-Karten") – the message's text stays ''. Votes and answers live on the card (one document,
   *  updated in place – no new message per vote); later threads/{id}/messages/{id}.card. */
  card?: ChatCard;
}

/**
 * The chat's action cards (components/chat/ChatActionCard.tsx), Firestore-shaped: plain fields, people as id arrays.
 * place – a place proposal (a link's preview, an optional price per person and note); `parentId`: a counter-proposal under that card;
 *         the host picks one (`picked`), the others become `notPicked`. Only in House chats.
 * poll – a question with 2–6 options, single or multiple choice, an optional deadline (ISO). House chats and direct chats.
 * payment – the host's (or the system's) request: an amount per person, a deadline; who paid comes from the House's payments.
 * checkin – the host's check-in info (address, time, access, what to bring) – it fills Plan › Practical too; `gotIt`: who confirmed.
 */
export type ChatCard =
  | { kind: 'place'; url: string; title: string; image?: string; domain: string; pricePerPerson?: number; currency?: string; note?: string; agreedBy: string[]; parentId?: string; picked?: boolean; notPicked?: boolean }
  | { kind: 'poll'; question: string; options: { id: string; label: string; votes: string[] }[]; multi: boolean; deadline?: string }
  /** Rent (CLAUDE.md "Payment-Karte als Status-Karte"): from Simpulo, once a month – who paid comes from the House's payments (and `paidIds`,
   *  marked paid outside the mock payments); `nudgedAt`: the host's last nudge (once in 24 h). */
  | { kind: 'deposit'; userId: string; amount: number; currency: string; restOn: string }
  | { kind: 'payment'; amountPerPerson: number; currency: string; deadline: string; month?: string; paidIds?: string[]; nudgedAt?: string }
  /** A shared cost a crew member split (CLAUDE.md "Payment-Karte als Status-Karte"): the money moves outside Simpulo – the card only keeps
   *  track. `paidBy` paid the whole amount; each in `split` owes their part; `settled`: who marked theirs as paid; `nudgedAt`: the maker's
   *  last nudge. */
  | { kind: 'cost'; title: string; amount: number; currency: string; paidBy: string; split: { userId: string; amount: number }[]; settled: string[]; nudgedAt?: string }
  | { kind: 'checkin'; address?: string; time?: string; access?: string; bring?: string; gotIt: string[] }
  /** "Plan a House together" (CLAUDE.md "Direktnachrichten"): in a direct chat, optional place (name) and month; the other person answers
   *  "I'm in" (`answer: "in"` – the sender opens the House as host with them invited) or "Not now". */
  | { kind: 'plan'; place?: string; month?: string; answer?: 'in' | 'notNow' }
  /** A Simpulo notice about your plans (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"): a group forming or a House matches your intent,
   *  or your plan's month is over – words from en.ts (messages.thread.cards.notice), the link to act. */
  | { kind: 'notice'; notice: 'group' | 'house' | 'expired'; where: string; month: string; href: string; count?: number; size?: number }
  /** Someone asked you along on a group request (CLAUDE.md "Entscheidungen nur in Manage"): a status card in your Simpulo chat – "Review in
   *  Manage →" while it's open, the outcome after. Read live from the request. */
  | { kind: 'joinRequest'; requestId: string }
  /** A crew to-do added in the House's Plan (CLAUDE.md "Zentrale House-Seite"): who took it on and done-or-not are read live from Stay.tasks. */
  | { kind: 'task'; taskId: string; title: string }
  /** The drawn order of who picks a room first on site (lib/lottery.ts) – from Simpulo */
  | { kind: 'lottery'; order: string[] }
  /** The host added or removed a free spot (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): the new count and the price per person then. */
  | { kind: 'spots'; change: 'added' | 'removed'; total: number; price: number | null; currency: string };

/**
 * App-generated line in a House thread: a translation key plus its values. Membership and the House's milestones only
 * – payments and booking status stay on the House page, never in the chat.
 */
export type SystemEventKey =
  | 'joined' | 'paid' | 'left' | 'removed' | 'closed' | 'crewComplete' | 'bookingConfirmed' | 'addressShared' | 'refund'
  | 'searchHouseOpened' | 'accommodationDecided' | 'datesDecided' | 'paymentLapsed'
  /** To the guest alone, in the direct chat with the host: they were removed / their 48 hours to pay ran out */
  | 'youWereRemoved' | 'yourPaymentLapsed' | 'youWereRemovedModeration'
  /** An instant join's welcome in the House chat */
  | 'welcome';
export interface MessageEvent {
  key: SystemEventKey;
  values: Record<string, string | number>;
}

/**
 * house: the House's group chat – created with the first confirmed join; host + confirmed crew.
 * direct: one guest and the host, about a House ("Message host").
 * updates: Simpulo to one person, about their saved searches: system lines only, no House, nothing to answer.
 * support: "Simpulo Support" – one person's help requests and ideas with Simpulo's answers; never stored as a thread, built from the
 * person's tickets (lib/support/conversation.ts).
 */
export interface Thread {
  id: string;
  /** 'owner': the owner of a listed place ↔ the crew that booked it (CLAUDE.md "Owner view – Messages") – apart from the crew's own chat */
  type: 'house' | 'direct' | 'updates' | 'support' | 'owner' | 'crew';
  /** A crew in the making (CLAUDE.md "I'm in → Crew in the making"): its group forming (lib/intents) and title ("Bali · March crew") */
  groupId?: string;
  title?: string;
  /** An owner chat: its request (PlaceRequest) and place */
  placeRequestId?: string;
  placeId?: string;
  /** The House it's about (house and direct are tied to one) */
  houseId?: string;
  participantIds: string[];
  messages: Message[];
  /**
   * Shaped as Firebase will keep a chat: lastMessageAt – its newest message (ISO), on the thread document; lastReadAt – per member, up to
   * when they've read ({ [userId]: ISO }), later threads/{id}/members/{uid}. Unread for a member = lastMessageAt > lastReadAt[member] (and
   * the newest isn't their own). The store keeps both in step (lib/store.tsx withChatMeta). TODO(firestore): lastMessageAt set by a
   * Function on each new message; lastReadAt written when the member opens the chat.
   */
  lastMessageAt?: string;
  lastReadAt?: Record<string, string>;
  /** A direct message without a tie is a request (lib/messageRequest.ts): when the person it's to accepted or declined it */
  requestAcceptedAt?: string;
  requestDeclinedAt?: string;
}

const map = (seed: string) => `https://picsum.photos/seed/map-${seed}/800/500?grayscale`;

export const CURRENT_USER_ID = 'u1';

/** The original people; isPro / canChargeHostFee are filled in below (see `users`). */
const coreUsers: Omit<User, 'isPro' | 'canChargeHostFee'>[] = [
  {
    id: 'u1', role: 'admin', name: 'Lukas', lookingFor: ['Creators to film with', 'Surf buddies'], age: 30, birthDate: '1996-05-14', country: 'Germany', 
    languages: ['German', 'English'],
    bio: 'Remote app-dev teacher. Train every morning, work German hours, free before 3 pm.',
    photos: [userFace('u1')],
    verified: true, verification: { level: 'payouts_ready', verifiedAt: '2026-08-20T10:00:00Z', payoutStatus: 'restricted' }, socials: [{ platform: 'instagram', value: 'lukas.moves' }, { platform: 'website', value: 'https://simpulo.app' }], savedStayIds: ['s2', 's13', 's19'], hostAlerts: ['u18'],
    email: 'lukas@simpulo.app', signInMethod: 'apple',
    settings: {
      notifications: { messages: { push: true, email: false, inApp: true }, arc: { push: false, email: true, inApp: true }, people: { push: true, email: false, inApp: true }, nearby: { push: true, email: true, inApp: true }, news: { push: false, email: false, inApp: false } },
      // Someone who hosts nothing: Explore shows every House to the default mock user.
      blockedUserIds: ['u17'],
    },
   
  },
  {
    id: 'u2', name: 'Mara', age: 27, country: 'Netherlands', 
    languages: ['Dutch', 'English', 'Spanish'],
    bio: 'Travel creator, 18k on TikTok. Filming a Bali series this winter.',
    photos: [userFace('u2')],
    verified: true, socials: [{ platform: 'instagram', value: 'mara.goes' }, { platform: 'tiktok', value: 'mara.goes' }, { platform: 'youtube', value: 'maragoes' }, { platform: 'x', value: 'maragoes' }],
  },
  {
    id: 'u3', name: 'Tom', age: 33, country: 'United Kingdom', 
    languages: ['English', 'Portuguese'],
    bio: 'Building a fintech side project. Surf before standup.',
    photos: [userFace('u3')],
    verified: true, verification: { level: 'payouts_ready', verifiedAt: '2026-08-20T10:00:00Z', payoutStatus: 'verified' }, socials: [{ platform: 'x', value: 'tomellis' }, { platform: 'website', value: 'https://tomellis.dev' }],
  },
  {
    id: 'u4', name: 'Aisha', age: 29, country: 'Australia', 
    languages: ['English'],
    bio: 'Physio & Muay Thai nerd. Looking for people who train seriously and eat well.',
    photos: [userFace('u4')],
    verified: true, socials: [{ platform: 'instagram', value: 'aisha.fights' }, { platform: 'youtube', value: 'aishafights' }, { platform: 'tiktok', value: 'aisha.fights' }],
  },
  {
    id: 'u5', name: 'Jonas', age: 25, country: 'Sweden', 
    languages: ['Swedish', 'English', 'German'],
    bio: 'Freelance motion designer. Night owl, coffee snob, always up for a hike.',
    photos: [userFace('u5')],
    verified: false, socials: [{ platform: 'instagram', value: 'jonas.motion' }],
  },
  {
    id: 'u6', name: 'Priya', age: 31, country: 'India', 
    languages: ['Hindi', 'English'],
    bio: 'Product manager on a 6-month sabbatical. Yoga, markets, slow mornings.',
    photos: [userFace('u6')],
    verified: true, socials: [{ platform: 'instagram', value: 'priya.slow' }],
  },
  {
    id: 'u7', name: 'Diego', age: 28, country: 'Mexico', 
    languages: ['Spanish', 'English'],
    bio: 'Streams indie game dev on Twitch. Need a house with fast wifi and a pool.',
    photos: [userFace('u7')],
    verified: true, socials: [{ platform: 'twitch', value: 'diegobuilds' }, { platform: 'x', value: 'diegobuilds' }, { platform: 'website', value: 'https://diegobuilds.gg' }],
  },
  {
    id: 'u8', name: 'Lena', age: 24, country: 'Austria', 
    languages: ['German', 'English', 'French'],
    bio: 'Medical student on a gap semester. First solo trip – want a house, not a hostel.',
    photos: [userFace('u8')],
    verified: false, socials: [{ platform: 'instagram', value: 'lena.wanders' }, { platform: 'tiktok', value: 'lena.wanders' }],
  },
  { id: 'u9', name: 'Sofia', age: 26, country: 'Italy', 
    languages: ['Italian', 'English'],
    bio: 'Pilates instructor and sunrise person. Teaching at two studios in Canggu this season.',
    photos: [userFace('u9')],
    verified: true, socials: [{ platform: 'instagram', value: 'sofia.flows' }, { platform: 'tiktok', value: 'sofia.flows' }, { platform: 'youtube', value: 'sofiaflows' }],
  },
  { id: 'u10', name: 'Ben', age: 35, country: 'Canada', 
    languages: ['English', 'French', 'Spanish'],
    bio: 'Ex-agency, now solo consultant. Cooking is how I make friends.',
    photos: [userFace('u10')],
    verified: true, socials: [{ platform: 'website', value: 'https://bencarter.co' }],
  },
  { id: 'u11', name: 'Yuki', age: 28, country: 'Japan', 
    languages: ['Japanese', 'English'],
    bio: 'UX designer, first long trip outside Japan. Quiet, tidy, loves a good café.',
    photos: [userFace('u11')],
    verified: true, socials: [{ platform: 'instagram', value: 'yuki.makes' }],
  },
  { id: 'u12', name: 'Marco', age: 32, country: 'Brazil', 
    languages: ['Portuguese', 'English', 'Spanish'],
    bio: 'Jiu-jitsu brown belt, runs a small SaaS. Looking for mats and a pool.',
    photos: [userFace('u12')],
    verified: true, socials: [{ platform: 'instagram', value: 'marco.rolls' }, { platform: 'youtube', value: 'marcorolls' }, { platform: 'x', value: 'marcorolls' }],
  },
  { id: 'u13', name: 'Hannah', age: 29, country: 'Ireland', 
    languages: ['English'],
    bio: 'Writes a newsletter about slow travel (9k subs). Tea, books, long walks.',
    photos: [userFace('u13')],
    verified: true, socials: [{ platform: 'instagram', value: 'hannah.slowly' }, { platform: 'website', value: 'https://slowly.substack.com' }],
  },
  { id: 'u14', name: 'Karim', age: 27, country: 'France', 
    languages: ['French', 'English', 'Arabic'],
    bio: 'Runs a Shopify store from anywhere with wifi. Gym at 6, calls at 15.',
    photos: [userFace('u14')],
    verified: false, socials: [{ platform: 'instagram', value: 'karim.ships' }, { platform: 'tiktok', value: 'karim.ships' }],
  },
  { id: 'u15', name: 'Emma', age: 24, country: 'Denmark', 
    languages: ['Danish', 'English', 'German'],
    bio: 'Nursing degree done, three months off before the first job. First time in Asia.',
    photos: [userFace('u15')],
    verified: false, socials: [{ platform: 'instagram', value: 'emma.away' }, { platform: 'tiktok', value: 'emma.away' }],
  },
  { id: 'u16', name: 'Raj', age: 31, country: 'Singapore', 
    languages: ['English', 'Tamil', 'Mandarin'],
    bio: 'Backend engineer, remote for a US startup. Nights are free, days are mine.',
    photos: [userFace('u16')],
    verified: true, socials: [{ platform: 'x', value: 'rajbuilds' }, { platform: 'twitch', value: 'rajbuilds' }],
  },
  // No photos yet – exercises the "No photo yet" / "Add a photo" paths.
  { id: 'u17', name: 'Noah', age: 26, country: 'Belgium', 
    languages: ['Dutch', 'English', 'French'],
    bio: 'Just signed up – looking for my first shared house.',
    photos: [userFace('u17')], verified: false, socials: [{ platform: 'instagram', value: 'noah.ghent' }],
  },
  // A brand-new account: nothing hosted, nothing joined (Dev menu › Your houses › New).
  { id: 'u90', name: 'Emma', age: 24, country: 'Ireland', 
    languages: ['English'],
    bio: '',
    photos: [], verified: false, socials: [],
  },
  // Streaming hosts
  { id: 'u18', name: 'Nico', age: 29, country: 'Germany', 
    languages: ['German', 'English', 'Portuguese'],
    bio: 'Twitch variety streamer, 40k followers. Live most evenings, always up for a raid.',
    photos: [userFace('u17')],
    verified: true, socials: [{ platform: 'twitch', value: 'nicoplays' }, { platform: 'kick', value: 'nicoplays' }, { platform: 'youtube', value: 'nicoplays' }, { platform: 'instagram', value: 'nico.plays' }],
  },
  { id: 'u19', name: 'Sasha', age: 26, country: 'Ukraine', 
    languages: ['Ukrainian', 'English', 'Russian'],
    bio: 'IRL and travel streamer. Street food, night markets and a backpack full of batteries.',
    photos: [userFace('u19')],
    verified: true, socials: [{ platform: 'kick', value: 'sashairl' }, { platform: 'twitch', value: 'sashairl' }, { platform: 'tiktok', value: 'sasha.irl' }],
  },
  { id: 'u20', name: 'Leo', age: 31, country: 'Spain', 
    languages: ['Spanish', 'English', 'Catalan'],
    bio: 'Chess and cozy-games streamer. Works EU evenings, surfs in the morning.',
    photos: [userFace('u20')],
    verified: true, socials: [{ platform: 'twitch', value: 'leomoves' }, { platform: 'kick', value: 'leomoves' }, { platform: 'x', value: 'leomoves' }],
  },
  // ── 20 more hosts, one per community House (s26–s45) ──
  { id: 'u21', name: 'Arjun', age: 31, country: 'India', 
    languages: ['English', 'Hindi'],
    bio: 'Futures day trader for six years. Trades the US open from Bangkok at night, gym and sleep by day.',
    photos: [userFace('u21')],
    verified: true, socials: [{ platform: 'x', value: 'arjuntrades' }, { platform: 'youtube', value: 'arjunmehta' }], 
   },
  { id: 'u22', name: 'Sven', age: 29, country: 'Norway', 
    languages: ['Norwegian', 'English'],
    bio: 'Solidity dev, shipped two DeFi protocols. Now building wallet UX that normal people can use.',
    photos: [userFace('u22')],
    verified: true, socials: [{ platform: 'x', value: 'svenbuilds' }, { platform: 'website', value: 'https://svenolsen.xyz' }], 
   },
  { id: 'u23', name: 'Omar', age: 34, country: 'Jordan', 
    languages: ['Arabic', 'English'],
    bio: 'Funded FX trader, trains twice a day, asleep by ten. London session is my office.',
    photos: [userFace('u23')],
    verified: true, socials: [{ platform: 'instagram', value: 'omar.trades' }, { platform: 'x', value: 'omarhaddadfx' }], 
   },
  { id: 'u24', name: 'Lucía', age: 28, country: 'Spain', 
    languages: ['Spanish', 'English', 'French'],
    bio: 'Spanish teacher and DELE examiner. I run immersion weeks in my city.',
    photos: [userFace('u24')],
    verified: true, socials: [{ platform: 'instagram', value: 'lucia.habla' }, { platform: 'tiktok', value: 'luciahabla' }, { platform: 'youtube', value: 'luciahabla' }], 
   },
  { id: 'u25', name: 'Freya', age: 30, country: 'Sweden', 
    languages: ['Swedish', 'English'],
    bio: 'Yoga teacher (E-RYT 500). I mentor people through their first 200-hour training.',
    photos: [userFace('u25')],
    verified: true, socials: [{ platform: 'instagram', value: 'freya.flows' }, { platform: 'website', value: 'https://freyaflows.com' }], 
   },
  { id: 'u26', name: 'João', age: 33, country: 'Portugal', 
    languages: ['Portuguese', 'English', 'Spanish'],
    bio: 'ISA-certified surf coach, 15 winters in Ericeira. Video analysis nerd.',
    photos: [userFace('u26')],
    verified: true, socials: [{ platform: 'instagram', value: 'joao.surfcoach' }, { platform: 'youtube', value: 'joaosurfcoach' }], 
   },
  { id: 'u27', name: 'Maya', age: 27, country: 'Australia', 
    languages: ['English', 'Indonesian'],
    bio: 'PADI Course Director. Took 300 people from their first breath underwater to Divemaster.',
    photos: [userFace('u27')],
    verified: true, socials: [{ platform: 'instagram', value: 'maya.dives' }, { platform: 'tiktok', value: 'mayadives' }, { platform: 'youtube', value: 'mayadives' }], 
   },
  { id: 'u28', name: 'Tomáš', age: 32, country: 'Czech Republic', 
    languages: ['Czech', 'English'],
    bio: 'Climbing guide, 8a on a good day. Every dry season in Tonsai since 2018.',
    photos: [userFace('u28')],
    verified: true, socials: [{ platform: 'instagram', value: 'tomas.climbs' }, { platform: 'website', value: 'https://tomasclimbs.cz' }], 
   },
  { id: 'u29', name: 'Carla', age: 29, country: 'Spain', 
    languages: ['Spanish', 'Catalan', 'English'],
    bio: 'Hyrox Elite athlete and coach. Programming for 40 members at my box in Poblenou.',
    photos: [userFace('u29')],
    verified: true, socials: [{ platform: 'instagram', value: 'carla.hyrox' }, { platform: 'tiktok', value: 'carlahyrox' }, { platform: 'youtube', value: 'carlahyrox' }], 
   },
  { id: 'u30', name: 'Thabo', age: 35, country: 'South Africa', 
    languages: ['English', 'Zulu', 'Afrikaans'],
    bio: '2:38 marathoner and run coach. Knows every hill on the Atlantic seaboard.',
    photos: [userFace('u30')],
    verified: true, socials: [{ platform: 'instagram', value: 'thabo.runs' }, { platform: 'x', value: 'thaboruns' }, { platform: 'website', value: 'https://thaboruns.co.za' }], 
   },
  { id: 'u31', name: 'Nora', age: 38, country: 'Ireland', 
    languages: ['English', 'Russian'],
    bio: 'Novelist – two books out, the third in edits. I host a quiet residency for people finishing a draft.',
    photos: [userFace('u31')],
    verified: true, socials: [{ platform: 'website', value: 'https://norahayes.com' }, { platform: 'instagram', value: 'nora.writes' }], 
   },
  { id: 'u32', name: 'Jannik', age: 27, country: 'Germany', 
    languages: ['German', 'English'],
    bio: 'Producer and mixing engineer, techno and leftfield. Studio in Kreuzberg.',
    photos: [userFace('u32')],
    verified: true, socials: [{ platform: 'instagram', value: 'jannik.wav' }, { platform: 'youtube', value: 'jannikwav' }, { platform: 'website', value: 'https://jannikwav.de' }], 
   },
  { id: 'u33', name: 'Ingrid', age: 36, country: 'Norway', 
    languages: ['Norwegian', 'English', 'German'],
    bio: 'Landscape photographer and aurora guide. Shoots for Nordic tourism boards.',
    photos: [userFace('u33')],
    verified: true, socials: [{ platform: 'instagram', value: 'ingrid.north' }, { platform: 'website', value: 'https://ingridnorth.no' }, { platform: 'youtube', value: 'ingridnorth' }], 
   },
  { id: 'u34', name: 'Priyanka', age: 24, country: 'United Kingdom', 
    languages: ['English', 'Hindi'],
    bio: 'Final-year medical student at UCL, doing my surgery elective at Groote Schuur.',
    photos: [userFace('u34')],
    verified: true, socials: [{ platform: 'instagram', value: 'priya.med' }], 
   },
  { id: 'u35', name: 'Daniel', age: 22, country: 'Canada', 
    languages: ['English', 'Korean'],
    bio: 'Exchange semester at Yonsei, studying CS. Already knows every late-night jjigae spot.',
    photos: [userFace('u35')],
    verified: false, socials: [{ platform: 'instagram', value: 'dan.in.seoul' }, { platform: 'tiktok', value: 'daninseoul' }], 
   },
  { id: 'u36', name: 'Valeria', age: 31, country: 'Mexico', 
    languages: ['Spanish', 'English'],
    bio: 'Product designer, remote for a Berlin startup. Building the house I wish I had on my first solo trip.',
    photos: [userFace('u36')],
    verified: true, socials: [{ platform: 'instagram', value: 'vale.designs' }, { platform: 'x', value: 'valeruiz' }], 
   },
  { id: 'u37', name: 'Richard', age: 44, country: 'United Kingdom', 
    languages: ['English', 'Portuguese'],
    bio: 'Second-time founder (exited a logistics SaaS), now building in climate. Dad of two.',
    photos: [userFace('u37')],
    verified: true, socials: [{ platform: 'x', value: 'richhale' }, { platform: 'website', value: 'https://richardhale.co' }], 
   },
  { id: 'u38', name: 'Ava', age: 34, country: 'New Zealand', 
    languages: ['English'],
    bio: 'Breathwork facilitator, five years sober. Koh Phangan is more than full-moon parties.',
    photos: [userFace('u38')],
    verified: true, socials: [{ platform: 'instagram', value: 'ava.breathes' }, { platform: 'tiktok', value: 'avabreathes' }, { platform: 'website', value: 'https://avabreathes.com' }], 
   },
  { id: 'u39', name: 'Bram', age: 26, country: 'Belgium', 
    languages: ['Dutch', 'English', 'French'],
    bio: 'Tomorrowland every year since 2017. Plans the timetable in a spreadsheet.',
    photos: [userFace('u39')],
    verified: false, socials: [{ platform: 'instagram', value: 'bram.festivals' }, { platform: 'tiktok', value: 'bramfestivals' }], 
   },
  { id: 'u40', name: 'Chloé', age: 29, country: 'France', 
    languages: ['French', 'English'],
    bio: 'Ski instructor (ESF) and backcountry splitboarder. Fifth winter in Chamonix.',
    photos: [userFace('u40')],
    verified: true, socials: [{ platform: 'instagram', value: 'chloe.peaks' }, { platform: 'youtube', value: 'chloepeaks' }, { platform: 'tiktok', value: 'chloepeaks' }], 
   },
  { id: 'u41', name: 'Marta', age: 32, country: 'Spain', 
    languages: ['Spanish', 'English', 'German'],
    bio: 'Canarian product designer, remote for a Munich scale-up. Knows every coworking and every quiet beach on Gran Canaria.',
    photos: [userFace('u41')],
    verified: true, socials: [{ platform: 'instagram', value: 'marta.remote' }, { platform: 'website', value: 'https://martasuarez.design' }], 
   },
  { id: 'u42', name: 'Felix', age: 29, country: 'Germany', 
    languages: ['German', 'English', 'Spanish'],
    bio: 'Data analyst, four hours of overlap with Berlin, the rest belongs to the ocean. Surfing El Médano since 2021.',
    photos: [userFace('u42')],
    verified: true, socials: [{ platform: 'instagram', value: 'felix.surfs.data' }, { platform: 'youtube', value: 'felixsurfsdata' }], 
   },
  { id: 'u43', name: 'Inês', age: 34, country: 'Portugal', 
    languages: ['Portuguese', 'English', 'French'],
    bio: 'Community lead for remote workers on Madeira. Sunset at the pier, levada hikes on Sundays, cake in between.',
    photos: [userFace('u43')],
    verified: true, socials: [{ platform: 'instagram', value: 'ines.madeira' }, { platform: 'tiktok', value: 'inesonmadeira' }], 
   },
  { id: 'u44', name: 'Moritz', age: 27, country: 'Austria', 
    languages: ['German', 'English'],
    bio: 'Civil engineer, on the slopes every winter weekend. Sorts the chalet, the après-ski playlist and the breakfast shopping.',
    photos: [userFace('u44')],
    verified: false, socials: [{ platform: 'instagram', value: 'moritz.powder' }, { platform: 'tiktok', value: 'moritzpowder' }], 
   },
  { id: 'u45', name: 'Clara', age: 26, country: 'Germany', 
    languages: ['German', 'English', 'Italian'],
    bio: 'Moved to Berlin a year ago for my first job and spent the first weeks alone in a shared-flat room. Nobody should have to do that again.',
    photos: [userFace('u45')],
    verified: true, socials: [{ platform: 'instagram', value: 'clara.inberlin' }], 
   },
  { id: 'u46', name: 'Minjun', age: 24, country: 'South Korea', 
    languages: ['Korean', 'English'],
    bio: 'Former semi-pro Valorant player, now coaching and streaming. Knows the best PC bangs in Hongdae and where to eat at 3 am.',
    photos: [userFace('u46')],
    verified: true, socials: [{ platform: 'twitch', value: 'minjungg' }, { platform: 'youtube', value: 'minjungg' }, { platform: 'x', value: 'minjun_gg' }, { platform: 'kick', value: 'minjungg' }], 
   },
  { id: 'u47', name: 'Alba', age: 30, country: 'Spain', 
    languages: ['Spanish', 'English', 'Italian'],
    bio: 'IKO kite instructor, eight seasons in Tarifa. Reads the Levante forecast like other people read the news.',
    photos: [userFace('u47')],
    verified: true, socials: [{ platform: 'instagram', value: 'alba.kites' }, { platform: 'youtube', value: 'albakites' }], 
   },
  { id: 'u48', name: 'James', age: 36, country: 'United Kingdom', 
    languages: ['English', 'Spanish'],
    bio: 'Ex-tennis coach turned padel coach. Runs a club academy in Marbella, drinks his coffee courtside.',
    photos: [userFace('u48')],
    verified: true, socials: [{ platform: 'instagram', value: 'james.padel' }, { platform: 'website', value: 'https://padelwithjames.com' }], 
   },
];

const coreStays: Stay[] = [
  {
    id: 's1', shortName: 'Fitness Canggu', hostFeePerPerson: 100, slug: 'fitness-house-canggu-feb', title: 'Fitness House Canggu', hostId: 'u1', vibe: 'fitness', language: 'en',
    city: 'Canggu', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Canggu' }, lat: -8.65, lng: 115.14, mapPreviewUrl: map('canggu'),
    startDate: '2027-02-12', endDate: '2027-02-26', spotsTotal: 5, spotsFilled: 5,
    pricePerPerson: 480, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-canggu-villa',
    description: 'Two weeks, one villa, a gym five minutes away. We train in the morning, work or surf in the afternoon, cook together at night.',
    whyText: 'I was happiest in Bali when I had a gym routine and people around me who kept it. I want that again, with new people.',
    dayText: '07:00 gym · 09:00 breakfast together · 10:00–16:00 work or surf · 19:00 dinner at home or in Batu Bolong · 22:00 early nights.',
    lookingForText: 'People who actually train, keep a clean house and don\'t need a party every night. Mixed group preferred.',
    houseRules: ['No smoking inside', 'Quiet after 23:00', 'Clean up the same day'],
    interests: ['gym', 'surfing', 'healthy food', 'remote work'],
    hostNote: 'Gym is 5 min away, I checked', crewGroupUrl: 'https://chat.whatsapp.com/CanggFitnessCrew', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-18T09:00:00Z',
  },
  {
    id: 's2', hostFeePerPerson: 100, slug: 'creator-house-uluwatu', title: 'Creator House Uluwatu', hostId: 'u2', vibe: 'creator', language: 'en',
    city: 'Uluwatu', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Uluwatu' }, lat: -8.83, lng: 115.09, mapPreviewUrl: map('uluwatu'),
    startDate: '2026-12-02', endDate: '2026-12-16', spotsTotal: 4, spotsFilled: 2,
    budgetPerPerson: { min: 500, max: 700 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Cliff villa, sunsets, content every day. Shooting a Bali series and want other creators in the house.',
    whyText: 'Filming alone is lonely and slow. Four creators in one house means four cameras, four audiences and better footage.',
    dayText: '06:00 sunrise shoots · 10:00 edit by the pool · 14:00 afternoons free · 18:00 sunset at Single Fin twice a week.',
    lookingForText: 'Creators from 5k followers up who post consistently. Any niche, as long as you\'re comfortable on camera.',
    houseRules: ['Shared gear stays in the living room', 'Ask before filming others'],
    interests: ['content', 'surfing', 'sunsets', 'editing'],
    hostNote: 'Two spots left, filming starts Dec 3', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-15T11:00:00Z',
  },
  {
    id: 's3', shortName: 'Founder Lisbon', slug: 'founder-house-lisbon', title: 'Founder House Lisbon', hostId: 'u3', vibe: 'founder', language: 'en',
    city: 'Lisbon', region: 'Portugal', location: { city: 'Lisbon', country: 'Portugal' }, lat: 38.72, lng: -9.14, mapPreviewUrl: map('lisbon'),
    startDate: '2027-01-08', endDate: '2027-02-07', spotsTotal: 5, spotsFilled: 1,
    budgetPerPerson: { min: 700, max: 950 }, currency: 'EUR', accommodationStatus: 'open',
    accommodationVote: {
      options: [
        { id: 'p1', link: 'https://www.airbnb.com/rooms/example-alfama-townhouse', pricePerPerson: 820, voterIds: ['u3'] },
        { id: 'p2', link: 'https://www.booking.com/hotel/pt/example-carcavelos-villa.html', pricePerPerson: 900, voterIds: ['u1'] },
        { id: 'p3', link: 'https://www.airbnb.com/rooms/example-principe-real-loft', pricePerPerson: 740, voterIds: [] },
      ],
      deadline: '2026-12-15',
    },
    description: 'Four weeks of deep work with people building their own thing. Big table, good wifi, surf at Carcavelos.',
    whyText: 'Shipping alone is slow. I want four other people at the table who are as serious about their project as I am.',
    dayText: '07:30 surf or run · 09:00–13:00 deep work · 13:00 lunch together · 14:00–18:00 work · 19:00 demo night every Friday.',
    lookingForText: 'Builders with a live project (app, agency, newsletter – anything with users). No job-hunters, no "idea stage".',
    houseRules: ['Deep-work hours are silent', 'Friday demo is mandatory'],
    interests: ['startups', 'surfing', 'coding', 'coffee'],
    hostNote: 'Three houses on the shortlist – vote with us', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-12T08:00:00Z',
  },
  {
    id: 's4', hostFeePerPerson: 120, slug: 'muay-thai-house-phuket', title: 'Muay Thai House Phuket', hostId: 'u4', vibe: 'fitness', language: 'en',
    city: 'Rawai', region: 'Phuket, Thailand', location: { city: 'Phuket', country: 'Thailand', area: 'Rawai' }, lat: 7.77, lng: 98.33, mapPreviewUrl: map('phuket'),
    startDate: '2026-11-20', endDate: '2026-12-11', spotsTotal: 4, spotsFilled: 4,
    pricePerPerson: 620, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.booking.com/example-rawai-house',
    description: 'Three weeks, two sessions a day at Tiger, meal prep in the house.',
    whyText: 'Camps are great but the accommodation is a bunker. I want the training and a real house with people who get it.',
    dayText: '06:30 session · 12:00 nap · 16:00 session · 19:00 cook together · 22:00 lights out.',
    lookingForText: 'Anyone who has trained before and can handle two sessions a day.',
    houseRules: ['No alcohol in the house', 'Meal-prep Sunday is a team job'],
    interests: ['muay thai', 'nutrition', 'recovery'],
    hostNote: 'Two fights a week, ice baths after', acceptingRequests: false, status: 'published', featured: false, createdAt: '2026-10-01T10:00:00Z',
  },
  {
    id: 's5', slug: 'mountain-coliving-chiang-mai', title: 'Mountain Coliving Chiang Mai', hostId: 'u5', vibe: 'remote-work', language: 'en',
    city: 'Chiang Mai', region: 'Thailand', location: { city: 'Chiang Mai', country: 'Thailand' }, lat: 18.79, lng: 98.98, mapPreviewUrl: map('chiangmai'),
    // The flowing House (lib/houses/rules.ts): rooms with staggered stays.
    rooms: [{ id: 's5-r1', label: 'Room 1', type: 'private', stays: [{ personId: 'u5', from: '2027-01-05', to: '2027-03-05', status: 'confirmed' }] }, { id: 's5-r2', label: 'Room 2', type: 'private', stays: [{ personId: 'u12', from: '2027-01-05', to: '2027-02-05', status: 'confirmed' }] }, { id: 's5-r3', label: 'Room 3', type: 'private', stays: [{ personId: 'u14', from: '2027-01-05', to: '2027-03-05', status: 'confirmed' }] }, { id: 's5-r4', label: 'Room 4', type: 'private', stays: [{ personId: 'u18', from: '2027-01-20', to: '2027-03-05', status: 'confirmed' }] }, { id: 's5-r5', label: 'Room 5', type: 'private', stays: [{ personId: 'u21', from: '2027-02-05', to: '2027-03-05', status: 'confirmed' }] }, { id: 's5-r6', label: 'Room 6', type: 'private', stays: [{ personId: 'u9', from: '2027-01-05', to: '2027-02-10', status: 'confirmed' }] }], 
    startDate: '2027-01-05', endDate: '2027-03-05', spotsTotal: 6, spotsFilled: 2,
    budgetPerPerson: { min: 350, max: 450 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Two months in a house near Doi Suthep. Cheap, quiet, fast wifi, weekend hikes.',
    whyText: 'Long stays are where real friendships happen. Two months is long enough to build a routine with people.',
    dayText: 'Flexible – people work different time zones. Shared dinner three nights a week, hike every Saturday.',
    lookingForText: 'Remote workers with a steady job or clients. Introverts welcome, we have enough rooms to disappear.',
    houseRules: ['Headphones in shared spaces', 'Guests only with a heads-up'],
    interests: ['hiking', 'coffee', 'remote work', 'cooking'],
    hostNote: 'Introverts very welcome, it\'s a big house', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-10T07:00:00Z',
  },
  {
    id: 's6', slug: 'slow-house-bangkok', title: 'Slow House Bangkok', hostId: 'u6', vibe: 'wellness', language: 'en',
    city: 'Ari', region: 'Bangkok, Thailand', location: { city: 'Bangkok', country: 'Thailand', area: 'Ari' }, lat: 13.78, lng: 100.54, mapPreviewUrl: map('bangkok'),
    startDate: '2026-11-28', endDate: '2026-12-12', spotsTotal: 3, spotsFilled: 1,
    budgetPerPerson: { min: 450, max: 600 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Two weeks in Ari: yoga, markets, no plans after 20:00. For people who want a calm base in a loud city.',
    whyText: 'I\'m on a sabbatical and want company that slows me down instead of speeding me up.',
    dayText: '07:00 yoga on the terrace · 08:30 market breakfast · 10:00 free day · 18:00 tea on the roof at sunset.',
    lookingForText: 'Calm people, 28+, who don\'t need nightlife. Reading in the same room counts as a plan.',
    houseRules: ['No work calls in shared rooms', 'Shoes off'],
    interests: ['yoga', 'markets', 'reading', 'tea'],
    hostNote: 'Calm people only – I promise good tea', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-16T12:00:00Z',
  },
  {
    id: 's7', slug: 'dev-house-nha-trang', title: 'Dev House Nha Trang', hostId: 'u7', vibe: 'founder', language: 'en',
    city: 'Tran Phu', region: 'Nha Trang, Vietnam', location: { city: 'Nha Trang', country: 'Vietnam', area: 'Tran Phu' }, lat: 12.24, lng: 109.2, mapPreviewUrl: map('danang'),
    startDate: '2027-02-01', endDate: '2027-03-01', spotsTotal: 5, spotsFilled: 2,
    pricePerPerson: 390, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-danang-house',
    description: 'A month by the beach with other devs. I stream, you ship, we swim at 17:00.',
    whyText: 'Streaming from a house with other builders is more fun and the chat loves it.',
    dayText: '09:00–17:00 work · 17:30 beach · 20:00 dinner on the promenade · 22:00 optional late game night.',
    lookingForText: 'Developers, designers, indie hackers. Must be fine with being on stream occasionally.',
    houseRules: ['Stream room is off limits while live', 'Pool rules: no glass'],
    interests: ['gamedev', 'streaming', 'beach', 'coffee'],
    hostNote: 'Flying in Jan 31 – who\'s in?', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-17T15:00:00Z',
  },
  {
    id: 's8', slug: 'first-trip-house-lombok', title: 'First-Trip House Lombok', hostId: 'u8', vibe: 'holiday', language: 'en',
    city: 'Kuta Lombok', region: 'Lombok, Indonesia', location: { city: 'Lombok', country: 'Indonesia', area: 'Kuta Lombok' }, lat: -8.89, lng: 116.28, mapPreviewUrl: map('lombok'),
    startDate: '2026-12-18', endDate: '2026-12-28', spotsTotal: 4, spotsFilled: 0,
    budgetPerPerson: { min: 250, max: 350 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Ten days over Christmas with people who also don\'t want to spend it in a hostel dorm.',
    whyText: 'It\'s my first solo trip and I\'d rather share a house with three people I\'ve talked to than a dorm with twelve I haven\'t.',
    dayText: 'No plan. Beaches, scooters, one day trip to the Gilis, Christmas dinner together.',
    lookingForText: 'Easy-going people under 30. Beginners at travelling are very welcome.',
    houseRules: ['Be nice', 'Split groceries evenly'],
    interests: ['beaches', 'snorkeling', 'scooters'],
    hostNote: 'First-timers very welcome', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-19T18:00:00Z',
  },
  {
    id: 's9', slug: 'surf-house-ericeira', title: 'Surf House Ericeira', hostId: 'u3', vibe: 'surf-water', language: 'en',
    city: 'Ericeira', region: 'Portugal', location: { city: 'Ericeira', country: 'Portugal' }, lat: 38.96, lng: -9.42, mapPreviewUrl: map('ericeira'),
    startDate: '2026-11-06', endDate: '2026-11-09', spotsTotal: 3, spotsFilled: 3,
    pricePerPerson: 140, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-ericeira',
    description: 'Long weekend, three nights, surf both mornings. Quick trip from Lisbon.',
    whyText: 'Weekend test run for the Lisbon house – come surf and see if we get along.',
    dayText: '06:00 dawn patrol · 10:00 brunch · 15:00 second session or nap · 19:30 grilled fish.',
    lookingForText: 'Intermediate surfers with their own board or willing to rent.',
    houseRules: ['Wetsuits on the balcony, not in the bathroom'],
    interests: ['surfing', 'seafood'],
    // Dev scenario "booked": everyone paid, booking confirmation uploaded.
    acceptingRequests: false, status: 'booked', featured: false, createdAt: '2026-10-08T09:00:00Z',
    lockedAt: '2026-10-10T10:00:00Z', totalPrice: 420, payByDate: '2026-10-15',
    bookingConfirmedAt: '2026-10-16T09:30:00Z', bookingProofUrl: 'https://picsum.photos/seed/booking-s9/1200/1600',
  },
  {
    id: 's10', slug: 'remote-week-canggu-nov', title: 'Remote Week Canggu', hostId: 'u2', vibe: 'remote-work', language: 'en',
    city: 'Canggu', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Canggu' }, lat: -8.65, lng: 115.14, mapPreviewUrl: map('canggu2'),
    startDate: '2026-11-03', endDate: '2026-11-10', spotsTotal: 4, spotsFilled: 3,
    budgetPerPerson: { min: 200, max: 300 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'One week, short notice. Work from the villa, surf at Batu Bolong, one dinner out.',
    whyText: 'I have a gap between two shoots and don\'t want to spend it alone.',
    dayText: 'Work mornings, beach afternoons, nothing fancy.',
    lookingForText: 'Anyone already in Bali or arriving this week.',
    houseRules: ['Keep the kitchen clean'],
    interests: ['remote work', 'surfing'],
    hostNote: 'Short notice – I\'m already in Canggu', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-20T06:00:00Z',
  },
  { id: 's11', slug: 'pilates-house-canggu', title: 'Pilates House Canggu', hostId: 'u9', vibe: 'wellness', language: 'en',
    city: 'Canggu', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Canggu' }, lat: -8.65, lng: 115.14, mapPreviewUrl: map('canggu3'),
    startDate: '2027-01-15', endDate: '2027-02-05', spotsTotal: 4, spotsFilled: 1,
    budgetPerPerson: { min: 450, max: 600 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Three weeks: class every morning, beach afternoons, early nights.',
    whyText: 'I teach all day and come home to an empty villa. I\'d rather share it with people who like the same rhythm.',
    dayText: '06:30 pilates at the studio (free for the house) · 08:00 smoothie bowls · 09:00 work or beach · 19:00 dinner together.',
    lookingForText: 'Women or mixed, 24–35, active, no party crowd.',
    houseRules: ['Quiet after 22:00', 'No shoes inside'],
    interests: ['pilates', 'beach', 'healthy food'], hostNote: 'Free studio classes for the whole house', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-19T07:00:00Z' },
  { id: 's12', slug: 'kitchen-house-mexico-city', title: 'Kitchen House Mexico City', hostId: 'u10', vibe: 'holiday', language: 'en',
    city: 'Roma Norte', region: 'Mexico City, Mexico', location: { city: 'Mexico City', country: 'Mexico', area: 'Roma Norte' }, lat: 19.42, lng: -99.16, mapPreviewUrl: map('cdmx'),
    startDate: '2026-12-05', endDate: '2026-12-19', spotsTotal: 5, spotsFilled: 2,
    pricePerPerson: 520, currency: 'EUR', accommodationStatus: 'locked', accommodationLink: 'https://www.airbnb.com/rooms/example-roma-norte',
    description: 'Two weeks eating our way through CDMX. Big kitchen, market every morning, one taco crawl.',
    whyText: 'Cooking for people is my favourite thing, and this city has the best ingredients I know.',
    dayText: '09:00 market · 10:00 work or explore · 19:00 we cook together · 21:00 mezcal optional.',
    lookingForText: 'People who eat everything and help with dishes.',
    houseRules: ['Dishes same night', 'Tell the group if you skip dinner'],
    interests: ['food', 'markets', 'city walks'], hostNote: 'I cook, you do the dishes. Deal?', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-14T10:00:00Z' },
  { id: 's13', slug: 'quiet-house-kyoto', title: 'Quiet House Kyoto', hostId: 'u11', vibe: 'remote-work', language: 'en',
    city: 'Kyoto', region: 'Japan', location: { city: 'Kyoto', country: 'Japan' }, lat: 35.01, lng: 135.77, mapPreviewUrl: map('kyoto'),
    startDate: '2027-03-20', endDate: '2027-04-10', spotsTotal: 3, spotsFilled: 0,
    budgetPerPerson: { min: 800, max: 1100 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Cherry-blossom weeks in a machiya. Work in the mornings, temples in the afternoons.',
    whyText: 'I want to show two or three people my country the slow way, and not do it alone.',
    dayText: '07:00 early walk · 08:00–14:00 work · 15:00 one neighbourhood per afternoon · 19:00 onsen on Sundays.',
    lookingForText: 'Tidy, quiet people who respect house etiquette. No late nights.',
    houseRules: ['Shoes off', 'Quiet after 21:00', 'Separate the trash properly'],
    interests: ['temples', 'coffee', 'design', 'walking'], hostNote: 'Silent mornings, temples after lunch', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-20T05:00:00Z' },
  { id: 's14', slug: 'bjj-house-floripa', title: 'BJJ House Floripa', hostId: 'u12', vibe: 'fitness', language: 'en',
    city: 'Campeche', region: 'Florianópolis, Brazil', location: { city: 'Florianópolis', country: 'Brazil', area: 'Campeche' }, lat: -27.67, lng: -48.48, mapPreviewUrl: map('floripa'),
    startDate: '2027-01-08', endDate: '2027-02-08', spotsTotal: 5, spotsFilled: 3,
    pricePerPerson: 560, currency: 'EUR', accommodationStatus: 'locked', accommodationLink: 'https://www.airbnb.com/rooms/example-floripa',
    description: 'A month of mats, surf and açaí. Two academies within 10 minutes.',
    whyText: 'Training camps with strangers from the internet have given me my best friends. Doing it again.',
    dayText: '07:00 open mat · 09:00 work · 16:00 surf · 19:00 class · 22:00 lights out.',
    lookingForText: 'White to purple belts, any gender. Bring a gi.',
    houseRules: ['Mats in the garage are shared', 'Wash your gi daily'],
    interests: ['bjj', 'surfing', 'açaí'], hostNote: 'Bring a gi, I\'ll bring the açaí', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-11T13:00:00Z' },
  { id: 's15', slug: 'slow-house-porto', title: 'Slow House Porto', hostId: 'u13', vibe: 'wellness', language: 'en',
    city: 'Porto', region: 'Portugal', location: { city: 'Porto', country: 'Portugal' }, lat: 41.15, lng: -8.61, mapPreviewUrl: map('porto'),
    startDate: '2026-11-14', endDate: '2026-11-21', spotsTotal: 3, spotsFilled: 1,
    budgetPerPerson: { min: 300, max: 400 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'One week, one riverside apartment, no itinerary. Books, walks, port wine.',
    whyText: 'I write about slow travel and want to live it with people instead of alone.',
    dayText: 'Nothing before 10. Long walk, long lunch, reading, one dinner out.',
    lookingForText: 'Readers, writers, people who are fine with silence.',
    houseRules: ['Phones away at dinner'],
    interests: ['reading', 'writing', 'walking', 'wine'], hostNote: 'Books, port wine and early nights', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-18T16:00:00Z' },
  { id: 's16', slug: 'ecom-house-bangkok', title: 'E-com House Bangkok', hostId: 'u14', vibe: 'founder', language: 'en',
    city: 'Thonglor', region: 'Bangkok, Thailand', location: { city: 'Bangkok', country: 'Thailand', area: 'Thonglor' }, lat: 13.73, lng: 100.58, mapPreviewUrl: map('thonglor'),
    startDate: '2026-12-01', endDate: '2026-12-22', spotsTotal: 4, spotsFilled: 2,
    pricePerPerson: 450, currency: 'EUR', accommodationStatus: 'locked', accommodationLink: 'https://www.airbnb.com/rooms/example-thonglor',
    description: 'Three weeks with other store owners. Gym in the building, Q4 push together.',
    whyText: 'Q4 alone in a condo is depressing. Four store owners in one place is a war room.',
    dayText: '06:00 gym · 08:00–15:00 work · 15:00–18:00 calls · 19:00 street food.',
    lookingForText: 'People running an online store with real revenue. Any niche.',
    houseRules: ['Calls in your room', 'No supplier meetings in the living room'],
    interests: ['ecommerce', 'gym', 'street food'], hostNote: 'Q4 war room – real revenue only', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-13T09:00:00Z' },
  { id: 's17', slug: 'first-asia-house-hue', title: 'First-Asia House Hue', hostId: 'u15', vibe: 'holiday', language: 'en',
    city: 'Hue', region: 'Vietnam', location: { city: 'Hue', country: 'Vietnam' }, lat: 16.46, lng: 107.59, mapPreviewUrl: map('hoian'),
    startDate: '2027-01-20', endDate: '2027-02-03', spotsTotal: 4, spotsFilled: 1,
    budgetPerPerson: { min: 250, max: 350 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Two weeks by the river for people on their first Asia trip. Bikes, beach, cooking class.',
    whyText: 'I\'ve never been to Asia and don\'t want to figure everything out alone.',
    dayText: '09:00 bike to the citadel · 13:00 lunch by the Perfume River · 15:00 afternoons free · 18:00 one cooking class together.',
    lookingForText: 'Beginners welcome. Under 30 preferred.',
    houseRules: ['Share the bikes', 'Be back for the cooking class'],
    interests: ['beach', 'cycling', 'food'], hostNote: 'My first Asia trip too, let\'s figure it out', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-20T08:00:00Z' },
  { id: 's18', slug: 'night-shift-house-canggu', title: 'Night-Shift House Canggu', hostId: 'u16', vibe: 'remote-work', language: 'en',
    city: 'Pererenan', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Pererenan' }, lat: -8.64, lng: 115.12, mapPreviewUrl: map('pererenan'),
    startDate: '2027-02-15', endDate: '2027-03-15', spotsTotal: 5, spotsFilled: 2,
    budgetPerPerson: { min: 400, max: 550 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A house for people on US/EU hours: free days, work at night, nobody complains about the lights.',
    whyText: 'Every house I join is asleep when I work and awake when I sleep. Let\'s fix that.',
    dayText: '10:00 wake up · 11:00 gym, surf or beach · 16:00–01:00 work · 21:00 late dinner together.',
    lookingForText: 'Remote workers on US or EU time zones. Night owls only.',
    houseRules: ['Daytime is quiet time for sleepers'],
    interests: ['remote work', 'surfing', 'late dinners'], hostNote: 'Night owls, this one\'s for you', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-17T22:00:00Z' },
  { id: 's19', slug: 'ski-house-innsbruck', title: 'Ski House Innsbruck', hostId: 'u8', vibe: 'holiday', language: 'de',
    city: 'Innsbruck', region: 'Austria', location: { city: 'Innsbruck', country: 'Austria' }, lat: 47.27, lng: 11.40, mapPreviewUrl: map('innsbruck'),
    startDate: '2027-01-29', endDate: '2027-02-01', spotsTotal: 5, spotsFilled: 2,
    pricePerPerson: 180, currency: 'EUR', accommodationStatus: 'locked', accommodationLink: 'https://www.booking.com/example-innsbruck',
    description: 'Long weekend, three nights, Nordkette and Axamer Lizum. Chalet with a sauna.',
    whyText: 'Weekend version of Simpulo – quick trips with people who want more than a hostel.',
    dayText: '09:00 first lifts · 16:00 back at the house · 17:00 sauna · 19:30 raclette.',
    lookingForText: 'Intermediate skiers/boarders. Gear rental nearby.',
    houseRules: ['Boots in the hallway'],
    interests: ['skiing', 'sauna', 'raclette'], hostNote: 'First lift at 8:30, fondue at 19:00', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-19T12:00:00Z' },
  { id: 's20', slug: 'editing-house-lisbon', title: 'Editing House Lisbon', hostId: 'u2', vibe: 'creator', language: 'en',
    city: 'Alfama', region: 'Lisbon, Portugal', location: { city: 'Lisbon', country: 'Portugal', area: 'Alfama' }, lat: 38.71, lng: -9.13, mapPreviewUrl: map('alfama'),
    startDate: '2027-03-01', endDate: '2027-03-15', spotsTotal: 4, spotsFilled: 0,
    budgetPerPerson: { min: 550, max: 750 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Two weeks to finish the Bali series with other editors and creators. Big screens, good light.',
    whyText: 'Shooting is done, editing is the lonely part. Let\'s do it in one room.',
    dayText: '09:00–15:00 edit · 15:00 city afternoons · 20:00 screening night on the last day.',
    lookingForText: 'Editors and creators with a backlog. Must bring your own machine.',
    houseRules: ['Headphones during edit hours'],
    interests: ['editing', 'content', 'city walks'], hostNote: 'Two editing bays, espresso on tap', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-20T09:30:00Z' },
  // Streaming houses (all featured, so they join the Spotlight rotation)
  { id: 's21', hostFeePerPerson: 150, slug: 'streaming-villa-lisbon', title: 'Streaming Villa Lisbon', hostId: 'u18', vibe: 'creator', language: 'en',
    city: 'Lisbon', region: 'Portugal', location: { city: 'Lisbon', country: 'Portugal' }, lat: 38.72, lng: -9.15, mapPreviewUrl: map('lisbon-stream'),
    startDate: '2027-02-01', endDate: '2027-02-22', spotsTotal: 5, spotsFilled: 1,
    pricePerPerson: 690, currency: 'EUR', accommodationStatus: 'locked', accommodationLink: 'https://www.airbnb.com/rooms/example-lisbon-stream-villa',
    description: 'Three weeks in a villa built for going live: two soundproofed stream rooms, fiber, a big kitchen for between-stream dinners.',
    whyText: 'Streaming alone in a flat gets quiet fast. In one house we can raid each other, co-stream, share chat and actually hang out when the cameras are off.',
    dayText: '10:00 slow morning · 12:00 editing & clips · 16:00–20:00 first stream block · 20:00 dinner together · 21:00–00:00 late streams and raids.',
    lookingForText: 'Streamers with a live schedule, any size, any platform. Bring your own setup; the rooms and fiber are covered.',
    houseRules: ['Stream rooms are booked in the shared calendar', 'No background noise in the hallway while someone is live', 'Ask before putting anyone on stream'],
    interests: ['streaming', 'gaming', 'editing', 'food'],
    hostNote: 'Fiber + 2 stream rooms, I checked', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-21T08:00:00Z' },
  { id: 's22', shortName: 'IRL Bangkok', slug: 'irl-house-bangkok', title: 'IRL House Bangkok', hostId: 'u19', vibe: 'creator', language: 'en',
    city: 'Ekkamai', region: 'Bangkok, Thailand', location: { city: 'Bangkok', country: 'Thailand', area: 'Ekkamai' }, lat: 13.72, lng: 100.59, mapPreviewUrl: map('ekkamai'),
    startDate: '2026-12-06', endDate: '2026-12-20', spotsTotal: 4, spotsFilled: 4,
    pricePerPerson: 480, currency: 'EUR', accommodationStatus: 'locked',
    description: 'Two weeks of IRL streams across Bangkok: night markets, tuk-tuks, rooftop bars – and a house to come back to.',
    whyText: 'IRL streaming is better with company – someone to hold the second camera, someone to talk to chat with, someone to keep the battery bank charged.',
    dayText: '11:00 late start · 14:00 afternoon planning · 18:00 co-stream out in the city · 22:00 late street food · 23:30 back home for highlights.',
    lookingForText: 'IRL and travel streamers who are fine being on each other\'s streams. Energy over follower count.',
    houseRules: ['Everyone films with consent', 'Charging station in the living room is shared'],
    interests: ['irl streaming', 'street food', 'night markets'],
    hostNote: 'Co-streams every evening, chaos guaranteed', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-20T19:00:00Z' },
  { id: 's23', slug: 'cozy-stream-house-canggu', title: 'Cozy Stream House Canggu', hostId: 'u20', vibe: 'creator', language: 'en',
    city: 'Berawa', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Berawa' }, lat: -8.66, lng: 115.15, mapPreviewUrl: map('berawa'),
    startDate: '2027-01-08', endDate: '2027-02-07', spotsTotal: 4, spotsFilled: 0,
    budgetPerPerson: { min: 500, max: 650 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A month in a quiet villa: surf and naps by day, cozy games and chess streams in the evening (EU prime time).',
    whyText: 'Bali on EU hours means the days are free. I want a calm house of people who stream at night and don\'t need to party.',
    dayText: '07:00 surf · 09:00 quiet morning · 13:00 lazy afternoon · 17:00–23:00 streams (EU evening) · 23:30 midnight snacks.',
    lookingForText: 'Cozy, chess or chill streamers who keep EU hours. Quiet during the day, live by night.',
    houseRules: ['Quiet before 14:00', 'Headphones on in shared rooms while live'],
    interests: ['chess', 'cozy games', 'surfing'],
    hostNote: 'Quiet by day, live by night – EU hours', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-21T06:30:00Z' },
  // Past Houses (completed) – they give profiles "Past" rows and "Past crews".
  { id: 's24', slug: 'surf-house-ericeira-september', title: 'Surf House Ericeira', hostId: 'u3', vibe: 'surf-water', language: 'en',
    city: 'Ericeira', region: 'Portugal', location: { city: 'Ericeira', country: 'Portugal' }, lat: 38.96, lng: -9.42, mapPreviewUrl: map('ericeira-september'),
    startDate: '2026-09-07', endDate: '2026-09-21', spotsTotal: 4, spotsFilled: 4,
    pricePerPerson: 520, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-ericeira-september',
    description: 'Two weeks of dawn patrol and remote work above Ribeira d\'Ilhas.',
    whyText: 'Surf before work with people who actually get up for it.',
    dayText: '06:30 surf · 09:00–15:00 work · 17:30 sunset session · 20:00 dinner at home.',
    lookingForText: 'Intermediate surfers with a remote job.',
    houseRules: ['Wetsuits dry outside', 'Quiet after 22:00'],
    interests: ['surfing', 'remote work'],
    acceptingRequests: false, status: 'completed', featured: false, createdAt: '2026-07-10T09:00:00Z',
    lockedAt: '2026-07-20T10:00:00Z', totalPrice: 2080, payByDate: '2026-08-01', bookingConfirmedAt: '2026-08-02T08:00:00Z' },
  { id: 's25', slug: 'remote-week-canggu-october', title: 'Remote Week Canggu', hostId: 'u2', vibe: 'remote-work', language: 'en',
    city: 'Canggu', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Canggu' }, lat: -8.65, lng: 115.14, mapPreviewUrl: map('canggu-october'),
    startDate: '2026-10-05', endDate: '2026-10-12', spotsTotal: 5, spotsFilled: 5,
    pricePerPerson: 310, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-canggu-october',
    description: 'One week of laptops by the pool and sunsets at Echo Beach.',
    whyText: 'A short reset with people who work remotely too.',
    dayText: '08:00–12:00 work · 12:30 pool lunch · 15:00 surf or scooter rides · 19:30 dinner out.',
    lookingForText: 'Remote workers who like a calm week.',
    houseRules: ['Calls in the bedrooms, not the living room'],
    interests: ['remote work', 'surfing'],
    acceptingRequests: false, status: 'completed', featured: false, createdAt: '2026-08-15T09:00:00Z',
    lockedAt: '2026-08-25T10:00:00Z', totalPrice: 1550, payByDate: '2026-09-05', bookingConfirmedAt: '2026-09-06T08:00:00Z' },
  // Hosted by the default mock user and over since three days – "Do it again" with a crew to invite.
  { id: 's54', hostFeePerPerson: 90, slug: 'training-week-barcelona-october', title: 'Training Week Barcelona', hostId: 'u1', vibe: 'fitness', language: 'en',
    city: 'Barceloneta', region: 'Barcelona, Spain', location: { city: 'Barcelona', country: 'Spain', area: 'Barceloneta' }, lat: 41.38, lng: 2.19, mapPreviewUrl: map('barceloneta-october'),
    startDate: '2026-10-16', endDate: '2026-10-26', spotsTotal: 5, spotsFilled: 5,
    pricePerPerson: 480, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-barceloneta-october',
    description: 'Ten days of 07:00 sessions on the beach, a box two streets away and long lunches after.',
    whyText: 'Training is easier when the whole house gets up for it.',
    dayText: '07:00 beach workout · 09:00 work · 18:00 box · 20:00 dinner at home.',
    lookingForText: 'People who train most days and still want a social house.',
    houseRules: ['Shoes off inside', 'Early nights before leg day'],
    interests: ['crossfit', 'running', 'beach'],
    acceptingRequests: false, status: 'completed', featured: false, createdAt: '2026-08-20T09:00:00Z',
    lockedAt: '2026-08-28T10:00:00Z', totalPrice: 2400, payByDate: '2026-09-10', bookingConfirmedAt: '2026-09-11T08:00:00Z' },
  // Ericeira again: Tom invited his September crew – Hannah said yes, Lukas hasn't answered yet (holds a spot).
  { id: 's55', slug: 'surf-house-ericeira-spring', title: 'Surf House Ericeira – Spring', hostId: 'u3', vibe: 'surf-water', language: 'en',
    city: 'Ericeira', region: 'Portugal', location: { city: 'Ericeira', country: 'Portugal' }, lat: 38.96, lng: -9.42, mapPreviewUrl: map('ericeira-spring'),
    startDate: '2027-04-10', endDate: '2027-04-24', spotsTotal: 4, spotsFilled: 2, spotsInvited: 1,
    budgetPerPerson: { min: 500, max: 600 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'The September House, round two: dawn patrol, remote work and sunset sessions above Ribeira d\'Ilhas.',
    whyText: 'September was too good to do only once.',
    dayText: '06:30 surf · 09:00–15:00 work · 17:30 sunset session · 20:00 dinner at home.',
    lookingForText: 'Intermediate surfers with a remote job – one spot is still open.',
    houseRules: ['Wetsuits dry outside', 'Quiet after 22:00'],
    interests: ['surfing', 'remote work'],
    hostNote: 'Round two – one spot left', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-25T09:00:00Z',
    duplicatedFrom: 's24' },
  // ── 20 community Houses (s26–s45) ──
  { id: 's26', slug: 'trading-house-bangkok-thonglor', title: 'Trading House Bangkok', hostId: 'u21', vibe: 'remote-work', language: 'en',
    city: 'Thonglor', region: 'Bangkok, Thailand', location: { city: 'Bangkok', country: 'Thailand', area: 'Thonglor' }, lat: 13.73, lng: 100.58, mapPreviewUrl: map('thonglor'),
    startDate: '2026-12-01', endDate: '2027-01-12', spotsTotal: 5, spotsFilled: 3,
    budgetPerPerson: { min: 570, max: 780 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Six weeks in a Thonglor condo with a proper trading room: four desks, backup power, fibre and a 5G failover.',
    whyText: 'Trading the US session from Asia is lonely – you are awake when everyone else sleeps. I want a house where the night shift is the normal shift and people actually review their trades.',
    dayText: '13:00 wake up and gym · 16:00 prep and levels · 19:00 dinner together · 20:30–03:00 US session in the trading room, then street food on Sukhumvit Soi 55 and sleep by 05:00.',
    lookingForText: 'Profitable or seriously working on it – futures, FX or equities day traders with a journal. No signal groups, no course selling, no "DM me for gains".',
    houseRules: ['Trading room is silent during the US open', 'No selling courses or signals to housemates', 'Kitchen closes at 04:00'],
    interests: ['day trading', 'futures', 'gym', 'street food'],
    hostNote: 'US session at night, gym by day', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-14T10:00:00Z' },
  { id: 's27', slug: 'crypto-builders-house-lisbon', title: 'Crypto Builders House Lisbon', hostId: 'u22', vibe: 'founder', language: 'en',
    city: 'Príncipe Real', region: 'Lisbon, Portugal', location: { city: 'Lisbon', country: 'Portugal', area: 'Príncipe Real' }, lat: 38.716, lng: -9.149, mapPreviewUrl: map('principe-real'),
    startDate: '2027-01-15', endDate: '2027-02-26', spotsTotal: 5, spotsFilled: 2,
    budgetPerPerson: { min: 900, max: 1200 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A townhouse full of people who ship on-chain products – audits on the whiteboard, testnet deploys at breakfast.',
    whyText: 'Lisbon has a huge crypto scene, but most of it is meetups and talk. I want a house of people who write the code, ship weekly and review each other\'s contracts.',
    dayText: '08:30 coffee and standup · 09:00–15:00 deep work · 15:00 pair-review a PR · 17:00 surf or run at Carcavelos · 19:30 Thursday demo night with the local builders.',
    lookingForText: 'Smart-contract, protocol or wallet devs with something on mainnet or testnet. Tokens, airdrops and price talk stay outside the house.',
    houseRules: ['No shilling tokens to housemates', 'Hardware wallets stay in your room', 'Demo night every Thursday'],
    interests: ['web3', 'solidity', 'open source', 'surfing'],
    hostNote: 'Ship weekly, no price talk at dinner', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-09T11:00:00Z' },
  { id: 's28', slug: 'trading-gym-house-dubai-marina', title: 'Trading & Gym House Dubai', hostId: 'u23', vibe: 'fitness', language: 'en',
    city: 'Dubai Marina', region: 'Dubai, United Arab Emirates', location: { city: 'Dubai', country: 'United Arab Emirates', area: 'Dubai Marina' }, lat: 25.08, lng: 55.14, mapPreviewUrl: map('dubai-marina'),
    startDate: '2026-11-15', endDate: '2026-12-13', spotsTotal: 4, spotsFilled: 2,
    pricePerPerson: 1340, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-dubai-marina-tower',
    description: 'A four-bedroom Marina apartment with a building gym, a desk per person and the London open at 11:00 local.',
    whyText: 'Trading and training are the same discipline: routine, risk management, no ego. I want a house that lifts at 6, trades London and New York, and is asleep before the bars open.',
    dayText: '06:00 strength session · 11:00 London open · 13:00 lunch prep together · 17:30 New York open · 20:30 mobility and sauna · 22:30 lights out.',
    lookingForText: 'FX, indices or prop-firm traders who train seriously. You track your sleep and your drawdown with the same honesty.',
    houseRules: ['Gym before screens', 'No alcohol in the apartment', 'Quiet after 22:30'],
    interests: ['forex', 'strength training', 'meal prep'],
    hostNote: 'Lift at 6, London open at 11', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-05T09:00:00Z' },
  { id: 's29', slug: 'language-exchange-house-sevilla', title: 'Language Exchange House Sevilla', hostId: 'u24', vibe: 'social', language: 'es',
    city: 'Triana', region: 'Andalusia, Spain', location: { city: 'Seville', country: 'Spain', area: 'Triana' }, lat: 37.385, lng: -6.003, mapPreviewUrl: map('triana'),
    startDate: '2027-02-01', endDate: '2027-03-01', spotsTotal: 6, spotsFilled: 3,
    budgetPerPerson: { min: 600, max: 800 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A month of full immersion in Triana: classes in the morning, tapas and conversation in the afternoon, Spanish all day.',
    whyText: 'People learn more in a shared kitchen than in a classroom. I want a house where Spanish really is the house language, from breakfast on.',
    dayText: '09:30 group class · 12:00 Triana market · 15:00 siesta · 18:00 language exchange with locals · 21:30 late dinner, the Sevillian way.',
    lookingForText: 'People at A2 or above who want to make the jump to speaking fluently. You have to accept the rule: at home, Spanish only.',
    houseRules: ['Only Spanish at home', 'We cook together on Sundays', 'Quiet from 15:00 to 17:00 (siesta)'],
    interests: ['languages', 'flamenco', 'tapas', 'culture'],
    hostNote: 'Spanish only at home – you can do it!', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-11T08:30:00Z' },
  { id: 's30', slug: 'yoga-teacher-house-ubud', title: 'Yoga Teacher House Ubud', hostId: 'u25', vibe: 'wellness', language: 'en',
    city: 'Ubud', region: 'Bali, Indonesia', location: { city: 'Bali', country: 'Indonesia', area: 'Ubud' }, lat: -8.506, lng: 115.262, mapPreviewUrl: map('ubud'),
    startDate: '2027-01-05', endDate: '2027-02-02', spotsTotal: 5, spotsFilled: 2,
    budgetPerPerson: { min: 500, max: 700 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A rice-field villa for people in a 200-hour yoga teacher training – study space, a small shala and quiet evenings.',
    whyText: 'A 200h training is intense: early mornings, anatomy exams, a lot of feelings. Living with others in the same process makes it so much easier than a hostel dorm.',
    dayText: '05:30 self-practice in the shala · 07:00–17:00 training at your school · 18:30 dinner together · 19:30 study group for anatomy and sequencing · 21:30 lights out.',
    lookingForText: 'Anyone enrolled in a 200h (or 300h) YTT in Ubud around these dates, any school. Supportive, early-to-bed, happy to practise teaching on housemates.',
    houseRules: ['Shala is phone-free', 'Quiet hours from 21:30', 'Shoes off inside'],
    interests: ['yoga', 'anatomy', 'meditation', 'plant-based food'],
    hostNote: 'For 200h trainees – study buddies welcome', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-16T07:00:00Z' },
  { id: 's31', slug: 'surf-coach-house-ericeira', title: 'Surf Coach House Ericeira', hostId: 'u26', vibe: 'surf-water', language: 'en',
    city: 'Ericeira', region: 'Portugal', location: { city: 'Ericeira', country: 'Portugal' }, lat: 38.963, lng: -9.417, mapPreviewUrl: map('ericeira-coach'),
    startDate: '2026-11-08', endDate: '2026-11-29', spotsTotal: 4, spotsFilled: 1,
    budgetPerPerson: { min: 850, max: 1100 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Three weeks of coached sessions on Ericeira\'s reef and beach breaks, with video review every evening.',
    whyText: 'Most people plateau because nobody ever shows them their own surfing. I coach four people for three weeks, film every session and we fix one thing at a time.',
    dayText: '06:00 dawn session with coaching · 09:00 breakfast and video review · 11:00 land training or yoga · 16:00 second session if the tide works · 19:30 dinner and a surf film.',
    lookingForText: 'Intermediates who can paddle into green waves and want to turn properly. You\'re fine being filmed and hearing honest feedback.',
    houseRules: ['Boards and wetsuits rinse outside', 'Video review is mandatory', 'Lights out by 22:30 before dawn sessions'],
    interests: ['surfing', 'coaching', 'video analysis'],
    hostNote: 'Every session filmed, one fix at a time', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-19T14:00:00Z' },
  { id: 's32', slug: 'dive-house-gili-air', title: 'Dive House Gili Air', hostId: 'u27', vibe: 'holiday', language: 'en',
    city: 'Gili Air', region: 'Lombok, Indonesia', location: { city: 'Gili Air', country: 'Indonesia' }, lat: -8.358, lng: 116.081, mapPreviewUrl: map('gili-air'),
    // The flowing House (lib/houses/rules.ts): rooms with staggered stays.
    rooms: [{ id: 's32-r1', label: 'Room 1', type: 'private', stays: [{ personId: 'u27', from: '2027-03-01', to: '2027-04-12', status: 'confirmed' }] }, { id: 's32-r2', label: 'Room 2', type: 'private', stays: [{ personId: 'u3', from: '2027-03-01', to: '2027-04-12', status: 'confirmed' }] }, { id: 's32-r3', label: 'Room 3', type: 'private', stays: [{ personId: 'u8', from: '2027-03-01', to: '2027-03-29', status: 'confirmed' }] }, { id: 's32-r4', label: 'Room 4', type: 'private', stays: [{ personId: 'u16', from: '2027-03-01', to: '2027-04-12', status: 'confirmed' }] }, { id: 's32-r5', label: 'Room 5', type: 'private', stays: [{ personId: 'u22', from: '2027-03-15', to: '2027-04-12', status: 'confirmed' }] }, { id: 's32-r6', label: 'Room 6', type: 'private', stays: [{ personId: 'u25', from: '2027-03-01', to: '2027-03-22', status: 'confirmed' }] }], 
    startDate: '2027-03-01', endDate: '2027-04-12', spotsTotal: 6, spotsFilled: 4,
    pricePerPerson: 690, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.booking.com/example-gili-air-bungalows',
    description: 'Six weeks on a car-free island: from Open Water to Divemaster, all certifications done with one house.',
    whyText: 'The fastest way through the PADI ladder is diving every day with the same people. I want a house that goes Open Water to Divemaster together and keeps each other honest on dive logs.',
    dayText: '07:30 first dive · 10:30 theory and knowledge reviews · 14:00 second dive or skills in the pool · 18:00 sunset on the west side · 20:00 log book and early night.',
    lookingForText: 'Complete beginners up to Rescue divers who want to go pro or just go deep. Comfortable in water, fine with early boats and zero nightlife.',
    houseRules: ['No drinking within 12 hours of a dive', 'Rinse gear before the house', 'Log every dive the same day'],
    interests: ['scuba', 'freediving', 'marine life', 'island life'],
    hostNote: 'Open Water to Divemaster in one season', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-02T09:00:00Z' },
  { id: 's33', slug: 'climbing-house-railay', title: 'Climbing House Railay', hostId: 'u28', vibe: 'fitness', language: 'en',
    city: 'Railay', region: 'Krabi, Thailand', location: { city: 'Krabi', country: 'Thailand', area: 'Railay' }, lat: 8.011, lng: 98.837, mapPreviewUrl: map('railay'),
    startDate: '2026-12-10', endDate: '2027-01-14', spotsTotal: 4, spotsFilled: 2,
    budgetPerPerson: { min: 450, max: 600 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A jungle bungalow between Railay and Tonsai, five minutes from the limestone. Dry season, prime conditions.',
    whyText: 'Railay in dry season is the best sport climbing I know, but you need partners you trust on belay. I want a small, safe house projecting together for a month.',
    dayText: '07:00 climb in the shade · 11:30 long lunch and rest · 14:00 fingerboard or yoga · 16:30 evening session at the beach walls · 19:30 Thai food and beta talk.',
    lookingForText: 'Lead climbers from 6a who can belay well and clean anchors. Bring your own rope and quickdraws, or rent locally.',
    houseRules: ['Partner check before every climb', 'Gear dries on the porch, not inside', 'Rest days are respected'],
    interests: ['sport climbing', 'yoga', 'snorkeling'],
    hostNote: 'Dry season, 6a and up', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-12T06:00:00Z' },
  { id: 's34', slug: 'hyrox-training-house-barcelona', title: 'Hyrox Training House Barcelona', hostId: 'u29', vibe: 'fitness', language: 'en',
    city: 'Poblenou', region: 'Catalonia, Spain', location: { city: 'Barcelona', country: 'Spain', area: 'Poblenou' }, lat: 41.403, lng: 2.2, mapPreviewUrl: map('poblenou'),
    startDate: '2027-02-15', endDate: '2027-03-21', spotsTotal: 4, spotsFilled: 4,
    budgetPerPerson: { min: 900, max: 1200 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Five weeks of race prep for Hyrox Barcelona: programmed sessions at my box, sleds on the beach, recovery done right.',
    whyText: 'Training camps work because everyone does the same plan and nobody skips the boring parts. I want a house that eats, sleeps and trains for race day together.',
    dayText: '07:00 run intervals on the beach · 10:00 stations at the box (sleds, wall balls, burpee broad jumps) · 12:30 lunch and nap · 16:00 mobility · 18:30 early dinner.',
    lookingForText: 'Athletes registered for Hyrox Barcelona (Open or Pro). You can run a 10k under 50 and want structure, not a party.',
    houseRules: ['Follow the program – no ego lifting', 'Meal prep is shared', 'Sleep before 23:00'],
    interests: ['hyrox', 'running', 'functional fitness'],
    hostNote: 'Race prep, five weeks, full house', acceptingRequests: false, status: 'published', featured: false, createdAt: '2026-10-03T07:30:00Z' },
  { id: 's35', hostFeePerPerson: 150, slug: 'marathon-prep-house-cape-town', title: 'Marathon Prep House Cape Town', hostId: 'u30', vibe: 'fitness', language: 'en',
    city: 'Sea Point', region: 'Western Cape, South Africa', location: { city: 'Cape Town', country: 'South Africa', area: 'Sea Point' }, lat: -33.915, lng: 18.389, mapPreviewUrl: map('sea-point'),
    startDate: '2027-02-01', endDate: '2027-03-14', spotsTotal: 5, spotsFilled: 2,
    budgetPerPerson: { min: 700, max: 900 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Six weeks of warm-weather marathon build-up on the Sea Point promenade, with long runs around the peninsula.',
    whyText: 'A European winter is the worst place to build for a spring marathon. Here you get sun, a flat promenade for tempo runs and hills for strength – and a house for the long Sundays.',
    dayText: '06:00 easy run or intervals on the promenade (Sundays: long run to Camps Bay and back) · 08:00 breakfast together · 09:00 work · 17:00 strength and mobility.',
    lookingForText: 'Runners targeting a spring marathon (Tokyo, Boston, London, Paris) with a plan or open to mine. Any pace, but you show up at 6.',
    houseRules: ['Long run Sundays are a group thing', 'Carb-loading meals are shared', 'Quiet after 21:30'],
    interests: ['running', 'marathon', 'trail running'],
    hostNote: 'Spring marathon block in the sun', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-17T05:30:00Z' },
  { id: 's36', slug: 'writers-house-tbilisi', title: 'Writers\' House Tbilisi', hostId: 'u31', vibe: 'creator', language: 'en',
    city: 'Sololaki', region: 'Georgia', location: { city: 'Tbilisi', country: 'Georgia', area: 'Sololaki' }, lat: 41.69, lng: 44.802, mapPreviewUrl: map('sololaki'),
    startDate: '2026-11-02', endDate: '2026-12-14', spotsTotal: 4, spotsFilled: 2,
    budgetPerPerson: { min: 400, max: 550 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'An old Sololaki apartment with tall windows and a long table. Six weeks to finish the thing you\'ve been writing.',
    whyText: 'Drafts get finished when there\'s structure and gentle peer pressure. I run this like a small residency: word counts on the fridge, readings on Fridays, wine afterwards.',
    dayText: '08:00–13:00 writing, no talking · 13:30 long lunch in the old town · 16:00 admin or reading · 19:00 readings of work in progress on Fridays.',
    lookingForText: 'Novelists, memoirists, screenwriters or poets with a project at least half drafted. Quiet mornings are sacred.',
    houseRules: ['Silence until 13:00', 'Friday readings – everyone shares something', 'No feedback unless asked'],
    interests: ['writing', 'books', 'wine', 'old towns'],
    hostNote: 'Finish the draft – silent mornings', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-07T12:00:00Z' },
  { id: 's37', slug: 'music-producer-house-berlin', title: 'Music Producer House Berlin', hostId: 'u32', vibe: 'creator', language: 'de',
    city: 'Kreuzberg', region: 'Berlin, Germany', location: { city: 'Berlin', country: 'Germany', area: 'Kreuzberg' }, lat: 52.499, lng: 13.403, mapPreviewUrl: map('kreuzberg'),
    startDate: '2027-01-08', endDate: '2027-02-19', spotsTotal: 3, spotsFilled: 2,
    budgetPerPerson: { min: 700, max: 950 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'An old building in Kreuzberg with a treated studio, two workstations and monitors that don’t lie.',
    whyText: 'Producing alone in your bedroom means nothing gets finished. I want three people who finish tracks every day and give each other honest feedback.',
    dayText: '09:00–13:00 studio production in shifts · 13:00 lunch together · 15:00 feedback round on the day’s tracks · 18:00 record shops · 23:00 clubs, if you’re up for it.',
    lookingForText: 'Electronic music producers with their own laptop and headphones who want to finish an EP. German is the house language, English works too.',
    houseRules: ['Stick to your studio shifts', 'Headphones after 22:00', 'Everyone plays a finished track on Friday'],
    interests: ['techno', 'music production', 'mixing', 'vinyl'],
    hostNote: 'A finished track every Friday', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-18T16:00:00Z' },
  { id: 's38', slug: 'photographers-house-lofoten', title: 'Photographers\' House Lofoten', hostId: 'u33', vibe: 'creator', language: 'en',
    city: 'Reine', region: 'Lofoten, Norway', location: { city: 'Lofoten', country: 'Norway', area: 'Reine' }, lat: 67.932, lng: 13.088, mapPreviewUrl: map('reine'),
    startDate: '2027-02-06', endDate: '2027-02-27', spotsTotal: 4, spotsFilled: 3,
    pricePerPerson: 1200, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.booking.com/example-reine-rorbu',
    description: 'Three weeks in a red fisherman\'s rorbu at the height of northern lights season. Aurora alerts, rental car, tripods everywhere.',
    whyText: 'Aurora photography is about waiting in the cold at 2am – much better with people who are just as obsessed. I know the spots and the forecasts; you bring the patience.',
    dayText: '10:00 late breakfast · 14:00 scouting compositions in the blue hour · 16:00 editing session · 18:00 early dinner · 21:00 aurora watch, out the door when the KP rises.',
    lookingForText: 'Photographers with a full-frame or good APS-C body, a sturdy tripod and real winter gear. All levels, as long as you can stand still in −10 °C.',
    houseRules: ['Aurora alerts wake everyone up', 'Shared car, shared fuel', 'Leave no trace at the spots'],
    interests: ['photography', 'aurora', 'landscapes', 'winter'],
    hostNote: 'Peak aurora weeks, rorbu booked', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-01T10:00:00Z' },
  { id: 's39', slug: 'med-students-elective-house-cape-town', title: 'Med Students Elective House Cape Town', hostId: 'u34', vibe: 'social', language: 'en',
    city: 'Observatory', region: 'Western Cape, South Africa', location: { city: 'Cape Town', country: 'South Africa', area: 'Observatory' }, lat: -33.938, lng: 18.47, mapPreviewUrl: map('observatory'),
    // The flowing House (lib/houses/rules.ts): rooms with staggered stays.
    rooms: [{ id: 's39-r1', label: 'Room 1', type: 'private', stays: [{ personId: 'u34', from: '2027-01-11', to: '2027-03-05', status: 'confirmed' }] }, { id: 's39-r2', label: 'Room 2', type: 'private', stays: [{ personId: 'u11', from: '2027-01-11', to: '2027-02-08', status: 'confirmed' }] }, { id: 's39-r3', label: 'Room 3', type: 'private', stays: [{ personId: 'u13', from: '2027-01-11', to: '2027-03-05', status: 'confirmed' }] }, { id: 's39-r4', label: 'Room 4', type: 'private', stays: [{ personId: 'u19', from: '2027-01-25', to: '2027-03-05', status: 'confirmed' }] }, { id: 's39-r5', label: 'Room 5', type: 'private', stays: [{ personId: 'u23', from: '2027-01-11', to: '2027-02-01', status: 'confirmed' }, { personId: 'u26', from: '2027-02-01', to: '2027-03-05', status: 'confirmed' }] }, { id: 's39-r6', label: 'Room 6', type: 'private', stays: [] }], 
    startDate: '2027-01-11', endDate: '2027-03-05', spotsTotal: 6, spotsFilled: 2,
    budgetPerPerson: { min: 500, max: 650 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A house in Observatory, ten minutes from Groote Schuur, for medical and nursing students on their clinical electives.',
    whyText: 'Electives abroad are amazing and exhausting – long shifts, hard cases, a new city. Coming home to people who get it makes a huge difference.',
    dayText: '07:00 ward rounds · 08:00 shifts vary · 19:00 debrief over dinner; weekends: Table Mountain, Cape Point, Muizenberg surf.',
    lookingForText: 'Medical, nursing or physio students with a confirmed elective at a Cape Town hospital. Shift workers welcome – we keep the house calm.',
    houseRules: ['Sleeping night-shifters are sacred', 'Patient details never leave the hospital', 'Weekend trips are open to all'],
    interests: ['medicine', 'hiking', 'surfing'],
    hostNote: 'Hospital by day, Table Mountain on weekends', acceptingRequests: false, status: 'published', featured: false, createdAt: '2026-10-08T18:00:00Z' },
  { id: 's40', slug: 'exchange-semester-house-seoul', title: 'Exchange Semester House Seoul', hostId: 'u35', vibe: 'social', language: 'en',
    city: 'Sinchon', region: 'South Korea', location: { city: 'Seoul', country: 'South Korea', area: 'Sinchon' }, lat: 37.559, lng: 126.942, mapPreviewUrl: map('sinchon'),
    startDate: '2027-02-25', endDate: '2027-04-30', spotsTotal: 5, spotsFilled: 1,
    budgetPerPerson: { min: 450, max: 600 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A shared house in Sinchon between Yonsei, Ewha and Sogang for exchange students who don\'t want a dorm.',
    whyText: 'Dorms are fine, but a real house with other exchange students means cooking, study nights and someone to explore Seoul with on day one.',
    dayText: '09:00 classes on campus · 12:30 lunch at the student cafeteria · 15:00 study at a 24h café · 19:00 Korean language exchange twice a week; weekends in Busan or Jeonju.',
    lookingForText: 'Exchange students at Yonsei, Ewha, Sogang or Hongik for the spring semester. Up for Korean class and the occasional noraebang.',
    houseRules: ['Shoes off at the door', 'Recycling is sorted properly (it\'s the law)', 'Quiet hours during exams'],
    interests: ['studying', 'k-food', 'language exchange', 'nightlife'],
    hostNote: 'Spring semester, no dorm', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-20T13:00:00Z' },
  { id: 's41', slug: 'women-only-remote-house-mexico-city', title: 'Women-only Remote House Mexico City', hostId: 'u36', vibe: 'remote-work', language: 'en',
    city: 'Roma Norte', region: 'Mexico City, Mexico', location: { city: 'Mexico City', country: 'Mexico', area: 'Roma Norte' }, lat: 19.418, lng: -99.162, mapPreviewUrl: map('roma-norte-women'),
    startDate: '2026-11-16', endDate: '2026-12-21', spotsTotal: 5, spotsFilled: 3,
    budgetPerPerson: { min: 700, max: 950 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A sunny Roma Norte house with fast wifi, a rooftop for calls and a house full of women working remotely.',
    whyText: 'My first solo trips would have been so different with a house like this. Safe, social and productive – women supporting each other\'s work and adventures.',
    dayText: '08:00 walk to the café · 08:30–15:00 focused work · 15:00 late lunch at the market · 18:30 rooftop sunset · 20:30 tacos, galleries or a mezcal tasting.',
    lookingForText: 'Women only – this is a women-only house. Remote workers or freelancers with a stable workload; first solo trip very welcome.',
    houseRules: ['This is a women-only house', 'Guests only with the whole house\'s okay', 'Rooftop is for calls until 15:00'],
    interests: ['remote work', 'design', 'food', 'art'],
    hostNote: 'Women only – first solo trips welcome', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-13T15:00:00Z' },
  { id: 's42', slug: 'over-35-founders-house-madeira', title: 'Over-35 Founders House Madeira', hostId: 'u37', vibe: 'founder', language: 'en',
    city: 'Funchal', region: 'Madeira, Portugal', location: { city: 'Funchal', country: 'Portugal' }, lat: 32.65, lng: -16.908, mapPreviewUrl: map('funchal'),
    startDate: '2027-03-01', endDate: '2027-03-28', spotsTotal: 5, spotsFilled: 2,
    budgetPerPerson: { min: 900, max: 1300 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A month in a quinta above Funchal for founders past their first company – strategy days, levada hikes, honest conversations.',
    whyText: 'Most founder houses are 25-year-olds pulling all-nighters. I want peers who\'ve already built and maybe sold something, have families and still want to build big.',
    dayText: '08:00–13:00 deep work · 13:00 lunch on the terrace · 15:00 levada hike or the weekly strategy session where we pressure-test each other’s plans · 19:30 dinner.',
    lookingForText: 'Founders 35+ who\'ve built at least one company before (exit, failure or still running). Families visiting for a week are welcome.',
    houseRules: ['No pitching to housemates', 'Weekly strategy session is mandatory', 'Phones away at dinner'],
    interests: ['startups', 'climate tech', 'hiking', 'wine'],
    hostNote: 'Second-time founders, 35+', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-15T09:00:00Z' },
  { id: 's43', slug: 'sober-wellness-house-koh-phangan', title: 'Sober Wellness House Koh Phangan', hostId: 'u38', vibe: 'wellness', language: 'en',
    city: 'Srithanu', region: 'Surat Thani, Thailand', location: { city: 'Koh Phangan', country: 'Thailand', area: 'Srithanu' }, lat: 9.733, lng: 100.006, mapPreviewUrl: map('srithanu'),
    startDate: '2027-01-10', endDate: '2027-02-07', spotsTotal: 6, spotsFilled: 2,
    budgetPerPerson: { min: 550, max: 750 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'An alcohol-free house in quiet Srithanu: breathwork, ice baths, sunset swims and the other side of Koh Phangan.',
    whyText: 'Getting sober doesn\'t mean giving up travel or fun. I want a house where nobody has to explain why they\'re not drinking, and mornings are the best part of the day.',
    dayText: '06:30 breathwork and ice bath · 08:00 yoga or Muay Thai · 10:00 work or rest · 17:30 sunset swim at Zen Beach · 20:00 ecstatic dance or a cacao circle twice a week.',
    lookingForText: 'Sober, sober-curious or just done with hangovers. The house is alcohol- and drug-free for everyone, the whole stay.',
    houseRules: ['Alcohol- and drug-free house', 'Morning practice is optional but encouraged', 'Kindness first'],
    interests: ['breathwork', 'ice baths', 'yoga', 'sobriety'],
    hostNote: 'Alcohol-free, sunrise-first', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-10T06:00:00Z' },
  { id: 's44', slug: 'festival-house-antwerp-tomorrowland', title: 'Festival House Antwerp', hostId: 'u39', vibe: 'holiday', language: 'en',
    city: 'Antwerp', region: 'Belgium', location: { city: 'Antwerp', country: 'Belgium' }, lat: 51.219, lng: 4.402, mapPreviewUrl: map('antwerp'),
    startDate: '2027-07-20', endDate: '2027-07-27', spotsTotal: 6, spotsFilled: 3,
    budgetPerPerson: { min: 350, max: 500 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'A townhouse in Antwerp for Tomorrowland weekend one – shuttles to Boom, real beds, a hot shower after the mainstage.',
    whyText: 'DreamVille is great once. After that you want a real bed and a house that has the timetable down. Antwerp is 20 minutes from the gates.',
    dayText: '11:00 late breakfast and timetable planning · 13:00 shuttle to Boom · 14:00 festival until close, then the shuttle back, pancakes at 3am and sleep till noon.',
    lookingForText: 'People with Tomorrowland weekend 1 tickets (or a solid plan to get them). Techno, trance or house – everyone picks one set for the group.',
    houseRules: ['Nobody leaves the festival alone', 'Water before every set', 'Quiet street – no afterparties at home'],
    interests: ['festivals', 'techno', 'house music', 'travel'],
    hostNote: 'Weekend 1 – real beds, 20 min to Boom', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-21T19:00:00Z' },
  { id: 's45', slug: 'ski-season-house-chamonix', title: 'Ski Season House Chamonix', hostId: 'u40', vibe: 'holiday', language: 'en',
    city: 'Chamonix', region: 'Haute-Savoie, France', location: { city: 'Chamonix', country: 'France' }, lat: 45.924, lng: 6.869, mapPreviewUrl: map('chamonix'),
    // The flowing House (lib/houses/rules.ts): rooms with staggered stays.
    rooms: [{ id: 's45-r1', label: 'Room 1', type: 'private', stays: [{ personId: 'u40', from: '2027-01-04', to: '2027-03-29', status: 'confirmed' }] }, { id: 's45-r2', label: 'Room 2', type: 'private', stays: [{ personId: 'u6', from: '2027-01-04', to: '2027-02-15', status: 'confirmed' }] }, { id: 's45-r3', label: 'Room 3', type: 'private', stays: [{ personId: 'u7', from: '2027-01-04', to: '2027-03-29', status: 'confirmed' }] }, { id: 's45-r4', label: 'Room 4', type: 'private', stays: [{ personId: 'u15', from: '2027-02-01', to: '2027-03-29', status: 'confirmed' }] }, { id: 's45-r5', label: 'Room 5', type: 'private', stays: [{ personId: 'u24', from: '2027-01-04', to: '2027-02-28', status: 'confirmed' }] }], 
    startDate: '2027-01-04', endDate: '2027-03-29', spotsTotal: 5, spotsFilled: 2,
    pricePerPerson: 2100, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-chamonix-chalet',
    description: 'Three months in a chalet in Les Praz for a full season – Grands Montets, Brévent and some proper backcountry days.',
    whyText: 'A full season changes how you ski. I want a house that rides every powder day, does an avalanche course together and still works enough to pay for it.',
    dayText: '08:30 first lift on powder days, plus a ski-touring day every week · 13:00 remote work or season job · 17:00 après at the chalet (avalanche course in January).',
    lookingForText: 'Confident red-run skiers or riders who want to improve off-piste. Remote workers or seasonal workers – both fine. Avalanche gear required for touring days.',
    houseRules: ['Avalanche transceiver check before every tour', 'Boots dry in the boot room', 'Powder days beat meetings'],
    interests: ['skiing', 'snowboarding', 'ski touring', 'remote work'],
    hostNote: 'Full season, chalet locked', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-04T08:00:00Z' },
  { id: 's46', slug: 'remote-work-house-las-palmas', title: 'Remote Work House Las Palmas', hostId: 'u41', vibe: 'remote-work', language: 'en',
    city: 'Las Palmas', region: 'Gran Canaria, Spain', location: { city: 'Las Palmas', country: 'Spain' }, lat: 28.124, lng: -15.436, mapPreviewUrl: map('las-palmas'),
    startDate: '2027-01-10', endDate: '2027-01-31', spotsTotal: 5, spotsFilled: 3,
    budgetPerPerson: { min: 750, max: 950 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Three winter weeks by Las Canteras – 22 degrees, fibre internet, a coworking around the corner and the beach for lunch breaks.',
    whyText: 'Everyone comes to Las Palmas in winter, but most people end up alone in an Airbnb. I want a house where work gets done in the morning and the afternoons are shared.',
    dayText: '08:00 swim at Las Canteras · 09:00–14:00 focused work · 14:00 lunch at the market · 16:00 afternoon calls or a hike in the north · 20:30 tapas in Vegueta on Fridays.',
    lookingForText: 'Remote workers with a real workload and EU hours. Tidy, social in the evenings, quiet in the mornings.',
    houseRules: ['Mornings are for focus – calls in your room', 'Shared fridge, shared shopping list', 'Beach towels stay outside'],
    interests: ['remote work', 'swimming', 'hiking', 'tapas'],
    hostNote: 'Coworking pass for the whole house', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-20T10:00:00Z' },
  { id: 's47', slug: 'surf-and-work-house-el-medano', title: 'Surf & Work House El Médano', hostId: 'u42', vibe: 'surf-water', language: 'en',
    city: 'El Médano', region: 'Tenerife, Spain', location: { city: 'Tenerife', country: 'Spain', area: 'El Médano' }, lat: 28.046, lng: -16.537, mapPreviewUrl: map('el-medano'),
    startDate: '2027-02-07', endDate: '2027-02-21', spotsTotal: 4, spotsFilled: 2,
    budgetPerPerson: { min: 600, max: 800 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Two weeks in windy, sunny El Médano – surf at La Tejita or Las Américas, work from the terrace, Montaña Roja at sunset.',
    whyText: 'Surf trips are fun until you have to work. I want a house that plans sessions around the forecast and still ships – one surf, one work block, every day.',
    dayText: '07:00 forecast check · 07:30 first session · 09:30 breakfast · 10:00–15:00 work · 16:00 second session or Montaña Roja hike · 19:30 cooking together.',
    lookingForText: 'Surfers from beginner to intermediate who work remotely. Happy to share boards and car rides to the south breaks.',
    houseRules: ['Rinse wetsuits outside', 'Forecast decides – meetings move', 'Quiet hours 22:00–07:00'],
    interests: ['surfing', 'remote work', 'hiking', 'windsurfing'],
    hostNote: 'Car + two spare boards in the house', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-19T08:00:00Z' },
  { id: 's48', slug: 'nomad-village-house-ponta-do-sol', title: 'Nomad Village House Ponta do Sol', hostId: 'u43', vibe: 'remote-work', language: 'en',
    city: 'Ponta do Sol', region: 'Madeira, Portugal', location: { city: 'Madeira', country: 'Portugal', area: 'Ponta do Sol' }, lat: 32.681, lng: -17.104, mapPreviewUrl: map('ponta-do-sol'),
    startDate: '2027-01-17', endDate: '2027-02-14', spotsTotal: 6, spotsFilled: 4,
    budgetPerPerson: { min: 600, max: 800 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Four weeks in the original nomad village – a house above the pier, the community coworking downstairs and Madeira\'s levadas on the weekends.',
    whyText: 'I\'ve watched hundreds of remote workers arrive here alone. The ones who stayed happy had a house and a few people to hike with. That\'s what I want to build for this month.',
    dayText: '08:30 coffee at the pier · 09:00–13:00 coworking · 13:00 lunch at the beach bar · 15:00 afternoon work or a swim · 18:30 sunset drinks with the community; levada hike on Sundays.',
    lookingForText: 'Remote workers who want community without the party – people who show up to the Sunday hike and the Wednesday dinner.',
    houseRules: ['Sunday hike is a standing invitation', 'Leave the house tidier than you found it', 'Respect the neighbours – it\'s a small village'],
    interests: ['remote work', 'hiking', 'community', 'ocean swims'],
    hostNote: 'Community dinners every Wednesday', acceptingRequests: true, status: 'published', featured: true, createdAt: '2026-10-17T12:00:00Z' },
  { id: 's49', slug: 'ski-weekend-house-zillertal', title: 'Ski Weekend House Zillertal', hostId: 'u44', vibe: 'holiday', language: 'de',
    city: 'Mayrhofen', region: 'Tyrol, Austria', location: { city: 'Mayrhofen', country: 'Austria' }, lat: 47.167, lng: 11.865, mapPreviewUrl: map('mayrhofen'),
    startDate: '2027-02-18', endDate: '2027-02-22', spotsTotal: 5, spotsFilled: 3,
    pricePerPerson: 390, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.booking.com/example-mayrhofen-chalet',
    description: 'Four nights in the Zillertal: Penken, Ahorn and the Hintertux Glacier, a chalet with a sauna and a breakfast that lasts until the first gondola.',
    whyText: 'Ski weekends usually fall apart in the planning. I take care of the chalet, lift passes and groceries – you just bring the mood for slopes and good evenings.',
    dayText: '07:30 breakfast · 08:30 first gondola · 12:30 lunch at the mountain hut · 16:00 après-ski in Mayrhofen · 18:00 sauna · 19:30 Kaspressknödel and card games.',
    lookingForText: 'Confident on red runs, ski or board. You like après-ski but still make the early gondola the next morning.',
    houseRules: ['Ski boots stay in the boot room', 'Whoever cooks doesn’t wash up', 'First gondola is a must on Saturday'],
    interests: ['skiing', 'snowboarding', 'sauna', 'après-ski'],
    hostNote: 'Chalet booked, lift pass discount for all', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-14T18:00:00Z' },
  { id: 's50', slug: 'first-month-in-berlin', title: 'First Month in Berlin', hostId: 'u45', vibe: 'social', language: 'de',
    city: 'Friedrichshain', region: 'Berlin, Germany', location: { city: 'Berlin', country: 'Germany', area: 'Friedrichshain' }, lat: 52.515, lng: 13.454, mapPreviewUrl: map('friedrichshain'),
    startDate: '2027-03-01', endDate: '2027-03-29', spotsTotal: 5, spotsFilled: 1,
    budgetPerPerson: { min: 850, max: 1100 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'An old building in Friedrichshain for your first month in Berlin – for anyone new in town: an internship, a new job or just a fresh start.',
    whyText: 'My first month in Berlin was lonely: flat hunting, registration, no one to talk to. In a shared flat for a while you find people, a routine and maybe a real flat in the end.',
    dayText: 'Work or internship during the week. Shared dinner twice a week. We share Bürgeramt appointments. Weekends: flea market at Boxhagener Platz, Tempelhofer Feld and late nights at the Späti.',
    lookingForText: 'New in Berlin – starting a job, an internship or studies in March. Open, tidy and up for discovering the city together.',
    houseRules: ['The cleaning rota is on the fridge', 'Quiet after 22:00 on weeknights', 'Guests only after checking with everyone'],
    interests: ['city life', 'new jobs', 'cooking', 'flea markets'],
    hostNote: 'Help with registration and flat hunting', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-22T09:00:00Z' },
  { id: 's51', slug: 'gaming-bootcamp-house-seoul', title: 'Gaming Bootcamp House Seoul', hostId: 'u46', vibe: 'creator', language: 'en',
    city: 'Hongdae', region: 'Seoul, South Korea', location: { city: 'Seoul', country: 'South Korea', area: 'Hongdae' }, lat: 37.556, lng: 126.923, mapPreviewUrl: map('hongdae'),
    startDate: '2027-04-05', endDate: '2027-04-26', spotsTotal: 5, spotsFilled: 3,
    budgetPerPerson: { min: 740, max: 1020 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Three weeks of scrims, VOD reviews and streams from Hongdae – gigabit internet, one room for setups, PC bangs on every corner.',
    whyText: 'Seoul is the best place in the world to grind games, but it\'s hard to break in alone. I want a house that trains like a team and streams like friends.',
    dayText: '11:00 late breakfast · 13:00 VOD review · 14:00–18:00 scrims · 18:30 dinner in Hongdae · 20:00–01:00 streams (Sundays off for the city).',
    lookingForText: 'Competitive players and streamers (Valorant, LoL, CS2 – Diamond and up, or a channel you\'re serious about). Fine with late nights, respectful on comms.',
    houseRules: ['Headsets on after midnight', 'No toxicity – in game or at home', 'Shared setup room stays clean'],
    interests: ['esports', 'streaming', 'korean food', 'night life'],
    hostNote: 'Gigabit fibre, setup room for 5', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-21T15:00:00Z' },
  { id: 's52', hostFeePerPerson: 120, slug: 'kitesurf-house-tarifa', title: 'Kitesurf House Tarifa', hostId: 'u47', vibe: 'surf-water', language: 'en',
    city: 'Tarifa', region: 'Andalusia, Spain', location: { city: 'Tarifa', country: 'Spain' }, lat: 36.013, lng: -5.606, mapPreviewUrl: map('tarifa'),
    startDate: '2027-05-08', endDate: '2027-05-22', spotsTotal: 4, spotsFilled: 2,
    pricePerPerson: 690, currency: 'EUR', accommodationStatus: 'locked',
    accommodationLink: 'https://www.airbnb.com/rooms/example-tarifa-house',
    description: 'Two weeks of Levante and Poniente in Tarifa – a house near Los Lances, kites drying in the garden, Morocco on the horizon.',
    whyText: 'Kiting is a social sport – you need someone to launch and land your kite. I want a house that chases the wind together and celebrates every first jump.',
    dayText: '08:30 wind check at breakfast · 10:00 sessions at Los Lances or Valdevaqueros · 15:00 siesta · 17:30 second session or yoga · 21:00 dinner in the old town.',
    lookingForText: 'Kiters who can ride upwind, or beginners booked into lessons (I can sort a discount). Patient with wind days and no-wind days alike.',
    houseRules: ['Kites dry in the garden, not the living room', 'Help each other launch and land', 'Sand stays at the door'],
    interests: ['kitesurfing', 'wing foiling', 'yoga', 'tapas'],
    hostNote: 'Lesson discount for beginners', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-16T11:00:00Z' },
  { id: 's53', hostFeePerPerson: 200, slug: 'padel-and-sun-house-marbella', title: 'Padel & Sun House Marbella', hostId: 'u48', vibe: 'fitness', language: 'en',
    city: 'Marbella', region: 'Andalusia, Spain', location: { city: 'Marbella', country: 'Spain' }, lat: 36.51, lng: -4.886, mapPreviewUrl: map('marbella'),
    startDate: '2027-04-15', endDate: '2027-04-25', spotsTotal: 5, spotsFilled: 3,
    budgetPerPerson: { min: 900, max: 1200 }, currency: 'EUR', accommodationStatus: 'open',
    description: 'Ten spring days of padel and sun – daily drills at my club, games against locals in the evening and long lunches on the beach.',
    whyText: 'Padel is the most social sport there is, but you need four. I want a house full of players who want to get better and have fun doing it.',
    dayText: '09:00–10:30 drills · 11:00 gym or beach · 14:00 long lunch · 16:00 siesta · 18:00 open matches · 21:00 dinner in the old town.',
    lookingForText: 'Padel players from beginner-plus to intermediate (or tennis players switching over). Competitive on court, easygoing off it.',
    houseRules: ['Rackets and balls in the hallway', 'Early night before tournament day', 'Losers buy the coffee'],
    interests: ['padel', 'tennis', 'beach', 'spanish food'],
    hostNote: 'Daily coaching at my club included', acceptingRequests: true, status: 'published', featured: false, createdAt: '2026-10-18T17:00:00Z' },
];

// Extra Houses (x1–x50) and their hosts (p1–p37) from ./mock-houses-extra, mapped onto the app's types.

/** Language names in the extra data → the codes Stay.language uses. */
const LANGUAGE_CODES: Record<string, string> = { English: 'en', German: 'de', Spanish: 'es', Portuguese: 'pt', French: 'fr', Italian: 'it', Dutch: 'nl', Japanese: 'ja' };

const SOCIAL_PLATFORM_KEYS: readonly SocialPlatform[] = ['instagram', 'tiktok', 'youtube', 'twitch', 'kick', 'x', 'website'];

function hostToUser(host: ExtraHost): User {
  const { socials, imageQueries, ...rest } = host;
  return {
    ...rest,
    // In the order they're listed; only the platforms profiles can link to, at most four.
    socials: (Object.entries(socials) as [string, string][])
      .filter((entry): entry is [SocialPlatform, string] => SOCIAL_PLATFORM_KEYS.includes(entry[0] as SocialPlatform))
      .slice(0, 4)
      .map(([platform, value]) => ({ platform, value: platform === 'website' ? value : value.replace(/^@/, '') })),
    imageQueries,
    facePhotoQuery: FACE_QUERIES[host.id] ?? imageQueries[0],
    // portrait + two lifestyle photos (paths only – the photo pass below doesn't add House photos for these hosts)
    photos: [userFace(host.id), userPhotoPath(host.id, 2), userPhotoPath(host.id, 3)],
  };
}

function houseToStay(house: ExtraHouse): Stay {
  const { vibe, language, status, imageQueries, ...rest } = house;
  // 'full' is how the extra data spells it; in the app a full House is a published one with every spot taken.
  const full = status === 'full';
  return {
    ...rest,
    vibe,
    language: LANGUAGE_CODES[language] ?? 'en',
    status: full ? 'published' : status,
    ...(full && { acceptingRequests: false, spotsFilled: house.spotsTotal }),
    mapPreviewUrl: map(house.city.toLowerCase().replace(/\s+/g, '-')),
    imageQueries,
    // A locked House has its place: the same kind of placeholder listing as the original ones.
    ...(house.accommodationStatus === 'locked' && { accommodationLink: `https://www.airbnb.com/rooms/example-${house.slug}` }),
    // Past and done: everyone paid and the booking was confirmed.
    ...(status === 'completed' && { bookingConfirmedAt: new Date(new Date(house.createdAt).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString() }),
  };
}

/** The search a face file was fetched with: the core people's FACE_QUERIES, the extra hosts' first image query. */
const portraitQueryOf = (id: string) => FACE_QUERIES[id] ?? extraHosts.find((h) => h.id === id)?.imageQueries[0] ?? '';
/** Whether a face file shows a woman – read from the search its owner was fetched with ("woman …" / "man …"). */
const faceIsWoman = (path: string) => /\bwoman\b/.test(portraitQueryOf(path.match(/\/mock\/users\/([^/]+)\//)?.[1] ?? ''));
/** The friends' genders follow their names (31 women, 29 men). */
const MOCK_FRIEND_WOMEN = new Set(['Ingrid', 'Yuki', 'Amara', 'Noor', 'Sofía', 'Elif', 'Maya', 'Lucía', 'Chloé', 'Hana', 'Zara', 'Ava', 'Lina', 'Isla', 'Mila', 'Aiko', 'Elena', 'Nina', 'Lea', 'Iris', 'Clara', 'Selin', 'Emma', 'Sara', 'Ana', 'Mei', 'Ines', 'Rosa', 'Vera', 'Lola', 'Tara']);
const friendIsWoman = (id: string) => MOCK_FRIEND_WOMEN.has(MOCK_FRIEND_NAMES[Number(id.slice(2)) - 1]?.[0] ?? '');

/**
 * ⚠ MOCK: ~60 people Lukas met in person (friends only – no Houses). Each gets their OWN portrait once scripts/fetch-mock-images.ts has
 * fetched it ("young woman / young man portrait natural light", listed in lib/data/mockFriendFaces.json); until then a face of the same
 * gender borrowed from the core people.
 */
const MOCK_FRIEND_NAMES: [string, string][] = [
  ["Ingrid", "Norway"], ["Mateo", "Argentina"], ["Yuki", "Japan"], ["Leon", "Germany"], ["Amara", "Nigeria"], ["Noor", "Netherlands"],
  ["Felix", "Austria"], ["Sofía", "Mexico"], ["Kai", "New Zealand"], ["Elif", "Turkey"], ["Hugo", "France"], ["Maya", "Israel"],
  ["Oskar", "Sweden"], ["Lucía", "Spain"], ["Dev", "India"], ["Chloé", "Belgium"], ["Tomás", "Portugal"], ["Hana", "South Korea"],
  ["Ruben", "Netherlands"], ["Zara", "United Kingdom"], ["Nico", "Italy"], ["Ava", "Canada"], ["Malik", "Morocco"], ["Lina", "Lebanon"],
  ["Jonas", "Denmark"], ["Isla", "Ireland"], ["Rafa", "Brazil"], ["Mila", "Croatia"], ["Theo", "Greece"], ["Aiko", "Japan"],
  ["Sami", "Finland"], ["Elena", "Romania"], ["Pablo", "Chile"], ["Nina", "Switzerland"], ["Arjun", "India"], ["Lea", "Germany"],
  ["Max", "Australia"], ["Iris", "Netherlands"], ["Omar", "Egypt"], ["Clara", "Austria"], ["Liam", "Ireland"], ["Selin", "Turkey"],
  ["Bruno", "Portugal"], ["Emma", "Denmark"], ["Kenji", "Japan"], ["Sara", "Italy"], ["Tariq", "UAE"], ["Ana", "Colombia"],
  ["Finn", "Germany"], ["Mei", "Taiwan"], ["Luca", "Italy"], ["Ines", "Spain"], ["Joel", "Sweden"], ["Rosa", "Peru"],
  ["Adam", "Poland"], ["Vera", "Czechia"], ["Hiro", "Japan"], ["Lola", "France"], ["Nils", "Norway"], ["Tara", "South Africa"],
];
function mockFriendUsers(): User[] {
  // Every face file that exists (the same local source as the others, public/mock/users/*/face.webp): the core people with a photo, then
  // the extra hosts – one face each, no one without (Noah and Emma have no photo: they're left out of the pool).
  const faces = [...coreUsers.filter((u) => u.id !== "u1" && u.photos.length > 0).map((u) => u.photos[0]), ...extraHosts.map((h) => userFace(h.id))];
  const byGender = { woman: faces.filter(faceIsWoman), man: faces.filter((f) => !faceIsWoman(f)) };
  const seen = { woman: 0, man: 0 };
  const faceOf = (i: number) => {
    const id = `uf${i + 1}`;
    if ((FETCHED_FRIEND_FACES as string[]).includes(id)) return userFace(id);
    const g = friendIsWoman(id) ? 'woman' : 'man';
    const pool = byGender[g];
    return pool[seen[g]++ % pool.length];
  };
  return MOCK_FRIEND_NAMES.map(([name, country], i) => ({
    id: `uf${i + 1}`,
    name,
    age: 22 + (i * 7) % 18,
    country,
    languages: ["English"],
    bio: "",
    photos: [faceOf(i)],
    verified: i % 3 !== 0,
    isPro: false,
    canChargeHostFee: false,
  }));
}

/** Everyone: the original people (host fee allowed for verified hosts, as before; nobody is "Pro") plus the extra hosts. */
/**
 * ⚠ MOCK privacy: about two in three show their age (fixed by id); Aisha (u4, in the crew of Fitness House Canggu) is hidden on House
 * pages, so that state is visible in the demo too.
 */
const mockPrivacy = (user: User): User => {
  const n = Number(user.id.replace(/\D/g, "")) || user.id.length;
  const friends = MOCK_FRIENDS.flatMap(([a, b]) => (a === user.id ? [b] : b === user.id ? [a] : []));
  // Lukas (u1, the dev user) keeps the default – off – so his own profile shows what "Show my age" off looks like.
  // "Show me on profiles": about one in four says no (their face stays off others' profiles). Socials: about two in three without links get an
  // Instagram handle from their name, so the photo card's capsules show on most profiles.
  const handle = user.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const socials = user.socials?.length || n % 3 === 0 || !handle ? user.socials : [{ platform: "instagram" as const, value: `${handle}.${n}` }];
  // The House mosaic (CLAUDE.md "House-Titelbilder als Mosaik der Crew"): a few people (MOCK_NO_PHOTO, hosts and guests) have no photo yet
  // – their initials show; about one in four hosts lets visitors who aren't signed in see their photo ("Show my photo only to signed-in
  // members" off), everyone else keeps the default.
  const isHost = hostIds.has(user.id);
  const noPhoto = MOCK_NO_PHOTO.includes(user.id);
  return { ...user, ...(noPhoto && { photos: [] }), ...(socials && { socials }), privacy: { ...(isHost && n % 4 === 2 && { photoSignedInOnly: false }), showAge: user.id !== "u1" && n % 3 !== 0, showOnProfiles: n % 4 !== 1, ...(MOCK_OPEN_PLANS.includes(user.id) && { openToNewCrews: { plans: true } }), ...(n % 5 === 0 && user.id !== "u1" && { showWhere: "city" as const }) }, ...(friends.length > 0 && { friendIds: friends }) };
};
/** ⚠ MOCK: people without a photo yet – the mosaic's initials case (and the avatars' everywhere). */
// CLAUDE.md "House-Seite: Kopf mit Cover, Details in Farbe": every crew member is a full mock person – nobody without a photo any more.
const MOCK_NO_PHOTO: string[] = [];
/** ⚠ MOCK: people open to being suggested to others with the same plans (CLAUDE.md "Your people: vier Kreise" – default off). */
const MOCK_OPEN_PLANS = ["u25", "u31", "u33", "u38"];
/** ⚠ MOCK friends (both ways): people Lukas (u1) connected with through his invite link. */
const MOCK_FRIENDS: [string, string][] = [
  ["u1", "u12"],
  ["u1", "u15"],
  ["u1", "u20"],
  // ⚠ MOCK (CLAUDE.md "Your people als blätterbares Raster"): Lukas met ~60 more people in person, so Your people has ~70 to page through.
  ...MOCK_FRIEND_NAMES.map((_, i) => ["u1", `uf${i + 1}`] as [string, string]),
];

/**
 * Agreements (config/consent.ts): everyone with a complete profile agreed to the Terms, confirmed 18+ and agreed to the guidelines when
 * they signed up (1 Sep 2026, the versions of then = today's); hosts also to the hosts' version. New accounts (no photo yet: Noah, Emma)
 * haven't – they go through it at sign-up and before their first request.
 */
const SIGNED_UP_AT = '2026-09-01T10:00:00Z';
const hostIds = new Set([...coreStays.map((s) => s.hostId), ...extraHosts.map((h) => h.id)]);
const mockConsents = (user: User): User => {
  if (!user.photos[0]) return user;
  const consents: ConsentRecord[] = [
    { kind: 'terms', version: CONSENT_DOCS.terms.version, at: SIGNED_UP_AT },
    { kind: 'age', version: null, at: SIGNED_UP_AT },
    { kind: 'guestCode', version: CONSENT_DOCS.guestCode.version, at: SIGNED_UP_AT },
    ...(hostIds.has(user.id) ? [{ kind: 'hostCode' as const, version: CONSENT_DOCS.hostCode.version, at: SIGNED_UP_AT }] : []),
  ];
  const settings = user.settings ?? { notifications: { messages: { push: true, email: false, inApp: true }, arc: { push: false, email: true, inApp: true }, people: { push: true, email: false, inApp: true }, nearby: { push: true, email: true, inApp: true }, news: { push: false, email: false, inApp: false } }, blockedUserIds: [] };
  return { ...user, settings: { ...settings, consents } };
};

/** Mock referrals (CLAUDE.md "Teilen aus der App – Freund einladen"): who joined through whose link – the credit follows their first stay. */
const MOCK_REFERRALS: Record<string, string> = { u4: "u1", u5: "u1" };

export const users: User[] = [
  ...coreUsers.map((user) => mockConsents(mockPrivacy({ ...user, isPro: false, canChargeHostFee: user.verified }))),
  ...extraHosts.map((host) => mockConsents(mockPrivacy(hostToUser(host)))),
  ...mockFriendUsers().map((user) => mockConsents(mockPrivacy(user))),
].map((u): User => (MOCK_REFERRALS[u.id] ? ({ ...u, settings: { ...u.settings, referredBy: MOCK_REFERRALS[u.id] } } as User) : u));

/** Mock prices are written in EUR; a House stores its own country's currency (Bali IDR, London GBP, Dubai AED), rounded to two figures. */
const roundLocal = (n: number) => { if (n <= 0) return n; const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / step) * step; };
function inLocalCurrency(stay: Stay): Stay {
  const to = currencyForCountry(stay.location.country);
  if (stay.currency !== 'EUR' || to === 'EUR') return stay;
  const c = (n: number | undefined) => (n === undefined ? undefined : roundLocal(convert(n, 'EUR', to)));
  const vote = stay.accommodationVote && { ...stay.accommodationVote, options: stay.accommodationVote.options.map((o) => ({ ...o, pricePerPerson: c(o.pricePerPerson) })) };
  return {
    ...stay, currency: to,
    pricePerPerson: c(stay.pricePerPerson),
    budgetPerPerson: stay.budgetPerPerson && { min: c(stay.budgetPerPerson.min)!, max: c(stay.budgetPerPerson.max)! },
    priceCap: c(stay.priceCap),
    totalPrice: c(stay.totalPrice),
    hostFeePerPerson: c(stay.hostFeePerPerson),
    ...(vote ? { accommodationVote: vote } : {}),
  };
}

// Every mock House gets its short name ("IRL Bangkok", "Fitness Canggu"), from shortNameOf's rules.
// A variable price's cap (priceCap): the top of the host's budget – what a guest pays at the smallest crew the host would go with.
const withPriceCap = (stay: Stay): Stay => (stay.accommodationStatus !== 'locked' && stay.budgetPerPerson && stay.priceCap === undefined ? { ...stay, priceCap: stay.budgetPerPerson.max } : stay);
/*
 * Place → Round (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): the Chiang Mai house lives over three rounds at one place (lib/mock-places.ts
 * "pl-chiangmai") – u9 hosted the first two, then passed the keys to u5, who hosts the third (s5); s5 needs 5 rooms to start (the start check). Staggered stays, one room
 * empty for a while in the running round.
 */
{
  const base = coreStays.find((s) => s.id === 's5')!;
  const room = (id: string, label: string, ...stays: [string, string, string][]) => ({ id, label, type: 'private' as const, stays: stays.map(([personId, from, to]) => ({ personId, from, to, status: 'confirmed' as const })) });
  const round = (id: string, from: string, to: string, extra: Partial<Stay>): Stay => ({
    ...base, id, slug: `mountain-coliving-chiang-mai-${id}`, hostId: 'u9', startDate: from, endDate: to, spotsTotal: 6, spotsFilled: 1, acceptingRequests: false, ...extra,
  });
  coreStays.push(
    round('s5a', '2026-07-05', '2026-09-05', {
      status: 'completed', createdAt: '2026-06-01T07:00:00Z',
      rooms: [room('s5a-r1', 'Room 1', ['u9', '2026-07-05', '2026-09-05']), room('s5a-r2', 'Room 2', ['u11', '2026-07-05', '2026-08-10']), room('s5a-r3', 'Room 3', ['u13', '2026-07-05', '2026-09-05']), room('s5a-r4', 'Room 4', ['u15', '2026-07-20', '2026-09-05']), room('s5a-r5', 'Room 5'), room('s5a-r6', 'Room 6', ['u17', '2026-08-01', '2026-09-05'])],
      handover: { decision: 'extend', acceptedAt: '2026-08-10T09:00:00Z', nextRoundId: 's5b' },
    }),
    round('s5b', '2026-09-05', '2027-01-05', {
      status: 'published', acceptingRequests: true, previousRoundId: 's5a', coHostId: 'u5', createdAt: '2026-08-10T09:00:00Z',
      rooms: [room('s5b-r1', 'Room 1', ['u9', '2026-09-05', '2027-01-05']), room('s5b-r2', 'Room 2', ['u5', '2026-09-20', '2027-01-05']), room('s5b-r3', 'Room 3', ['u13', '2026-09-05', '2026-11-01']), room('s5b-r4', 'Room 4', ['u15', '2026-09-05', '2027-01-05']), room('s5b-r5', 'Room 5', ['u19', '2026-11-10', '2027-01-05']), room('s5b-r6', 'Room 6', ['u20', '2026-09-05', '2026-10-15'], ['u12', '2026-10-25', '2027-01-05'])],
      handover: { decision: 'pass', toId: 'u5', askedAt: '2026-11-20T09:00:00Z', acceptedAt: '2026-11-22T09:00:00Z', nextRoundId: 's5' },
    }),
  );
  base.previousRoundId = 's5b';
  base.minRoomsToStart = 5;
}

/**
 * An outside House (a link to Airbnb, Booking …, no Simpulo Place, no own place – lib/pricing.ts isExternalHouse) shows one cover only
 * (CLAUDE.md "Externe Houses – ein Bild"): the mock keeps its first photo, the rest goes.
 */
function withSingleCover(s: Stay): Stay {
  const outside = !s.simpuloPlaceId && !s.placeId && Boolean(s.listing?.url || s.accommodationLink || s.placeChoice?.type === "external" || s.placeSource === "link");
  return outside && (s.photos?.length ?? 0) > 1 ? { ...s, photos: s.photos!.slice(0, 1) } : s;
}

export const stays: Stay[] = withUniqueNames([...coreStays, ...extraHouses.map(houseToStay)].map(withFoundation).map(withPriceCap).map(inLocalCurrency).map((stay) => ({ ...stay, shortName: stay.shortName ?? shortNameOf(stay) })).map(withMockListing).map(withRoomPlan).map(withHouseDetail).map(withHouseExtras).map((s) => withEverydayWhy(s, WHY_MAX)).map(withCreatorInfo).map(withTaxonomy).map(withStoredCover).map(withSeries).map((s) => (s.filming === "stream" && s.contentHouse === undefined ? { ...s, contentHouse: true } : s)).map((s) => (s.spotsFilled > s.spotsTotal ? { ...s, spotsFilled: s.spotsTotal } : s)));

// "ID verified" on the profile card (CLAUDE.md "Profil als Karte"): hosts mostly yes, everyone else mixed – deterministic per person.
{
  const hosts = new Set(stays.map((s) => s.hostId));
  for (const user of users) {
    let h = 0;
    for (const c of user.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    user.idVerified ??= hosts.has(user.id) ? h % 5 !== 0 : h % 2 === 0;
  }
}

/**
 * Unique, consistent names (CLAUDE.md "Manage – Feinschliff" 14): no two Houses share a title or a short name – the rounds of one place keep
 * their common name (same placeId). A repeated title gets "II", "III"; the short name is the title's first telling word and its place
 * (≤ SHORT_NAME_MAX, never cut with "…"), else another of its words, else the word with a numeral – deterministic, in data order.
 */
/** Every real House stores its cover (CLAUDE.md "Karten: ein großes Foto"): from the image API's pools via getHouseCover, deterministic per
 *  House, with photographer and source – the first photo. Never a profile photo. Ideas keep theirs (lib/data/ideas.ts). */
function withStoredCover(stay: Stay): Stay {
  if (stay.isExample || stay.coverImage) return stay;
  const cover = storedCoverOf(stay);
  if (!cover) return stay;
  return { ...stay, coverImage: cover, photos: [cover.src, ...(stay.photos ?? []).filter((p) => p !== cover.src && !p.includes("/mock/users/"))] };
}

function withUniqueNames(list: Stay[]): Stay[] {
  const FILL = new Set(["house", "houses", "coliving", "co-living", "week", "weeks", "retreat", "camp", "villa", "club", "trip", "the", "a", "&", "and", "of", "in", "at", "month", "my", "–", "-", "—"]);
  const ROMAN = ["", " II", " III", " IV", " V", " VI"];
  // A round's family: the first round it follows (previousRoundId), else its place – the rounds of one place share one name.
  const byId = new Map(list.map((s) => [s.id, s]));
  const familyOf = (s: Stay): string => {
    let cur = s;
    for (let n = 0; n < 10 && cur.previousRoundId && byId.has(cur.previousRoundId); n++) cur = byId.get(cur.previousRoundId)!;
    return cur.placeId ?? cur.id;
  };
  const titleSeen = new Map<string, string[]>();
  const shortSeen = new Map<string, string>();
  return list.map((stay) => {
    if (stay.isExample) return stay;
    // The title: a repeat (another place) gets a numeral.
    const families = titleSeen.get(stay.title) ?? [];
    let title = stay.title;
    if (!families.includes(familyOf(stay))) {
      if (families.length > 0) title = `${stay.title}${ROMAN[Math.min(families.length, ROMAN.length - 1)]}`;
      titleSeen.set(stay.title, [...families, familyOf(stay)]);
    }
    // The short name from the (unique) title: a telling word + the place, whole.
    const city = stay.location.city.split(",")[0].trim();
    const words = title.split(/\s+/).filter((w) => w && !FILL.has(w.toLowerCase()) && !city.toLowerCase().includes(w.toLowerCase()) && !/^(II|III|IV|V|VI)$/.test(w));
    const numeral = title.match(/ (II|III|IV|V|VI)$/)?.[1];
    const candidates = [
      ...words.map((w) => `${w} ${city}`),
      ...(numeral ? words.map((w) => `${w} ${numeral}`) : []),
      ...words,
      ...words.flatMap((w) => [2, 3, 4].map((n) => `${w} ${city.split(" ")[0]} ${n}`)),
      ...words.flatMap((w) => [2, 3, 4].map((n) => `${w} ${n}`)),
    ].filter((c) => c.length <= SHORT_NAME_MAX);
    const free = (c: string) => !shortSeen.has(c) || shortSeen.get(c) === familyOf(stay);
    const shortName = candidates.find(free) ?? stay.shortName;
    if (shortName) shortSeen.set(shortName, familyOf(stay));
    return { ...stay, title, shortName };
  });
}

export const joinRequests: JoinRequest[] = [
  { id: 'r1', stayId: 's1', userId: 'u4', message: 'Physio, train 6×/week, can cook for five. In if you\'ll have me.', status: 'accepted', createdAt: '2026-10-18T12:00:00Z' },
  { id: 'r2', stayId: 's1', userId: 'u8', message: 'Just started lifting, would love a house that keeps me honest. Also I bake.', status: 'accepted', createdAt: '2026-10-18T14:10:00Z' },
  { id: 'r3', stayId: 's1', userId: 'u5', message: 'Hey Lukas! Motion designer, morning training is my thing. Fine with early nights.', status: 'pending', createdAt: '2026-10-19T20:30:00Z' },
  // A group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): Ben (u7) with Jonas (u9), who hasn't confirmed yet – the host's card "Ben + Jonas · 2 spots · 1 of 2 confirmed".
  { id: 'r4', stayId: 's1', userId: 'u7', message: 'Can I stream one session from the gym? Otherwise totally your rules.', status: 'pending', createdAt: '2026-12-13T09:00:00Z', expiresAt: '2026-12-15T09:00:00Z', members: [{ userId: 'u7', status: 'confirmed', at: '2026-12-13T09:00:00Z' }, { userId: 'u9', status: 'pending' }] },
  // A request overlapping an accepted House (Dec 6–16 with IRL Bangkok, s22): the House page says so (PARALLEL_POLICY).
  // Lukas asked together with Aisha (confirmed) and a link invite nobody opened in 48 h: the capsule says "a friend didn't confirm" – Manage → Continue alone.
  { id: 'r5', stayId: 's2', userId: 'u1', message: 'Not a creator but I can hold a camera and I train. Any chance?', status: 'pending', createdAt: '2026-11-28T10:00:00Z', expiresAt: '2026-11-30T10:00:00Z', members: [{ userId: 'u1', status: 'confirmed', at: '2026-11-28T10:00:00Z' }, { userId: 'u4', status: 'confirmed', at: '2026-11-28T12:00:00Z' }, { inviteToken: 'demo-expired', status: 'pending' }] },
  // Lukas is asked along (top of Messages, /join/rg1 and /join/demo-group): Confirm · Decline.
  { id: 'rg1', stayId: 's11', userId: 'u12', message: 'Two of us, both early risers – would love to join.', status: 'pending', createdAt: '2026-12-13T20:00:00Z', expiresAt: '2026-12-15T20:00:00Z', members: [{ userId: 'u12', status: 'confirmed', at: '2026-12-13T20:00:00Z' }, { userId: 'u1', status: 'pending' }, { inviteToken: 'demo-group', status: 'pending' }] },
  // A request overlapping a paid House (Ski Zillertal, s49, Feb 18–22): the House page says so; paying would be blocked.
  { id: 'rov1', stayId: 's29', userId: 'u1', message: 'Learning Spanish properly this time – happy to trade German lessons.', status: 'pending', createdAt: '2026-11-08T10:00:00Z' },
  { id: 'r6', stayId: 's3', userId: 'u1', message: 'Building a co-living app, 3 weeks in. Would love the Friday demos.', status: 'accepted', createdAt: '2026-10-16T09:00:00Z' },
  { id: 'r7', stayId: 's7', userId: 'u5', message: 'Design + motion, happy to be on stream.', status: 'accepted', createdAt: '2026-10-18T08:00:00Z' },
  { id: 'r8', stayId: 's6', userId: 'u8', message: 'I\'m 24, is that okay? I promise I\'m calm.', status: 'declined', createdAt: '2026-10-17T19:00:00Z' },
  { id: 'r9', stayId: 's11', userId: 'u15', message: 'Beginner at pilates but very consistent. Would love this.', status: 'pending', createdAt: '2026-10-20T07:30:00Z' },
  { id: 'r10', stayId: 's14', userId: 'u4', message: 'Blue belt, Muay Thai background, can share recovery tips.', status: 'accepted', createdAt: '2026-10-12T09:00:00Z' },
  { id: 'r11', stayId: 's16', userId: 'u3', message: 'Not e-com but fintech. Fine with gym at 6.', status: 'declined', createdAt: '2026-10-14T11:00:00Z' },
  { id: 'r12', stayId: 's18', userId: 'u7', message: 'US streaming hours, this is literally my schedule.', status: 'accepted', createdAt: '2026-10-18T02:00:00Z' },
  { id: 'r13', stayId: 's13', userId: 'u1', message: 'I\'m in Osaka right now – happy to help with logistics.', status: 'pending', createdAt: '2026-10-20T06:00:00Z' },
  // Lukas asked twice and it didn't work out – once the host said no, once the 48h ran out. Your houses › Past shows similar Houses.
  { id: 'rd1', stayId: 's7', userId: 'u1', message: 'Building a co-living app – would love to ship next to other founders.', status: 'declined', createdAt: '2026-11-02T10:00:00Z' },
  { id: 'rd2', stayId: 's5', userId: 'u1', message: 'A remote month in the mountains is exactly what I need.', status: 'expired', createdAt: '2026-10-30T09:00:00Z' },
  // Requests to Lukas's Fitness House that he let run out – his response rate drops under 70 % (Needs you shows the nudge).
  { id: 're1', stayId: 's1', userId: 'u11', message: 'Would love to train with you all.', status: 'expired', createdAt: '2026-10-09T08:00:00Z' },
  { id: 're2', stayId: 's1', userId: 'u14', message: 'Morning lifts, evening calls – is that okay?', status: 'expired', createdAt: '2026-10-10T18:00:00Z' },
  { id: 're3', stayId: 's1', userId: 'u16', message: 'Marathon block in February, this fits perfectly.', status: 'expired', createdAt: '2026-10-12T07:00:00Z' },
  { id: 're4', stayId: 's1', userId: 'u20', message: 'Climber, but I\'ll lift if you make me.', status: 'expired', createdAt: '2026-10-13T12:00:00Z' },
  { id: 'r14', stayId: 's1', userId: 'u17', message: 'First trip like this – I train 4×/week and I\'m an early riser.', status: 'pending', createdAt: '2026-10-21T07:00:00Z' },
  { id: 'r15', stayId: 's21', userId: 'u16', message: 'I stream backend coding on Twitch at night – would love a proper stream room and raids with the house.', status: 'accepted', createdAt: '2026-10-21T09:30:00Z' },
  // Lukas is in the IRL House: the crew is complete and the place locked – his share is due (Your houses › Needs you "Pay for …").
  { id: 'r16l', stayId: 's22', userId: 'u1', message: 'I can hold the second camera and I know every night market in Ekkamai.', status: 'accepted', createdAt: '2026-10-21T08:00:00Z' },
  // Noah (a guest who never hosted) waits for a spot in the full Muay Thai House.
  // …and was invited to the Cozy Stream House – something to answer (Needs you), next to "Host your own House".
  { id: 'ri17', stayId: 's23', userId: 'u17', message: '', status: 'invited', createdAt: '2026-11-04T18:00:00Z' },
  { id: 'rw4', stayId: 's4', userId: 'u17', message: 'Happy to wait – I\'d love a spot if one opens.', status: 'waitlisted', createdAt: '2026-11-01T09:00:00Z' },
  { id: 'r16', stayId: 's22', userId: 'u7', message: 'Game-dev streamer, happy to carry the second camera and do a co-stream night market tour.', status: 'accepted', createdAt: '2026-10-20T20:15:00Z' },
  { id: 'r17', stayId: 's22', userId: 'u2', message: 'Filming my Asia series in December anyway – let\'s do some IRL collabs!', status: 'accepted', createdAt: '2026-10-20T21:40:00Z' },
  { id: 'r19', stayId: 's24', userId: 'u1', message: 'Dawn patrol every day before work – count me in.', status: 'accepted', createdAt: '2026-07-11T10:00:00Z' },
  { id: 'r20', stayId: 's24', userId: 'u13', message: 'Slow mornings, then surf. Happy to cook.', status: 'accepted', createdAt: '2026-07-12T10:00:00Z' },
  { id: 'r21', stayId: 's25', userId: 'u4', message: 'Need a calm work week before my next fight camp.', status: 'accepted', createdAt: '2026-08-16T10:00:00Z' },
  { id: 'r22', stayId: 's25', userId: 'u5', message: 'Motion designer, quiet worker, loud at karaoke.', status: 'accepted', createdAt: '2026-08-17T10:00:00Z' },
  { id: 'r69', stayId: 's25', userId: 'u1', message: 'A calm week of work and sunsets is exactly what I need.', status: 'accepted', createdAt: '2026-08-18T10:00:00Z' },
  { id: 'r70', stayId: 's54', userId: 'u4', message: 'Physio – happy to run the mobility sessions.', status: 'accepted', createdAt: '2026-08-21T10:00:00Z' },
  { id: 'r71', stayId: 's54', userId: 'u8', message: 'Still new to lifting – you all keep me honest.', status: 'accepted', createdAt: '2026-08-22T10:00:00Z' },
  { id: 'r72', stayId: 's54', userId: 'u13', message: 'I\'ll cook if you take me to the box.', status: 'accepted', createdAt: '2026-08-23T10:00:00Z' },
  { id: 'r75', stayId: 's54', userId: 'u9', message: 'Yoga teacher – I\'ll do the cool-downs on the beach.', status: 'accepted', createdAt: '2026-08-24T10:00:00Z' },
  { id: 'r76', stayId: 's24', userId: 'u6', message: 'Learning to surf this year, remote job on IST hours.', status: 'accepted', createdAt: '2026-07-13T10:00:00Z' },
  { id: 'r77', stayId: 's25', userId: 'u10', message: 'Quiet coder, early sunsets, happy to cook once.', status: 'accepted', createdAt: '2026-08-19T10:00:00Z' },
  // Invites from a past crew have no message – the host asked them.
  { id: 'r73', stayId: 's55', userId: 'u13', message: '', status: 'accepted', createdAt: '2026-10-25T09:00:00Z' },
  // An old invite Lukas said no to (Coming up shows only what's current – CLAUDE.md "Your houses: Coming up + This month").
  { id: 'r74', stayId: 's55', userId: 'u1', message: '', status: 'declined', createdAt: '2026-10-25T09:00:00Z' },
  { id: 'r25', stayId: 's1', userId: 'u13', message: 'Run club regular, cook on Sundays. Would love a training house.', status: 'accepted', createdAt: '2026-10-19T15:00:00Z' },
  { id: 'r26', stayId: 's9', userId: 'u1', message: 'Long weekend of surf before the Lisbon month – in!', status: 'accepted', createdAt: '2026-10-08T12:00:00Z' },
  { id: 'r27', stayId: 's9', userId: 'u13', message: 'Can bring a spare board.', status: 'accepted', createdAt: '2026-10-08T15:00:00Z' },
  { id: 'r24', stayId: 's1', userId: 'u2', message: 'I film workouts anyway – would love a house that trains together.', status: 'accepted', createdAt: '2026-10-19T09:00:00Z' },
  { id: 'r18', stayId: 's23', userId: 'u11', message: 'Quiet, tidy, I stream cozy design sessions. EU evenings are perfect for me.', status: 'pending', createdAt: '2026-10-21T07:45:00Z' },
  // Crews of the community Houses (s26–s45)
  { id: 'r28', stayId: 's26', userId: 'u14', message: 'Ship e-com by day, trade NQ at night – this is exactly my schedule.', status: 'accepted', createdAt: '2026-10-15T12:00:00Z' },
  { id: 'r29', stayId: 's26', userId: 'u16', message: 'Swing trader moving to intraday. Need people who journal.', status: 'accepted', createdAt: '2026-10-15T13:00:00Z' },
  { id: 'r30', stayId: 's27', userId: 'u10', message: 'Building a payments rail on Base, mainnet in January.', status: 'accepted', createdAt: '2026-10-10T12:00:00Z' },
  { id: 'r31', stayId: 's28', userId: 'u12', message: 'BJJ in the morning, London session after. Count me in.', status: 'accepted', createdAt: '2026-10-06T12:00:00Z' },
  { id: 'r32', stayId: 's29', userId: 'u9', message: 'B1 y quiero llegar a C1 – solo español, prometido.', status: 'accepted', createdAt: '2026-10-12T12:00:00Z' },
  { id: 'r33', stayId: 's29', userId: 'u19', message: 'Quiero hablar en mis streams en español. ¡Ayuda!', status: 'accepted', createdAt: '2026-10-12T13:00:00Z' },
  { id: 'r34', stayId: 's30', userId: 'u6', message: 'Starting my 200h at Radiantly Alive on Jan 6 – perfect timing.', status: 'accepted', createdAt: '2026-10-17T12:00:00Z' },
  { id: 'r35', stayId: 's32', userId: 'u8', message: 'Never dived before, want to go all the way to Divemaster.', status: 'accepted', createdAt: '2026-10-03T12:00:00Z' },
  { id: 'r36', stayId: 's32', userId: 'u15', message: 'Advanced Open Water done, going for Rescue.', status: 'accepted', createdAt: '2026-10-03T13:00:00Z' },
  { id: 'r37', stayId: 's32', userId: 'u17', message: 'Total beginner, comfortable in water, zero nightlife needed.', status: 'accepted', createdAt: '2026-10-03T14:00:00Z' },
  { id: 'r38', stayId: 's33', userId: 'u20', message: 'Leading 6c, belay certified, bringing a 70m rope.', status: 'accepted', createdAt: '2026-10-13T12:00:00Z' },
  { id: 'r39', stayId: 's34', userId: 'u4', message: 'Signed up for Pro Women, sub-75 is the goal.', status: 'accepted', createdAt: '2026-10-04T12:00:00Z' },
  { id: 'r40', stayId: 's34', userId: 'u14', message: 'Open division, my running is the weak part.', status: 'accepted', createdAt: '2026-10-04T13:00:00Z' },
  { id: 'r41', stayId: 's34', userId: 'u13', message: 'Doubles with a friend – need the structure.', status: 'accepted', createdAt: '2026-10-04T14:00:00Z' },
  { id: 'r42', stayId: 's35', userId: 'u16', message: 'Training for Tokyo, aiming for sub-3:15.', status: 'accepted', createdAt: '2026-10-18T12:00:00Z' },
  { id: 'r43', stayId: 's36', userId: 'u13', message: 'Memoir at 60k words, need to get to the end.', status: 'accepted', createdAt: '2026-10-08T12:00:00Z' },
  { id: 'r44', stayId: 's37', userId: 'u18', message: 'Mache Musik für meine Streams und will endlich eine EP rausbringen.', status: 'accepted', createdAt: '2026-10-19T12:00:00Z' },
  { id: 'r45', stayId: 's38', userId: 'u11', message: 'Shooting Fuji GFX, never seen an aurora. Patient and warm.', status: 'accepted', createdAt: '2026-10-02T12:00:00Z' },
  { id: 'r46', stayId: 's38', userId: 'u20', message: 'Night photographer, have a star tracker and a car licence.', status: 'accepted', createdAt: '2026-10-02T13:00:00Z' },
  { id: 'r47', stayId: 's39', userId: 'u15', message: 'Nursing elective in A&E at Groote Schuur, Jan–Feb.', status: 'accepted', createdAt: '2026-10-09T12:00:00Z' },
  { id: 'r48', stayId: 's41', userId: 'u2', message: 'Filming a series on solo female travel – this house is the dream.', status: 'accepted', createdAt: '2026-10-14T12:00:00Z' },
  { id: 'r49', stayId: 's41', userId: 'u9', message: 'Remote yoga studio admin, first time in Mexico.', status: 'accepted', createdAt: '2026-10-14T13:00:00Z' },
  { id: 'r50', stayId: 's42', userId: 'u10', message: 'Second company, food-tech this time. 35 and two kids.', status: 'accepted', createdAt: '2026-10-16T12:00:00Z' },
  { id: 'r51', stayId: 's43', userId: 'u17', message: 'Two years sober, want a calm month somewhere warm.', status: 'accepted', createdAt: '2026-10-11T12:00:00Z' },
  { id: 'r52', stayId: 's44', userId: 'u5', message: 'Weekend 1 full madness pass – I\'ll bring the timetable app.', status: 'accepted', createdAt: '2026-10-21T12:00:00Z' },
  { id: 'r53', stayId: 's44', userId: 'u19', message: 'Streaming IRL from the campsite gates, house is my base.', status: 'accepted', createdAt: '2026-10-21T13:00:00Z' },
  { id: 'r54', stayId: 's45', userId: 'u12', message: 'Snowboarder, want a full season and my first avalanche course.', status: 'accepted', createdAt: '2026-10-05T12:00:00Z' },
  // Crews of the new Houses (s46–s53)
  { id: 'r55', stayId: 's46', userId: 'u16', message: 'US startup hours start at 15:00 here – mornings are all yours for beach and work.', status: 'accepted', createdAt: '2026-10-21T10:00:00Z' },
  { id: 'r56', stayId: 's46', userId: 'u36', message: 'Product designer too – would love a design crit evening.', status: 'accepted', createdAt: '2026-10-21T11:00:00Z' },
  { id: 'r57', stayId: 's47', userId: 'u20', message: 'Surf in the morning, stream EU evenings – this is my exact rhythm.', status: 'accepted', createdAt: '2026-10-20T09:00:00Z' },
  { id: 'r58', stayId: 's48', userId: 'u5', message: 'Freelance motion designer, I\'ll bring the hiking boots.', status: 'accepted', createdAt: '2026-10-18T10:00:00Z' },
  { id: 'r59', stayId: 's48', userId: 'u11', message: 'Quiet worker, happy to help with the Wednesday dinners.', status: 'accepted', createdAt: '2026-10-18T12:00:00Z' },
  { id: 'r60', stayId: 's48', userId: 'u10', message: 'I\'ll cook the first Wednesday dinner – Canadian comfort food.', status: 'accepted', createdAt: '2026-10-18T14:00:00Z' },
  { id: 'r61', stayId: 's49', userId: 'u8', message: 'Fahre seit ich drei bin, bringe das Kartenspiel mit.', status: 'accepted', createdAt: '2026-10-15T09:00:00Z' },
  { id: 'r62', stayId: 's49', userId: 'u1', message: 'Board oder Ski, beides geht. Ich bin für die Sauna zuständig.', status: 'accepted', createdAt: '2026-10-15T10:00:00Z' },
  { id: 'r63', stayId: 's50', userId: 'u17', message: 'Starte im März mein Praktikum in Berlin und kenne noch niemanden.', status: 'pending', createdAt: '2026-10-23T08:00:00Z' },
  { id: 'r64', stayId: 's51', userId: 'u18', message: 'Variety streamer, I\'ll run the collab streams and bring a capture card.', status: 'accepted', createdAt: '2026-10-22T08:00:00Z' },
  { id: 'r65', stayId: 's51', userId: 'u7', message: 'Game dev streamer – would love to playtest with real competitive players.', status: 'accepted', createdAt: '2026-10-22T09:00:00Z' },
  { id: 'r66', stayId: 's52', userId: 'u4', message: 'Riding upwind since last summer, want to land my first jump.', status: 'accepted', createdAt: '2026-10-17T12:00:00Z' },
  { id: 'r67', stayId: 's53', userId: 'u14', message: 'Played tennis for ten years, switching to padel. Gym at 6 as usual.', status: 'accepted', createdAt: '2026-10-19T09:00:00Z' },
  { id: 'r68', stayId: 's53', userId: 'u23', message: 'Padel three times a week in Dubai – London session in the evening.', status: 'accepted', createdAt: '2026-10-19T10:00:00Z' },
  // Waitlist: Fitness House Canggu is full – Sofia is on its waitlist, Ben asked to join it (src/lib/waitlist.ts).
  { id: 'rw1', stayId: 's1', userId: 'u9', message: 'If anyone drops out I\'m in – I train in Canggu anyway.', status: 'waitlisted', createdAt: '2026-10-22T08:00:00Z' },
  { id: 'rw2', stayId: 's1', userId: 'u10', message: 'Would love the next free spot.', status: 'waitlist_requested', createdAt: '2026-10-23T09:30:00Z' },
  // Creator House Uluwatu: 2 free spots, both already asked for (Lukas and Karim) – the waitlist shows beside "Request to join".
  { id: 'rw3', stayId: 's2', userId: 'u14', message: 'Shooting a Bali series in December – would love to be part of this.', status: 'pending', createdAt: '2026-10-24T11:00:00Z' },
];

// The extra Houses come with a filled-spot count but no crew: give each the accepted requests behind it, picked
// deterministically from everyone else with a photo (never Lukas, the default mock user, so his inbox stays as it is).
const EXTRA_CREW_MESSAGES = [
  'Sounds exactly like my kind of week – count me in.',
  'Been looking for a house for this. Easygoing, tidy, up early.',
  'I can cook for the group one night. Really looking forward to it.',
  'First time doing something like this, but it feels right.',
  'Dates work perfectly for me. Happy to help with planning.',
];
/** Women-only: set explicitly, or named so ("Women's Creator House") – `who` is filled in from the same rule further down. */
/**
 * A mock person's gender (CLAUDE.md "Mosaik – Host nicht im großen Feld, ausgewogene Mock-Porträts"): read from the portrait they SHOW –
 * the people Lukas met (uf…) wear a face from the pool, so it's the face's owner whose search counts ("woman …" / "man …"). Every mock
 * person has one; overall about half and half.
 */
const mockGenderOf = (user: Pick<User, 'id' | 'photos'>): 'woman' | 'man' => {
  if (user.id.startsWith('uf')) return friendIsWoman(user.id) ? 'woman' : 'man';
  return faceIsWoman(user.photos[0] ?? userFace(user.id)) ? 'woman' : 'man';
};
const isWomanUser = (id: string) => {
  const user = users.find((u) => u.id === id);
  return user ? mockGenderOf(user) === 'woman' : isWoman(id);
};
/** A crew mixed by gender: the i-th member the other gender of the one before (starting opposite the host); a women-only House: women only. */
function mixedPick(candidates: User[], hostId: string, seed: number, i: number): User {
  const host = users.find((u) => u.id === hostId);
  const hostWoman = host ? mockGenderOf(host) === 'woman' : false;
  const want: 'woman' | 'man' = (i % 2 === 0) === hostWoman ? 'man' : 'woman';
  const same = candidates.filter((u) => mockGenderOf(u) === want);
  const list = same.length > 0 ? same : candidates;
  return list[(seed + Math.floor(i / 2) * 11 + i) % list.length];
}
const womenOnly = (house: { who?: string; title: string; slug: string }) => house.who === 'women' || /\bwomen\b/i.test(`${house.title} ${house.slug.replace(/-/g, ' ')}`);

{
  const pool = users.filter((u) => u.id !== CURRENT_USER_ID && u.photos.length > 0);
  let n = 0;
  for (const [index, house] of extraHouses.entries()) {
    // A women-only House takes women only (the portrait searches say "man" / "woman").
    const candidates = pool.filter((u) => u.id !== house.hostId && (!womenOnly(house) || mockGenderOf(u) === 'woman'));
    const crewSize = Math.max(0, (house.status === 'full' ? house.spotsTotal : house.spotsFilled) - 1);
    for (let i = 0; i < crewSize; i++) {
      const member = mixedPick(candidates, house.hostId, index * 7, i);
      if (joinRequests.some((r) => r.stayId === house.id && r.userId === member.id)) continue;
      n++;
      joinRequests.push({
        id: `rx${n}`,
        stayId: house.id,
        userId: member.id,
        message: EXTRA_CREW_MESSAGES[(index + i) % EXTRA_CREW_MESSAGES.length],
        status: 'accepted',
        createdAt: new Date(new Date(house.createdAt).getTime() + (i + 1) * 5 * 60 * 60 * 1000).toISOString(),
      });
    }
  }
}

/** The rounds with rooms of their own (Chiang Mai): everyone in a room is in the crew – an accepted request with their room and dates. */
for (const stay of coreStays.filter((s) => ['s5a', 's5b', 's5'].includes(s.id))) {
  const people = (stay.rooms ?? []).flatMap((r) => r.stays.filter((x) => x.personId && x.personId !== stay.hostId).map((x) => ({ room: r.id, ...x })));
  for (const p of people)
    if (!joinRequests.some((r) => r.stayId === stay.id && r.userId === p.personId))
      joinRequests.push({ id: `rr-${stay.id}-${p.personId}`, stayId: stay.id, userId: p.personId, message: '', status: 'accepted', createdAt: stay.createdAt, roomId: p.room, from: p.from, to: p.to });
  stay.spotsFilled = Math.min(stay.spotsTotal, 1 + new Set(people.map((p) => p.personId)).size);
}

/**
 * The crew count includes the host: spotsTotal = everyone in the House, spotsFilled = the host + accepted members. The hand-written
 * Houses are brought in line here – a missing member is added from the pool, a count below the crew raised to it, never above the total.
 */
{
  const pool = users.filter((u) => u.id !== CURRENT_USER_ID && u.photos.length > 0);
  let n = 0;
  for (const [index, stay] of coreStays.entries()) {
    const crew = () => joinRequests.filter((r) => r.stayId === stay.id && r.status === 'accepted').length;
    const want = Math.min(Math.max(stay.spotsFilled, 1), stay.spotsTotal);
    const candidates = pool.filter((u) => u.id !== stay.hostId && !joinRequests.some((r) => r.stayId === stay.id && r.userId === u.id) && (!womenOnly(stay) || mockGenderOf(u) === 'woman'));
    for (let i = 0; crew() + 1 < want && i < candidates.length; i++) {
      const member = mixedPick(candidates, stay.hostId, index * 5, i);
      if (joinRequests.some((r) => r.stayId === stay.id && r.userId === member.id)) continue;
      n++;
      joinRequests.push({
        id: `rc${n}`,
        stayId: stay.id,
        userId: member.id,
        message: EXTRA_CREW_MESSAGES[(index + i) % EXTRA_CREW_MESSAGES.length],
        status: 'accepted',
        createdAt: new Date(new Date(stay.createdAt).getTime() + (i + 1) * 4 * 60 * 60 * 1000).toISOString(),
      });
    }
    stay.spotsFilled = Math.min(crew() + 1, stay.spotsTotal);
  }
}

/**
 * Who's ID-verified (Stripe Identity, voluntary): about two thirds of the hosts and half of the guests, fixed per person (a hash of the id).
 * Lukas, the dev user, isn't – so the check can be tried.
 */
{
  const hosts = new Set(coreStays.map((s) => s.hostId).concat(stays.map((s) => s.hostId)));
  const hash = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (const user of users) {
    user.verified = user.id === CURRENT_USER_ID ? false : hosts.has(user.id) ? hash(user.id) % 3 !== 0 : hash(user.id) % 2 === 0;
  }
}

/**
 * Open requests wait 48 hours (config/policies.ts), so the mock's are dated from now: one just in, one at 31h left, one close to the end
 * (under 12h – the countdown turns ink), the rest spread in between. Older ones would expire on the first load.
 */
{
  const MOCK_HOUR = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const AGO: Record<string, number> = { r3: 17, r4: 41, r14: 3, r5: 26, r9: 20, r18: 9 };
  // The IRL House's payment window (48h) has 31h left.
  const irl = coreStays.find((s) => s.id === 's22');
  if (irl) irl.paymentDueAt = new Date(MOCK_HOUR + 31 * 3_600_000).toISOString();
  // The House page's Plan › Tasks (CLAUDE.md "Zentrale House-Seite"): a few shared to-dos – host view (Fitness House Canggu, Lukas hosts) and
  // guest view (IRL House Bangkok, Lukas is in).
  const fit = coreStays.find((s) => s.id === 's1');
  if (fit) {
    fit.votesBy = 'all';
    fit.tasks = [
      { id: 'tk-s1-1', title: 'Book the airport pickup', assigneeId: 'u1', done: false, createdBy: 'u1', createdAt: new Date(MOCK_HOUR - 30 * 3_600_000).toISOString() },
      { id: 'tk-s1-2', title: 'Buy groceries for the first night', done: false, createdBy: 'u4', createdAt: new Date(MOCK_HOUR - 20 * 3_600_000).toISOString() },
      { id: 'tk-s1-3', title: 'Share the gym day passes', assigneeId: 'u4', done: true, createdBy: 'u1', createdAt: new Date(MOCK_HOUR - 50 * 3_600_000).toISOString() },
    ];
  }
  if (irl) {
    irl.votesBy = 'host';
    irl.tasks = [
      { id: 'tk-s22-1', title: 'Bring a ring light', done: false, createdBy: irl.hostId, createdAt: new Date(MOCK_HOUR - 10 * 3_600_000).toISOString() },
      { id: 'tk-s22-2', title: 'Plan the first stream night', assigneeId: irl.hostId, done: false, createdBy: irl.hostId, createdAt: new Date(MOCK_HOUR - 8 * 3_600_000).toISOString() },
    ];
  }
  let i = 0;
  for (const request of joinRequests) {
    if (request.status !== 'pending') continue;
    request.createdAt = new Date(MOCK_HOUR - (AGO[request.id] ?? 6 + ((i++ * 7) % 34)) * 3_600_000).toISOString();
  }
}

/**
 * Who a House is for, and who people are: a women-only House is an audience House (`audience: 'women'`); the profile's gender comes from
 * the mock portraits. A few people leave it open – they can still ask, the host decides.
 */
for (const stay of stays) if (womenOnly(stay)) stay.audience = 'women';
for (const user of users) user.gender = mockGenderOf(user);

/** Women-only Houses: anyone else asking or in the crew is taken out (the mock's guard – the real app checks at request time). */
for (let i = joinRequests.length - 1; i >= 0; i--) {
  const stay = stays.find((s) => s.id === joinRequests[i].stayId);
  if (stay && womenOnly(stay) && !isWomanUser(joinRequests[i].userId)) joinRequests.splice(i, 1);
}

export const threads: Thread[] = [
  {
    id: 't-s1', type: 'house', houseId: 's1', participantIds: ['u1', 'u4', 'u8', 'u2', 'u13'],
    messages: [
      { id: 'm1', threadId: 't-s1', senderId: 'system', text: 'Aisha joined the House', createdAt: '2026-10-18T12:05:00Z' },
      { id: 'm2', threadId: 't-s1', senderId: 'u4', text: 'Hi all! Which gym are we talking – Nirvana or Body Factory?', createdAt: '2026-10-18T12:20:00Z' },
      { id: 'm3', threadId: 't-s1', senderId: 'u1', text: 'Body Factory, 5 min on the scooter. Villa is locked, link is pinned.', createdAt: '2026-10-18T12:45:00Z' },
      { id: 'm4', threadId: 't-s1', senderId: 'system', text: 'Lena joined the House', createdAt: '2026-10-18T14:30:00Z' },
      { id: 'm5', threadId: 't-s1', senderId: 'u8', text: 'Hello!! So happy. Who\'s arriving when?', createdAt: '2026-10-18T14:32:00Z' },
      // ⚠ MOCK action cards (CLAUDE.md "Chat-Karten"): a poll, the host's payment request and check-in info.
      { id: 'c1', threadId: 't-s1', senderId: 'u4', text: '', createdAt: '2026-10-22T17:40:00Z', card: { kind: 'poll', question: 'First group dinner?', multi: false, deadline: '2026-11-30T23:59:00Z', options: [{ id: 'o1', label: 'Local warung', votes: ['u4', 'u8'] }, { id: 'o2', label: 'Beach BBQ at the villa', votes: ['u13'] }, { id: 'o3', label: 'Night market', votes: [] }] } },
      { id: 'c2', threadId: 't-s1', senderId: 'system', text: '', createdAt: '2026-10-22T18:05:00Z', card: { kind: 'payment', amountPerPerson: 10200000, currency: 'IDR', deadline: '2026-11-30T23:59:00Z', month: '2027-02' } },
      { id: 'c3', threadId: 't-s1', senderId: 'u1', text: '', createdAt: '2026-10-22T18:20:00Z', card: { kind: 'checkin', address: 'Jl. Pantai Batu Bolong 88, Canggu', time: 'From 15:00', access: 'Key box at the gate – code comes the day before.', bring: 'Gym clothes, reef shoes, a light jacket for the evenings.', gotIt: ['u4'] } },
    ],
  },
  {
    id: 't-s3', type: 'house', houseId: 's3', participantIds: ['u3', 'u1'],
    messages: [
      { id: 'm6', threadId: 't-s3', senderId: 'system', text: 'Lukas joined the House', createdAt: '2026-10-16T09:30:00Z' },
      { id: 'm7', threadId: 't-s3', senderId: 'u3', text: 'Welcome. Three houses in the chat so far – vote by Sunday?', createdAt: '2026-10-16T10:00:00Z' },
      // ⚠ MOCK place proposals (CLAUDE.md "Chat-Karten"): the host's and Lukas' counter-proposal under it.
      { id: 'c4', threadId: 't-s3', senderId: 'u3', text: '', createdAt: '2026-10-22T16:10:00Z', card: { kind: 'place', url: 'https://www.airbnb.com/rooms/alfama-loft', title: 'Alfama loft with river view', image: '/mock/houses/s3/2.webp', domain: 'airbnb.com', pricePerPerson: 520, currency: 'EUR', note: 'Five rooms, big kitchen table, 10 min to the co-working.', agreedBy: ['u3'] } },
      { id: 'c5', threadId: 't-s3', senderId: 'u1', text: '', createdAt: '2026-10-22T16:40:00Z', card: { kind: 'place', url: 'https://www.booking.com/hotel/principe-real-house', title: 'Príncipe Real townhouse', image: '/mock/houses/s3/3.webp', domain: 'booking.com', pricePerPerson: 480, currency: 'EUR', agreedBy: [], parentId: 'c4' } },
    ],
  },
  {
    id: 't-d1', type: 'direct', houseId: 's1', participantIds: ['u1', 'u5'],
    messages: [
      { id: 'm8', threadId: 't-d1', senderId: 'u1', text: 'Hey Jonas – what time zone do you work? We\'re all up at 6:30.', createdAt: '2026-10-19T21:00:00Z' },
      { id: 'm9', threadId: 't-d1', senderId: 'u5', text: 'European clients, so I\'m free mornings. 6:30 is fine if there\'s coffee.', createdAt: '2026-10-19T21:40:00Z' },
    ],
  },
  // ⚠ MOCK message request (lib/messageRequest.ts): someone Lukas has no tie with asks about his House – "{Name} wants to message you".
  {
    id: 't-d2', type: 'direct', houseId: 's1', participantIds: ['u1', 'u30'],
    messages: [
      { id: 'm10', threadId: 't-d2', senderId: 'u30', text: 'Hi Lukas – is there still room for someone who trains early? I\'d love to join in February.', createdAt: '2026-11-20T08:15:00Z' },
    ],
  },
  // ⚠ MOCK (CLAUDE.md "Direktnachrichten"): an open message request – someone with no tie writes to Lukas, about no House.
  {
    id: 't-r1', type: 'direct', participantIds: ['u29', 'u1'],
    messages: [
      { id: 'r1m1', threadId: 't-r1', senderId: 'u29', text: 'Hey Lukas, saw your Fitness House – I run a small running club in Lisbon. Would you be up for planning something together in spring?', createdAt: '2026-12-01T10:20:00Z' },
    ],
  },
  // ⚠ MOCK (CLAUDE.md "Direktnachrichten"): a direct chat with a friend (Marco, u12) – about no House – with "Plan a House together" twice:
  // Lukas asked and Marco is in (answered), and Marco's own card still waiting for Lukas (open).
  {
    id: 't-f1', type: 'direct', participantIds: ['u1', 'u12'],
    messages: [
      { id: 'f1m1', threadId: 't-f1', senderId: 'u12', text: 'Still thinking about that week in Canggu 😄 When are you back in Europe?', createdAt: '2026-11-24T18:02:00Z' },
      { id: 'f1m2', threadId: 't-f1', senderId: 'u1', text: 'March probably. We should do a House together – somewhere with surf and fast Wi-Fi.', createdAt: '2026-11-24T18:10:00Z' },
      { id: 'f1m3', threadId: 't-f1', senderId: 'u1', text: '', createdAt: '2026-11-24T18:11:00Z', card: { kind: 'plan', place: 'Ericeira', month: '2027-03', answer: 'in' } },
      { id: 'f1m4', threadId: 't-f1', senderId: 'u12', text: 'In! And if Ericeira doesn\'t work, what about Lisbon in May?', createdAt: '2026-11-25T09:30:00Z' },
      { id: 'f1m5', threadId: 't-f1', senderId: 'u12', text: '', createdAt: '2026-11-25T09:31:00Z', card: { kind: 'plan', place: 'Lisbon', month: '2027-05' } },
    ],
  },
];

export const START_FILTERS = [
  { key: 'any', label: 'Any date' },
  { key: '14d', label: 'Next 2 weeks' },
  { key: '30d', label: 'This month' },
  { key: '90d', label: 'Next 3 months' },
] as const;

// Photo pass: every House gets its theme photos, every person their face plus the theme photos of the House they
// host (or else the first one they're in), so profiles show the world they travel in.
// Extra Houses: imageQueries[0] is the cover, [1..3] the gallery; extra hosts keep their portrait + lifestyle photos.
// Houses added after the image fetch borrow the photos of a similar House.
const BORROWED_PHOTOS: Record<string, string> = { s54: 's34', s55: 's24', s5a: 's5', s5b: 's5' };
/** The cover is the place or the activity, not a person: where the first photo shows someone up front, this one of the House's photos leads. */
const COVER_PHOTO: Record<string, number> = {
  s1: 3, s2: 3, x2: 3, s3: 2, x5: 2, s6: 3, s8: 2, s10: 2, x10: 2, s12: 3, x13: 2, s14: 2, x16: 2, s20: 2, s22: 3, x22: 2, s25: 2, x25: 3,
  x26: 2, x27: 3, s30: 3, x32: 2, s33: 2, s34: 3, s35: 3, x36: 2, s37: 3, x38: 2, s39: 3, x39: 2, s41: 2, x42: 2, s43: 2, x43: 2, x44: 2,
  x47: 2, s49: 2, x50: 2, s52: 2,
};
for (const stay of stays) {
  const source = BORROWED_PHOTOS[stay.id] ?? stay.id;
  stay.themeQueries = THEME_QUERIES[source] ?? stay.imageQueries?.map((q, i) => THEME_QUERY_FIXES[`${stay.id}/${i + 1}`] ?? q);
  stay.imageQueries ??= stay.themeQueries;
  const photos = (stay.themeQueries ?? []).map((_, i) => houseThemePath(source, i + 1));
  const lead = (COVER_PHOTO[source] ?? 1) - 1;
  stay.photos = lead > 0 && photos[lead] ? [photos[lead], ...photos.filter((_, i) => i !== lead)] : photos;
  stay.who ??= /\bwomen\b/i.test(`${stay.title} ${stay.slug.replace(/-/g, ' ')}`) ? 'women' : 'mixed';
  const hostAge = users.find((u) => u.id === stay.hostId)?.age;
  if (hostAge) stay.ageRange ??= { min: Math.max(18, hostAge - 6), max: hostAge + 6 };
}
// Cozy Stream House: no game controller on white – a warm, dark room with a setup leads (the Berlin studio's room; Berlin's own cover is now
// its street, so no photo leads two cards). Its own chess and Bali photos follow.
const cozyStream = stays.find((s) => s.id === 's23');
if (cozyStream) cozyStream.photos = [houseThemePath('s37', 2), houseThemePath('s23', 3), houseThemePath('s23', 2)];
// The foundation Houses (lib/mock-foundation.ts): the house itself leads – villa with pool, kitchen, desk with a view, the table, the roof
// terrace; their theme photos follow in the gallery (never food, coins or gear as the cover).
for (const stay of stays) if (stay.homePhoto) stay.photos = [stay.homePhoto, ...(stay.photos ?? []).filter((p) => p !== stay.homePhoto)];
// Outside Houses (a listing link): one cover only, no gallery (CLAUDE.md "Externe Houses – ein Bild").
for (const stay of stays) Object.assign(stay, withSingleCover(stay));
/*
 * The state shelves need Houses in these states in every dev session, also later than the fixed dates here: the latest Houses with only
 * their host count as just opened, some with two spots left get a smaller crew and with it their last spot.
 */
const MOCK_TODAY = new Date().toISOString().slice(0, 10);
const latestFirst = stays.filter((s) => s.status === 'published').toSorted((a, b) => b.startDate.localeCompare(a.startDate));
latestFirst.filter((s) => s.spotsFilled <= 1).slice(0, 8).forEach((stay, i) => {
  stay.createdAt = new Date(Date.parse(`${MOCK_TODAY}T09:00:00Z`) - (i % 6) * 24 * 60 * 60 * 1000).toISOString();
});
latestFirst.filter((s) => s.accommodationStatus === 'open' && s.spotsFilled > 1 && s.spotsTotal - s.spotsFilled === 2).slice(0, 4).forEach((stay) => {
  stay.spotsTotal -= 1;
});
for (const user of users) {
  if (user.imageQueries) continue;
  // The people Lukas met in person (uf…): their own portrait search (the fetch script reads it); the face is set in mockFriendUsers.
  if (user.id.startsWith("uf")) {
    user.facePhotoQuery = FRIEND_FACE_QUERY[mockGenderOf(user)];
    continue;
  }
  user.facePhotoQuery = FACE_QUERIES[user.id];
  const hosted = stays.find((s) => s.hostId === user.id);
  const joined = joinRequests.find((r) => r.userId === user.id && r.status === 'accepted');
  const house = hosted ?? stays.find((s) => s.id === joined?.stayId);
  // Someone without any photo (u90 Emma, a brand-new account) stays that way – it's how the "no photo yet" states are tested.
  if (user.photos.length > 0) user.photos = [userFace(user.id), ...(house?.photos ?? [])];
}
/* "What kind of crew?" on some real Houses (CLAUDE.md "Interessen, Skills, Crew-Art"): about one in four focused, one in five mixed. */
for (const stay of stays) {
  if (stay.isExample || stay.crewMix) continue;
  const n = [...stay.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  if (n % 5 === 0) stay.crewMix = "mix";
  else if (n % 4 === 0) stay.crewMix = "focus";
}
/* Crew mix by gender (CLAUDE.md "Crew-Mix als Host-Einstellung"): women-only Houses are "women"; about one in seven real Houses "balanced";
   a men-only House only where everyone in it is a man. Two people say "diverse". */
for (const user of users) if (user.id === 'u20' || user.id === 'u26') user.gender = 'other';
for (const stay of stays) {
  if (stay.isExample) continue;
  if (stay.audience === 'women') { stay.genderMix = 'women'; continue; }
  const n = [...stay.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 7);
  const inIds = [stay.hostId, ...joinRequests.filter((r) => r.stayId === stay.id && r.status === 'accepted').map((r) => r.userId)];
  const genders = inIds.map((id) => users.find((u) => u.id === id)?.gender);
  if (n % 13 === 0 && genders.every((g) => g === 'man')) stay.genderMix = 'men';
  else if (n % 7 === 0) stay.genderMix = 'balanced';
}
/** A rough time zone per country for the mock's work hours. */
const MOCK_TZ: Record<string, string> = { Germany: "CET", Austria: "CET", Switzerland: "CET", Netherlands: "CET", France: "CET", Spain: "CET", Italy: "CET", Portugal: "WET", Ireland: "GMT", "United Kingdom": "GMT", "United States": "EST", Canada: "EST", Brazil: "BRT", Mexico: "CST", Indonesia: "WITA", Thailand: "ICT", Vietnam: "ICT", Australia: "AEST", Japan: "JST", "South Africa": "SAST", India: "IST" };
/* Interests: the categories of their own Houses, and two more per person. Reply times: a person's own pace with some spread. Both fixed per id. */
const IN_A_CREW = new Set([...stays.map((s) => s.hostId), ...joinRequests.filter((r) => r.status === "accepted").map((r) => r.userId)]);
for (const user of users) {
  const seed = [...user.id].reduce((sum, ch, i) => sum + ch.charCodeAt(0) * (i + 7), 0);
  const own = stays.filter((s) => s.hostId === user.id).map((s) => s.vibe);
  user.interests ??= [...new Set([...own, VIBES[seed % VIBES.length].key, VIBES[(seed * 3 + 5) % VIBES.length].key])];
  // Interests and skills (CLAUDE.md "Interessen, Skills, Crew-Art"): about five in six people tapped 2–4 interests, two in three a skill or
  // two – fixed per id (the keys of lib/crewProfile INTO, the words of its suggestions).
  const INTO_KEYS = ["surf", "fitness", "wellness", "adventure", "culture", "nightlife", "food", "outdoor", "gym", "cooking", "music", "reading", "gaming"] as const;
  const SKILLS = ["Editing", "Photography", "Coding", "Design", "Languages", "Yoga", "Muay Thai", "Cooking", "Guitar", "Surf lessons"];
  // Everyone in a crew has interests (CLAUDE.md "House-Seite: Kopf mit Cover, Details in Farbe" – the crew cards show 1–2 of them).
  if (seed % 6 !== 0 || IN_A_CREW.has(user.id)) user.into ??= [...new Set([0, 1, 2, 3].slice(0, 2 + (seed % 3)).map((i) => INTO_KEYS[(seed * (i + 3) + i * 5) % INTO_KEYS.length]))];
  if (seed % 3 !== 0) user.canShare ??= [...new Set([SKILLS[seed % SKILLS.length], ...(seed % 2 === 0 ? [SKILLS[(seed * 7) % SKILLS.length]] : [])])];
  const pace = 20 + (seed % 12) * 15;
  user.replyMinutes ??= [1, 0.6, 1.4, 0.8, 2].map((factor) => Math.round(pace * factor));
  // How they live in a House (Profile › Vibe), fixed per id.
  const step = (n: number) => ((n % 3) + 1) as 1 | 2 | 3;
  user.houseVibe ??= { rhythm: step(seed), social: step(Math.floor(seed / 3)), energy: step(Math.floor(seed / 9)), tidy: step(Math.floor(seed / 27)) };
  // How they live (CLAUDE.md "Profil: Wie ist es …"): the three vibe answers as words, work hours and cooking, fixed per id.
  const v = user.houseVibe;
  const work = (["nineToFive", "early", "late", "flexible", "off"] as const)[seed % 5];
  user.living ??= {
    rhythm: v.rhythm === 1 ? "early" : v.rhythm === 3 ? "night" : "flexible",
    order: v.tidy === 3 ? "relaxed" : "tidy",
    social: v.social === 1 ? "quiet" : v.social === 3 ? "social" : "balanced",
    work,
    workTz: MOCK_TZ[user.country] ?? "UTC",
    cooking: seed % 3 === 0 ? "out" : "cook",
  };
  // Known for: those who lived with someone gave labels – none for Noah (u17, the empty state) and anyone without a past House.
  if (!user.knownFor && user.id !== "u17" && user.photos.length > 0) {
    const from = 3 + (seed % 9);
    const tags = (["cook", "tidy", "fun", "quiet", "host", "helpful"] as const).filter((_, i) => (seed >> i) % 2 === 0 || i === seed % 6);
    user.knownFor = Object.fromEntries(tags.map((tag, i) => [tag, Math.max(1, Math.round(from * (0.85 - i * 0.15)))]));
    user.knownForFrom = from;
  }
  // Connected accounts: about every other person signed in with their first link (✓ on the profile).
  if (user.socials?.length && seed % 2 === 0) user.socials = user.socials.map((l, i) => (i === 0 ? { ...l, connected: true } : l));
  // Profile photos: 1 to 3 (CLAUDE.md "Profil: Wie ist es …") – a mix of one, two and three, the face first.
  if (user.photos.length > 3 || (user.photos.length > 1 && seed % 3 !== 2)) user.photos = user.photos.slice(0, 1 + (seed % 3));
}
