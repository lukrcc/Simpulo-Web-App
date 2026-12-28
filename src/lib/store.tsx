"use client";

import { getOpenSpotsFor } from "@/lib/crewMix";
import { openRequestsOf } from "@/lib/invites/group";
import { acceptedInviteStatus, canWithdrawInvite, heldInvites, inviteRoom } from "./invites/spots";
import { housePricePerPerson } from "./pricing";
import { SPOTS_LIMITS } from "@/config/policies";
import { joinModeOf } from "@/lib/houseModel";
import type { OpenEntry } from "@/config/open-house-entries";
import type { EmptyWay } from "@/config/search-empty";
import { KNOWN_FOR_PER_PERSON, type KnownForTag } from "@/config/living";
import { DEFAULT_EMAIL_CONSENT, type EmailConsent } from "@/config/email";
import { withMoneyCards } from "./mock-moneyCards";
import { deletionBlockers } from "./accountDeletion";
import { canMessage } from "./messagePermission";
import { depthLocked } from "./depth";
import { dueDeadlines, type DeadlineEvent } from "./deadlines";
import { clockIso, clockNow } from "./clock";
import { readDevSetting, subscribeDevSettings } from "./devSettings";
import { SUGGESTED_HOUSES } from "./data/suggestedHouses";
import { logDeadlineSteps } from "./deadlineLog";
import { addHostApplication } from "./admin/store";
import { notifyByEmail } from "./notify";
import type { CrewCheck, FoundPlace, HostApplication as AdminHostApplication, PlaceListing, PlaceRequest, PlaceStatus } from "./types";
import { mockFoundPlaces } from "./findOwnPlace";
import { markContactDemoSeen } from "./admin/store";
import type { ThemePref } from "./themeScript";
import { yourPeople } from "./yourPeople";
import { canAddInFor, type InFor, type InForDraft } from "./inFor";
import { mockInFor } from "./mock-inFor";
import { MOCK_PLACE_REQUESTS, mockOwnerThreads } from "./mock-places";
import { CLAIM_LINK_DAYS, DEADLINES, INVITE_POLICY, LIVED_WITH_MIN_DAYS, MANUAL_REMINDERS, MAX_OPEN_REQUESTS, STAY_POLICY, type DeadlineFlow } from "@/config/policies";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { MOCK_USER_KEY, OPEN_AS_PARAM, TAB_USER_KEY } from "./authHint";
import { APP_MODE, USES_MOCK_DATA } from "./appMode";
import { IDEA_CONSENT_VERSION } from "@/config/ideas";
import { DEFAULT_FLAGS, useFeatureFlag } from "./featureFlags";
import { useHydrated } from "./useHydrated";
import { guestFee, paymentSplit, stayMonths } from "./fees";
import {
  attributionOf,
  claimToken,
  firstTouch,
  stripAttributionParams,
  type DemandAlert,
  type GrowthEvent,
  type GrowthEventName,
  type CommunityApplication as HostApplication,
  type ShareChannel,
  visitContext,
} from "./growth";
import { isStandalone } from "./install";
import { VOTE_FIELD, paymentWaitsForCrew, voteOutcome } from "./crewVotes";
import { BOOKING_WINDOW_HOURS, PAYMENT_WINDOW_HOURS } from "./joinFlow";
import { locationOf } from "./catalog";
import type { ChatThemeId } from "@/config/chat-themes";
import type { HostTier, PlatformPhase } from "./types";
import { roomsOf as roomsOfRound, holds as holdsRoom } from "./houses/rules";
import { crewAtEnd, nextHostAsk } from "./houses/rounds";
import { defaultUserId, getClaimableHouses, getData, getSavedSearches, growthEventsFor, paidUsersOf, previewForUrl, readPlatformPhase, withAttribution, withChatHistory, withPlaces, type AppData } from "./data";
import { withLaunchVisibility } from "./launch";
import { crewThreadId } from "./links";
import { lotteryMode, nextPicker } from "./lottery";
import type { AppNotification, NotifyEventKey } from "./data/notifications";
import { LOCAL_SEARCH_PREFIX, openSearchesFor, sameSearch, type SavedSearch } from "./savedSearches";
import { SEARCH_HEAD_START_HOURS } from "@/config/explore";
import { doItAgainDue, type Reminder } from "./reminders";
import type {
  ConsentRecord,
  ModerationNotice,
  ProgramItem,
  HostHelpItem,
  ArcArrival,
  ArcAfter,
  ArcThirty,
  ArcIntention,
  HouseMemory,
  GroupPhoto,
  StayPractical,
  HouseTodo,
  Attachment,
  Attribution,
  Crew,
  Currency,
  HouseInvite,
  JoinRequest,
  GroupMember,
  LivedWith,
  LockDetails,
  ChatCard,
  Message,
  MessageType,
  NewStayInput,
  Place,
  NotificationGroup,
  Payment,
  CheckoutRecord,
  PaymentStatus,
  Report,
  ReportReason,
  ReportOutcome,
  Stay,
  SystemEventKey,
  Thread,
  VoteKind,
  User,
  UserSettings,
} from "./types";
import { costsSetOf, placePickedOf } from "./housePhase";
import { findUrls, makeId, openSpots, slugify } from "./utils";
import { groupExpiry, groupSpots, joinHref, makeInviteToken, memberIndex, membersOf, missed } from "./groupRequest";
import { bindPaymentsMock } from "./payments/mock";
import { startCheckDate } from "./checkout";
import { audienceFit, didntWorkOut } from "./requests";
import { earningsFor } from "./earnings";
import { payments } from "./payments";
import { records as inAppRecords } from "./notify/channels/inapp";
import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs, type QuietHours } from "@/config/notifications";
import { hasOffer, pendingRequestsOf, WAITLIST_OFFER_HOURS, waitlistOf, waitlistOpen, waitlistReason, waitlistRefund } from "./waitlist";

export { crewThreadId };

interface StoreState {
  users: User[];
  stays: Stay[];
  joinRequests: JoinRequest[];
  threads: Thread[];
  /** null = logged out (mock auth) */
  currentUserId: string | null;
  /** The mock login was looked up in this browser (true right after mount) – until then nobody knows who is logged in (lib/admin/access.ts) */
  sessionRestored: boolean;
  /** threadId → ISO timestamp of the newest message the current user has seen */
  lastReadAt: Record<string, string>;
  /** One record per crew member and locked stay (mock payments – no Stripe yet). */
  payments: Payment[];
  /** threadId → who is "typing" right now (dev-only mock replies) */
  typing: Record<string, string | null>;
  /** Mock moderation queue (Report sheet, and the public form /report-content) */
  reports: Report[];
  /** Statements of reasons sent after a decision (one per intervention), with their appeals – lib/types ModerationNotice */
  notices: ModerationNotice[];
  /** Every notification, one per recipient (in-app under the bell; also email / push – see NotificationToasts). Newest last. */
  notifications: AppNotification[];
  /** Analytics events, oldest first (seeded history + this browser's; also logged to the console) */
  events: GrowthEvent[];
  /** "Notify me" on an empty Explore */
  alerts: DemandAlert[];
  /** /host applications */
  applications: HostApplication[];
  /** "Where do you want to go next?" – one record per person, place and month (mock: placeholder demand + this browser's) */
  /** Searches people saved to hear about a House first */
  savedSearches: SavedSearch[];
  /** Who lived together – one record per completed House (see Crew) */
  crews: Crew[];
  /** Every pair of housemates from completed Houses, both ways (see LivedWith) – written with the Crew record */
  livedWith: LivedWith[];
  /** Hosts' invite links (/invite/[token]) – kept in this browser across reloads, so a copied link still opens */
  houseInvites: HouseInvite[];
  /** "Something went wrong" during a stay – /admin/aufgaben (mock) */
  supportCases: SupportCase[];
  /** "I'm in for …" signals (lib/inFor.ts) – running and run out */
  inFor: InFor[];
  /** "Host from your place": the places hosts live in and saved (Your houses › Your places); their Houses carry `placeId` */
  places: Place[];
  /** Crews asking owners for their listed places (Owner view › Requests, mock) */
  placeRequests: PlaceRequest[];
  /** "Find your own place": links people found elsewhere, on a House's shortlist (CLAUDE.md "Find your own place") */
  foundPlaces: FoundPlace[];
  /** House Memories uploaded here, and removals ("Remove me") – the demo's other photos are added by lib/memories.ts */
  memories: HouseMemory[];
}

export type SupportCategory = "place" | "host" | "safety" | "payment" | "other";

/** A help request from someone in a House, shortly before or during the stay. */
export interface SupportCase {
  id: string;
  /** "SUP-4821" – what the person quotes */
  number: string;
  stayId: string;
  userId: string;
  category: SupportCategory;
  text: string;
  /** A photo as a data URL (mock upload) */
  photo?: string;
  createdAt: string;
  status: "open" | "closed";
}

/** What a House prepared on someone's behalf needs (admin form). */
export interface ClaimableStayInput {
  name: string;
  photoUrl: string;
  sourceLink: string;
  title: string;
  region: string;
  city: string;
  startDate: string;
  endDate: string;
  spotsTotal: number;
  pitch: string;
}

export type { AppNotification, NotifyEventKey } from "./data/notifications";

// Actions that belong to "the current user" leave the user out: the reducer fills in state.currentUserId when it
// processes them. So an action dispatched right after login() in the same click already acts as the new user.
type StoreAction =
  | { type: "login"; userId: string }
  | { type: "sessionRestored" }
  | { type: "logout" }
  | { type: "updateCurrentUser"; patch: ProfilePatch }
  | {
      type: "createStay";
      /** "Invite by link": the token of a link made with the House */
      linkToken?: string;
      stay: Omit<Stay, "hostId">;
      attribution: Attribution;
      /** People from the host's past crews to invite (each holds a spot until they answer) */
      invite: string[];
      /** The entry into Open a House it came from (CLAUDE.md "Einstiege in Open a House") */
      entry?: OpenEntry;
    }
  | { type: "publishStay"; stayId: string; at: string; attribution: Attribution }
  | { type: "createClaimableStay"; stay: Stay }
  | { type: "claimStay"; token: string; at: string }
  | { type: "respondToInvite"; stayId: string; accept: boolean; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "completeStay"; stayId: string; at: string }
  | { type: "inviteToStay"; stayId: string; userId: string; at: string }
  | { type: "withdrawInvite"; stayId: string; userId: string }
  | { type: "createHouseInvite"; invite: HouseInvite }
  | { type: "resendHouseInvite"; token: string; at: string }
  | { type: "cancelHouseInvite"; token: string }
  | { type: "expireHouseInvites"; at: string }
  | { type: "redeemHouseInvite"; token: string; systemMessage: Pick<Message, "id" | "createdAt">; reserveOnly: boolean }
  | { type: "track"; event: GrowthEvent }
  | { type: "attributeUser"; userId: string; attribution: Attribution }
  | { type: "addAlert"; alert: DemandAlert }
  | { type: "saveSearch"; search: SavedSearch }
  | { type: "markNotificationRead"; id: string; at: string }
  | { type: "markAllNotificationsRead"; at: string }
  /** notify() from outside the reducer: its in-app records */
  | { type: "addNotifications"; records: AppNotification[] }
  | { type: "addApplication"; application: HostApplication }
  | { type: "restoreGrowth"; saved: PersistedGrowth }
  | { type: "loadDataset"; state: StoreState }
  | { type: "updateStay"; stayId: string; patch: NewStayInput }
  | { type: "leaveStay"; stayId: string; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "requestWaitlist"; stayId: string; id: string; message: string; at: string }
  | { type: "withdrawRequest"; stayId: string; at: string }
  | { type: "deleteDraft"; stayId: string }
  | { type: "undoDecline"; requestId: string }
  | { type: "addSupportCase"; supportCase: SupportCase }
  | { type: "removeFromWaitlist"; requestId: string }
  | { type: "takeWaitlistSpot"; stayId: string; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "removeMember"; stayId: string; userId: string; reason?: string; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "castVote"; stayId: string; kind: VoteKind; optionId: string; at: string }
  | { type: "closeVote"; stayId: string; kind: VoteKind; at: string }
  | { type: "decideVote"; stayId: string; kind: VoteKind; optionId: string; message: Pick<Message, "id" | "createdAt"> }
  | { type: "unlockAccommodation"; stayId: string; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "closeStay"; stayId: string; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "requestToJoin"; request: Omit<JoinRequest, "userId">; at: string }
  | { type: "groupAnswer"; requestId: string; token?: string; yes: boolean; at: string }
  | { type: "groupRemoveMember"; requestId: string; index: number }
  | { type: "groupAddLink"; requestId: string; token: string }
  | { type: "groupContinueAlone"; requestId: string; at: string }
  | { type: "reserveSpot"; stayId: string; id: string; at: string }
  | { type: "acceptRequest"; requestId: string; systemMessage: Pick<Message, "id" | "createdAt"> }
  | { type: "declineRequest"; requestId: string }
  | { type: "sendMessage"; threadId: string; message: Omit<Message, "senderId" | "threadId"> }
  | { type: "createThread"; thread: Thread }
  | { type: "setIntentAlerts"; patch: { groups?: boolean; houses?: boolean; weekly?: boolean } }
  /** A Simpulo notice about your plans into your own "Simpulo" chat (CLAUDE.md "Benachrichtigungen bei Intent-Treffern") – once per id */
  | { type: "simpuloNotice"; id: string; card: ChatCard; at: string }
  | { type: "markThreadRead"; threadId: string; at: string }
  | { type: "setChatTheme"; threadId: string | null; theme: ChatThemeId | null }
  | { type: "markHintSeen"; hint: string }
  | { type: "markNeedsSeen"; at: string; snapshot: Record<string, string> }
  | { type: "setSharePromptsOff"; off: boolean }
  | { type: "recordReferral"; otherId: string }
  | { type: "spendCredit"; amount: number }
  | { type: "addFriend"; otherId: string }
  | { type: "agree"; records: ConsentRecord[] }
  | { type: "reportContent"; report: Report }
  | { type: "noteInviteOpened"; token: string }
  | { type: "setHostReferredBy"; userId: string; referrerId: string }
  | { type: "setProgram"; stayId: string; items: ProgramItem[] }
  | { type: "boostHouse"; stayId: string; until: string | null }
  | { type: "setCoHost"; stayId: string; userId: string | null }
  | { type: "decideStart"; stayId: string }
  | { type: "decideHandover"; stayId: string; decision: "pass" | "end"; toId?: string; at: string }
  | { type: "declineHandover"; stayId: string; at: string }
  | { type: "startNextRound"; stayId: string; newId: string; endDate: string; rentPerMonth: number; keep: string[]; at: string }
  | { type: "setCover"; stayId: string; src: string }
  | { type: "setCrewCanSetCover"; stayId: string; on: boolean }
  | { type: "setHostHelp"; stayId: string; items: HostHelpItem[]; at: string }
  | { type: "toggleHostHelp"; stayId: string; item: HostHelpItem }
  | { type: "setQuietHours"; quiet: QuietHours }
  | { type: "setEmailConsent"; patch: Partial<EmailConsent> }
  | { type: "setOnboarding"; patch: NonNullable<UserSettings["onboarding"]> }
  | { type: "announceTerms"; version: string }
  | { type: "appeal"; noticeId: string; text: string; at: string }
  | { type: "decideAppeal"; noticeId: string; outcome: "upheld" | "reversed"; at: string }
  | { type: "resetConsents" }
  | { type: "setArcStep"; houseId: string; stepId: string; state: "done" | "skipped" | "open"; note?: string }
  | { type: "giveNods"; houseId: string; nods: Record<string, KnownForTag[]> }
  | { type: "setWhoLived"; houseId: string; notLivedHere: string[] }
  | { type: "setArcMuted"; muted: boolean }
  | { type: "toggleMuteThread"; threadId: string }
  | { type: "answerMessageRequest"; threadId: string; accept: boolean; at: string }
  | { type: "sendChatCard"; threadId: string; id: string; card: ChatCard; at: string }
  | { type: "patchHouse"; stayId: string; patch: HousePatch }
  | { type: "shareIdea"; stayId: string; at: string; textVersion: string }
  | { type: "withdrawIdea"; stayId: string }
  | { type: "reviewIdea"; stayId: string; approve: boolean; at: string }
  /** Auto-start (CLAUDE.md "Find people – Auto-Start"): a "Forming" House from matching searches – everyone a member, the host the earliest */
  | { type: "autoStartHouse"; stay: Stay; memberIds: string[]; at: string }
  | { type: "openFormingHouse"; stayId: string; at: string }
  | { type: "claimSharePaid"; paymentId: string; at: string }
  | { type: "confirmSharePaid"; paymentId: string; at: string }
  | { type: "addHouseTask"; stayId: string; id: string; title: string; at: string }
  | { type: "changeSpots"; stayId: string; delta: 1 | -1; id: string; at: string }
  | { type: "joinInstant"; stayId: string; id: string; at: string }
  | { type: "requestShares"; stayId: string; amountPerPerson: number; id: string; at: string }
  | { type: "updateHouseTask"; stayId: string; taskId: string; patch: { assigneeId?: string | null; done?: boolean } }
  | { type: "updateChatCard"; threadId: string; messageId: string; card: ChatCard }
  | { type: "nudgeCard"; threadId: string; messageId: string; at: string; amounts: Record<string, string> }
  | { type: "confirmSavedSearch"; token: string; at: string }
  | { type: "devAccept"; stayId: string; message: Pick<Message, "id" | "createdAt"> }
  | { type: "payDeposit"; stayId: string; record: CheckoutRecord; message: Pick<Message, "id" | "createdAt"> }
  | { type: "updateCheckout"; paymentId: string; patch: Partial<CheckoutRecord>; notice?: "restFailed" | "restPaid" | "refund"; amount?: string; at: string }
  | { type: "pickPlace"; threadId: string; messageId: string }
  | { type: "lotteryChoose"; stayId: string; choice: "draw" | "self"; at: string }
  | { type: "pickRoom"; stayId: string; room: number; at: string }
  | { type: "lotteryRedraw"; stayId: string }
  | { type: "drawLottery"; stayId: string; order: string[]; id: string; at: string }
  | { type: "setIntention"; houseId: string; intention: ArcIntention }
  | { type: "setArrival"; houseId: string; arrival: ArcArrival | null }
  | { type: "setPractical"; stayId: string; patch: StayPractical }
  | { type: "setArrived"; houseId: string; arrived: boolean; at?: string }
  | { type: "startFirstNight"; stayId: string; at?: string }
  | { type: "voteAgreement"; stayId: string; questionId: string; option: string }
  | { type: "confirmAgreement"; stayId: string }
  | { type: "voteMoment"; stayId: string; day: string; in: boolean }
  | { type: "votePeak"; stayId: string; in: boolean }
  | { type: "setHostPeak"; stayId: string; text: string; date: string }
  | { type: "setHalftime"; houseId: string; score: number; help?: string }
  | { type: "setAfter"; houseId: string; after: Omit<ArcAfter, "at"> }
  | { type: "setClosingLed"; stayId: string; led: boolean }
  | { type: "setCrewWords"; stayId: string; text: string }
  | { type: "setGroupPhoto"; stayId: string; src: string | null; tagged: string[] }
  | { type: "answerGroupPhoto"; stayId: string; yes: boolean }
  | { type: "addMemories"; items: HouseMemory[] }
  | { type: "setThirty"; houseId: string; thirty: Omit<ArcThirty, "at"> }
  | { type: "removeMemory"; memory: HouseMemory; at: string }
  | { type: "revealChosen"; houseId: string; otherIds: string[]; endedAt: string; at: string }
  | { type: "setAppearance"; appearance: ThemePref }
  | {
      type: "lockAccommodation";
      stayId: string;
      patch: Pick<Stay, "currency" | "totalPrice" | "payByDate" | "lockedAt">;
      lock: LockDetails;
      message: Pick<Message, "id" | "createdAt">;
    }
  | { type: "payShare"; stayId: string; message: Pick<Message, "id" | "createdAt"> }
  | { type: "confirmBooking"; stayId: string; proofUrl: string; message: Pick<Message, "id" | "createdAt"> }
  | { type: "resetPayments"; stayId: string }
  | { type: "toggleReaction"; threadId: string; messageId: string; emoji: string }
  | { type: "setTyping"; threadId: string; userId: string | null }
  | { type: "receiveMessage"; threadId: string; message: Message }
  | { type: "toggleSaved"; stayId: string }
  | { type: "confirmLivedWith"; otherUserId: string; at: string }
  | { type: "toggleHostAlert"; hostId: string }
  | { type: "setNotification"; group: NotificationGroup; channel: NotificationChannel; on: boolean }
  | { type: "unblockUser"; userId: string }
  | { type: "blockUser"; userId: string }
  | { type: "removePerson"; userId: string }
  | { type: "addInFor"; signal: InFor }
  | { type: "removeInFor"; id: string }
  | { type: "addPlace"; place: Place }
  | { type: "updatePlace"; id: string; patch: Partial<Place>; listing?: Partial<PlaceListing> }
  | { type: "approvePlaces" }
  | { type: "answerPlaceRequest"; id: string; answer: "confirmed" | "declined" }
  | { type: "reviewPlace"; id: string; overrides: Partial<Record<CrewCheck, boolean>>; status?: PlaceStatus }
  | { type: "adminUpdateListing"; id: string; patch: Partial<PlaceListing> }
  | { type: "adminBlockOwner"; ownerId: string }
  | { type: "toggleSavedPerson"; userId: string }
  | { type: "toggleSavedPlace"; placeId: string }
  | { type: "toggleWantToGo"; placeId: string }
  | { type: "interestSuggested"; stayId: string }
  | { type: "addFoundPlace"; place: Omit<FoundPlace, "id" | "addedBy" | "createdAt" | "votes" | "chosen"> }
  | { type: "voteFoundPlace"; id: string; vote: 1 | -1 }
  | { type: "chooseFoundPlace"; id: string }
  | { type: "stopInvitesFrom"; userId: string }
  | { type: "countDeclinedInvite"; userId: string }
  | { type: "report"; report: Omit<Report, "reporterId"> }
  | { type: "decideReport"; reportId: string; outcome: ReportOutcome; at: string }
  | { type: "deleteAccount"; at: string }
  | { type: "settlePayments"; at: string }
  | { type: "applyDeadlines"; events: DeadlineEvent[]; at: string }
  | { type: "remindHost"; requestId: string; at: string }
  | { type: "remindGuest"; paymentId: string; at: string }
  | { type: "lapsePaymentWindow"; stayId: string; at: string }
  | { type: "fireReminder"; reminder: Reminder; message: Pick<Message, "id" | "createdAt"> }
  | { type: "setAcceptingRequests"; stayId: string; accepting: boolean }
  | { type: "setFoundingHost"; userId: string; on: boolean }
  | { type: "setHostTier"; userId: string; tier: HostTier };

/** The profile bits Edit profile, the Create flow's "About you" step and the photo sheet can change. */
/** What the host changes on the House page (CLAUDE.md "Zentrale House-Seite"). */
export type HousePatch = Partial<Pick<Stay, "title" | "joinMode" | "houseRules" | "votesBy" | "linkVisibility" | "formatCover" | "genderMix" | "genderMixDiverse" | "who" | "audience">>;

export type ProfilePatch = Partial<
  Pick<
    User,
    | "name"
    | "age"
    | "birthDate"
    | "country"
    | "bio"
    | "lookingFor"
    | "into"
    | "canShare"
    | "languages"
    | "photos"
    | "photoCaptions"
    | "socials"
    | "verified"
    | "verification"
    | "preferredCurrency"
    | "privacy"
    | "houseVibe"
    | "living"
    | "communityNeed"
    | "hostBusiness"
    | "email"
    | "phone"
    | "ownerPhone"
    | "signInProviders"
    | "timeZone"
    | "otherDevicesLoggedOutAt"
  >
>;

interface StoreActions {
  login: (userId: string) => void;
  logout: () => void;
  updateCurrentUser: (patch: ProfilePatch) => void;
  /**
   * Creates a House hosted by the current user. Returns its slug.
   * `accommodationIdeas` (links) become the host's first messages in the crew thread. `crew.invite`: people the host
   * lived with before (anyone else is ignored) – notified and emailed, each holding a spot as 'invited' until they
   * answer. `crew.againFrom`: the completed House this one repeats ("Do it again").
   */
  /** Returns the new House's id */
  /** `claimFor` (Admin › Launch, path B/C): the House is built for a future host – private, no host yet, claimed with its link. */
  createStay: (input: NewStayInput, accommodationIdeas?: string[], crew?: { invite: string[]; againFrom?: string; link?: boolean; claimFor?: { name: string; photoUrl: string; contactId: string }; entry?: OpenEntry }) => { id: string; linkToken?: string; claimToken?: string };
  /** Host only: saves the edited House (slug and crew stay as they are). */
  updateStay: (stayId: string, patch: NewStayInput) => void;
  /** Host only: a draft goes live (listed, taking requests). */
  publishStay: (stayId: string) => void;
  /** Admin: prepares a House for someone (status draft_unclaimed). Returns its claim token. */
  createClaimableStay: (input: ClaimableStayInput) => string;
  /** The current user becomes the host of the prepared House (now a draft they can edit, then publish). */
  claimStay: (token: string) => void;
  /** Invited from a past crew: yes (→ in the crew, and the chat) or no (the spot opens up again). */
  respondToInvite: (stayId: string, accept: boolean) => void;
  /** The House is over (later: a scheduled job after the end date): status 'completed' and its Crew record written. */
  completeStay: (stayId: string) => void;
  /**
   * Host or crew: invites someone to an open House – 'invited', holds a spot for INVITE_POLICY.inviteHoldHours, notification + email.
   * "limit": already INVITE_POLICY.inviteNonConnectionsPerDay invites today to people you have no tie to; "optedOut": they said
   * "Don't invite me again" to you.
   */
  inviteToStay: (stayId: string, userId: string) => InviteResult;
  /** The one who invited (or the host): an open invite back – its spot is free again. */
  withdrawInvite: (stayId: string, userId: string) => void;
  /** Host: an invite link for someone by name or email – reserves a spot for 48h; with an email it's mailed (mock). */
  /** `spots`: "Spots for friends" – how many the link holds (1–3, never more than are open) */
  createHouseInvite: (stayId: string, to: { name?: string; email?: string; spots?: number }) => HouseInvite | null;
  /** Host: another 48h from now – and the mail again, if it has an email. */
  resendHouseInvite: (token: string) => void;
  /** Host: the link stops working and the spot is free again. */
  cancelHouseInvite: (token: string) => void;
  /**
   * Guest with a valid invite link: joins the House. A locked place is paid first (mock card – 0000… is declined);
   * otherwise they join now and pay their share once the place is locked, like everyone.
   */
  /** `reserveOnly` (beta, nothing is paid): the spot is reserved like "Reserve a spot" – no payment, no chat yet */
  redeemHouseInvite: (token: string, options?: { reserveOnly?: boolean }) => Promise<"joined" | "invalid">;
  /** Analytics: records an event with the browser's first-touch attribution (and logs it to the console). */
  track: (name: GrowthEventName, props?: { houseId?: string; channel?: ShareChannel; userId?: string; query?: string; country?: string; way?: EmptyWay; entry?: OpenEntry; card?: string }) => void;
  /** "Notify me" on an empty Explore. */
  addAlert: (alert: Pick<DemandAlert, "email" | "region" | "from" | "to">) => void;
  /** "Notify me": saved for this account or email, once (the same search again changes nothing). */
  saveSearch: (input: Pick<SavedSearch, "place" | "month" | "category" | "userId" | "email" | "consent" | "confirmedAt" | "confirmToken">) => void;
  /** Bell / notifications page: one of the current user's notifications is read */
  markNotificationRead: (id: string) => void;
  /** …or all of them */
  markAllNotificationsRead: () => void;
  /** The in-app channel's sink: records made by notify() outside the reducer */
  addNotifications: (records: AppNotification[]) => void;
  /**
   * "Become a host" (/apply): the application goes through the adapter into Admin › Bewerbungen (lib/admin/store.ts addHostApplication –
   * the one list), linked to the account when logged in; the applicant gets the confirmation (mock email).
   */
  addApplication: (application: Omit<AdminHostApplication, "id" | "createdAt" | "status" | "userId">) => AdminHostApplication;
  /** Crew member (not the host) leaves: spot freed, out of the crew chat. */
  leaveStay: (stayId: string) => void;
  /** Host: takes back "Not a fit" right after (the toast's Undo) – the request is open again, the guest's notification gone. */
  undoDecline: (requestId: string) => void;
  /** Host: a House that's still a draft is deleted (never published, nobody in it). */
  deleteDraft: (stayId: string) => void;
  /** Takes back the current user's open request (to join or for the waitlist); the host is told. */
  withdrawRequest: (stayId: string) => void;
  /** "Something went wrong": a case for support (mock: /admin/aufgaben). Returns its number. */
  addSupportCase: (input: Pick<SupportCase, "stayId" | "category" | "text" | "photo">) => string;
  /** A full House: asks the host for a place on its waitlist (optional message). Accept/decline as with requests. */
  requestWaitlist: (stayId: string, message: string) => void;
  /** Host: takes someone off the waitlist. */
  removeFromWaitlist: (requestId: string) => void;
  /** Waitlisted with a running offer: takes the spot (no new yes from the host). */
  takeWaitlistSpot: (stayId: string) => void;
  /** Host only: ends the House early. The crew is told in the crew chat. */
  closeStay: (stayId: string) => void;
  /** Host only: takes a member out of the crew (spot freed, out of the chat). */
  /** The host takes a guest out – `reason` (optional) goes into the guest's notification and their Me tab */
  removeMember: (stayId: string, userId: string, reason?: string) => void;
  /** Host only: back to "crew decides together" – link and price are cleared, paid shares refunded. */
  /** One vote per member; a second one moves it. */
  castVote: (stayId: string, kind: VoteKind, optionId: string) => void;
  /** Host: ends the vote early. */
  closeVote: (stayId: string, kind: VoteKind) => void;
  /** Applies a vote's result: the winner, or the host's pick on a tie. */
  decideVote: (stayId: string, kind: VoteKind, optionId: string) => void;
  unlockAccommodation: (stayId: string) => Promise<void>;
  /** `withFriend`: asks for two spots (the friend confirms through a link); `pairedWith`: the friend's own request, by that link. */
  /** `period` (the flowing House): a room and its own dates inside a free window */
  requestToJoin: (stayId: string, message: string, extra?: { withFriend?: boolean; pairedWith?: string; period?: { roomId: string; from: string; to: string }; members?: GroupMember[] }) => string;
  /** A group request (lib/groupRequest.ts): the invited person's answer – by account, or a link's token (it becomes theirs) */
  answerGroupInvite: (requestId: string, yes: boolean, token?: string) => void;
  /** The requester: take someone out of the group (before the host answers) */
  removeGroupMember: (requestId: string, index: number) => void;
  /** The requester: one more spot by link – returns its token */
  addGroupLink: (requestId: string) => string;
  /** The requester: go on without those who declined or didn't confirm */
  continueGroupAlone: (requestId: string) => void;
  /** Beta (config/platform.ts canReserve): hold a spot without paying – the House shows "Spot reserved", Your houses "Reserved" under Going */
  reserveSpot: (stayId: string) => void;
  acceptRequest: (requestId: string) => void;
  /** An open House (CLAUDE.md "Beitritts-Modus pro House"): straight in – the request and its acceptance in one go, same checks. */
  joinOpenHouse: (stayId: string) => void;
  declineRequest: (requestId: string) => void;
  /** Sends as the current user. Images in `attachments` make it an image message; a URL makes it a link message. */
  sendMessage: (threadId: string, text: string, extra?: { attachments?: Attachment[]; replyToId?: string; noPreview?: boolean }) => void;
  /** Adds the current user's reaction, or removes it if it's already there. */
  toggleReaction: (threadId: string, messageId: string, emoji: string) => void;
  /**
   * Finds or creates the 1:1 thread between the current user and `userId` about a stay. Returns its id.
   * Pass `asUserId` when calling right after login (e.g. from a requireAuth callback), before the new user is in state.
   */
  openDirectThread: (stayId: string, userId: string, asUserId?: string) => string;
  /**
   * A direct chat between two people, about no House (CLAUDE.md "Direktnachrichten"): Lived with and Friends write straight away; anyone
   * else's first message is a request (lib/messageRequest.ts, at most DIRECT_MESSAGE_POLICY.requestsPerDay a day). Returns its id ("" when
   * blocked either way).
   */
  openPersonThread: (userId: string) => string;
  /** A crew in the making (CLAUDE.md "I'm in → Crew in the making"): its group chat, once – by groupId. Returns its id. */
  openCrewThread: (groupId: string, title: string, memberIds: readonly string[]) => string;
  /** A Simpulo notice about your plans (once per id) – into your "Simpulo" chat. */
  addSimpuloNotice: (id: string, card: ChatCard) => void;
  /** Settings › Notifications › Your plans: group forming, matching Houses, weekly update */
  setIntentAlerts: (patch: { groups?: boolean; houses?: boolean; weekly?: boolean }) => void;
  markThreadRead: (threadId: string, at?: string) => void;
  /** The chat background (config/chat-themes.ts): `threadId` null – for all chats; a chat's own; `theme` null – that chat follows the one for all */
  setChatTheme: (threadId: string | null, theme: ChatThemeId | null) => void;
  /** A one-time hint seen – on the account, so it never comes back */
  markHintSeen: (hint: string) => void;
  /** The Houses tab opened: its Needs-you entries are seen now (the badge counts only what's new after this). */
  markNeedsSeen: (at: string, snapshot: Record<string, string>) => void;
  /** Friends (CLAUDE.md "Profil als Netzwerk-Seite"): connect the signed-in person with `otherId`, both ways – a sign-up through their invite link */
  addFriend: (otherId: string) => void;
  /** CLAUDE.md "Teilen aus der App": share prompts off / on again */
  setSharePromptsOff: (off: boolean) => void;
  /** A new account signed up through a friend's link: remember who brought it – the credit follows the first stay (lib/referral.ts) */
  recordReferral: (otherId: string) => void;
  /** Referral credit spent at checkout, EUR (mock) */
  spendCredit: (amount: number) => void;
  /** Agreements (lib/consent.ts): append these records to the current user's – the history stays (config/consent.ts) */
  agree: (records: ConsentRecord[]) => void;
  /** Dev only: forget the current user's agreements (to test sign-up and the first request) */
  resetConsents: () => void;
  /** The arc (config/arc.ts): a step done, skipped or open again – `note`: a private text ("write" steps with visibility private) */
  setArcStep: (houseId: string, stepId: string, state: "done" | "skipped" | "open", note?: string) => void;
  /** "Give your crew a nod" (CLAUDE.md "Profil: Wie ist es …"): up to two positive labels per housemate – their Known for counts go up. */
  giveNods: (houseId: string, nods: Record<string, KnownForTag[]>) => void;
  /** "Who lived here?" – the host leaves out who wasn't really there (no Lived with from this House); the step is done */
  setWhoLived: (houseId: string, notLivedHere: string[]) => void;
  /** "Mute Simpulo tips": no arc cards in any House chat */
  setArcMuted: (muted: boolean) => void;
  /** Mute a chat or unmute it ("…" › Mute): a muted chat doesn't count as unread in the badge */
  toggleMuteThread: (threadId: string) => void;
  /** A message request (lib/messageRequest.ts): the person it's to accepts or declines it */
  answerMessageRequest: (threadId: string, accept: boolean) => void;
  /** An action card in the chat (CLAUDE.md "Chat-Karten") – a place, a poll, a payment request, the check-in info */
  sendChatCard: (threadId: string, card: ChatCard) => void;
  /** The House page's Settings and Plan (CLAUDE.md "Zentrale House-Seite"): title, join mode, house rules, who may start votes – the host only */
  patchHouse: (stayId: string, patch: HousePatch) => void;
  /** "Share as an idea" with the host's OK (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): pending until approved. */
  shareIdea: (stayId: string) => void;
  /** "Withdraw idea": hidden everywhere at once; Houses started from it keep their copy without the author. */
  withdrawIdea: (stayId: string) => void;
  /** Admin › Ideen prüfen: approve (public) or reject (withdrawn, rejectedAt). */
  reviewIdea: (stayId: string, approve: boolean) => void;
  autoStartHouse: (stay: Stay, memberIds: string[]) => void;
  openFormingHouse: (stayId: string) => void;
  /** Costs: the guest marks their own open share as paid (outside Simpulo) – it waits for the host */
  claimSharePaid: (paymentId: string) => void;
  /** Costs: the host confirms a share marked as paid (or marks one paid directly) */
  confirmSharePaid: (paymentId: string) => void;
  /** Plan › Tasks: anyone in adds a to-do (a card in the House chat too) */
  addHouseTask: (stayId: string, title: string) => void;
  /** The host adds or removes one FREE spot (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten") – the price per person follows, the House chat gets a card. */
  changeSpots: (stayId: string, delta: 1 | -1) => void;
  /** "Request shares" (host): every member owes their share from now – a pending payment each, PAY_DEADLINE_H to pay, the rent card in the chat */
  requestShares: (stayId: string, amountPerPerson: number) => void;
  /** Plan › Tasks: take it on (assigneeId: me), give it back (null), tick it off */
  updateHouseTask: (stayId: string, taskId: string, patch: { assigneeId?: string | null; done?: boolean }) => void;
  /** A card changed in place (a vote, "Agree", "Got it") – no new message */
  updateChatCard: (threadId: string, messageId: string, card: ChatCard) => void;
  /**
   * The payment cards' "Nudge" (CLAUDE.md "Payment-Karte als Status-Karte"): a personal reminder to those still open – the rent by its host,
   * a shared cost by its maker; once in 24 hours (the card keeps `nudgedAt`). `amounts`: what each open person owes, formatted.
   */
  nudgeCard: (threadId: string, messageId: string, amounts: Record<string, string>) => void;
  /** The checkout's deposit was paid (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the spot is secured, a Simpulo card in the House chat. */
  payDeposit: (stayId: string, record: CheckoutRecord) => void;
  /** Dev only ("Checkout test"): the current user is accepted in a House, as if the host said yes. */
  devAccept: (stayId: string) => void;
  /** The double opt-in of a search saved with an email: the link in the mail (/search/confirm?token=). */
  confirmSavedSearch: (token: string) => boolean;
  /** The rest at the start check, a transfer to the host, a refund – merged into the payment's checkout record. */
  updateCheckout: (paymentId: string, patch: Partial<CheckoutRecord>, notice?: "restFailed" | "restPaid" | "refund", amount?: string) => void;
  /** The host picks a place proposal: it becomes the House's place (accommodationLink), the other proposals "Not picked" */
  pickPlace: (threadId: string, messageId: string) => void;
  /** "Wer wählt zuerst?" (lib/lottery.ts): draw, or sort it out ourselves (only when everyone does) */
  lotteryChoose: (stayId: string, choice: "draw" | "self") => void;
  /** On arrival: "I take: <room>" – in the drawn order, every room once */
  pickRoom: (stayId: string, room: number) => void;
  /** I agree to draw again (only when everyone agrees) – tap again to take it back */
  lotteryRedraw: (stayId: string) => void;
  /** Saves a drawn order (a permutation of the crew) and posts Simpulo's message with the list. TODO(backend): a Cloud Function draws. */
  drawLottery: (stayId: string, order: string[]) => void;
  /** The arc's intention for a House (the crew sees it) */
  setIntention: (houseId: string, intention: ArcIntention) => void;
  /** How you get to a House (the crew sees it; null removes it) */
  setArrival: (houseId: string, arrival: ArcArrival | null) => void;
  /** The host: check-in, what to bring, the programme (Manage › Host tasks) */
  setPractical: (stayId: string, patch: StayPractical) => void;
  /** "I'm here" (or undone) for a House – the crew sees it */
  setArrived: (houseId: string, arrived: boolean, at?: string) => void;
  /** The host starts the first night (only the moment is kept – a signal) */
  startFirstNight: (stayId: string, at?: string) => void;
  /** A crew member's vote on one question of the House agreement */
  voteAgreement: (stayId: string, questionId: string, option: string) => void;
  /** The host confirms the House agreement */
  confirmAgreement: (stayId: string) => void;
  /** The moment of the day: in or out for the proposal of `day` (House time) */
  voteMoment: (stayId: string, day: string, inFor: boolean) => void;
  /** The high point's proposal: in or out */
  votePeak: (stayId: string, inFor: boolean) => void;
  /** A Pro host sets their own high point (then the crew gets no proposal) */
  setHostPeak: (stayId: string, text: string, date: string) => void;
  /** Halftime – private: how close to the intention (1–5), what would help */
  setHalftime: (houseId: string, score: number, help?: string) => void;
  /** The day after a House (private): who you'd live with again, intention, rating, tip, idea */
  setAfter: (houseId: string, after: Omit<ArcAfter, "at">) => void;
  /** A Pro host leads the closing circle themselves (no card) */
  setClosingLed: (stayId: string, led: boolean) => void;
  /** 30 days after a House (private; a story only with consent) */
  setThirty: (houseId: string, thirty: Omit<ArcThirty, "at">) => void;
  /** Add photos or clips to a House's album (the crew's consent is part of each) */
  addMemories: (items: HouseMemory[]) => void;
  /** Take one out of the album: its uploader, or anyone of the crew in it ("Remove me") – no reason asked */
  removeMemory: (memory: HouseMemory) => void;
  /** "Leave a few words for the crew" (empty removes them) */
  setCrewWords: (stayId: string, text: string) => void;
  /** The memory group photo: set (or, null, remove) by one of the crew – the tagged people confirm it (CLAUDE.md "Andenken-Gruppenfoto") */
  setGroupPhoto: (stayId: string, src: string | null, tagged: string[]) => void;
  answerGroupPhoto: (stayId: string, yes: boolean) => void;
  /** Mutual "with you again" once revealed: both become Your people (Lived with, confirmed both ways). TODO(backend): a Function at the reveal. */
  revealChosen: (houseId: string, otherIds: string[], endedAt: string) => void;
  /** Light or dark on the account (Settings › Appearance; lib/theme.ts applies it on the device) */
  setAppearance: (appearance: ThemePref) => void;
  /**
   * Host locks a link: total split across `spots` → per person. Creates a pending payment for every crew member
   * and posts the lock card into the crew chat. Resolves after a mock delay.
   */
  lockAccommodation: (
    stayId: string,
    input: { link: string; total: number; spots: number; currency: Currency; payBy: string },
  ) => Promise<void>;
  /** Mock card payment of the current user's share. Card numbers starting with 0000 are declined. */
  payShare: (stayId: string, cardNumber: string) => Promise<"paid" | "declined">;
  /** After lib/payments charged it: the share is paid */
  markSharePaid: (stayId: string) => void;
  /** Host, once everyone paid: upload the booking confirmation → House status 'booked'. */
  confirmBooking: (stayId: string, file: File) => Promise<void>;
  /** Dev only: every payment of the stay back to pending, booking proof cleared. */
  resetPayments: (stayId: string) => void;
  /** Read the data again (mock: what this browser saved; later the backend) – the installed app coming back to the front (no pull-to-refresh). */
  reloadData: () => void;
  /** Host's "Taking requests" switch. Nothing else ever changes it. */
  setAcceptingRequests: (stayId: string, accepting: boolean) => void;
  /** Admin › Applications: "Yes" makes the applicant a founding host (and taking it back undoes it). */
  setFoundingHost: (userId: string, on: boolean) => void;
  /** Admin: a host's tier by hand (lib/admin/actions.ts, logged) */
  setHostTier: (userId: string, tier: HostTier) => void;
  /** Heart: adds the House to the current user's saved list, or removes it. */
  toggleSaved: (stayId: string) => void;
  /** "Yes, I lived with them": shown on both profiles once they have said the same. */
  confirmLivedWith: (otherUserId: string) => void;
  /** "Notify me": get an alert when this host opens a House, or stop it. */
  toggleHostAlert: (hostId: string) => void;
  /** Settings → Notifications: one channel of one group on/off. */
  setNotification: (group: NotificationGroup, channel: NotificationChannel, on: boolean) => void;
  unblockUser: (userId: string) => void;
  /** Their Houses and profile are hidden from you, their requests to your Houses auto-declined, direct threads gone. */
  blockUser: (userId: string) => void;
  /** Out of "Your people" – silently, nobody is told */
  removePerson: (userId: string) => void;
  /** "I'm in for …": false when IN_FOR_POLICY.maxActive are already running. */
  addInFor: (draft: InForDraft) => boolean;
  removeInFor: (id: string) => void;
  /** "Host from your place": saves a place the current user lives in – only with `allowedToHost` (their own statement). The new id, or null. */
  addPlace: (draft: Omit<Place, "id" | "ownerId" | "createdAt">) => string | null;
  /** The owner edits a place (Simpulo Places) – the place's fields and its listing's. */
  updatePlace: (id: string, patch: Partial<Place>, listing?: Partial<PlaceListing>) => void;
  /** Dev menu: your places in review go live. */
  approvePlaces: () => void;
  /** Owner view › Requests: the owner confirms or declines a crew's request for their place (mock). */
  answerPlaceRequest: (id: string, answer: "confirmed" | "declined") => void;
  /** Admin › Houses › Orte prüfen: the team's word on the crew-ready points, and the decision (live / needs changes). Admin only (the page checks). */
  reviewPlace: (id: string, overrides: Partial<Record<CrewCheck, boolean>>, status?: PlaceStatus) => void;
  /** Admin: a team-listed place's admin fields (managedBySimpulo, the owner's contact, the payout link sent). Admin only (the page checks). */
  adminUpdateListing: (id: string, patch: Partial<PlaceListing>) => void;
  /** Admin: block an owner – the account suspended, all their places paused (mock). */
  adminBlockOwner: (ownerId: string) => void;
  /** "Save" on a profile – or unsave. Private, nobody is told. */
  toggleSavedPerson: (userId: string) => void;
  /** "Save" on a Simpulo Place's page – private, like a saved House */
  toggleSavedPlace: (placeId: string) => void;
  /** "I'd join" on a place's page – opt-in, taken back with the same call */
  toggleWantToGo: (placeId: string) => void;
  /** A Suggested House (CLAUDE.md "Suggested Houses"): "Find my people for this" – its interested counter +1 (mock). */
  interestSuggested: (stayId: string) => void;
  /** "Add to shortlist" (CLAUDE.md "Find your own place"): a found link onto a House's shortlist (stayId null: the House being opened) */
  addFoundPlace: (place: Omit<FoundPlace, "id" | "addedBy" | "createdAt" | "votes" | "chosen">) => void;
  /** 👍 / 👎 on a shortlist entry – the same vote again takes it back */
  voteFoundPlace: (id: string, vote: 1 | -1) => void;
  /** The host: "Chosen place" (again: taken back) */
  chooseFoundPlace: (id: string) => void;
  /** "Don't invite me again": no more invites from this person (an open one from them is declined). */
  stopInvitesFrom: (userId: string) => void;
  /** "Not interested" on an invite (CLAUDE.md "Your people: vier Kreise"): the invite goes; from someone new the second time hides them for good. */
  declineInvite: (stayId: string) => void;
  /** Mock: queued in `reports` for review. */
  /**
   * Report a person, a House, a message or an album photo (CLAUDE.md "Melden und Moderation"). The record keeps only what the admin may see:
   * for a message the reported one ± 3 around it (never the whole chat). `extra` for a photo: its uploader, House and file. `block`: also
   * block the person.
   */
  report: (target: Report["target"], reason: ReportReason, options?: { text?: string; block?: boolean; extra?: Pick<Report, "subjectId" | "stayId" | "memorySrc"> }) => void;
  /** Admin › Posteingang › Sicherheit: Verwarnen · Aus dem House entfernen · Konto sperren · Unbegründet – both sides hear it (mock: in-app + email log) */
  decideReport: (reportId: string, outcome: ReportOutcome) => void;
  /** The public form (/report-content), with or without an account – the target resolved from the link (lib/contentReport.ts) */
  reportContent: (report: Omit<Report, "reporterId" | "source">) => void;
  /** Onboarding's state on the account (guest/host started or done, skipped steps, cards seen) */
  setOnboarding: (patch: NonNullable<UserSettings["onboarding"]>) => void;
  /** A new Terms version is waiting for this person – the notice, once per version */
  announceTerms: (version: string) => void;
  /** Quiet hours (Settings › Notifications): push waits until they end */
  setQuietHours: (quiet: QuietHours) => void;
  /** Settings › Notifications › Email and the unsubscribe link: lifecycle, news (with the time of the opt-in) */
  setEmailConsent: (patch: Partial<EmailConsent>) => void;
  /** A Pro host's programme (Manage › Programme): the whole day plan at once – only the host, only a House with a host fee */
  setProgram: (stayId: string, items: ProgramItem[]) => void;
  /** Admin › Houses › Sichtbarkeit: higher in Explore until then (null ends it) – the admin's action decides (limits in lib/admin/actions.ts) */
  boostHouse: (stayId: string, until: string | null) => void;
  /** Rounds (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): the host names a co-host from the crew (null takes it back) */
  setCoHost: (stayId: string, userId: string | null) => void;
  /** The start check: too few rooms a week before – start anyway, the host covers the gap (cancelling is closeStay) */
  decideStart: (stayId: string) => void;
  /** "Keep the House going?": pass the keys to someone of the crew (they're asked) or end it (extend is startNextRound by the host) */
  decideHandover: (stayId: string, decision: "pass" | "end", toId?: string) => void;
  /** The person asked says no – the host is asked again */
  declineHandover: (stayId: string) => void;
  /** The next round at the same place – by the host (extend) or the person the keys were passed to; the landlord agreed (the sheet asks) */
  startNextRound: (stayId: string, next: { endDate: string; rentPerMonth: number; keep: string[] }) => string;
  /** "Set as cover" (CLAUDE.md "Bildquellen für Houses"): an own photo from the album becomes the cover – the host, or the crew when the host lets them; the "Area photo" label goes */
  setCover: (stayId: string, src: string) => void;
  setCrewCanSetCover: (stayId: string, on: boolean) => void;
  /** Admin › Houses › Host helfen: Simpulo's tips for this House – the host's checklist in Manage */
  setHostHelp: (stayId: string, items: HostHelpItem[]) => void;
  /** The host ticks a tip off (or back) */
  toggleHostHelp: (stayId: string, item: HostHelpItem) => void;
  /** Host brings host (prepared): an accepted host was brought by this host – one level only, set once */
  setHostReferredBy: (userId: string, referrerId: string) => void;
  /** A signed-in friend opened a spots-for-friends link – they hear it too when the spots run out */
  noteInviteOpened: (token: string) => void;
  /** "Appeal" on a statement of reasons (/notices) – once, by the person it's about */
  appeal: (noticeId: string, text: string) => void;
  /** Admin: the appeal stands or is granted (granted undoes the account, House or photo) */
  decideAppeal: (noticeId: string, outcome: "upheld" | "reversed") => void;
  /** Mock: marks the account deleted and logs out (nothing else is removed). */
  deleteAccount: () => void;
  /** Dev: fires a computed reminder now – notification (email/push mock), plus a crew chat line if crew-related. */
  fireReminder: (reminder: Reminder) => void;
  /** Dev: as if the House's open 48 hours (payment, then booking) were over now */
  lapsePaymentWindow: (stayId: string) => void;
  /** The guest reminds the host of their open request – once, from MANUAL_REMINDERS.guestToHost.afterHours on */
  remindHost: (requestId: string) => void;
  /** The host reminds a guest to pay – once per payment */
  remindGuest: (paymentId: string) => void;
}

type StoreValue = StoreState & StoreActions;

/**
 * A House has its thread once somebody joined (see threadsAfterJoin) – seed the ones the mock data leaves out: every
 * House with a confirmed crew, host + crew as participants.
 */
function withCrewThreads(stays: Stay[], threads: Thread[], requests: JoinRequest[]): Thread[] {
  const missing = stays
    .map((stay) => ({ stay, crew: requests.filter((r) => r.stayId === stay.id && r.status === "accepted").map((r) => r.userId) }))
    .filter(({ stay, crew }) => stay.hostId && crew.length > 0 && !threads.some((t) => t.id === crewThreadId(stay.id)))
    .map<Thread>(({ stay, crew }) => ({
      id: crewThreadId(stay.id),
      type: "house",
      houseId: stay.id,
      participantIds: [stay.hostId, ...crew],
      messages: [],
    }));
  return [...threads, ...missing];
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Mock network latency for payment actions. */
export const MOCK_DELAY_MS = 600;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Simpulo's guest fee on a share – see src/lib/fees.ts. */
export const feeFor = guestFee;

/** A crew member's payment record for a share: the host programme on top for guests, never for the host. */
/** One crew member's payment: everyone pays the same share; guests add the service fee (and a host fee, if set) – the host doesn't. */
function paymentFor(stay: Stay, userId: string, share: number, attribution: Attribution): Omit<Payment, "id" | "status"> {
  const host = userId === stay.hostId;
  const split = paymentSplit(share, host ? 0 : (stay.hostFeePerPerson ?? 0), stay.currency, stayMonths(stay));
  return {
    stayId: stay.id,
    userId,
    share,
    ...(split.hostFee > 0 && { hostFee: split.hostFee }),
    fee: host ? 0 : split.fee,
    total: host ? split.share : split.total,
    ...attributionOf(attribution),
  };
}

/** Where a crew member came from: their accepted request's attribution (the host: their own signup's). */
function memberAttribution(users: User[], requests: JoinRequest[], stay: Stay, userId: string): Attribution {
  if (userId === stay.hostId) return attributionOf(users.find((u) => u.id === userId));
  return attributionOf(requests.findLast((r) => r.stayId === stay.id && r.userId === userId && r.status === "accepted"));
}

/** Default pay-by date when locking: five days from now (never after arrival). */
export function defaultPayBy(stay: Pick<Stay, "startDate">, now = new Date()): string {
  const inFiveDays = now.getTime() + 5 * DAY_MS;
  const arrival = stay.startDate ? new Date(`${stay.startDate}T00:00:00Z`).getTime() : Number.NaN;
  // Dates still TBD: no arrival to cap at.
  const due = Number.isNaN(arrival) ? inFiveDays : Math.min(inFiveDays, arrival);
  return new Date(due).toISOString().slice(0, 10);
}

/** The lock card data for a locked stay, from the stay itself. */
function lockFromStay(stay: Stay): LockDetails | undefined {
  if (stay.accommodationStatus !== "locked" || !stay.pricePerPerson) return undefined;
  const total = stay.totalPrice ?? stay.pricePerPerson * stay.spotsTotal;
  const link = stay.accommodationLink ?? "";
  return {
    link,
    title: link ? previewForUrl(link, stay.title).title : stay.title,
    total,
    perPerson: stay.pricePerPerson,
    spots: Math.max(1, Math.round(total / stay.pricePerPerson)),
    payBy: stay.payByDate ?? stay.startDate,
  };
}

/** Mock data locked before payments existed: give those stays lock dates and a total. */
function seedLockedStays(stays: Stay[]): Stay[] {
  return stays.map((stay) => {
    if (stay.accommodationStatus !== "locked" || !stay.pricePerPerson) return stay;
    const lockedAt = stay.lockedAt ?? new Date(new Date(stay.createdAt).getTime() + 2 * DAY_MS).toISOString();
    return {
      ...stay,
      lockedAt,
      totalPrice: stay.totalPrice ?? stay.pricePerPerson * stay.spotsTotal,
      payByDate: stay.payByDate ?? defaultPayBy(stay, new Date(lockedAt)),
    };
  });
}

/** A payment record per crew member of every locked stay; mockPaidUsers (and past Houses) are paid already. */
function seedPayments(stays: Stay[], requests: JoinRequest[], users: User[]): Payment[] {
  return stays.flatMap((stay) => {
    if (stay.accommodationStatus !== "locked" || !stay.pricePerPerson) return [];
    const share = stay.pricePerPerson;
    const crew = [stay.hostId, ...requests.filter((r) => r.stayId === stay.id && r.status === "accepted").map((r) => r.userId)];
    const paidAt = new Date(new Date(stay.lockedAt ?? stay.createdAt).getTime() + DAY_MS).toISOString();
    return crew.map<Payment>((userId) => {
      const paid = Boolean(stay.bookingConfirmedAt) || paidUsersOf(stay.id).includes(userId);
      return {
        id: `pay-${stay.id}-${userId}`,
        ...paymentFor(stay, userId, share, memberAttribution(users, requests, stay, userId)),
        status: paid ? "paid" : "pending",
        ...(paid && { paidAt }),
      };
    });
  });
}

/**
 * ⚠ MOCK (CLAUDE.md "Your houses: Coming up + This month"): a guest accepted for a House that starts more than 30 days from now has paid
 * the deposit already (the host's yes = the deposit, CLAUDE.md "Geldsystem"); the rest is due at the start check. Acceptances that overlap
 * stay unpaid ("Pick one"), Houses within 30 days keep their open "Pay". So "Coming up" shows a realistic handful, not every House.
 */
function mockDeposits(stays: Stay[], requests: JoinRequest[], seeded: Payment[]): Payment[] {
  const soon = new Date(Date.now() + 30 * DAY_MS).toISOString().slice(0, 10);
  const accepted = requests.filter((r) => r.status === "accepted");
  const stayOf = (id: string) => stays.find((s) => s.id === id);
  const overlapping = (a: Stay, b: Stay) => a.startDate <= b.endDate && b.startDate <= a.endDate;
  return accepted.flatMap((r): Payment[] => {
    const stay = stayOf(r.stayId);
    if (!stay || stay.isExample || stay.hostId === r.userId || !stay.startDate || stay.startDate <= soon || stay.status === "completed") return [];
    if (seeded.some((p) => p.stayId === stay.id && p.userId === r.userId)) return [];
    const mine = accepted.filter((o) => o.userId === r.userId && o.stayId !== stay.id).map((o) => stayOf(o.stayId)).filter((s): s is Stay => Boolean(s?.startDate) && s!.hostId !== r.userId);
    if (mine.some((o) => overlapping(o, stay))) return [];
    const share = stay.pricePerPerson ?? stay.budgetPerPerson?.min ?? 600;
    const fee = guestFee(share, stay.currency, stayMonths(stay));
    const total = share + fee;
    const deposit = Math.round(total * 0.2);
    const paidAt = r.createdAt;
    return [{
      id: `pay-${stay.id}-${r.userId}`,
      stayId: stay.id,
      userId: r.userId,
      share,
      fee,
      total,
      status: "paid",
      paidAt,
      checkout: { mode: "mock", total, fee, hostFee: 0, max: null, estimated: false, deposit, depositPaidAt: paidAt, intentId: `pi_mock_${stay.id}_${r.userId}`, method: { kind: "card", brand: "visa", last4: "4242" }, reusable: true, restOn: startCheckDate(stay), restStatus: "scheduled" },
    }];
  });
}

/**
 * ⚠ MOCK: about 40 notifications for the default mock user across every type and the last two months, so the bell,
 * the bell's dropdown has something to show. Built from Houses and chats that exist in
 * the dataset – a type without a fitting House is skipped. Anything older than two days is read.
 */
/** The mock inbox's "now": the start of today (UTC) when the data is built – so its newest entries are recent and none is ever in the future. */
const MOCK_NOW = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
const MOCK_DAYS = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 9, 10, 11, 12, 14, 15, 17, 18, 20, 21, 24, 26, 28, 31, 34, 37, 40, 43, 47, 51, 55, 60];

function mockInbox(stays: Stay[], requests: JoinRequest[], users: User[], threads: Thread[]): AppNotification[] {
  const me = defaultUserId ?? "";
  const published = stays.filter((s) => s.status === "published" || s.status === "booked");
  const hosted = published.filter((s) => s.hostId === me);
  const joined = published.filter((s) => s.hostId !== me && requests.some((r) => r.stayId === s.id && r.userId === me && r.status === "accepted"));
  const locked = joined.filter((s) => s.accommodationStatus === "locked" && s.pricePerPerson);
  const others = published.filter((s) => s.hostId !== me && !joined.includes(s));
  // Requests of Lukas's that didn't work out (declined or expired): the same words for both, leading to Your houses.
  const gone = requests.filter((r) => r.userId === me && (r.status === "declined" || r.status === "expired")).flatMap((r) => {
    const stay = published.find((s) => s.id === r.stayId);
    return stay ? [{ stay, key: r.status === "declined" ? ("declined" as const) : ("requestExpired" as const) }] : [];
  });
  const names = users.filter((u) => u.id !== me && u.photos.length > 0).map((u) => u.name.split(" ")[0]);
  const chats = threads.filter((t) => t.participantIds.includes(me));
  const pick = <T,>(list: T[], i: number): T | undefined => list[i % Math.max(1, list.length)];

  const builders: Array<(i: number) => Omit<AppNotification, "id" | "userId" | "eventId" | "createdAt"> | null> = [
    (i) => { const s = pick(hosted, i); return s ? { key: "newRequest", values: { name: pick(names, i * 3)!, title: s.title }, stayId: s.id } : null; },
    (i) => { const t = pick(chats, i); const s = t && stays.find((x) => x.id === t.houseId); return t && s ? { key: "newMessage", values: { name: pick(names, i * 5 + 1)!, title: s.title, preview: MOCK_PREVIEWS[i % MOCK_PREVIEWS.length] }, stayId: s.id, threadId: t.id } : null; },
    (i) => { const s = pick(joined, i); return s ? { key: "accepted", values: { title: s.title }, stayId: s.id } : null; },
    (i) => { const s = pick(locked, i); return s ? { key: "reminderPayDue", values: { title: s.title, price: s.pricePerPerson!, payBy: s.payByDate ?? s.startDate }, stayId: s.id } : null; },
    (i) => { const s = pick(others, i * 7); return s ? { key: "searchOpened", values: { place: s.city || s.region, title: s.title, hours: SEARCH_HEAD_START_HOURS }, stayId: s.id } : null; },
    (i) => { const s = pick(locked, i + 1); return s ? { key: "locked", values: { title: s.title, price: s.pricePerPerson!, payBy: s.payByDate ?? s.startDate }, stayId: s.id } : null; },
    (i) => { const g = i < gone.length ? gone[i] : undefined; return g ? { key: g.key, values: { title: g.stay.title }, stayId: g.stay.id, href: "/you?tab=past" } : null; },
    (i) => { const s = pick(hosted, i + 1); return s ? { key: "crewFull", values: { title: s.title }, stayId: s.id } : null; },
    (i) => ({ key: (["systemVerify", "systemPhoto", "systemWelcome"] as const)[i % 3], values: {}, href: (["/settings", "/profile?edit=1", "/help"] as const)[i % 3] }),
  ];

  return MOCK_DAYS.flatMap((days, i) => {
    const item = builders[i % builders.length](Math.floor(i / builders.length));
    if (!item) return [];
    // Spread over the day: newest first within a day, a few hours apart.
    const createdAt = new Date(MOCK_NOW - days * 86_400_000 - (i % 4) * 2.5 * 3_600_000).toISOString();
    const read = days >= 2 || i % 3 === 2;
    return [{ ...item, id: `n-mock-${i}`, userId: me, eventId: `n-mock-${i}`, createdAt, ...(read && { readAt: createdAt }), mock: true as const }];
  });
}

/**
 * ⚠ MOCK: what the crew features would have sent already – "Want to do it again?" two days after each House ended
 * (to every member) and the open invites from past crews. Read when older than two days, like mockInbox.
 */
function mockCrewInbox(stays: Stay[], requests: JoinRequest[], users: User[], crews: Crew[]): AppNotification[] {
  const seeded = (n: Omit<AppNotification, "eventId" | "mock" | "readAt">): AppNotification => {
    const read = MOCK_NOW - Date.parse(n.createdAt) > 2 * DAY_MS;
    return { ...n, eventId: n.id, mock: true, ...(read && { readAt: n.createdAt }) };
  };
  const again = crews.flatMap((crew) => {
    const stay = stays.find((s) => s.id === crew.houseId);
    const due = doItAgainDue(crew);
    if (!stay || Date.parse(due) > MOCK_NOW) return [];
    return crew.memberIds.map((userId) =>
      seeded({ id: `n-again-${stay.id}-${userId}`, userId, key: "doItAgain", values: { title: stay.title }, createdAt: due, stayId: stay.id, href: `/h/${stay.id}` }),
    );
  });
  const invites = requests.flatMap((r) => {
    const stay = stays.find((s) => s.id === r.stayId);
    if (r.status !== "invited" || !stay) return [];
    const name = users.find((u) => u.id === stay.hostId)?.name.split(" ")[0] ?? "";
    return [seeded({ id: `n-invite-${r.id}`, userId: r.userId, key: "crewInvite", values: { name, title: stay.title }, createdAt: r.createdAt, stayId: stay.id })];
  });
  return [...again, ...invites];
}

/**
 * ⚠ MOCK (CLAUDE.md "Eine Quelle pro House: Phase, Kosten, Unterkunft, Termine"): the default user's Houses in every phase of
 * lib/housePhase.ts – Founder House Lisbon "pay" (the place picked, €900 + €90 service open, overdue), Fitness House Canggu "place" (the crew
 * full, no place yet), the new "Slow Month Ubud" hosted by Lukas "crew" (2 of 4, no place), Ski Weekend Zillertal "movein" (booked, all
 * paid); "costs" stays with Houses like Creator House Uluwatu (a listing, no shares yet). Runs after the mock passes (they add listings).
 */
function withPhaseDemo(stays: Stay[], requests: JoinRequest[]): { stays: Stay[]; joinRequests: JoinRequest[] } {
  if (!USES_MOCK_DATA) return { stays, joinRequests: requests };
  const day = (offset: number) => new Date(MOCK_NOW + offset * DAY_MS).toISOString();
  const noPlace = { accommodationStatus: "open" as const, accommodationLink: undefined, listing: undefined, listingRef: undefined, linkPreview: undefined, placeChoice: undefined, placeId: undefined, simpuloPlaceId: undefined, placeSource: undefined, placeStatus: undefined, pricePerPerson: undefined, totalPrice: undefined, lockedAt: undefined, payByDate: undefined, bookingConfirmedAt: undefined, allPaidAt: undefined, paymentDueAt: undefined, sharesRequestedAt: undefined };
  const next = stays.map((s): Stay => {
    if (s.id === "s3") {
      const pick = s.accommodationVote?.options.find((o) => o.id === "p2");
      return { ...s, accommodationStatus: "locked", accommodationVote: undefined, accommodationLink: pick?.link ?? "https://www.booking.com/hotel/pt/example-carcavelos-villa.html", placeStatus: "chosen", pricePerPerson: 900, totalPrice: undefined, budgetPerPerson: undefined, lockedAt: day(-6), sharesRequestedAt: day(-4), sharePerPerson: 900, paymentDueAt: day(-1), demoOverdue: true };
    }
    if (s.id === "s1") return { ...s, ...noPlace, budgetPerPerson: s.budgetPerPerson ?? { min: 7_500_000, max: 9_500_000 }, status: "published" };
    if (s.id === "s49") return { ...s, status: "booked", bookingConfirmedAt: day(-10), placeStatus: "booked" };
    return s;
  });
  const base = stays.find((s) => s.id === "s13") ?? stays[0];
  const crewHouse: Stay = {
    ...base,
    ...noPlace,
    id: "s1u",
    shortName: "Slow Ubud",
    slug: "slow-month-ubud",
    title: "Slow Month Ubud",
    hostId: "u1",
    vibe: "remote-work",
    city: "Ubud",
    region: "Bali, Indonesia",
    location: { city: "Ubud", country: "Indonesia" },
    lat: -8.51,
    lng: 115.26,
    startDate: "2027-04-05",
    endDate: "2027-05-03",
    spotsTotal: 4,
    spotsFilled: 2,
    budgetPerPerson: { min: 650, max: 850 },
    currency: "EUR",
    accommodationVote: undefined,
    hostFeePerPerson: undefined,
    status: "published",
    acceptingRequests: true,
    isExample: undefined,
    kind: undefined,
    seriesId: undefined,
    seasonNumber: undefined,
    practical: { checkInTime: "15:00", checkOutTime: "11:00" },
    createdAt: day(-5),
  };
  const member: JoinRequest = { id: "r-s1u", stayId: "s1u", userId: "u12", message: "", status: "accepted", createdAt: day(-3), acceptedAt: day(-2) };
  // "requested" on the House page (CLAUDE.md "Hausseite je Nutzerstatus"): Lukas has asked to join Teak House Chiang Mai.
  const teak = next.find((s) => s.title === "Teak House Chiang Mai" && s.hostId !== "u1");
  const asked: JoinRequest[] = teak && !requests.some((r) => r.stayId === teak.id && r.userId === "u1") ? [{ id: "r-teak-u1", stayId: teak.id, userId: "u1", message: "", status: "pending", createdAt: day(-1) }] : [];
  return { stays: [...next, crewHouse], joinRequests: [...requests, member, ...asked] };
}

/** A completed House's housemate pairs, both ways: for each member, one entry per other member. */
/** The mock's housemates: most pairs have both confirmed; in every fourth one only one side has, and the other still can. */
function withMockConfirmations(entries: LivedWith[]): LivedWith[] {
  const hash = (text: string) => [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
  return entries.map((entry) => {
    const [first, second] = [entry.userId, entry.otherUserId].toSorted();
    const onlyOne = hash(`${first}|${second}`) % 4 === 0;
    return !onlyOne || entry.userId === second ? { ...entry, confirmedAt: entry.endedAt } : entry;
  });
}

function livedWithOf(crew: Crew): LivedWith[] {
  return crew.memberIds.flatMap((userId) =>
    crew.memberIds.filter((other) => other !== userId).map((otherUserId) => ({ userId, otherUserId, houseId: crew.houseId, endedAt: crew.endedAt })),
  );
}

/** The Crew record of a House that just completed: the host plus everyone accepted right now. */
function crewRecord(stay: Stay, requests: JoinRequest[], endedAt: string): Crew {
  return {
    houseId: stay.id,
    memberIds: [stay.hostId, ...requests.filter((r) => r.stayId === stay.id && r.status === "accepted").map((r) => r.userId)],
    endedAt,
  };
}

const MOCK_PREVIEWS = ["Who's bringing the speaker?", "Landing at 14:20, anyone around?", "Booked my flight 🎉", "Can we push dinner to 8?", "Found a great coworking spot nearby"];

/** The store's starting state for the data source's data (in dev: the Dev menu's data state). */
function buildInitialState({ stays: unplaced, users, joinRequests: rawRequests, threads }: AppData, phase: PlatformPhase = "live"): StoreState {
  // "Host from your place": the saved places, and the Houses opened in them carry their placeId.
  const { stays: placedStays, places } = withPlaces(unplaced);
  const demo = withPhaseDemo(placedStays, rawRequests);
  const rawStays = demo.stays;
  const joinRequests = withAttribution(demo.joinRequests, rawStays);
  const stays = seedLockedStays(rawStays);
  const seeded = seedPayments(stays, joinRequests, users);
  // A payment only where the costs are set (lib/housePhase.ts: place picked AND costs fixed) – never a deposit on a budget.
  const payments = [...seeded, ...(USES_MOCK_DATA ? mockDeposits(stays, joinRequests, seeded) : [])].filter((p) => {
    const stay = stays.find((s) => s.id === p.stayId);
    return !stay || (placePickedOf(stay) && costsSetOf(stay));
  });
  // The payment cards in every House chat (mock only – CLAUDE.md "Payment-Karte als Status-Karte").
  const chat = withChatHistory(USES_MOCK_DATA ? withMoneyCards(withCrewThreads(stays, threads, joinRequests), stays) : withCrewThreads(stays, threads, joinRequests), { stays, users, joinRequests });
  const crews = stays.filter((s) => s.status === "completed").map((s) => crewRecord(s, joinRequests, s.endDate));
  return {
    users,
    // Houses waiting to be claimed have no host and no crew thread until someone claims them.
    // The Suggested Houses (CLAUDE.md "Suggested Houses") after the real ones – proposals without people, in Test and Launch.
    stays: withLaunchVisibility([...stays, ...getClaimableHouses(), ...SUGGESTED_HOUSES.map((h) => ({ ...h }))]),
    joinRequests,
    // Owner chats (CLAUDE.md "Owner view – Messages"): one per place request, owner ↔ crew – mock only.
    threads: withChatMeta([...chat.threads, ...(USES_MOCK_DATA ? mockOwnerThreads(places, MOCK_PLACE_REQUESTS) : [])]),
    currentUserId: null,
    sessionRestored: false,
    lastReadAt: chat.lastReadAt,
    payments,
    typing: {},
    reports: [],
    notices: [],
    events: growthEventsFor({ stays, joinRequests, payments }),
    alerts: [],
    applications: [],
    savedSearches: [...getSavedSearches(phase)],
    crews,
    livedWith: withMockConfirmations(crews.flatMap(livedWithOf)),
    houseInvites: [],
    supportCases: [],
    inFor: mockInFor(stays, users),
    places,
    placeRequests: USES_MOCK_DATA ? MOCK_PLACE_REQUESTS.map((r) => ({ ...r, crewIds: [...r.crewIds] })) : [],
    foundPlaces: USES_MOCK_DATA ? mockFoundPlaces() : [],
    memories: [],
    notifications: [...mockInbox(stays, joinRequests, users, chat.threads), ...mockCrewInbox(stays, joinRequests, users, crews)],
  };
}

/**
 * "Daten: Launch" (Dev menu, CLAUDE.md "Daten: Test / Launch"): the release day from a newly registered person's view – no Houses, no
 * invented people (no other users, no chats, requests, payments, network, plans, places, inbox); only the signed-in person, without
 * anything of their own (no friends, no saved people or Houses, no host roles), their agreements kept (signing up agreed to them).
 */
function buildLaunchState(base: StoreState): StoreState {
  const me = base.users.find((u) => u.id === defaultUserId) ?? base.users[0];
  const fresh: User | undefined = me && {
    ...me,
    friendIds: [],
    foundingHost: false,
    foundingHostNo: undefined,
    hostTier: undefined,
    hostReferredBy: undefined,
    knownFor: undefined,
    knownForFrom: undefined,
    settings: me.settings?.consents ? { consents: me.settings.consents } as User["settings"] : undefined,
  };
  return {
    ...base,
    users: fresh ? [fresh] : [],
    // Launch: only the Suggested Houses (CLAUDE.md "Suggested Houses").
    stays: base.stays.filter((st) => st.kind === "suggested"),
    joinRequests: [],
    threads: [],
    lastReadAt: {},
    payments: [],
    events: [],
    savedSearches: [],
    crews: [],
    livedWith: [],
    inFor: [],
    places: [],
    placeRequests: [],
    foundPlaces: [],
    memories: [],
    notifications: [],
  };
}

/** Whether the Dev menu's "Daten" is on Launch (dev only; Test everywhere else). */
const launchData = () => USES_MOCK_DATA && readDevSetting("dataMode") === "launch";

/** Server render and hydration always start from the full data; another preset is swapped in right after. */
const initialState: StoreState = buildInitialState(getData("live"));
/** The Houses the server renders with (the live data, logged out) – for parts that hydrate late inside a Suspense boundary, while the store
 *  may already hold this browser's data: their first render reads this, then the store (CLAUDE.md "Hydration"). */
export const SERVER_STAYS = initialState.stays;

/** The growth bits kept in this browser across reloads (mock – no backend). Seeded events are left out. */
interface PersistedGrowth {
  events: GrowthEvent[];
  alerts: DemandAlert[];
  applications: HostApplication[];
  /** Prepared Houses created here, and every claimed one – so claim links and claimed drafts survive a reload */
  claimStays: Stay[];
  /** Attribution attached to users at signup in this browser */
  userAttribution: Record<string, Attribution>;
  /** Invite links made here – so a copied link still opens after a reload or in a new tab */
  houseInvites: HouseInvite[];
  /** Searches saved here, and seeded ones that were told about a House */
  savedSearches: SavedSearch[];
}

const GROWTH_KEY = "simpulo:growth";
/**
 * The whole mock state, per data state, so a reload keeps requests, payments, messages (the login has its own key).
 * Versioned (CLAUDE.md "Gespeicherte Browserdaten absichern"): it's saved as { storeVersion, state }; MOCK_VERSION is the store version and
 * goes up with every change to the data model. On load a different version, missing required fields or anything unreadable drops the saved
 * state (logged, key removed) and the shipped mock data is used – never a crash. Dev menu › "Reset mock data" clears it (resetMockData).
 */
const MOCK_VERSION = 91;
const MOCK_PREFIX = "simpulo:mock:";
const mockKey = (phase: PlatformPhase) => `${MOCK_PREFIX}v${MOCK_VERSION}:${phase}`;
/** Any phase's state of any version (not the other mock stores under simpulo:mock:, e.g. admin). */
const MOCK_STATE_KEY = /^simpulo:mock:v\d+:/;
/** Saved before the phases, under the data state's old name (launch → beta, full → live): moved over once. */
const LEGACY_MOCK_NAME: Partial<Record<PlatformPhase, string>> = { beta: "launch", live: "full" };

type SavedEnvelope<T> = { storeVersion: number; state: T };

/** What every saved state must hold: each part that is a list in the shipped state is a list (users, stays, requests, payments, chats …). */
function hasRequiredFields(saved: unknown): saved is StoreState {
  if (!saved || typeof saved !== "object") return false;
  const record = saved as Record<string, unknown>;
  for (const [key, value] of Object.entries(initialState)) {
    if (Array.isArray(value) && !Array.isArray(record[key])) return false;
  }
  return true;
}

/** Drops a saved store that can't be used: logged in development, its key removed. */
function discardSaved(key: string, reason: string, error?: unknown) {
  if (process.env.NODE_ENV !== "production") console.warn(`[store] saved data dropped (${reason}) – using the default test data`, error ?? "");
  try {
    localStorage.removeItem(key);
  } catch {
    // storage unavailable – nothing to remove
  }
}

/** Removes saved mock states of older versions once (they are never read again – this frees the space). */
function clearOldMockVersions() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (MOCK_STATE_KEY.test(key) && !key.startsWith(`${MOCK_PREFIX}v${MOCK_VERSION}:`)) localStorage.removeItem(key);
    }
  } catch {
    // storage unavailable
  }
}

function readPersistedMock(phase: PlatformPhase): StoreState | null {
  const key = mockKey(phase);
  try {
    clearOldMockVersions();
    const legacyName = LEGACY_MOCK_NAME[phase];
    const legacyKey = legacyName && `${MOCK_PREFIX}v${MOCK_VERSION}:${legacyName}`;
    if (legacyKey && localStorage.getItem(legacyKey) !== null) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, localStorage.getItem(legacyKey)!);
      localStorage.removeItem(legacyKey);
    }
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as Partial<SavedEnvelope<unknown>> | null;
    if (!envelope || envelope.storeVersion !== MOCK_VERSION) {
      discardSaved(key, `version ${envelope?.storeVersion ?? "none"}, expected ${MOCK_VERSION}`);
      return null;
    }
    const saved = envelope.state;
    if (!hasRequiredFields(saved)) {
      discardSaved(key, "required fields missing");
      return null;
    }
    // A state saved before the audience guard may hold a request to an audience House the profile doesn't fit (a man in a women-only
    // House): it's dropped, like the request could never have been sent.
    const stayOf = (id: string) => saved.stays.find((s) => s.id === id);
    const userOf = (id: string) => saved.users.find((u) => u.id === id);
    return { ...saved, joinRequests: saved.joinRequests.filter((r) => { const stay = stayOf(r.stayId); return !stay || audienceFit(stay, userOf(r.userId)) !== "blocked"; }) };
  } catch (error) {
    discardSaved(key, "unreadable", error);
    return null;
  }
}

/** Dev menu: back to the mock data as shipped – every saved mock state, the payments mock, the growth data; then a reload. */
export function resetMockData() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(MOCK_PREFIX) || key === GROWTH_KEY || key === "simpulo:payments") localStorage.removeItem(key);
    }
  } catch {
    // nothing to clear
  }
  window.location.reload();
}

function persistedGrowth(state: StoreState): PersistedGrowth {
  return {
    events: state.events.filter((e) => !e.seed),
    alerts: state.alerts,
    applications: state.applications,
    claimStays: state.stays.filter((s) => s.claim && (s.claim.claimedAt || !getClaimableHouses().some((m) => m.id === s.id))),
    userAttribution: Object.fromEntries(
      state.users.filter((u) => attributionOf(u).utmSource || u.refUserId).map((u) => [u.id, attributionOf(u)]),
    ),
    houseInvites: state.houseInvites,
    savedSearches: state.savedSearches.filter((s) => !s.id.startsWith("mock-") || s.notifiedAt !== null),
  };
}

function readPersistedGrowth(): PersistedGrowth | null {
  try {
    const raw = localStorage.getItem(GROWTH_KEY);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as Partial<SavedEnvelope<Partial<PersistedGrowth>>> | null;
    if (!envelope || envelope.storeVersion !== MOCK_VERSION || !envelope.state || typeof envelope.state !== "object") {
      discardSaved(GROWTH_KEY, `growth version ${envelope?.storeVersion ?? "none"}, expected ${MOCK_VERSION}`);
      return null;
    }
    const saved = envelope.state;
    return {
      events: Array.isArray(saved.events) ? saved.events : [],
      alerts: Array.isArray(saved.alerts) ? saved.alerts : [],
      applications: Array.isArray(saved.applications) ? saved.applications : [],
      claimStays: Array.isArray(saved.claimStays) ? saved.claimStays : [],
      userAttribution: saved.userAttribution && typeof saved.userAttribution === "object" ? saved.userAttribution : {},
      houseInvites: Array.isArray(saved.houseInvites) ? saved.houseInvites : [],
      savedSearches: Array.isArray(saved.savedSearches) ? saved.savedSearches : [],
    };
  } catch (error) {
    discardSaved(GROWTH_KEY, "growth unreadable", error);
    return null;
  }
}

function event(id: string, name: GrowthEventName, at: string, props: Omit<GrowthEvent, "id" | "name" | "at">): GrowthEvent {
  return { id: `ev-${id}`, name, at, ...props };
}

/** text / image / link / system – stored, or derived for older messages. */
export function messageType(message: Message): MessageType {
  if (message.type) return message.type;
  if (message.senderId === "system") return "system";
  if (message.attachments?.some((a) => a.kind === "image")) return "image";
  return findUrls(message.text).length > 0 ? "link" : "text";
}

const firstNameOf = (state: Pick<StoreState, "users">, userId: string, fallback = "Someone") =>
  state.users.find((u) => u.id === userId)?.name.split(" ")[0] ?? fallback;

/** The user's own signup attribution; without one, `fallback` (the first touch the action was sent with). */
function attributionFor(state: Pick<StoreState, "users">, userId: string, fallback: Attribution | undefined): Attribution {
  const own = attributionOf(state.users.find((u) => u.id === userId));
  return Object.keys(own).length > 0 ? own : attributionOf(fallback);
}

/** Everyone with an alert on this host hears about their new House. */
function notifyHostAlerts(state: StoreState, hostId: string, stay: Pick<Stay, "id" | "title">): AppNotification[] {
  return notifyInApp(
    state,
    state.users.filter((u) => u.hostAlerts?.includes(hostId)).map((u) => u.id),
    "hostOpened",
    { name: firstNameOf(state, hostId), title: stay.title },
    stay.id,
    stay.id,
  );
}

/** A line from Simpulo in each person's own updates chat (Messages), made on the first one. */
function withUpdateLines(threads: Thread[], to: readonly string[], key: SystemEventKey, values: Record<string, string | number>, id: string, createdAt: string): Thread[] {
  const missing = to.filter((userId) => !threads.some((t) => t.id === updatesThreadId(userId)));
  const all = [...threads, ...missing.map((userId): Thread => ({ id: updatesThreadId(userId), type: "updates", participantIds: [userId], messages: [] }))];
  return all.map((thread) => {
    if (thread.type !== "updates" || !to.includes(thread.participantIds[0])) return thread;
    return { ...thread, messages: [...thread.messages, systemLine({ id: `${id}-${thread.participantIds[0]}`, createdAt }, thread.id, key, values)] };
  });
}

/**
 * Publishing a House: every open search it answers is told first (bell + Messages), with a token of its own, and for the first 48h only they
 * see it. Each search is told once (notifiedAt). People without an account get their email from the backend later; here they're only marked.
 */
function announceToSearches(state: StoreState, stay: Stay): Pick<StoreState, "notifications" | "threads" | "houseInvites" | "savedSearches"> & { stay: Stay } {
  const matches = openSearchesFor(state.savedSearches, stay).filter((s) => s.userId !== stay.hostId);
  const { notifications, threads, houseInvites, savedSearches } = state;
  if (matches.length === 0) return { notifications, threads, houseInvites, savedSearches, stay };
  const people = [...new Set(matches.flatMap((s) => (s.userId && state.users.some((u) => u.id === s.userId) ? [s.userId] : [])))];
  const place = stay.location.city || stay.city || stay.location.country;
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + SEARCH_HEAD_START_HOURS * 3_600_000).toISOString();
  const tokens = people.map((userId): HouseInvite => ({ token: inviteToken(), houseId: stay.id, invitedUserId: userId, priority: true, createdAt, expiresAt, status: "pending" }));
  const values = { place, title: stay.title, hours: SEARCH_HEAD_START_HOURS };
  return {
    stay: { ...stay, priorityUntil: expiresAt },
    savedSearches: savedSearches.map((s) => (matches.includes(s) ? { ...s, notifiedAt: createdAt } : s)),
    houseInvites: [...houseInvites, ...tokens],
    threads: withUpdateLines(threads, people, "searchHouseOpened", values, `${stay.id}-search`, createdAt),
    // Each person's own link (their token), so one record each.
    notifications: [
      ...notifications,
      ...tokens.flatMap((token) =>
        inAppRecords([token.invitedUserId!], { key: "searchOpened", values, eventId: `${stay.id}-search`, stayId: stay.id, href: houseInviteUrl("", stay, token) }, createdAt),
      ),
    ],
  };
}

/** Host plus accepted members. */
/** The place is locked: its price replaces the budget, and everyone in the crew owes a share. Nothing goes into the thread. */
function withLock(state: StoreState, stay: Stay, lock: LockDetails, patch: Pick<Stay, "currency" | "totalPrice" | "payByDate" | "lockedAt">, messageId: string): StoreState {
  const payments: Payment[] = crewIds(state, stay).map((userId) => ({
    id: `pay-${stay.id}-${userId}-${messageId}`,
    ...paymentFor(stay, userId, lock.perPerson, memberAttribution(state.users, state.joinRequests, stay, userId)),
    status: "pending",
  }));
  return {
    ...state,
    stays: state.stays.map((s) =>
      s.id === stay.id
        ? // A locked place has a real price – the rough budget is history. The currency may change with it.
          { ...s, ...patch, accommodationStatus: "locked", accommodationLink: lock.link, pricePerPerson: lock.perPerson, budgetPerPerson: undefined }
        : s,
    ),
    // A new lock replaces any earlier, refunded round of payments.
    payments: [...state.payments.filter((p) => p.stayId !== stay.id || p.status === "refunded"), ...payments],
  };
}

/** The rooms to pick from on arrival: one per spot (CLAUDE.md "Zimmer-Logik vereinfacht" – no room-price vote, the same price for all). */
export function roomCountOf(stay: Pick<Stay, "spotsTotal">): number {
  return stay.spotsTotal;
}

function crewIds(state: Pick<StoreState, "joinRequests">, stay: Stay): string[] {
  return [stay.hostId, ...state.joinRequests.filter((r) => r.stayId === stay.id && r.status === "accepted").map((r) => r.userId)];
}

/**
 * The reducer's way into Messages › Updates: the in-app channel's records (lib/notify/channels/inapp). Push and email for them go out
 * through notify() once they're in the store (NotifyBridge) – the reducer itself stays pure.
 */
function notifyInApp(
  state: StoreState,
  to: string[],
  key: NotifyEventKey,
  values: Record<string, string | number>,
  id: string,
  /** The House it's about – where the notification links to */
  stayId?: string,
  /** A chat it's about (new messages) */
  threadId?: string,
  extra?: Pick<AppNotification, "href">,
): AppNotification[] {
  const added = inAppRecords(to, { key, values, eventId: id, stayId, threadId, href: extra?.href });
  return added.length === 0 ? state.notifications : [...state.notifications, ...added];
}

/** A system line in a House thread: no stored text, rendered from the event's translation (centred, muted). */
function systemLine(base: Pick<Message, "id" | "createdAt">, threadId: string, key: SystemEventKey, values: Record<string, string | number>): Message {
  return { ...base, threadId, senderId: "system", text: "", event: { key, values } };
}

/** Lines at the end of a House's thread – nothing when the House has no thread yet (nobody joined). */
function postToHouse(threads: Thread[], stayId: string, lines: Message[]): Thread[] {
  return updateThread(threads, crewThreadId(stayId), (t) => ({ ...t, messages: [...t.messages, ...lines] }));
}

/**
 * The House thread after `userId` joined: created with the first confirmed join (host + crew, opening with the host's
 * accommodation ideas), the newcomer added, a "joined" line – and "Crew complete" when that took the last spot.
 */
function threadsAfterJoin(state: StoreState, stay: Stay, userId: string, base: Pick<Message, "id" | "createdAt">, complete: boolean): Thread[] {
  const id = crewThreadId(stay.id);
  const lines = [
    systemLine(base, id, "joined", { name: firstNameOf(state, userId) }),
    ...(complete ? [systemLine({ id: `${base.id}-complete`, createdAt: base.createdAt }, id, "crewComplete", {})] : []),
  ];
  if (state.threads.some((t) => t.id === id)) {
    return updateThread(state.threads, id, (t) => ({
      ...t,
      participantIds: t.participantIds.includes(userId) ? t.participantIds : [...t.participantIds, userId],
      messages: [...t.messages, ...lines],
    }));
  }
  const ideas = (stay.accommodationIdeas ?? []).map<Message>((link, i) => ({ id: `${id}-idea-${i}`, threadId: id, senderId: stay.hostId, text: link, createdAt: stay.createdAt }));
  const thread: Thread = { id, type: "house", houseId: stay.id, participantIds: [...new Set([...crewIds(state, stay), userId])], messages: [...ideas, ...lines] };
  return [thread, ...state.threads];
}

/** Dev-only mock replies after you send a message. */
const CANNED_REPLIES = ["Haha nice 😄", "Agreed!", "Sounds good to me 👍", "Love it", "On it", "Wait, really?", "Perfect, thanks!", "🙌"];

export { OPEN_AS_PARAM };

/** Where the mock user lives for this tab: sessionStorage once the tab was opened "as" someone, else localStorage. */
function userStorage(): Storage {
  return sessionStorage.getItem(TAB_USER_KEY) !== null ? sessionStorage : localStorage;
}

/**
 * Keeps each chat's lastMessageAt (its newest message) and lastReadAt per member (whoever writes has read what came before) in step with its
 * messages – after every store action, for the threads that changed (types: Thread in lib/mock.ts). Unread = lastMessageAt > lastReadAt[me]
 * (isThreadUnread). TODO(firestore): the same as a Function on each new message.
 */
export function withChatMeta(threads: Thread[]): Thread[] {
  let changed = false;
  const next = threads.map((thread) => {
    const last = thread.messages.at(-1);
    if (!last || (thread.lastMessageAt !== undefined && thread.lastMessageAt >= last.createdAt)) return thread;
    changed = true;
    const lastReadAt = { ...thread.lastReadAt };
    for (const message of thread.messages) {
      if (message.senderId === "system") continue;
      if (!lastReadAt[message.senderId] || lastReadAt[message.senderId] < message.createdAt) lastReadAt[message.senderId] = message.createdAt;
    }
    return { ...thread, lastMessageAt: last.createdAt, lastReadAt };
  });
  return changed ? next : threads;
}

/** A chat's newest message time (the stored field, else its last message). */
export const lastMessageAtOf = (thread: Thread): string | undefined => {
  const last = thread.messages.at(-1)?.createdAt;
  return thread.lastMessageAt && (!last || thread.lastMessageAt > last) ? thread.lastMessageAt : last;
};

function updateThread(threads: Thread[], threadId: string, update: (t: Thread) => Thread): Thread[] {
  return threads.map((t) => (t.id === threadId ? update(t) : t));
}

/**
 * Takes an accepted member out of a crew: request removed (they could ask again later), spot freed, out of the
 * crew chat. "Taking requests" stays as the host set it.
 */
/**
 * `ended`: the host removed them or their time to pay ran out – then the request stays (status "declined" with the reason, Me shows its note)
 * and the guest gets one line in the direct chat with the host (Messages). Leaving on your own deletes the request as before.
 */
function withoutMember(state: StoreState, stay: Stay, userId: string, systemMessage: Message, ended?: "removed" | "paymentLapsed" | "moderation"): StoreState {
  const request = state.joinRequests.find((r) => r.stayId === stay.id && r.userId === userId && r.status === "accepted");
  if (!request) return state;
  const hostName = state.users.find((u) => u.id === stay.hostId)?.name.split(" ")[0] ?? "";
  const note: Message | null = ended
    ? systemLine({ id: `${systemMessage.id}-you`, createdAt: systemMessage.createdAt }, "", ended === "removed" ? "youWereRemoved" : ended === "moderation" ? "youWereRemovedModeration" : "yourPaymentLapsed", { host: hostName, title: stay.title })
    : null;
  const direct = state.threads.find((t) => t.type === "direct" && t.houseId === stay.id && t.participantIds.includes(userId) && t.participantIds.includes(stay.hostId));
  const directId = direct?.id ?? `direct-${stay.id}-${userId}`;
  const threadsWithNote = !note
    ? state.threads
    : direct
      ? updateThread(state.threads, directId, (t) => ({ ...t, messages: [...t.messages, { ...note, threadId: directId }] }))
      : [...state.threads, { id: directId, type: "direct" as const, houseId: stay.id, participantIds: [stay.hostId, userId], messages: [{ ...note, threadId: directId }] }];
  // A paid share goes back – the thread says so (how much stays on the House page).
  const refunded = state.payments.some((p) => p.stayId === stay.id && p.userId === userId && p.status === "paid");
  const refund = refunded ? [systemLine({ id: `${systemMessage.id}-refund`, createdAt: systemMessage.createdAt }, systemMessage.threadId, "refund", { count: 1 })] : [];
  return {
    ...state,
    joinRequests: ended ? state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "declined" as const, endedReason: ended, endedAt: systemMessage.createdAt } : r)) : state.joinRequests.filter((r) => r.id !== request.id),
    // A paid share goes back (mock refund); an open one is simply dropped.
    payments: state.payments
      .filter((p) => !(p.stayId === stay.id && p.userId === userId && p.status === "pending"))
      .map((p) => (p.stayId === stay.id && p.userId === userId && p.status === "paid" ? { ...p, status: "refunded" } : p)),
    stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled: Math.max(1, s.spotsFilled - 1) } : s)),
    threads: updateThread(threadsWithNote, crewThreadId(stay.id), (t) => ({
      ...t,
      participantIds: t.participantIds.filter((id) => id !== userId),
      messages: [...t.messages, systemMessage, ...refund],
    })),
  };
}

/**
 * The money's clock, after everything that can move it: the crew complete and the place chosen opens the 48 hours to pay; when they
 * are over an unpaid member's spot opens up again and host and crew hear it. Everyone paid: the money is released to the host, who
 * confirms the booking within 48 hours, or it all goes back. No card is held before that: nothing happens to anyone's card until
 * they pay. The host's own share has no spot to free, so it never lapses.
 */
const HOUR_MS = 3_600_000;
const SETTLE_EVERY_MS = 60_000;
/** A reported message keeps this many messages before and after it as context (CLAUDE.md "Melden und Moderation"). */
const REPORT_CONTEXT = 3;

function settlePayments(state: StoreState, at: string, announce: boolean): StoreState {
  let next = state;
  for (const stay of state.stays) {
    // Shares are requested once the host booked the place (locked with a price) or asked for them ("Request shares", sharesRequestedAt) –
    // only then is anything owed (CLAUDE.md "Beitreten und Bezahlen getrennt").
    const requested = (stay.accommodationStatus === "locked" && stay.pricePerPerson) || stay.sharesRequestedAt;
    if (!requested || (stay.status !== "published" && stay.status !== "booked")) continue;
    const payments = next.payments.filter((p) => p.stayId === stay.id && p.status !== "refunded");
    const open = payments.filter((p) => p.status === "pending");
    const patch = (fields: Partial<Stay>) => {
      next = { ...next, stays: next.stays.map((s) => (s.id === stay.id ? { ...s, ...fields } : s)) };
    };

    if (open.length > 0 && !stay.paymentDueAt) {
      const due = new Date(Date.parse(at) + PAYMENT_WINDOW_HOURS * HOUR_MS).toISOString();
      patch({ paymentDueAt: due });
      if (announce) next = { ...next, notifications: notifyInApp(next, open.map((p) => p.userId), "paymentDue", { title: stay.title }, `${stay.id}-due-${at}`, stay.id) };
    } else if (stay.paymentDueAt && open.length === 0) {
      patch({ paymentDueAt: undefined });
    } else if (stay.paymentDueAt && stay.paymentDueAt <= at && !stay.demoOverdue) {
      const lapsed = open.filter((p) => p.userId !== stay.hostId);
      if (lapsed.length > 0) {
        for (const payment of lapsed) {
          const name = firstNameOf(next, payment.userId);
          const id = `${stay.id}-lapsed-${payment.userId}-${at}`;
          // The crew and host hear it – not the person whose spot it was (they get their own notice, the deadline's lapse step).
          const others = crewIds(next, stay).filter((id) => id !== payment.userId);
          const current = next.stays.find((s) => s.id === stay.id) ?? stay;
          next = withoutMember(next, current, payment.userId, systemLine({ id, createdAt: at }, crewThreadId(stay.id), "paymentLapsed", { name }), "paymentLapsed");
          next = { ...next, payments: next.payments.filter((p) => !(p.stayId === stay.id && p.userId === payment.userId && p.status === "pending")), notifications: notifyInApp(next, others, "paymentLapsed", { title: stay.title, name }, id, stay.id) };
        }
        patch({ paymentDueAt: undefined });
      }
    }

    const settled = next.stays.find((s) => s.id === stay.id) ?? stay;
    const everyonePaid = payments.length > 0 && open.length === 0 && settled.spotsFilled >= settled.spotsTotal;
    if (settled.bookingConfirmedAt || !everyonePaid) {
      if (settled.allPaidAt && !settled.bookingConfirmedAt) patch({ allPaidAt: undefined });
      continue;
    }
    if (!settled.allPaidAt) {
      patch({ allPaidAt: at });
    } else if (Date.parse(settled.allPaidAt) + BOOKING_WINDOW_HOURS * HOUR_MS <= Date.parse(at)) {
      // No booking confirmed in time: everything goes back, and the crew decides on the place again.
      const lines = [systemLine({ id: `${stay.id}-refund-${at}`, createdAt: at }, crewThreadId(stay.id), "refund", { count: payments.length })];
      next = {
        ...next,
        stays: next.stays.map((s) => (s.id === stay.id ? { ...s, accommodationStatus: "open", accommodationLink: undefined, pricePerPerson: undefined, totalPrice: undefined, payByDate: undefined, lockedAt: undefined, allPaidAt: undefined, paymentDueAt: undefined } : s)),
        payments: next.payments.map((p) => (p.stayId === stay.id && p.status === "paid" ? { ...p, status: "refunded" as const } : p)),
        threads: postToHouse(next.threads, stay.id, lines),
        notifications: notifyInApp(next, crewIds(next, stay), "bookingRefunded", { title: stay.title }, `${stay.id}-refund-${at}`, stay.id),
      };
    }
  }
  return next;
}

/** Invites from Open a House past their 48 hours: the held spot opens to anyone; the invite goes away (they can still ask to join). */
function expireInvites(state: StoreState, at: string): StoreState {
  const due = state.joinRequests.filter((r) => r.status === "invited" && r.reservedUntil && r.reservedUntil <= at);
  if (due.length === 0) return state;
  const freed = new Map<string, number>();
  for (const r of due) freed.set(r.stayId, (freed.get(r.stayId) ?? 0) + 1);
  return {
    ...state,
    joinRequests: state.joinRequests.filter((r) => !due.includes(r)),
    stays: state.stays.map((s) => (freed.has(s.id) ? { ...s, spotsInvited: Math.max(0, (s.spotsInvited ?? 0) - freed.get(s.id)!) || undefined } : s)),
  };
}


/**
 * The deadlines' steps (lib/deadlines.ts) on the records: each marked once (JoinRequest.deadlines / Payment.deadlines), a request at its last
 * step runs out ("expired" – the guest hears it like a no, with similar Houses in Your houses › Past), a lapsed payment is freed by
 * settlePayments right after (same `at`). The notices are bundled: one per person, kind and day ({count}) – a second one that day updates
 * the first instead of sending another (CLAUDE.md "Fristen": money and deadlines are outside "one Simpulo card a day", but never a pile).
 */
function applyDeadlineEvents(state: StoreState, events: readonly DeadlineEvent[], at: string): StoreState {
  if (events.length === 0) return state;
  const mark = <T extends { id: string; deadlines?: Partial<Record<string, string>> }>(list: T[], flow: DeadlineFlow) =>
    list.map((x) => {
      const steps = events.filter((e) => e.flow === flow && e.targetId === x.id);
      return steps.length ? { ...x, deadlines: { ...x.deadlines, ...Object.fromEntries(steps.map((e) => [e.step, at])) } } : x;
    });
  const expired = new Set(events.filter((e) => e.flow === "request" && e.step === "expire").map((e) => e.targetId));
  // Spots for friends past their 48 hours: the link is spent, its held spots are free again (withInvites recounts spotsReserved).
  const invitesDue = new Map(events.filter((e) => e.flow === "invite").map((e) => [e.targetId, e.step]));
  let next: StoreState = {
    ...state,
    joinRequests: mark(state.joinRequests, "request").map((r) => (expired.has(r.id) && r.status === "pending" ? { ...r, status: "expired" as const } : r)),
    payments: mark(state.payments, "payment"),
  };
  if (invitesDue.size) {
    next = withInvites(
      next,
      next.houseInvites.map((i) => (invitesDue.has(i.token) ? { ...i, deadlines: { ...i.deadlines, [invitesDue.get(i.token)!]: at }, ...(i.status === "pending" && { status: "expired" as const }) } : i)),
    );
  }
  // Bundle: per recipient and notice, how many – and the first one's words.
  const groups = new Map<string, { to: string; key: NotifyEventKey; count: number; event: DeadlineEvent }>();
  for (const e of events) {
    if (!e.notice || e.superseded) continue;
    const targets: [string, NotifyEventKey][] = [...e.to.map((to): [string, NotifyEventKey] => [to, e.notice!]), ...(e.others?.to ?? []).map((to): [string, NotifyEventKey] => [to, e.others!.notice])];
    for (const [to, key] of targets) {
      const k = `${to}|${key}`;
      const g = groups.get(k);
      if (g) g.count++;
      else groups.set(k, { to, key, count: 1, event: e });
    }
  }
  const day = at.slice(0, 10);
  for (const g of groups.values()) {
    const stay = next.stays.find((s) => s.id === g.event.stayId);
    const step = DEADLINES[g.event.flow].find((s) => s.id === g.event.step);
    const values = { count: g.count, title: stay?.title ?? "", name: firstNameOf(next, g.event.guestId), hours: Math.max(0, PAYMENT_WINDOW_HOURS - (step?.afterHours ?? 0)) };
    const href = g.event.flow === "invite" ? `/h/${g.event.stayId}` : g.key === "deadlineRequestExpired" ? "/you?tab=past" : g.event.flow === "payment" ? `/checkout/${g.event.stayId}` : g.count > 1 ? "/you" : `/h/${g.event.stayId}?focus=requests`;
    const same = next.notifications.find((n) => n.userId === g.to && n.key === g.key && n.createdAt.slice(0, 10) === day && n.eventId.startsWith("deadline-"));
    if (same) {
      // The same kind already went out today: it now counts these too – no second message.
      const count = Number(same.values.count ?? 1) + g.count;
      next = { ...next, notifications: next.notifications.map((n) => (n === same ? { ...n, values: { ...n.values, count }, readAt: undefined, href: count > 1 && g.event.flow === "request" && g.key !== "deadlineRequestExpired" ? "/you" : n.href } : n)) };
    } else {
      next = { ...next, notifications: notifyInApp(next, [g.to], g.key, values, `deadline-${g.key}-${g.to}-${day}`, g.count === 1 ? g.event.stayId : undefined, undefined, { href }) };
    }
  }
  return next;
}

/**
 * The waitlist's clock (src/lib/waitlist.ts): offers that ran out drop their person from the list; every free spot of an open House goes,
 * as an offer for 24h, to the first waitlisted person without one (they and the host are told); `Stay.spotsOffered` counts the running
 * offers, so a held spot isn't free to anyone else.
 */
function syncWaitlist(state: StoreState, at: string): StoreState {
  let next = state;
  for (const r of state.joinRequests) {
    if (r.status !== "waitlisted" || !r.offerExpiresAt || hasOffer(r, at)) continue;
    const stay = state.stays.find((s) => s.id === r.stayId);
    next = { ...next, joinRequests: next.joinRequests.filter((x) => x.id !== r.id) };
    if (stay) next = { ...next, notifications: notifyInApp(next, [r.userId, stay.hostId], "waitlistOfferExpired", { name: firstNameOf(state, r.userId), title: stay.title }, `${r.id}-expired`, stay.id) };
  }
  const until = new Date(Date.parse(at) + WAITLIST_OFFER_HOURS * HOUR_MS).toISOString();
  for (const stay of next.stays) {
    if (stay.status !== "published" && stay.status !== "booked") continue;
    const list = waitlistOf(next, stay.id);
    if (list.length === 0) continue;
    const offered = list.filter((r) => hasOffer(r, at)).length;
    let free = stay.spotsTotal - stay.spotsFilled - (stay.spotsInvited ?? 0) - (stay.spotsReserved ?? 0) - offered;
    const pending = new Set(pendingRequestsOf(next, stay.id).map((r) => r.id));
    for (const r of list) {
      if (free <= 0) break;
      if (hasOffer(r, at)) continue;
      // Joined behind open requests: only a spot beyond the ones they still cover.
      if (free - (r.coveredBy ?? []).filter((id) => pending.has(id)).length <= 0) continue;
      free--;
      next = { ...next, joinRequests: next.joinRequests.map((x) => (x.id === r.id ? { ...x, offerExpiresAt: until } : x)) };
      const values = { name: firstNameOf(next, r.userId), title: stay.title };
      next = { ...next, notifications: notifyInApp(next, [r.userId], "waitlistOffer", values, `${r.id}-offer-${at}`, stay.id) };
      next = { ...next, notifications: notifyInApp(next, [stay.hostId], "waitlistMovedUp", values, `${r.id}-moved-${at}`, stay.id) };
    }
  }
  const count = new Map<string, number>();
  for (const r of next.joinRequests) if (r.status === "waitlisted" && hasOffer(r, at)) count.set(r.stayId, (count.get(r.stayId) ?? 0) + 1);
  if (next.stays.some((s) => (s.spotsOffered ?? 0) !== (count.get(s.id) ?? 0))) {
    next = { ...next, stays: next.stays.map((s) => ((s.spotsOffered ?? 0) === (count.get(s.id) ?? 0) ? s : { ...s, spotsOffered: count.get(s.id) || undefined })) };
  }
  return next;
}

/** Whatever changed the Houses: their visibility follows how many are published (src/lib/launch.ts). */
/** Every action, then the chats' lastMessageAt / lastReadAt brought in step (withChatMeta) – only when the threads changed. */
/** At least STAY_POLICY.minNights nights between start and end (date strings, ISO; whole days). */
function hasMinNights(start: string, end: string): boolean {
  const nights = Math.round((Date.parse(end.slice(0, 10)) - Date.parse(start.slice(0, 10))) / 86_400_000);
  return Number.isFinite(nights) && nights >= STAY_POLICY.minNights;
}

/**
 * Friends without requests (CLAUDE.md "Friends ohne Anfragen"): there are no friend requests – Friends come by themselves when someone joins
 * a House through another person's invitation (an invite link, "Bring a friend", "Request with friends"). After each join, whoever invited the
 * newcomer and the newcomer become friends (both ways). Lived with comes from a shared House (completeStay) as before.
 */
function reducer(state: StoreState, action: StoreAction): StoreState {
  const next = baseReducer(state, action);
  if (next === state || !state.currentUserId) return next;
  const befriend = (s: StoreState, a: string, b: string | undefined): StoreState => {
    if (!b || a === b) return s;
    const add = (list: string[] | undefined, id: string) => (list?.includes(id) ? list : [...(list ?? []), id]);
    return { ...s, users: s.users.map((u) => (u.id === a ? { ...u, friendIds: add(u.friendIds, b) } : u.id === b ? { ...u, friendIds: add(u.friendIds, a) } : u)) };
  };
  const me = state.currentUserId;
  // An invite link redeemed: its maker. An invite answered with yes: whoever invited.
  if (action.type === "redeemHouseInvite") return befriend(next, me, state.houseInvites.find((i) => i.token === action.token)?.invitedBy);
  if (action.type === "respondToInvite" && action.accept) return befriend(next, me, state.joinRequests.find((r) => r.stayId === action.stayId && r.userId === me && r.status === "invited")?.invitedBy);
  // "Request with friends": once the friend's request is accepted, the one who asked them along.
  if (action.type === "acceptRequest") {
    const request = state.joinRequests.find((r) => r.id === action.requestId);
    const accepted = next.joinRequests.find((r) => r.id === action.requestId)?.status === "accepted";
    if (request?.pairedWith && accepted) return befriend(next, request.userId, state.joinRequests.find((r) => r.id === request.pairedWith)?.userId);
  }
  return next;
}

function baseReducer(state: StoreState, action: StoreAction): StoreState {
  const next = reduce(state, action);
  return next.threads === state.threads ? next : { ...next, threads: withChatMeta(next.threads) };
}

function reduce(state: StoreState, action: StoreAction): StoreState {
  const applied = applyAction(state, action);
  const moved = action.type === "settlePayments" || action.type === "applyDeadlines" || applied.stays !== state.stays || applied.payments !== state.payments;
  // The clock's own tick only finds Houses that were already complete when the data loaded: nothing new to tell anyone.
  const at = "at" in action && action.at ? action.at : new Date().toISOString();
  const settled = moved ? settlePayments(applied, at, action.type !== "settlePayments") : applied;
  // The waitlist follows every change and every tick of the clock: offers run out, free spots are offered.
  const synced = moved || applied.joinRequests !== state.joinRequests ? syncWaitlist(settled, at) : settled;
  // Open requests run out through the deadlines (lib/deadlines.ts, the "applyDeadlines" action) – not here.
  const next = moved ? expireInvites(synced, at) : synced;
  if (next.stays === state.stays) return next;
  const stays = withLaunchVisibility(next.stays);
  return stays === next.stays ? next : { ...next, stays };
}

function applyAction(state: StoreState, action: StoreAction): StoreState {
  const me = state.currentUserId;
  switch (action.type) {
    case "login":
      return state.users.some((u) => u.id === action.userId) ? { ...state, currentUserId: action.userId } : state;

    case "logout":
      return { ...state, currentUserId: null };

    case "updateCurrentUser": {
      if (!me) return state;
      const before = state.users.find((u) => u.id === me);
      const next = { ...state, users: state.users.map((u) => (u.id === me ? { ...u, ...action.patch } : u)) };
      // Paused just now (Settings › Your data): the account hears it (catalogue "accountPaused": in-app + email).
      const paused = action.patch.privacy?.paused === true && !before?.privacy?.paused;
      return paused ? { ...next, notifications: notifyInApp(next, [me], "accountPaused", {}, `paused-${me}-${action.patch.privacy?.pausedAt ?? ""}`, undefined, undefined, { href: "/settings/general" }) } : next;
    }

    case "createStay": {
      if (!me) return state;
      // At least one night together (config/policies.ts STAY_POLICY) – the form checks it, the store too.
      if (!hasMinNights(action.stay.startDate, action.stay.endDate)) return state;
      // A window of a saved place: only the host's own place, and never more people than its free rooms + the host.
      const ownPlace = action.stay.placeId ? state.places.find((p) => p.id === action.stay.placeId && p.ownerId === me) : undefined;
      const created = action.stay.placeId && (!ownPlace || action.stay.spotsTotal > ownPlace.freeSpots + 1) ? { ...action.stay, placeId: undefined } : action.stay;
      // No thread yet: it starts with the first confirmed join (the host's accommodation ideas open it).
      // Only the host's people (lived together, both confirmed – lib/yourPeople.ts), never more than the spots besides the host's own.
      // Each holds a spot for 48h ("Reserved for Anna"); unanswered by then it's open to anyone (expireInvites).
      const people = new Set(yourPeople(state, me).map((p) => p.user.id));
      const invited = [...new Set(action.invite)].filter((id) => people.has(id)).slice(0, Math.max(0, created.spotsTotal - 1));
      const reservedUntil = inviteExpiry(created.createdAt);
      const invites = invited.map<JoinRequest>((userId) => ({
        id: `inv-${created.id}-${userId}`,
        stayId: created.id,
        userId,
        message: "",
        status: "invited",
        createdAt: created.createdAt,
        reservedUntil,
      }));
      // "Invite by link": one link made with the House, holding a spot for 48h like any invite link.
      const link: HouseInvite[] = action.linkToken && invited.length < created.spotsTotal - 1
        ? [{ token: action.linkToken, houseId: created.id, createdAt: created.createdAt, expiresAt: reservedUntil, status: "pending" }]
        : [];
      const withInvites: StoreState = {
        ...state,
        notifications: [
          ...notifyInApp(state, invited, "crewInvite", { name: firstNameOf(state, me), title: created.title }, `${created.id}-crew`, created.id),
          // "Run this" (CLAUDE.md "Community-Formate"): the format's original host hears about it.
          ...(created.formatHostId && created.formatHostId !== me ? notifyInApp({ ...state, notifications: [] }, [created.formatHostId], "formatRun", { name: firstNameOf(state, me), title: created.title }, `${created.id}-format`, created.id) : []),
        ],
      };
      const announced = announceToSearches({ ...withInvites, notifications: notifyHostAlerts(withInvites, me, created) }, { ...created, hostId: me });
      // A Simpulo place whose owner lives there (CLAUDE.md "Open a House – Place aus Simpulo Places"): a Hosted House – the owner is the host
      // (the notch shows them), the one who opened it is in the crew from the start.
      const simpuloPlace = created.simpuloPlaceId ? state.places.find((p) => p.id === created.simpuloPlaceId && p.listing?.status === "live") : undefined;
      const ownerHosts = simpuloPlace?.listing?.ownerHosts && simpuloPlace.ownerId !== me ? simpuloPlace.ownerId : null;
      const opened = ownerHosts ? { ...announced.stay, hostId: ownerHosts, houseType: "hosted" as const, spotsFilled: 2 } : announced.stay;
      const opener: JoinRequest[] = ownerHosts ? [{ id: `own-${created.id}-${me}`, stayId: created.id, userId: me, message: "", status: "accepted", createdAt: created.createdAt }] : [];
      return {
        ...state,
        // "Run it again" (CLAUDE.md "Houses als Serien"): a House that had no series becomes Season 1 of the new one.
        // Shared as an idea while opening it (Start a House's last step): always pending first. Started from an idea: its runs go up by one
        // (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe").
        stays: withReservedSpots([{ ...opened, ...(invited.length > 0 && { spotsInvited: invited.length }), ...(opened.idea && { idea: { ...opened.idea, status: "pending" as const, runs: 0, rejectedAt: undefined } }) }, ...state.stays.map((s) => {
          const seeded = created.seriesId && s.id === created.duplicatedFrom && s.hostId === me && !s.seriesId ? { ...s, seriesId: created.seriesId, seasonNumber: 1 } : s;
          return created.formatFrom && seeded.idea?.status === "approved" && (seeded.seriesId ?? seeded.id) === created.formatFrom ? { ...seeded, idea: { ...seeded.idea, runs: seeded.idea.runs + 1 } } : seeded;
        })], [...announced.houseInvites, ...link]),
        joinRequests: [...state.joinRequests, ...invites, ...opener],
        // Links put on the shortlist while opening the House (stayId null) belong to it now.
        foundPlaces: state.foundPlaces.map((f) => (f.stayId === null && f.addedBy === me ? { ...f, stayId: created.id } : f)),
        notifications: announced.notifications,
        threads: announced.threads,
        houseInvites: [...announced.houseInvites, ...link],
        savedSearches: announced.savedSearches,
        events: [
          ...state.events,
          event(created.id, "house_published", created.createdAt, { houseId: created.id, userId: me, ...attributionFor(state, me, action.attribution), ...(action.entry && { entry: action.entry }) }),
        ],
      };
    }

    case "publishStay": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || stay.status !== "draft") return state;
      const announced = announceToSearches({ ...state, notifications: notifyHostAlerts(state, me, stay) }, stay);
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...announced.stay, status: "published", acceptingRequests: true } : s)),
        notifications: announced.notifications,
        threads: announced.threads,
        houseInvites: announced.houseInvites,
        savedSearches: announced.savedSearches,
        events: [
          ...state.events,
          event(`${stay.id}-${action.at}`, "house_published", action.at, { houseId: stay.id, userId: me, ...attributionFor(state, me, action.attribution) }),
        ],
      };
    }

    case "createClaimableStay":
      return { ...state, stays: [...state.stays, action.stay] };

    case "claimStay": {
      const stay = state.stays.find((s) => s.claim?.token === action.token);
      if (!stay?.claim || !me || stay.status !== "draft_unclaimed") return state;
      // One use, within its days (CLAIM_LINK_DAYS).
      if (stay.claim.expiresAt && stay.claim.expiresAt < action.at) return state;
      // Claiming a House built for them makes them a Founding Host (the badge, numbered in the order of acceptance).
      const nextNo = Math.max(0, ...state.users.map((u) => u.foundingHostNo ?? 0)) + 1;
      const founding = stay.claim.contactId ? state.users.map((u) => (u.id === me ? { ...u, foundingHost: true, foundingHostNo: u.foundingHostNo ?? nextNo } : u)) : state.users;
      return {
        ...state,
        // A draft of their own now: they edit it, then publish. Their profile photo replaces the prepared one. (Its
        // thread comes with the first confirmed join, like any House's.)
        users: founding,
        stays: state.stays.map((s) =>
          s.id === stay.id
            ? { ...s, hostId: me, status: "draft", acceptingRequests: false, claim: { ...stay.claim!, claimedAt: action.at, claimedBy: me } }
            : s,
        ),
      };
    }

    case "respondToInvite": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const invite = me && state.joinRequests.find((r) => r.stayId === action.stayId && r.userId === me && r.status === "invited");
      if (!stay || !invite) return state;
      // The held spot is released either way: taken for real, or open for anyone again.
      const spotsInvited = Math.max(0, (stay.spotsInvited ?? 0) - 1);
      // No thanks: the invite simply goes away – they can still ask to join like anyone else.
      if (!action.accept) {
        return {
          ...state,
          joinRequests: state.joinRequests.filter((r) => r.id !== invite.id),
          stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsInvited } : s)),
        };
      }
      const name = firstNameOf(state, me);
      // A crew member's invite (CLAUDE.md "Open spot – einladen"): yes makes a request – the host still decides; the hold ends here.
      if (acceptedInviteStatus(invite, stay.hostId) === "pending") {
        return {
          ...state,
          joinRequests: state.joinRequests.map((r) => (r.id === invite.id ? { ...r, status: "pending", reservedUntil: undefined, createdAt: action.systemMessage.createdAt } : r)),
          stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsInvited } : s)),
          notifications: notifyInApp(state, [stay.hostId], "newRequest", { name, title: stay.title }, action.systemMessage.id, stay.id),
        };
      }
      const systemMessage = { ...action.systemMessage, threadId: crewThreadId(stay.id) };
      const spotsFilled = stay.spotsFilled + 1;
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === invite.id ? { ...r, status: "accepted" } : r)),
        payments:
          stay.accommodationStatus === "locked" && stay.pricePerPerson
            ? [...state.payments, { id: `pay-${stay.id}-${me}`, ...paymentFor(stay, me, stay.pricePerPerson, attributionFor(state, me, undefined)), status: "pending" }]
            : state.payments,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled, spotsInvited } : s)),
        threads: threadsAfterJoin(state, stay, me, systemMessage, spotsFilled >= stay.spotsTotal),
        notifications: notifyInApp(
          spotsFilled >= stay.spotsTotal
            ? { ...state, notifications: notifyInApp(state, [...crewIds(state, stay), me], "crewFull", { title: stay.title }, `${systemMessage.id}-full`, stay.id) }
            : state,
          [stay.hostId],
          "inviteAccepted",
          { name, title: stay.title },
          systemMessage.id,
          stay.id,
        ),
      };
    }

    case "inviteToStay": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      // Never more open invites and requests than free spots (lib/invites/spots.ts inviteRoom).
      if (!stay || !me || !isCrewMember(state, stay, me) || (stay.status !== "published" && stay.status !== "booked") || inviteRoom(stay, state.joinRequests, stay.id) === 0) return state;
      if (inviteBlock(state, me, action.userId, action.at)) return state;
      // Already in, already asking (answer the request instead) or already invited: nothing to send.
      const existing = state.joinRequests.find((r) => r.stayId === stay.id && r.userId === action.userId && !didntWorkOut(r));
      if (existing) return state;
      const invite: JoinRequest = { id: `inv-${stay.id}-${action.userId}`, stayId: stay.id, userId: action.userId, message: "", status: "invited", createdAt: action.at, invitedBy: me, reservedUntil: inviteExpiry(action.at) };
      return {
        ...state,
        // An earlier "not this time" gives way to the invite.
        joinRequests: [...state.joinRequests.filter((r) => !(r.stayId === stay.id && r.userId === action.userId)), invite],
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsInvited: (s.spotsInvited ?? 0) + 1 } : s)),
        notifications: notifyInApp(state, [action.userId], "houseInvite", { name: firstNameOf(state, me), title: stay.title }, invite.id, stay.id),
      };
    }

    case "withdrawInvite": {
      // The one who invited (or the host) takes an open invite back: the held spot is free again, the invite goes away quietly.
      const stay = state.stays.find((s) => s.id === action.stayId);
      const invite = stay && state.joinRequests.find((r) => r.stayId === stay.id && r.userId === action.userId && r.status === "invited");
      if (!stay || !invite || !canWithdrawInvite({ invitedBy: invite.invitedBy ?? null }, me, stay.hostId)) return state;
      return {
        ...state,
        joinRequests: state.joinRequests.filter((r) => r.id !== invite.id),
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsInvited: Math.max(0, (s.spotsInvited ?? 0) - 1) || undefined } : s)),
      };
    }

    case "addInFor": {
      if (!me || action.signal.userId !== me || !canAddInFor(state.inFor, me, action.signal.createdAt)) return state;
      return { ...state, inFor: [...state.inFor, action.signal] };
    }

    case "removeInFor":
      return { ...state, inFor: state.inFor.filter((s) => !(s.id === action.id && s.userId === me)) };

    case "addPlace":
      // Only the person themselves, and only with their statement that they may host guests there.
      // A listing's draft (CLAUDE.md "Einstieg für Besitzer") is saved before the licence step – its statement comes on sending.
      if (!me || action.place.ownerId !== me || (!action.place.allowedToHost && action.place.listing?.status !== "draft")) return state;
      return { ...state, places: [...state.places, action.place] };

    case "updatePlace":
      // Only the owner edits or pauses their place.
      return {
        ...state,
        places: state.places.map((p) => (p.id === action.id && p.ownerId === me ? { ...p, ...action.patch, ...(p.listing && action.listing && { listing: { ...p.listing, ...action.listing } }) } : p)),
      };

    case "answerPlaceRequest": {
      // Only the place's owner answers, and only an open request.
      const ownPlaces = new Set(state.places.filter((p) => p.ownerId === me).map((p) => p.id));
      return {
        ...state,
        placeRequests: state.placeRequests.map((r) => (r.id === action.id && r.status === "pending" && ownPlaces.has(r.placeId) ? { ...r, status: action.answer } : r)),
      };
    }

    case "adminBlockOwner": {
      // Admin (after a crew's "Report a problem"): the owner's account suspended and every one of their places paused and blocked.
      const at = new Date().toISOString();
      return {
        ...state,
        users: state.users.map((u) => (u.id === action.ownerId ? { ...u, suspendedAt: u.suspendedAt ?? at } : u)),
        places: state.places.map((p) => (p.ownerId === action.ownerId && p.listing ? { ...p, listing: { ...p.listing, status: "paused", blockedAt: at } } : p)),
      };
    }

    case "adminUpdateListing":
      return { ...state, places: state.places.map((p) => (p.id === action.id && p.listing ? { ...p, listing: { ...p.listing, ...action.patch } } : p)) };

    case "reviewPlace":
      return {
        ...state,
        places: state.places.map((p) =>
          p.id === action.id && p.listing
            ? { ...p, listing: { ...p.listing, ...(action.status && { status: action.status }), review: { overrides: action.overrides, ...(action.status ? { decidedAt: new Date().toISOString() } : p.listing.review?.decidedAt ? { decidedAt: p.listing.review.decidedAt } : {}) } } }
            : p,
        ),
      };

    case "approvePlaces":
      // Dev only (Dev menu › "Places: approve"): your places in review go live – the review itself is the team's, later.
      return { ...state, places: state.places.map((p) => (p.ownerId === me && p.listing?.status === "in_review" ? { ...p, listing: { ...p.listing, status: "live", liveSince: p.listing.liveSince ?? new Date().toISOString() } } : p)) };

    case "toggleSavedPlace": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const saved = settings.savedPlaceIds ?? [];
          return { ...u, settings: { ...settings, savedPlaceIds: saved.includes(action.placeId) ? saved.filter((id) => id !== action.placeId) : [...saved, action.placeId] } };
        }),
      };
    }
    case "addFoundPlace": {
      if (!me || !/^https?:\/\//i.test(action.place.url.trim())) return state;
      const at = new Date(clockNow()).toISOString();
      const id = `fp-${Date.parse(at).toString(36)}-${state.foundPlaces.length}`;
      return { ...state, foundPlaces: [...state.foundPlaces, { ...action.place, url: action.place.url.trim(), id, addedBy: me, createdAt: at, votes: {} }] };
    }
    case "voteFoundPlace": {
      if (!me) return state;
      return {
        ...state,
        foundPlaces: state.foundPlaces.map((f) => {
          if (f.id !== action.id) return f;
          const { [me]: was, ...rest } = f.votes;
          return { ...f, votes: was === action.vote ? rest : { ...rest, [me]: action.vote } };
        }),
      };
    }
    case "chooseFoundPlace": {
      const found = state.foundPlaces.find((f) => f.id === action.id);
      const stay = found?.stayId ? state.stays.find((s) => s.id === found.stayId) : undefined;
      if (!me || !found || !stay || stay.hostId !== me) return state;
      const on = !found.chosen;
      return { ...state, foundPlaces: state.foundPlaces.map((f) => (f.stayId === found.stayId ? { ...f, chosen: on && f.id === found.id } : f)) };
    }
    case "interestSuggested":
      // "I'm in" on an idea (CLAUDE.md "Explore – Ideas for you"): signed in once per person (the faces in its notch), else only the count.
      return {
        ...state,
        stays: state.stays.map((st) => {
          if (st.id !== action.stayId || !st.isExample) return st;
          const ids = st.interestedIds ?? [];
          if (me && ids.includes(me)) return st;
          const next = me ? [...ids, me] : ids;
          return { ...st, interestedIds: next, interested: Math.max(next.length, (st.interested ?? 0) + (me ? 0 : 1)) };
        }),
      };
    case "toggleWantToGo": {
      if (!me) return state;
      return {
        ...state,
        places: state.places.map((p) => {
          if (p.id !== action.placeId) return p;
          const list = p.wantToGo ?? [];
          return { ...p, wantToGo: list.includes(me) ? list.filter((id) => id !== me) : [...list, me] };
        }),
      };
    }
    case "toggleSavedPerson": {
      if (!me || action.userId === me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const saved = settings.savedPeopleIds ?? [];
          return { ...u, settings: { ...settings, savedPeopleIds: saved.includes(action.userId) ? saved.filter((id) => id !== action.userId) : [...saved, action.userId] } };
        }),
      };
    }

    case "countDeclinedInvite": {
      if (!me || action.userId === me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const count = (settings.declinedInvitesFrom?.[action.userId] ?? 0) + 1;
          const stopped = settings.noInvitesFrom ?? [];
          return {
            ...u,
            settings: {
              ...settings,
              declinedInvitesFrom: { ...settings.declinedInvitesFrom, [action.userId]: count },
              ...(count >= 2 && !stopped.includes(action.userId) && { noInvitesFrom: [...stopped, action.userId] }),
            },
          };
        }),
      };
    }
    case "stopInvitesFrom": {
      if (!me || action.userId === me) return state;
      // Their open invites to me are declined – the spot opens up again.
      const open = state.joinRequests.filter((r) => r.userId === me && r.status === "invited" && r.invitedBy === action.userId);
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const stopped = settings.noInvitesFrom ?? [];
          return stopped.includes(action.userId) ? u : { ...u, settings: { ...settings, noInvitesFrom: [...stopped, action.userId] } };
        }),
        joinRequests: state.joinRequests.map((r) => (open.includes(r) ? { ...r, status: "declined" as const } : r)),
        stays: state.stays.map((s) => {
          const freed = open.filter((r) => r.stayId === s.id).length;
          return freed > 0 ? { ...s, spotsInvited: Math.max(0, (s.spotsInvited ?? 0) - freed) } : s;
        }),
      };
    }

    case "createHouseInvite": {
      const { invite } = action;
      const stay = state.stays.find((s) => s.id === invite.houseId);
      // The host or someone in the crew, on a House that's open to join, with a spot to reserve.
      if (!stay || !me || !isCrewMember(state, stay, me) || (stay.status !== "published" && stay.status !== "booked") || openSpots(stay) < (invite.spots ?? 1)) return state;
      return withInvites(state, [...state.houseInvites, invite]);
    }

    case "resendHouseInvite": {
      const invite = state.houseInvites.find((i) => i.token === action.token);
      const stay = invite && state.stays.find((s) => s.id === invite.houseId);
      if (!invite || !stay || stay.hostId !== me || invite.status !== "pending") return state;
      return withInvites(
        state,
        state.houseInvites.map((i) => (i === invite ? { ...i, expiresAt: inviteExpiry(action.at), ...(i.email && { emailedAt: action.at }) } : i)),
      );
    }

    case "cancelHouseInvite": {
      const invite = state.houseInvites.find((i) => i.token === action.token);
      const stay = invite && state.stays.find((s) => s.id === invite.houseId);
      if (!invite || !stay || stay.hostId !== me || invite.status !== "pending") return state;
      return withInvites(state, state.houseInvites.map((i) => (i === invite ? { ...i, status: "cancelled" } : i)));
    }

    // Links without an inviter (a saved search's head start, older host links) lapse here; spots for friends (with `invitedBy`) run out through
    // the deadlines (lib/deadlines.ts flow "invite"), which also tell the inviter and the friends.
    case "expireHouseInvites": {
      const lapses = (i: HouseInvite) => i.status === "pending" && i.expiresAt <= action.at && (i.priority || !i.invitedBy);
      if (!state.houseInvites.some(lapses)) return state;
      return withInvites(state, state.houseInvites.map((i) => (lapses(i) ? { ...i, status: "expired" } : i)));
    }

    case "redeemHouseInvite": {
      const invite = state.houseInvites.find((i) => i.token === action.token);
      const stay = invite && state.stays.find((s) => s.id === invite.houseId);
      if (!invite || !stay || !me || invite.status !== "pending" || invite.expiresAt <= action.systemMessage.createdAt) return state;
      // Not for the host or someone already in; a locked place needs its share paid first.
      if (stay.hostId === me || isCrewMember(state, stay, me)) return state;
      // A saved search's token is that person's, and holds no spot: first come, first in.
      if (invite.priority && (invite.invitedUserId !== me || openSpots(stay) === 0)) return state;
      const locked = stay.accommodationStatus === "locked" && Boolean(stay.pricePerPerson);
      const systemMessage = { ...action.systemMessage, threadId: crewThreadId(stay.id) };
      const spotsFilled = stay.spotsFilled + 1;
      // The referrer (data point mkt.referral): whoever made the link, else the first touch – kept on the membership.
      const attribution = attributionFor(state, me, undefined);
      const request: JoinRequest = {
        id: `hinv-${invite.token}-${me}`,
        stayId: stay.id,
        userId: me,
        message: "",
        status: "accepted",
        createdAt: systemMessage.createdAt,
        ...attribution,
        ...(invite.invitedBy && { refUserId: invite.invitedBy, utmSource: "invite" }),
        ...(action.reserveOnly && { reserved: true as const }),
      };
      // A link for several friends stays open until all its spots are taken (or it expires).
      const usedByAll = [...(invite.usedByAll ?? []), me];
      const usedUp = usedByAll.length >= (invite.spots ?? 1);
      // The reservation becomes the member: the spot moves from reserved to taken in one step.
      const joined: StoreState = withInvites(
        {
          ...state,
          stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled } : s)),
          // Any earlier request or past-crew invite of theirs gives way to the membership.
          joinRequests: [...state.joinRequests.filter((r) => !(r.stayId === stay.id && r.userId === me)), request],
        },
        state.houseInvites.map((i) => (i === invite ? { ...i, status: usedUp ? "used" : "pending", usedBy: me, usedByAll } : i)),
      );
      const name = firstNameOf(state, me);
      // Beta: a reserved spot – no payment and no chat yet (like reserveSpot); the host hears of it.
      if (action.reserveOnly) return { ...joined, notifications: notifyInApp(state, [stay.hostId], "inviteAccepted", { name, title: stay.title }, systemMessage.id, stay.id) };
      return {
        ...joined,
        payments:
          locked && stay.pricePerPerson
            ? [
                ...state.payments.filter((p) => p.id !== `pay-${stay.id}-${me}`),
                { id: `pay-${stay.id}-${me}`, ...paymentFor(stay, me, stay.pricePerPerson, request), status: "pending" },
              ]
            : state.payments,
        threads: threadsAfterJoin(joined, stay, me, systemMessage, spotsFilled >= stay.spotsTotal),
        notifications: notifyInApp(
          spotsFilled >= stay.spotsTotal
            ? { ...state, notifications: notifyInApp(state, [...crewIds(state, stay), me], "crewFull", { title: stay.title }, `${systemMessage.id}-full`, stay.id) }
            : state,
          [stay.hostId],
          "inviteAccepted",
          { name, title: stay.title },
          systemMessage.id,
          stay.id,
        ),
      };
    }

    case "completeStay": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.status === "completed" || stay.status === "closed" || stay.status === "draft" || stay.status === "draft_unclaimed") return state;
      // Open invites lapse – the House is over.
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, status: "completed", acceptingRequests: false, spotsInvited: undefined } : s)),
        joinRequests: state.joinRequests.filter((r) => !(r.stayId === stay.id && r.status === "invited")),
        crews: [...state.crews.filter((c) => c.houseId !== stay.id), crewRecord(stay, state.joinRequests, action.at)],
        livedWith: [...state.livedWith.filter((l) => l.houseId !== stay.id), ...livedWithOf(crewRecord(stay, state.joinRequests, action.at))],
      };
    }

    case "track":
      return { ...state, events: [...state.events, action.event] };

    case "attributeUser": {
      // First touch wins: a user who already has an attribution keeps it.
      const user = state.users.find((u) => u.id === action.userId);
      if (!user || Object.keys(attributionOf(user)).length > 0 || Object.keys(action.attribution).length === 0) return state;
      return { ...state, users: state.users.map((u) => (u.id === user.id ? { ...u, ...attributionOf(action.attribution) } : u)) };
    }

    case "addAlert":
      return { ...state, alerts: [...state.alerts, action.alert] };

    case "saveSearch": {
      const { search } = action;
      const owner = (s: SavedSearch) => (search.userId ? s.userId === search.userId : s.email === search.email);
      if (state.savedSearches.some((s) => s.notifiedAt === null && owner(s) && sameSearch(s, search))) return state;
      return { ...state, savedSearches: [...state.savedSearches, search] };
    }

    case "markNotificationRead":
      return {
        ...state,
        notifications: state.notifications.map((n) => (n.id === action.id && n.userId === me && !n.readAt ? { ...n, readAt: action.at } : n)),
      };

    case "markAllNotificationsRead":
      return {
        ...state,
        notifications: state.notifications.map((n) => (n.userId === me && !n.readAt ? { ...n, readAt: action.at } : n)),
      };

    case "addNotifications": {
      const fresh = action.records.filter((r) => !state.notifications.some((n) => n.id === r.id));
      return fresh.length === 0 ? state : { ...state, notifications: [...state.notifications, ...fresh] };
    }

    case "addApplication":
      return { ...state, applications: [...state.applications, action.application] };

    case "loadDataset":
      return { ...action.state, currentUserId: state.currentUserId, sessionRestored: state.sessionRestored };

    case "restoreGrowth": {
      const { saved } = action;
      const known = new Set(state.events.map((e) => e.id));
      const savedIds = new Set(saved.claimStays.map((s) => s.id));
      const stays = withReservedSpots([...state.stays.filter((s) => !savedIds.has(s.id)), ...saved.claimStays], saved.houseInvites);
      return {
        ...state,
        houseInvites: saved.houseInvites,
        savedSearches: [...state.savedSearches.filter((s) => !saved.savedSearches.some((own) => own.id === s.id)), ...saved.savedSearches],
        events: [...state.events, ...saved.events.filter((e) => !known.has(e.id))],
        alerts: saved.alerts,
        applications: saved.applications,
        stays,
        threads: withCrewThreads(stays, state.threads, state.joinRequests),
        users: state.users.map((u) => (saved.userAttribution[u.id] && Object.keys(attributionOf(u)).length === 0 ? { ...u, ...attributionOf(saved.userAttribution[u.id]) } : u)),
      };
    }

    case "updateStay": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me) return state;
      if (!hasMinNights(action.patch.startDate ?? stay.startDate, action.patch.endDate ?? stay.endDate)) return state;
      // Never below the people already in.
      const spotsTotal = Math.max(action.patch.spotsTotal, stay.spotsFilled);
      // The social depth is fixed after the first booking (lib/depth.ts).
      const depth = depthLocked(stay, state) ? stay.depth : action.patch.depth;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, ...action.patch, location: locationOf(action.patch.city, action.patch.region), spotsTotal, depth } : s)) };
    }

    case "leaveStay": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      // The host can't leave their own House – they close it instead.
      if (!stay || !me || stay.hostId === me) return state;
      const name = firstNameOf(state, me);
      const paid = state.payments.find((p) => p.stayId === stay.id && p.userId === me && p.status === "paid");
      const next = withoutMember(state, stay, me, systemLine(action.systemMessage, crewThreadId(stay.id), "left", { name }));
      if (next === state) return state;
      let left: StoreState = { ...next, notifications: notifyInApp(next, [stay.hostId], "left", { name, title: stay.title }, action.systemMessage.id, stay.id) };
      // Paid, and people are waiting: the spot goes to the waitlist (syncWaitlist offers it), the refund keeps Simpulo's fee.
      // Nobody waiting: no refund (below).
      // Paid and nobody waiting: no refund (config/policies.ts) – the record says "refunded 0" so the guest sees why.
      // The checkout's refunds follow its own rules (lib/checkout.ts refundFor) – already recorded.
      if (paid?.checkout) return left;
      if (paid && waitlistOf(state, stay.id).length === 0) {
        left = { ...left, payments: left.payments.map((p) => (p.id === paid.id ? { ...p, refundedAmount: 0 } : p)) };
      }
      if (paid && waitlistOf(state, stay.id).length > 0) {
        const amount = waitlistRefund(paid);
        left = {
          ...left,
          payments: left.payments.map((p) => (p.id === paid.id ? { ...p, refundedAmount: amount } : p)),
          notifications: notifyInApp(left, [me], "leftRefund", { title: stay.title, amount: `${amount} ${stay.currency}` }, `${action.systemMessage.id}-refund`, stay.id),
        };
      }
      return left;
    }

    case "requestWaitlist": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const reason = stay ? waitlistReason(state, stay) : null;
      if (!stay || !me || stay.hostId === me || stay.status !== "published" || !reason || !waitlistOpen(state, stay)) return state;
      // Already on the way in (or on the list): nothing to add. A declined request may try again.
      if (state.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && !didntWorkOut(r))) return state;
      const attribution = attributionFor(state, me, undefined);
      return {
        ...state,
        joinRequests: [...state.joinRequests, { id: action.id, stayId: stay.id, userId: me, message: action.message.trim(), status: "waitlist_requested", createdAt: action.at, ...attribution, ...(reason === "covered" && { coveredBy: pendingRequestsOf(state, stay.id).map((r) => r.id) }) }],
        notifications: notifyInApp(state, [stay.hostId], "waitlistRequest", { name: firstNameOf(state, me), title: stay.title }, action.id, stay.id),
      };
    }

    case "undoDecline": {
      const request = state.joinRequests.find((r) => r.id === action.requestId && r.status === "declined");
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request || !stay || stay.hostId !== me) return state;
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "pending" as const } : r)),
        notifications: state.notifications.filter((n) => n.eventId !== `n-${request.id}-declined`),
      };
    }

    case "deleteDraft": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.hostId !== me || stay.status !== "draft") return state;
      return { ...state, stays: state.stays.filter((s) => s.id !== stay.id), joinRequests: state.joinRequests.filter((r) => r.stayId !== stay.id) };
    }

    case "withdrawRequest": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const request = me ? state.joinRequests.find((r) => r.stayId === action.stayId && r.userId === me && (r.status === "pending" || r.status === "waitlist_requested")) : undefined;
      if (!stay || !request || !me) return state;
      return {
        ...state,
        joinRequests: state.joinRequests.filter((r) => r.id !== request.id),
        notifications: notifyInApp(state, [stay.hostId], "requestWithdrawn", { name: firstNameOf(state, me), title: stay.title }, `${request.id}-withdrawn`, stay.id),
      };
    }

    case "addSupportCase":
      return me ? { ...state, supportCases: [...(state.supportCases ?? []), { ...action.supportCase, userId: me }] } : state;

    case "removeFromWaitlist": {
      const request = state.joinRequests.find((r) => r.id === action.requestId && (r.status === "waitlisted" || r.status === "waitlist_requested"));
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request || !stay || stay.hostId !== me) return state;
      return {
        ...state,
        joinRequests: state.joinRequests.filter((r) => r.id !== request.id),
        notifications: notifyInApp(state, [request.userId], "waitlistRemoved", { title: stay.title }, `${request.id}-off`, stay.id),
      };
    }

    case "takeWaitlistSpot": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const at = action.systemMessage.createdAt;
      const request = stay && me ? state.joinRequests.find((r) => r.stayId === stay.id && r.userId === me && r.status === "waitlisted" && hasOffer(r, at)) : undefined;
      if (!stay || !request || !me) return state;
      const spotsFilled = stay.spotsFilled + 1;
      const complete = spotsFilled >= stay.spotsTotal;
      const share = stay.accommodationStatus === "locked" ? stay.pricePerPerson : undefined;
      const systemMessage = { ...action.systemMessage, threadId: crewThreadId(stay.id) };
      const name = firstNameOf(state, me);
      let next: StoreState = {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "accepted" as const, offerExpiresAt: undefined } : r)),
        payments: share ? [...state.payments, { id: `pay-${stay.id}-${me}`, ...paymentFor(stay, me, share, request), status: "pending" as const }] : state.payments,
        // Payments already due: the share is due when the offer would have run out (the 24 hours to take it are the 24 hours to pay).
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled, ...(share && complete && { paymentDueAt: s.paymentDueAt ?? request.offerExpiresAt }) } : s)),
        threads: threadsAfterJoin(state, stay, me, systemMessage, complete),
      };
      next = { ...next, notifications: notifyInApp(next, [stay.hostId], "waitlistTookSpot", { name, title: stay.title }, systemMessage.id, stay.id) };
      if (complete) next = { ...next, notifications: notifyInApp(next, [...crewIds(state, stay), me], "crewFull", { title: stay.title }, `${systemMessage.id}-full`, stay.id) };
      return next;
    }

    case "removeMember": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || action.userId === me) return state;
      const name = state.users.find((u) => u.id === action.userId)?.name.split(" ")[0] ?? "Someone";
      const host = state.users.find((u) => u.id === stay.hostId)?.name.split(" ")[0] ?? "";
      const next = withoutMember(state, stay, action.userId, systemLine(action.systemMessage, crewThreadId(stay.id), "removed", { name }), "removed");
      if (next === state) return state;
      // The guest hears it through the catalogue (config/notifications.ts "guestRemoved": in-app + email): the reason if the host gave one,
      // and three similar Houses under it (NotificationItem, the email). The reason also stays on their request for the Me tab.
      return {
        ...next,
        joinRequests: action.reason ? next.joinRequests.map((r) => (r.stayId === stay.id && r.userId === action.userId && r.endedReason === "removed" ? { ...r, endedNote: action.reason } : r)) : next.joinRequests,
        notifications: notifyInApp(next, [action.userId], action.reason ? "removedByHostReason" : "removedByHost", { title: stay.title, host, ...(action.reason && { reason: action.reason }) }, `${action.systemMessage.id}-removed`, stay.id, undefined, { href: `/h/${stay.id}` }),
      };
    }

    case "unlockAccommodation": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || stay.accommodationStatus !== "locked") return state;
      // The thread only hears about money going back – the lock itself is House-page business.
      const refunds = state.payments.filter((p) => p.stayId === stay.id && p.status === "paid").length;
      const refundLine = refunds > 0 ? [systemLine(action.systemMessage, crewThreadId(stay.id), "refund", { count: refunds })] : [];
      return {
        ...state,
        stays: state.stays.map((s) =>
          s.id === stay.id
            ? {
                ...s,
                accommodationStatus: "open",
                accommodationLink: undefined,
                pricePerPerson: undefined,
                totalPrice: undefined,
                payByDate: undefined,
                lockedAt: undefined,
                bookingConfirmedAt: undefined,
                bookingProofUrl: undefined,
                paymentDueAt: undefined,
                allPaidAt: undefined,
                status: s.status === "booked" ? "published" : s.status,
              }
            : s,
        ),
        // Mock refund: paid shares go back, open ones disappear with the lock.
        payments: state.payments
          .filter((p) => !(p.stayId === stay.id && p.status === "pending"))
          .map((p) => (p.stayId === stay.id && p.status === "paid" ? { ...p, status: "refunded" } : p)),
        threads: postToHouse(state.threads, stay.id, refundLine),
      };
    }

    case "closeStay": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || stay.status === "closed") return state;
      const name = state.users.find((u) => u.id === me)?.name.split(" ")[0] ?? "The host";
      const systemMessage = systemLine(action.systemMessage, crewThreadId(stay.id), "closed", { name });
      // Cancelled by the host: every paid share goes back in full (through lib/payments – see the refund effect), open ones are dropped; the
      // crew, everyone waiting and everyone who asked hear it (bell + email).
      const told = [
        ...crewIds(state, stay).filter((id) => id !== me),
        ...state.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlisted" || r.status === "waitlist_requested")).map((r) => r.userId),
      ];
      const refunds = state.payments.some((p) => p.stayId === stay.id && p.status === "paid") ? [systemLine({ id: `${action.systemMessage.id}-refund`, createdAt: action.systemMessage.createdAt }, crewThreadId(stay.id), "refund", { count: state.payments.filter((p) => p.stayId === stay.id && p.status === "paid").length })] : [];
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, status: "closed", cancelledAt: action.systemMessage.createdAt, acceptingRequests: false, paymentDueAt: undefined } : s)),
        payments: state.payments
          .filter((p) => !(p.stayId === stay.id && p.status === "pending"))
          .map((p) => (p.stayId === stay.id && p.status === "paid" ? { ...p, status: "refunded" as const } : p)),
        threads: postToHouse(state.threads, stay.id, [systemMessage, ...refunds]),
        notifications: notifyInApp(state, told, "houseCancelled", { title: stay.title }, `${action.systemMessage.id}-cancelled`, stay.id),
      };
    }

    case "requestToJoin": {
      if (!me) return state;
      const stay = state.stays.find((s) => s.id === action.request.stayId);
      // An invite counts as asked: it's answered with respondToInvite, not with a request.
      const alreadyAsked = state.joinRequests.some(
        (r) => r.stayId === action.request.stayId && r.userId === me && r.status !== "declined" && r.status !== "expired",
      );
      // The host can't join their own House; a second request would only duplicate the first; a House that
      // isn't taking requests doesn't get new ones.
      // Only verified guests, if the host asked for it.
      const unverified = stay?.verifiedGuestsOnly && !state.users.find((u) => u.id === me)?.verified;
      // An audience House the profile doesn't fit (women only, profile says otherwise): no request. Not given: the host decides.
      const wrongAudience = stay ? audienceFit(stay, state.users.find((u) => u.id === me)) === "blocked" : false;
      // The crew mix (CLAUDE.md "Crew-Mix als Host-Einstellung", lib/crewMix): no spot left for this person – no request.
      const noSpotForMe = stay ? openSpots(stay) > 0 && getOpenSpotsFor(stay, state.users.find((u) => u.id === me)?.gender, getCrew(state, stay).map((u) => u.gender)) === 0 : false;
      // Blocked by the host (from a direct chat's "…"): no request to their House.
      const blockedByHost = stay ? settingsOf(state.users.find((u) => u.id === stay.hostId)).blockedUserIds.includes(me) : false;
      // At most MAX_OPEN_REQUESTS open requests per person across all Houses (CLAUDE.md "House-Detailseite: Crew first").
      const tooMany = openRequestCount(state.joinRequests, me) >= MAX_OPEN_REQUESTS;
      if (!stay || stay.hostId === me || alreadyAsked || !stay.acceptingRequests || unverified || wrongAudience || noSpotForMe || blockedByHost || tooMany) return state;
      const { id, stayId, message, status, createdAt, withFriend, pairedWith, roomId, from, to, members } = action.request;
      const attribution = attributionFor(state, me, action.request);
      // A group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): the requester first and confirmed; never more than the free spots.
      const others = (members ?? []).filter((m) => m.userId !== me && m.userId !== stay.hostId).slice(0, Math.max(0, openSpots(stay) - 1));
      const group: GroupMember[] | undefined = others.length ? [{ userId: me, status: "confirmed", at: createdAt }, ...others.map((m) => ({ ...m, status: "pending" as const }))] : undefined;
      const request: JoinRequest = { id, stayId, message, status, createdAt, ...attribution, userId: me, ...(withFriend && { withFriend }), ...(pairedWith && { pairedWith }), ...(roomId && from && to && { roomId, from, to }), ...(group && { members: group, expiresAt: groupExpiry(createdAt) }) };
      const events = [...state.events, event(id, "request_sent", action.at, { houseId: stayId, userId: me, ...attribution })];
      // A host who blocked me declines automatically – and isn't notified.
      const host = state.users.find((u) => u.id === stay.hostId);
      if (settingsOf(host).blockedUserIds.includes(me)) {
        return { ...state, joinRequests: [...state.joinRequests, { ...request, status: "declined" }], events };
      }
      // The host hears of it; the guest gets the confirmation (catalogue "requestSent": in-app + email).
      const toHostOnly = { ...state, notifications: notifyInApp(state, [stay.hostId], "newRequest", { name: firstNameOf(state, me), title: stay.title }, id, stay.id) };
      // Everyone asked along by name hears it – Confirm · Decline at /join/{request} (a link's token waits for whoever opens it).
      const invitedIds = (group ?? []).slice(1).map((m) => m.userId).filter((u): u is string => Boolean(u));
      const toHost = invitedIds.length ? { ...toHostOnly, notifications: notifyInApp(toHostOnly, invitedIds, "groupInvite", { name: firstNameOf(state, me), title: stay.title }, `${id}-group`, stay.id, undefined, { href: joinHref(id) }) } : toHostOnly;
      return {
        ...state,
        joinRequests: [...state.joinRequests, request],
        notifications: notifyInApp(toHost, [me], "requestSent", { title: stay.title, host: firstNameOf(state, stay.hostId) }, `${id}-sent`, stay.id),
        events,
      };
    }

    case "groupAnswer": {
      if (!me) return state;
      const request = state.joinRequests.find((r) => r.id === action.requestId);
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request?.members || !stay) return state;
      const index = memberIndex(request, { userId: me, token: action.token });
      const member = request.members[index];
      // Only an open answer, only before the 48 hours ran out, never twice for one account.
      if (index <= 0 || !member || member.status !== "pending" || missed(member, request, new Date(action.at).getTime())) return state;
      if (!member.userId && request.members.some((m) => m.userId === me)) return state;
      const members = request.members.map((m, i) => (i === index ? { userId: me, status: action.yes ? ("confirmed" as const) : ("declined" as const), at: action.at } : m));
      let next: StoreState = { ...state, joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, members } : r)) };
      // The host already said yes to the group: a confirmation takes the held spot, a no frees it.
      if (request.status === "accepted") {
        const held = Math.max(0, (stay.spotsReserved ?? 0) - 1);
        next = action.yes
          ? {
              ...next,
              joinRequests: [...next.joinRequests, { id: `${request.id}-${me}`, stayId: stay.id, userId: me, message: "", status: "accepted", createdAt: action.at, pairedWith: request.id }],
              stays: next.stays.map((s) => (s.id === stay.id ? { ...s, spotsReserved: held, spotsFilled: s.spotsFilled + 1 } : s)),
            }
          : { ...next, stays: next.stays.map((s) => (s.id === stay.id ? { ...s, spotsReserved: held } : s)) };
      }
      return { ...next, notifications: notifyInApp(next, [request.userId], action.yes ? "groupConfirmed" : "groupDeclined", { name: firstNameOf(state, me), title: stay.title }, `${request.id}-${me}-${action.yes ? "yes" : "no"}`, stay.id) };
    }

    case "groupRemoveMember": {
      const request = state.joinRequests.find((r) => r.id === action.requestId);
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request?.members || !stay || request.userId !== me || action.index <= 0 || !request.members[action.index]) return state;
      const gone = request.members[action.index];
      const members = request.members.filter((_, i) => i !== action.index);
      // Accepted already: a removed person who hadn't confirmed gives their held spot back.
      const release = request.status === "accepted" && gone.status === "pending";
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, members: members.length > 1 ? members : undefined } : r)),
        stays: release ? state.stays.map((s) => (s.id === stay.id ? { ...s, spotsReserved: Math.max(0, (s.spotsReserved ?? 0) - 1) } : s)) : state.stays,
      };
    }

    case "groupAddLink": {
      const request = state.joinRequests.find((r) => r.id === action.requestId);
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request || !stay || request.userId !== me || request.status !== "pending") return state;
      const members = membersOf(request);
      if (members.length >= openSpots(stay)) return state;
      return { ...state, joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, members: [...members, { inviteToken: action.token, status: "pending" }], expiresAt: r.expiresAt ?? groupExpiry(r.createdAt) } : r)) };
    }

    case "groupContinueAlone": {
      const request = state.joinRequests.find((r) => r.id === action.requestId);
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request?.members || !stay || request.userId !== me) return state;
      const now = new Date(action.at).getTime();
      const out = request.members.filter((m, i) => i > 0 && m.status !== "confirmed");
      const members = request.members.filter((m, i) => i === 0 || m.status === "confirmed");
      const released = request.status === "accepted" ? out.filter((m) => !missed(m, request, now) || m.status === "pending").length : 0;
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, members: members.length > 1 ? members : undefined } : r)),
        stays: released ? state.stays.map((s) => (s.id === stay.id ? { ...s, spotsReserved: Math.max(0, (s.spotsReserved ?? 0) - released) } : s)) : state.stays,
      };
    }

    case "reserveSpot": {
      // Beta: a spot held without payment – like an accepted request (it takes a spot, it's under Going), but no payment and no chat yet.
      if (!me) return state;
      const stay = state.stays.find((s) => s.id === action.stayId);
      const already = state.joinRequests.some((r) => r.stayId === action.stayId && r.userId === me && r.status !== "declined" && r.status !== "expired");
      if (!stay || stay.hostId === me || already || openSpots(stay) === 0) return state;
      const request: JoinRequest = { id: action.id, stayId: stay.id, userId: me, message: "", status: "accepted", createdAt: action.at, reserved: true };
      return {
        ...state,
        joinRequests: [...state.joinRequests, request],
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled: s.spotsFilled + 1 } : s)),
      };
    }

    case "acceptRequest": {
      const request = state.joinRequests.find((r) => r.id === action.requestId);
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      // A waitlist request: onto the list, in the order it was asked (no spot changes hands).
      if (request && stay && request.status === "waitlist_requested") {
        return {
          ...state,
          joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "waitlisted" as const } : r)),
          notifications: notifyInApp(state, [request.userId], "waitlistAccepted", { title: stay.title }, `${request.id}-waitlisted`, stay.id),
        };
      }
      // Spots held by open invites aren't free. A group needs a spot for everyone still in it.
      const groupNow = new Date(action.systemMessage.createdAt).getTime();
      if (!request || !stay || request.status !== "pending" || openSpots(stay) < Math.max(1, groupSpots(request, groupNow))) {
        return state;
      }
      // A group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): the whole group is in – the confirmed join now (each their own
      // request and their own share), the not yet confirmed keep a held spot until the group's 48 hours run out.
      const confirmedOthers = request.members ? request.members.slice(1).filter((m) => m.status === "confirmed" && m.userId).map((m) => m.userId!) : [];
      const held = request.members ? request.members.slice(1).filter((m) => m.status === "pending" && !missed(m, request, groupNow)).length : 0;
      if (confirmedOthers.length || held) {
        const joined = [request.userId, ...confirmedOthers];
        const filled = stay.spotsFilled + joined.length;
        const groupMessage = { ...action.systemMessage, threadId: crewThreadId(stay.id) };
        const extraRequests: JoinRequest[] = confirmedOthers.map((u) => ({ id: `${request.id}-${u}`, stayId: stay.id, userId: u, message: "", status: "accepted", createdAt: groupMessage.createdAt, pairedWith: request.id }));
        return {
          ...state,
          joinRequests: [...state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "accepted" as const, acceptedAt: groupMessage.createdAt } : r)), ...extraRequests.map((r) => ({ ...r, acceptedAt: groupMessage.createdAt }))],
          payments:
            stay.accommodationStatus === "locked" && stay.pricePerPerson
              ? [...state.payments, ...joined.map((u) => ({ id: `pay-${stay.id}-${u}`, ...paymentFor(stay, u, stay.pricePerPerson!, request), status: "pending" as const }))]
              : state.payments,
          stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled: filled, spotsReserved: (s.spotsReserved ?? 0) + held } : s)),
          threads: joined.reduce((threads, u) => threadsAfterJoin({ ...state, threads }, stay, u, { ...groupMessage, id: `${groupMessage.id}-${u}` }, filled >= stay.spotsTotal), state.threads),
          notifications: notifyInApp(state, joined, "accepted", { title: stay.title }, groupMessage.id, stay.id, undefined, { href: `/houses/${stay.id}` }),
          events: [...state.events, event(groupMessage.id, "request_accepted", groupMessage.createdAt, { houseId: stay.id, userId: request.userId, ...attributionOf(request) })],
        };
      }
      const spotsFilled = stay.spotsFilled + 1;
      const systemMessage = { ...action.systemMessage, threadId: crewThreadId(stay.id) };
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "accepted", acceptedAt: action.systemMessage.createdAt } : r)),
        // Joining a locked House means owing a share like everyone else.
        payments:
          stay.accommodationStatus === "locked" && stay.pricePerPerson
            ? [
                ...state.payments,
                {
                  id: `pay-${stay.id}-${request.userId}`,
                  ...paymentFor(stay, request.userId, stay.pricePerPerson, request),
                  status: "pending",
                },
              ]
            : state.payments,
        // Only the spot count changes – whether the House keeps taking requests is the host's call.
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled } : s)),
        // The first confirmed join creates the House thread (see threadsAfterJoin).
        threads: threadsAfterJoin(state, stay, request.userId, systemMessage, spotsFilled >= stay.spotsTotal),
        notifications: notifyInApp(
          // The last spot taken: the whole crew hears it's complete.
          spotsFilled >= stay.spotsTotal
            ? { ...state, notifications: notifyInApp(state, [...crewIds(state, stay), request.userId], "crewFull", { title: stay.title }, `${systemMessage.id}-full`, stay.id) }
            : state,
          [request.userId],
          "accepted",
          { title: stay.title },
          systemMessage.id,
          stay.id,
          undefined,
          // The host said yes: straight to the checkout (CLAUDE.md "Bezahlen im Stripe-Testmodus") when the House has a price.
          { href: `/houses/${stay.id}` },
        ),
        events: [
          ...state.events,
          event(systemMessage.id, "request_accepted", systemMessage.createdAt, { houseId: stay.id, userId: request.userId, ...attributionOf(request) }),
        ],
      };
    }

    case "declineRequest": {
      const request = state.joinRequests.find((r) => r.id === action.requestId && (r.status === "pending" || r.status === "waitlist_requested"));
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request || !stay) return state;
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, status: "declined" } : r)),
        notifications: notifyInApp(state, [request.userId], "declined", { title: stay.title }, `${request.id}-declined`, stay.id, undefined, { href: "/you?tab=past" }),
      };
    }

    case "sendMessage": {
      if (!me) return state;
      const thread = state.threads.find((t) => t.id === action.threadId);
      const stay = thread && state.stays.find((s) => s.id === thread.houseId);
      const preview = action.message.text.trim().slice(0, 80) || "📎";
      return {
        ...state,
        threads: updateThread(state.threads, action.threadId, (t) => ({
          ...t,
          messages: [...t.messages, { ...action.message, threadId: action.threadId, senderId: me }],
        })),
        // Your own message is read by definition.
        lastReadAt: { ...state.lastReadAt, [action.threadId]: action.message.createdAt },
        // Everyone else in the chat gets a notification that leads to it.
        notifications: thread
          ? notifyInApp(state, thread.participantIds.filter((id) => id !== me), "newMessage", { name: firstNameOf(state, me), title: stay?.title ?? "", preview }, action.message.id, stay?.id, thread.id)
          : state.notifications,
      };
    }

    case "createThread":
      return { ...state, threads: [...state.threads, action.thread] };

    case "simpuloNotice": {
      if (!me) return state;
      const id = `${SIMPULO_THREAD_ID}-${me}`;
      const existing = state.threads.find((t) => t.id === id);
      if (existing?.messages.some((m) => m.id === action.id)) return state;
      const message: Message = { id: action.id, threadId: id, senderId: "system", text: "", card: action.card, createdAt: action.at };
      const threads = existing
        ? updateThread(state.threads, id, (t) => ({ ...t, messages: [...t.messages, message] }))
        : [...state.threads, { id, type: "support" as const, participantIds: [me], messages: [message] }];
      return { ...state, threads };
    }

    case "setWhoLived": {
      // Only the House's host; the step is done once.
      const stay = state.stays.find((s) => s.id === action.houseId);
      if (!me || !stay || stay.hostId !== me) return state;
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, notLivedHere: action.notLivedHere.filter((id) => id !== me) } : s)),
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          return { ...u, settings: { ...settings, arc: { ...settings.arc, [stay.id]: { ...(settings.arc?.[stay.id] ?? {}), whoLived: "done" } } } };
        }),
      };
    }

    case "giveNods": {
      // Up to KNOWN_FOR_PER_PERSON labels per person, only people of this House (not yourself); then the step is done – once per House.
      if (!me) return state;
      const meUser = state.users.find((u) => u.id === me);
      if (settingsOf(meUser).arc?.[action.houseId]?.nod === "done") return state;
      const stay = state.stays.find((s) => s.id === action.houseId);
      if (!stay) return state;
      const crew = new Set(getCrew(state, stay).map((u) => u.id));
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id === me) {
            const settings = settingsOf(u);
            return { ...u, settings: { ...settings, arc: { ...settings.arc, [action.houseId]: { ...(settings.arc?.[action.houseId] ?? {}), nod: "done" } } } };
          }
          const tags = (action.nods[u.id] ?? []).slice(0, KNOWN_FOR_PER_PERSON);
          if (!crew.has(u.id) || tags.length === 0) return u;
          const knownFor = { ...u.knownFor };
          for (const tag of tags) knownFor[tag] = (knownFor[tag] ?? 0) + 1;
          return { ...u, knownFor, knownForFrom: (u.knownForFrom ?? 0) + 1 };
        }),
      };
    }
    case "setArcStep": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const house = { ...(settings.arc?.[action.houseId] ?? {}) };
          if (action.state === "open") delete house[action.stepId];
          else house[action.stepId] = action.state;
          const notes = action.note !== undefined ? { ...settings.arcNotes, [action.houseId]: { ...(settings.arcNotes?.[action.houseId] ?? {}), [action.stepId]: action.note } } : settings.arcNotes;
          return { ...u, settings: { ...settings, arc: { ...settings.arc, [action.houseId]: house }, arcNotes: notes } };
        }),
      };
    }

    case "setIntention": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), intentions: { ...settingsOf(u).intentions, [action.houseId]: { ...action.intention, at: new Date().toISOString() } } } } : u)) };
    }

    case "setArrival": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const arrivals = { ...settingsOf(u).arrivals };
          if (action.arrival) arrivals[action.houseId] = action.arrival;
          else delete arrivals[action.houseId];
          return { ...u, settings: { ...settingsOf(u), arrivals } };
        }),
      };
    }

    case "setPractical": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, practical: { ...s.practical, ...action.patch, updatedAt: new Date().toISOString() } } : s)) };
    }

    case "setArrived": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const arrived = { ...settingsOf(u).arrived };
          if (action.arrived) arrived[action.houseId] = action.at ?? new Date().toISOString();
          else delete arrived[action.houseId];
          return { ...u, settings: { ...settingsOf(u), arrived } };
        }),
      };
    }

    case "startFirstNight": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || stay.firstNightStartedAt) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, firstNightStartedAt: action.at ?? new Date().toISOString() } : s)) };
    }

    case "voteAgreement": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.agreement?.confirmedAt) return state;
      const inCrew = stay.hostId === me || state.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted");
      if (!inCrew) return state;
      const votes = { ...stay.agreement?.votes, [action.questionId]: { ...(stay.agreement?.votes[action.questionId] ?? {}), [me]: action.option } };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, agreement: { ...s.agreement, votes } } : s)) };
    }

    case "confirmAgreement": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, agreement: { votes: s.agreement?.votes ?? {}, confirmedAt: new Date().toISOString() } } : s)) };
    }

    case "voteMoment": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me) return state;
      const day = { ...(stay.dayMoments?.[action.day] ?? {}), [me]: action.in };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, dayMoments: { ...s.dayMoments, [action.day]: day } } : s)) };
    }

    case "votePeak": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.peak?.hostText) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, peak: { ...s.peak, votes: { ...s.peak?.votes, [me]: action.in } } } : s)) };
    }

    case "setHostPeak": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, peak: { ...s.peak, hostText: action.text, hostDate: action.date } } : s)) };
    }

    case "setHalftime": {
      if (!me) return state;
      const score = Math.min(5, Math.max(1, Math.round(action.score)));
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), halftime: { ...settingsOf(u).halftime, [action.houseId]: { score, help: action.help, at: new Date().toISOString() } } } } : u)) };
    }

    case "setAfter": {
      if (!me) return state;
      const stay = state.stays.find((s) => s.id === action.houseId);
      if (!stay) return state;
      // Only the crew can be chosen; never yourself.
      const crew = new Set(getCrew(state, stay).map((u) => u.id));
      const again = action.after.again.filter((id) => id !== me && crew.has(id));
      const after: ArcAfter = { ...action.after, again, at: new Date().toISOString() };
      // The host doesn't rate their own House.
      if (stay.hostId === me) {
        delete after.ratings;
        delete after.note;
        delete after.tip;
        delete after.tipPublic;
      }
      if (!after.tip) delete after.tipPublic;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), after: { ...settingsOf(u).after, [action.houseId]: after } } } : u)) };
    }

    case "setClosingLed": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || !stay.hostFeePerPerson) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, closingLed: action.led || undefined } : s)) };
    }

    case "setThirty": {
      const stay = state.stays.find((s) => s.id === action.houseId);
      if (!me || !stay || !getCrew(state, stay).some((u) => u.id === me)) return state;
      const still = action.thirty.still?.trim().slice(0, 200) || undefined;
      // A story needs words.
      const thirty: ArcThirty = { still, inTouch: action.thirty.inTouch, story: Boolean(still && action.thirty.story) || undefined, at: new Date().toISOString() };
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), thirty: { ...settingsOf(u).thirty, [action.houseId]: thirty } } } : u)) };
    }

    case "addMemories": {
      if (!me) return state;
      const items = action.items.filter((m) => {
        const stay = state.stays.find((s) => s.id === m.houseId);
        return m.userId === me && m.crewConsent === true && stay && getCrew(state, stay).some((u) => u.id === me);
      });
      return items.length ? { ...state, memories: [...state.memories, ...items] } : state;
    }

    case "removeMemory": {
      const stay = state.stays.find((s) => s.id === action.memory.houseId);
      if (!me || !stay || !getCrew(state, stay).some((u) => u.id === me)) return state;
      const removed: HouseMemory = { ...action.memory, removedAt: action.at, removedBy: action.memory.userId === me ? "uploader" : "pictured" };
      return { ...state, memories: [...state.memories.filter((m) => m.id !== action.memory.id), removed] };
    }

    case "setCrewWords": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || !getCrew(state, stay).some((u) => u.id === me)) return state;
      const words = { ...stay.crewWords };
      if (action.text.trim()) words[me] = { text: action.text.trim().slice(0, 280), at: new Date().toISOString() };
      else delete words[me];
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, crewWords: words } : s)) };
    }

    case "setGroupPhoto": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || !getCrew(state, stay).some((u) => u.id === me)) return state;
      if (action.src === null) {
        if (stay.groupPhoto && stay.groupPhoto.by !== me) return state;
        return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, groupPhoto: undefined } : s)) };
      }
      const crewIds = new Set(getCrew(state, stay).map((u) => u.id));
      const tagged = [...new Set(action.tagged.filter((id) => crewIds.has(id)))];
      const photo: GroupPhoto = { src: action.src, by: me, at: new Date().toISOString(), tagged, confirmed: tagged.includes(me) ? [me] : [], declined: [] };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, groupPhoto: photo } : s)) };
    }

    case "answerGroupPhoto": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const photo = stay?.groupPhoto;
      if (!stay || !photo || !me || !photo.tagged.includes(me)) return state;
      const confirmed = photo.confirmed.filter((id) => id !== me);
      const declined = photo.declined.filter((id) => id !== me);
      const next: GroupPhoto = { ...photo, confirmed: action.yes ? [...confirmed, me] : confirmed, declined: action.yes ? declined : [...declined, me] };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, groupPhoto: next } : s)) };
    }

    case "revealChosen": {
      if (!me || action.otherIds.length === 0) return state;
      const pairs = action.otherIds.flatMap((other) => [
        [me, other],
        [other, me],
      ]);
      let livedWith = state.livedWith;
      for (const [userId, otherUserId] of pairs) {
        const entry = livedWith.find((l) => l.userId === userId && l.otherUserId === otherUserId && l.houseId === action.houseId);
        if (entry?.confirmedAt) continue;
        livedWith = entry
          ? livedWith.map((l) => (l === entry ? { ...l, confirmedAt: action.at } : l))
          : [...livedWith, { userId, otherUserId, houseId: action.houseId, endedAt: action.endedAt, confirmedAt: action.at }];
      }
      return livedWith === state.livedWith ? state : { ...state, livedWith };
    }

    case "autoStartHouse": {
      // One House per search: a search already in a forming House starts nothing new.
      const from = action.stay.formingFrom ?? [];
      if (state.stays.some((st) => st.formingFrom?.some((id) => from.includes(id)))) return state;
      const members = [...new Set(action.memberIds)].filter((id) => id !== action.stay.hostId);
      const requests = members.map<JoinRequest>((userId) => ({ id: `fr-${action.stay.id}-${userId}`, stayId: action.stay.id, userId, message: "", status: "accepted", createdAt: action.at }));
      const everyone = [action.stay.hostId, ...members];
      const notes = inAppRecords(everyone, { key: "autoStarted", values: { title: action.stay.title }, eventId: `auto-${action.stay.id}`, stayId: action.stay.id, href: `/house/${action.stay.slug}` }, action.at);
      return { ...state, stays: [...state.stays, action.stay], joinRequests: [...state.joinRequests, ...requests], notifications: [...notes, ...state.notifications] };
    }

    case "openFormingHouse": {
      // Any member (host or accepted) opens it: request to join from now on, listed on Explore.
      const stay = state.stays.find((st) => st.id === action.stayId);
      if (!stay?.forming || !me) return state;
      const member = stay.hostId === me || state.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted");
      if (!member) return state;
      return { ...state, stays: state.stays.map((st) => (st.id === stay.id ? { ...st, forming: false, joinMode: "request", status: "published", acceptingRequests: true } : st)) };
    }

    case "patchHouse": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me) return state;
      const patch = { ...action.patch, ...(action.patch.title !== undefined && { title: action.patch.title.trim() || stay.title }) };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, ...patch } : s)) };
    }

    case "shareIdea":
    case "withdrawIdea":
    case "reviewIdea": {
      // Sharing as an idea (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): the series' – every season of the host's own. Share and
      // withdraw only the host; the review the admin (Admin › Explore-Kuration › Ideen prüfen).
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me) return state;
      if (action.type !== "reviewIdea" && stay.hostId !== me) return state;
      const id = stay.seriesId ?? stay.id;
      const same = (s: Stay) => (s.seriesId ?? s.id) === id && s.hostId === stay.hostId;
      const next = (s: Stay): Stay | null => {
        if (action.type === "shareIdea") return { ...s, idea: { status: "pending", consent: { at: action.at, textVersion: action.textVersion }, runs: s.idea?.runs ?? 0, sharedAt: action.at } };
        if (!s.idea) return null;
        if (action.type === "withdrawIdea") return { ...s, idea: { ...s.idea, status: "withdrawn", rejectedAt: undefined } };
        if (s.idea.status !== "pending") return null;
        return { ...s, idea: action.approve ? { ...s.idea, status: "approved" } : { ...s.idea, status: "withdrawn", rejectedAt: action.at } };
      };
      return { ...state, stays: state.stays.map((s) => (same(s) ? (next(s) ?? s) : s)) };
    }

    case "claimSharePaid": {
      const pay = state.payments.find((p) => p.id === action.paymentId);
      if (!pay || !me || pay.userId !== me || pay.status !== "pending") return state;
      return { ...state, payments: state.payments.map((p) => (p.id === pay.id ? { ...p, claimedPaidAt: action.at } : p)) };
    }

    case "confirmSharePaid": {
      const pay = state.payments.find((p) => p.id === action.paymentId);
      const stay = pay && state.stays.find((s) => s.id === pay.stayId);
      if (!pay || !stay || !me || stay.hostId !== me || pay.status !== "pending") return state;
      return { ...state, payments: state.payments.map((p) => (p.id === pay.id ? { ...p, status: "paid" as const, paidAt: action.at } : p)) };
    }

    case "addHouseTask": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const title = action.title.trim();
      if (!stay || !me || !title || !(stay.hostId === me || isCrewMember(state, stay, me))) return state;
      const task: HouseTodo = { id: action.id, title, done: false, createdBy: me, createdAt: action.at };
      const stays = state.stays.map((s) => (s.id === stay.id ? { ...s, tasks: [...(s.tasks ?? []), task] } : s));
      // The House chat gets a card linking to Plan.
      const threadId = crewThreadId(stay.id);
      const hasThread = state.threads.some((t) => t.id === threadId);
      const message: Message = { id: `card-${action.id}`, threadId, senderId: me, text: "", createdAt: action.at, card: { kind: "task", taskId: action.id, title } };
      return { ...state, stays, threads: hasThread ? updateThread(state.threads, threadId, (t) => ({ ...t, messages: [...t.messages, message] })) : state.threads };
    }

    // Instant join (CLAUDE.md "Beitreten und Bezahlen getrennt"): an open House makes you a member right away – no payment, no host
    // decision. The same checks as a request; the House chat welcomes you ("… joined", the welcome line).
    case "joinInstant": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId === me || joinModeOf(stay) !== "open" || !stay.acceptingRequests || openSpots(stay) < 1) return state;
      if (state.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted")) return state;
      const user = state.users.find((u) => u.id === me);
      if (settingsOf(state.users.find((u) => u.id === stay.hostId)).blockedUserIds.includes(me)) return state;
      if (audienceFit(stay, user) === "blocked") return state;
      if (getOpenSpotsFor(stay, user?.gender, getCrew(state, stay).map((u) => u.gender)) === 0) return state;
      const attribution = attributionFor(state, me, { ...firstTouch() } as JoinRequest);
      const request: JoinRequest = { id: action.id, stayId: stay.id, userId: me, message: "", status: "accepted", createdAt: action.at, acceptedAt: action.at, ...attribution };
      const filled = stay.spotsFilled + 1;
      const nextStay = { ...stay, spotsFilled: filled };
      const base = { ...state, joinRequests: [...state.joinRequests.filter((r) => !(r.stayId === stay.id && r.userId === me && r.status === "pending")), request] };
      let threads = threadsAfterJoin(base, nextStay, me, { id: `${action.id}-joined`, createdAt: action.at }, filled >= stay.spotsTotal);
      threads = postToHouse(threads, stay.id, [systemLine({ id: `${action.id}-welcome`, createdAt: action.at }, crewThreadId(stay.id), "welcome", { name: firstNameOf(state, me) })]);
      // Shares already requested: the newcomer owes theirs too, within the same window.
      const owes = stay.sharesRequestedAt && stay.sharePerPerson ? [{ id: `pay-${stay.id}-${me}`, ...paymentFor(stay, me, stay.sharePerPerson, request), status: "pending" as const }] : [];
      return {
        ...base,
        stays: state.stays.map((s) => (s.id === stay.id ? nextStay : s)),
        payments: [...state.payments, ...owes],
        threads,
        notifications: notifyInApp(state, [stay.hostId], "memberJoined", { name: firstNameOf(state, me), title: stay.title }, `${action.id}-host`, stay.id),
        events: [...state.events, event(action.id, "request_sent", action.at, { houseId: stay.id, userId: me, ...attribution })],
      };
    }
    // "Request shares" (host): from now every member owes their share – a pending payment each, PAY_DEADLINE_H hours to pay (the window
    // in settlePayments), the rent card in the House chat, "Pay your share" in Needs you.
    case "requestShares": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || action.amountPerPerson <= 0) return state;
      const members = crewIds(state, stay).filter((u) => u !== stay.hostId);
      const owing = members.filter((u) => !state.payments.some((p) => p.stayId === stay.id && p.userId === u && p.status !== "refunded"));
      const attribution = (u: string) => state.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === u && r.status === "accepted") ?? ({} as JoinRequest);
      const due = new Date(Date.parse(action.at) + PAYMENT_WINDOW_HOURS * HOUR_MS).toISOString();
      const card: Message = { id: action.id, createdAt: action.at, threadId: crewThreadId(stay.id), senderId: "system", text: "", card: { kind: "payment", amountPerPerson: action.amountPerPerson, currency: stay.currency, deadline: due } };
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, sharesRequestedAt: action.at, sharePerPerson: action.amountPerPerson, paymentDueAt: due } : s)),
        payments: [...state.payments, ...owing.map((u) => ({ id: `pay-${stay.id}-${u}`, ...paymentFor(stay, u, action.amountPerPerson, attribution(u)), status: "pending" as const }))],
        threads: postToHouse(state.threads, stay.id, [card]),
        notifications: notifyInApp(state, owing, "paymentDue", { title: stay.title }, `${action.id}-due`, stay.id, undefined, { href: `/houses/${stay.id}?movein=${stay.id}` }),
      };
    }
    case "changeSpots": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || stay.startDate <= action.at.slice(0, 10)) return state;
      const total = stay.spotsTotal + action.delta;
      // Only a free spot goes (never one of the crew or one held by an invite); the limits from config/policies.ts.
      const taken = crewInOf(state, stay) + heldInvites(state.joinRequests, stay.id).length;
      if (total < Math.max(SPOTS_LIMITS.min, taken) || total > SPOTS_LIMITS.max) return state;
      const next = { ...stay, spotsTotal: total };
      const price = housePricePerPerson(next, next.currency);
      const threadId = crewThreadId(stay.id);
      const hasThread = state.threads.some((t) => t.id === threadId);
      const message: Message = { id: `card-${action.id}`, threadId, senderId: "system", text: "", createdAt: action.at, card: { kind: "spots", change: action.delta > 0 ? "added" : "removed", total, price: price?.amount ?? null, currency: next.currency } };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? next : s)), threads: hasThread ? updateThread(state.threads, threadId, (t) => ({ ...t, messages: [...t.messages, message] })) : state.threads };
    }

    case "updateHouseTask": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || !(stay.hostId === me || isCrewMember(state, stay, me))) return state;
      const { assigneeId, done } = action.patch;
      const tasks = (stay.tasks ?? []).map((tk) =>
        tk.id !== action.taskId ? tk : { ...tk, ...(done !== undefined && { done }), ...(assigneeId !== undefined && { assigneeId: assigneeId ?? undefined }) },
      );
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, tasks } : s)) };
    }

    case "sendChatCard": {
      if (!me) return state;
      const message: Message = { id: action.id, threadId: action.threadId, senderId: me, text: "", createdAt: action.at, card: action.card };
      return { ...state, threads: updateThread(state.threads, action.threadId, (t) => ({ ...t, messages: [...t.messages, message] })), lastReadAt: { ...state.lastReadAt, [action.threadId]: action.at } };
    }

    case "nudgeCard": {
      const thread = state.threads.find((th) => th.id === action.threadId);
      const message = thread?.messages.find((m) => m.id === action.messageId);
      const card = message?.card;
      const stay = thread && state.stays.find((st) => st.id === thread.houseId);
      if (!thread || !message || !stay || !card || (card.kind !== "payment" && card.kind !== "cost")) return state;
      if (card.nudgedAt && Date.parse(action.at) - Date.parse(card.nudgedAt) < 24 * HOUR_MS) return state;
      const open = Object.keys(action.amounts).filter((id) => id !== me);
      if (open.length === 0) return state;
      const threads = updateThread(state.threads, thread.id, (t) => ({ ...t, messages: t.messages.map((m) => (m.id === message.id ? { ...m, card: { ...card, nudgedAt: action.at } } : m)) }));
      let notifications = state.notifications;
      const name = firstNameOf(state, me ?? "");
      for (const id of open) {
        const next = { ...state, notifications };
        notifications =
          card.kind === "payment"
            ? notifyInApp(next, [id], "hostRemindedGuest", { host: name, title: stay.title }, `nudge-${message.id}-${id}-${action.at}`, stay.id, undefined, { href: `/houses/${stay.id}?movein=${stay.id}` })
            : notifyInApp(next, [id], "costNudge", { name, what: card.title, amount: action.amounts[id], title: stay.title }, `nudge-${message.id}-${id}-${action.at}`, stay.id, thread.id);
      }
      return { ...state, threads, notifications };
    }

    case "confirmSavedSearch":
      return { ...state, savedSearches: state.savedSearches.map((s) => (s.confirmToken === action.token && !s.confirmedAt ? { ...s, confirmedAt: action.at } : s)) };

    case "devAccept": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (APP_MODE !== "dev" || !stay || !me || stay.hostId === me) return state;
      if (state.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted")) return state;
      const at = action.message.createdAt;
      const request: JoinRequest = { id: `dev-${stay.id}-${me}`, stayId: stay.id, userId: me, message: "", status: "accepted", createdAt: at };
      const spotsFilled = Math.min(stay.spotsTotal, stay.spotsFilled + 1);
      return {
        ...state,
        joinRequests: [...state.joinRequests.filter((r) => !(r.stayId === stay.id && r.userId === me)), request],
        payments: state.payments.filter((p) => !(p.stayId === stay.id && p.userId === me)),
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, spotsFilled } : s)),
        threads: threadsAfterJoin(state, stay, me, action.message, false),
      };
    }

    case "payDeposit": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId === me) return state;
      const existing = state.payments.find((p) => p.stayId === stay.id && p.userId === me && p.status !== "refunded");
      const at = action.message.createdAt;
      const request = state.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted");
      if (!existing && !request) return state;
      if (existing?.status === "paid" && existing.checkout) return state;
      const share = action.record.total - action.record.fee - action.record.hostFee;
      const base: Payment = existing ?? { id: `pay-${stay.id}-${me}`, ...paymentFor(stay, me, share, request!), status: "pending" };
      const paid: Payment = { ...base, status: "paid", paidAt: at, checkout: action.record };
      const card: Message = { id: action.message.id, createdAt: at, threadId: crewThreadId(stay.id), senderId: "system", text: "", card: { kind: "deposit", userId: me, amount: action.record.deposit, currency: stay.currency, restOn: action.record.restOn } };
      return {
        ...state,
        payments: existing ? state.payments.map((p) => (p.id === existing.id ? paid : p)) : [...state.payments, paid],
        threads: postToHouse(state.threads, stay.id, [card]),
        notifications: notifyInApp(state, crewIds(state, stay).filter((id) => id !== me), "paid", { title: stay.title, name: firstNameOf(state, me) }, action.message.id, stay.id),
        events: [...state.events, event(action.message.id, "payment_completed", at, { houseId: stay.id, userId: me, amount: action.record.deposit, revenue: 0, currency: stay.currency, ...attributionOf(paid) })],
      };
    }

    case "updateCheckout": {
      const payment = state.payments.find((p) => p.id === action.paymentId);
      const stay = payment && state.stays.find((s) => s.id === payment.stayId);
      if (!payment?.checkout || !stay) return state;
      const checkout = { ...payment.checkout, ...action.patch };
      const refunded = (checkout.refunds ?? []).reduce((a, r) => a + r.amount, 0);
      const paidIn = checkout.deposit + (checkout.restStatus === "paid" ? (checkout.rest ?? 0) : 0);
      const next: Payment = { ...payment, checkout, ...(refunded > 0 && { refundedAmount: refunded, ...(refunded >= paidIn && { status: "refunded" as const }) }) };
      const values = { title: stay.title, amount: action.amount ?? "" };
      const notifications =
        action.notice === "restFailed"
          ? notifyInApp(state, [payment.userId], "restFailed", values, `rest-${payment.id}-${action.at}`, stay.id, undefined, { href: `/houses/${stay.id}?movein=${stay.id}&rest=1` })
          : action.notice === "restPaid"
            ? notifyInApp(state, [payment.userId], "restPaid", values, `rest-${payment.id}-${action.at}`, stay.id)
            : action.notice === "refund"
              ? notifyInApp(state, [payment.userId], "checkoutRefund", values, `refund-${payment.id}-${action.at}`, stay.id)
              : state.notifications;
      return { ...state, payments: state.payments.map((p) => (p.id === payment.id ? next : p)), notifications };
    }

    case "updateChatCard":
      return { ...state, threads: updateThread(state.threads, action.threadId, (t) => ({ ...t, messages: t.messages.map((m) => (m.id === action.messageId ? { ...m, card: action.card } : m)) })) };

    case "lotteryChoose": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || !crewIds(state, stay).includes(me) || stay.lottery?.mode) return state;
      const l = stay.lottery ?? { choices: {} };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, lottery: { ...l, choices: { ...l.choices, [me]: action.choice }, firstAt: l.firstAt ?? action.at } } : s)) };
    }

    case "pickRoom": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me) return state;
      const crew = crewIds(state, stay);
      const rooms = roomCountOf(stay);
      const picks = stay.roomPicks ?? {};
      // In the drawn order; each room once; once you have one it's yours.
      if (!crew.includes(me) || picks[me] !== undefined || action.room < 0 || action.room >= rooms || Object.values(picks).includes(action.room)) return state;
      const turn = nextPicker(stay, crew);
      if (turn && turn !== me) return state;
      const next = { ...stay, roomPicks: { ...picks, [me]: action.room } };
      const after = nextPicker(next, crew);
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? next : s)),
        notifications: after ? notifyInApp(state, [after], "roomPickTurn", { title: stay.title }, `pick-${stay.id}-${after}`, stay.id) : state.notifications,
      };
    }

    case "lotteryRedraw": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay?.lottery?.order?.length || !me || !crewIds(state, stay).includes(me)) return state;
      const redraw = stay.lottery.redraw ?? [];
      const next = redraw.includes(me) ? redraw.filter((id) => id !== me) : [...redraw, me];
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, lottery: { ...s.lottery!, redraw: next } } : s)) };
    }

    case "drawLottery": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me) return state;
      const crew = crewIds(state, stay);
      const l = stay.lottery ?? { choices: {} };
      // A re-draw only when everyone agreed; the order must be exactly the crew.
      if (l.mode && !(l.mode === "draw" && crew.every((id) => l.redraw?.includes(id)))) return state;
      if (action.order.length !== crew.length || !crew.every((id) => action.order.includes(id))) return state;
      // Everyone chose "We'll sort it out ourselves": no order.
      const mode = l.mode ? "draw" : lotteryMode(stay, crew);
      const order = mode === "self" ? [] : action.order;
      const card: Message = { id: action.id, createdAt: action.at, threadId: crewThreadId(stay.id), senderId: "system", text: "", card: { kind: "lottery", order } };
      const first = order[0];
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, lottery: { ...l, mode, order, drawnAt: action.at, redraw: [] } } : s)),
        ...(first && { notifications: notifyInApp(state, [first], "roomPickTurn", { title: stay.title }, `pick-${stay.id}-${first}`, stay.id) }),
        threads: postToHouse(state.threads, stay.id, [card]),
      };
    }

    case "pickPlace": {
      const thread = state.threads.find((t) => t.id === action.threadId);
      const stay = thread && state.stays.find((s) => s.id === thread.houseId);
      const chosen = thread?.messages.find((m) => m.id === action.messageId)?.card;
      if (!thread || !stay || stay.hostId !== me || chosen?.kind !== "place") return state;
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === stay.id ? { ...s, accommodationLink: chosen.url } : s)),
        threads: updateThread(state.threads, action.threadId, (t) => ({
          ...t,
          messages: t.messages.map((m) => (m.card?.kind === "place" ? { ...m, card: { ...m.card, picked: m.id === action.messageId, notPicked: m.id !== action.messageId } } : m)),
        })),
      };
    }

    case "answerMessageRequest":
      return {
        ...state,
        threads: updateThread(state.threads, action.threadId, (t) => (action.accept ? { ...t, requestAcceptedAt: action.at, requestDeclinedAt: undefined } : { ...t, requestDeclinedAt: action.at })),
      };

    case "toggleMuteThread": {
      const me = state.currentUserId;
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const muted = settingsOf(u).mutedThreads ?? [];
          const next = muted.includes(action.threadId) ? muted.filter((id) => id !== action.threadId) : [...muted, action.threadId];
          return { ...u, settings: { ...settingsOf(u), mutedThreads: next.length ? next : undefined } };
        }),
      };
    }
    case "setArcMuted": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), arcMuted: action.muted || undefined } } : u)) };
    }

    case "agree": {
      if (!me || !action.records.length) return state;
      const user = state.users.find((u) => u.id === me);
      // The first Terms ever = the account was just made: "Welcome to Simpulo" (catalogue "welcome": in-app + email).
      const firstTerms = action.records.some((r) => r.kind === "terms") && !(settingsOf(user).consents ?? []).some((c) => c.kind === "terms");
      const next = { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), consents: [...(settingsOf(u).consents ?? []), ...action.records] } } : u)) };
      return firstTerms ? { ...next, notifications: notifyInApp(next, [me], "systemWelcome", {}, `welcome-${me}`, undefined, undefined, { href: "/settings/profile?setup=1" }) } : next;
    }

    case "resetConsents": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), consents: [] } } : u)) };
    }

    case "addFriend": {
      if (!me || me === action.otherId || !state.users.some((u) => u.id === action.otherId)) return state;
      const add = (list: string[] | undefined, id: string) => (list?.includes(id) ? list : [...(list ?? []), id]);
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, friendIds: add(u.friendIds, action.otherId) } : u.id === action.otherId ? { ...u, friendIds: add(u.friendIds, me) } : u)) };
    }

    case "setSharePromptsOff": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), sharePromptsOff: action.off } } : u)) };
    }

    case "recordReferral": {
      if (!me || me === action.otherId || !state.users.some((u) => u.id === action.otherId)) return state;
      if (settingsOf(state.users.find((u) => u.id === me)).referredBy) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), referredBy: action.otherId } } : u)) };
    }

    case "spendCredit": {
      if (!me || !(action.amount > 0)) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), creditUsed: Math.round(((settingsOf(u).creditUsed ?? 0) + action.amount) * 100) / 100 } } : u)) };
    }

    case "markNeedsSeen": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), lastSeenNeedsAt: action.at, seenNeeds: action.snapshot } } : u)) };
    }

    case "markHintSeen": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          return settings.seenHints?.includes(action.hint) ? u : { ...u, settings: { ...settings, seenHints: [...(settings.seenHints ?? []), action.hint] } };
        }),
      };
    }

    case "setAppearance": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), appearance: action.appearance } } : u)),
      };
    }

    case "setChatTheme": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          if (action.threadId === null) return { ...u, settings: { ...settings, chatTheme: action.theme ?? undefined } };
          const chatThemes = { ...settings.chatThemes };
          if (action.theme === null) delete chatThemes[action.threadId];
          else chatThemes[action.threadId] = action.theme;
          return { ...u, settings: { ...settings, chatThemes } };
        }),
      };
    }

    case "markThreadRead": {
      const current = state.lastReadAt[action.threadId];
      if (current && current >= action.at) return state;
      return {
        ...state,
        lastReadAt: { ...state.lastReadAt, [action.threadId]: action.at },
        // The member's own read mark on the chat (Firebase: threads/{id}/members/{uid}.lastReadAt).
        threads: me ? updateThread(state.threads, action.threadId, (t) => ({ ...t, lastReadAt: { ...t.lastReadAt, [me]: action.at } })) : state.threads,
      };
    }

    case "sessionRestored":
      return state.sessionRestored ? state : { ...state, sessionRestored: true };
    // Accepting numbers the host in order (the badge goes to the first FOUNDING_HOST.limit); taking it back frees the number.
    case "setFoundingHost": {
      const next = Math.max(0, ...state.users.map((u) => u.foundingHostNo ?? 0)) + 1;
      return { ...state, users: state.users.map((u) => (u.id === action.userId ? { ...u, foundingHost: action.on || undefined, foundingHostNo: action.on ? (u.foundingHostNo ?? next) : undefined } : u)) };
    }
    case "setHostTier":
      return { ...state, users: state.users.map((u) => (u.id === action.userId ? { ...u, hostTier: action.tier } : u)) };
    case "setAcceptingRequests":
      return {
        ...state,
        stays: state.stays.map((s) => (s.id === action.stayId ? { ...s, acceptingRequests: action.accepting } : s)),
      };

    case "lockAccommodation": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me) return state;
      const { lock, message } = action;
      return {
        ...withLock(state, stay, lock, action.patch, message.id),
        notifications: notifyInApp(state, crewIds(state, stay).filter((id) => id !== me), "locked", { title: stay.title, price: lock.perPerson, payBy: lock.payBy }, message.id, stay.id),
      };
    }

    case "castVote": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const field = VOTE_FIELD[action.kind];
      const vote = stay?.[field];
      if (!stay || !me || !vote || vote.decidedOptionId) return state;
      const memberIds = crewIds(state, stay);
      if (!memberIds.includes(me) || voteOutcome(vote, { memberIds, crewComplete: stay.spotsFilled >= stay.spotsTotal, today: action.at.slice(0, 10) }).state !== "open") return state;
      const options = vote.options.map((o) => ({ ...o, voterIds: o.id === action.optionId ? [...o.voterIds.filter((id) => id !== me), me] : o.voterIds.filter((id) => id !== me) }));
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, [field]: { ...vote, options } } : s)) };
    }

    case "closeVote": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const field = VOTE_FIELD[action.kind];
      const vote = stay?.[field];
      if (!stay || !me || stay.hostId !== me || !vote || vote.decidedOptionId) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, [field]: { ...vote, closedAt: action.at } } : s)) };
    }

    case "decideVote": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const field = VOTE_FIELD[action.kind];
      const vote = stay?.[field];
      if (!stay || !me || !vote || vote.decidedOptionId) return state;
      const outcome = voteOutcome(vote, { memberIds: crewIds(state, stay), crewComplete: stay.spotsFilled >= stay.spotsTotal, today: action.message.createdAt.slice(0, 10) });
      // The winner stands for anyone; a tie is the host's to break.
      const allowed = outcome.state === "won" ? outcome.optionId === action.optionId : outcome.state === "tie" && stay.hostId === me && outcome.optionIds.includes(action.optionId);
      const option = vote.options.find((o) => o.id === action.optionId);
      if (!allowed || !option) return state;
      const decided = { ...vote, decidedOptionId: option.id };
      const threadId = crewThreadId(stay.id);
      if (action.kind === "dates") {
        if (!option.startDate || !option.endDate) return state;
        const line = systemLine(action.message, threadId, "datesDecided", { date: option.startDate });
        return {
          ...state,
          stays: state.stays.map((s) => (s.id === stay.id ? { ...s, datesVote: decided, datesOpen: false, startDate: option.startDate!, endDate: option.endDate! } : s)),
          threads: state.threads.map((t) => (t.id === threadId ? { ...t, messages: [...t.messages, line] } : t)),
        };
      }
      if (!option.link || !option.pricePerPerson) return state;
      const total = option.pricePerPerson * stay.spotsTotal;
      const payBy = defaultPayBy(stay, new Date(action.message.createdAt));
      const lock: LockDetails = { link: option.link, title: previewForUrl(option.link, stay.title).title, total, spots: stay.spotsTotal, perPerson: option.pricePerPerson, payBy };
      const locked = withLock(state, { ...stay, accommodationVote: decided }, lock, { currency: stay.currency, totalPrice: total, payByDate: payBy, lockedAt: action.message.createdAt }, action.message.id);
      const line = systemLine(action.message, threadId, "accommodationDecided", {});
      return { ...locked, stays: locked.stays.map((s) => (s.id === stay.id ? { ...s, accommodationVote: decided } : s)), threads: locked.threads.map((t) => (t.id === threadId ? { ...t, messages: [...t.messages, line] } : t)) };
    }

    case "payShare": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      const mine = state.payments.find((p) => p.stayId === action.stayId && p.userId === me && p.status === "pending");
      if (!stay || !me || stay.accommodationStatus !== "locked" || !mine || paymentWaitsForCrew(stay)) return state;
      const payments = state.payments.map((p) => (p.id === mine.id ? { ...p, status: "paid" as const, paidAt: action.message.createdAt } : p));
      const name = firstNameOf(state, me);
      // Info only (CLAUDE.md "Houses-Badge mit Dropdown"): who paid is a system line in the House chat – never a Needs you entry.
      const { message } = action;
      return {
        ...state,
        payments,
        threads: postToHouse(state.threads, stay.id, [systemLine(message, crewThreadId(stay.id), "paid", { name })]),
        notifications: notifyInApp(state, crewIds(state, stay).filter((id) => id !== me), "paid", { title: stay.title, name }, message.id, stay.id),
        events: [
          ...state.events,
          event(message.id, "payment_completed", message.createdAt, {
            houseId: stay.id,
            userId: me,
            amount: mine.total,
            revenue: paymentSplit(mine.share, mine.hostFee, stay.currency).revenue,
            currency: stay.currency,
            ...attributionOf(mine),
          }),
        ],
      };
    }

    case "confirmBooking": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || stay.hostId !== me || stay.accommodationStatus !== "locked") return state;
      // The House's milestone, and with the booking the address is on the House page for the crew.
      const threadId = crewThreadId(stay.id);
      const lines = [
        systemLine(action.message, threadId, "bookingConfirmed", {}),
        systemLine({ id: `${action.message.id}-address`, createdAt: action.message.createdAt }, threadId, "addressShared", {}),
      ];
      return {
        ...state,
        stays: state.stays.map((s) =>
          s.id === stay.id ? { ...s, status: "booked", bookingConfirmedAt: action.message.createdAt, bookingProofUrl: action.proofUrl } : s,
        ),
        threads: postToHouse(state.threads, stay.id, lines),
        notifications: notifyInApp(state, crewIds(state, stay).filter((id) => id !== me), "bookingConfirmed", { title: stay.title }, `${action.message.id}-booked`, stay.id),
      };
    }

    case "resetPayments":
      return {
        ...state,
        payments: state.payments
          .filter((p) => p.stayId !== action.stayId || p.status !== "refunded")
          .map((p) => (p.stayId === action.stayId ? { ...p, status: "pending", paidAt: undefined } : p)),
        stays: state.stays.map((s) =>
          s.id === action.stayId
            ? { ...s, bookingConfirmedAt: undefined, bookingProofUrl: undefined, paymentDueAt: undefined, allPaidAt: undefined, status: s.status === "booked" ? "published" : s.status }
            : s,
        ),
      };

    case "toggleReaction": {
      if (!me) return state;
      return {
        ...state,
        threads: updateThread(state.threads, action.threadId, (t) => ({
          ...t,
          messages: t.messages.map((m) => {
            if (m.id !== action.messageId) return m;
            const reactions = m.reactions ?? [];
            const existing = reactions.find((r) => r.emoji === action.emoji);
            const next = existing
              ? reactions
                  .map((r) => (r.emoji === action.emoji ? { ...r, userIds: r.userIds.includes(me) ? r.userIds.filter((id) => id !== me) : [...r.userIds, me] } : r))
                  .filter((r) => r.userIds.length > 0)
              : [...reactions, { emoji: action.emoji, userIds: [me] }];
            return { ...m, reactions: next };
          }),
        })),
      };
    }

    case "setTyping":
      return { ...state, typing: { ...state.typing, [action.threadId]: action.userId } };

    case "confirmLivedWith":
      return {
        ...state,
        livedWith: state.livedWith.map((l) => (l.userId === state.currentUserId && l.otherUserId === action.otherUserId && !l.confirmedAt ? { ...l, confirmedAt: action.at } : l)),
      };

    case "toggleSaved": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const saved = u.savedStayIds ?? [];
          return { ...u, savedStayIds: saved.includes(action.stayId) ? saved.filter((id) => id !== action.stayId) : [...saved, action.stayId] };
        }),
      };
    }

    case "toggleHostAlert": {
      if (!me || action.hostId === me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const alerts = u.hostAlerts ?? [];
          return { ...u, hostAlerts: alerts.includes(action.hostId) ? alerts.filter((id) => id !== action.hostId) : [...alerts, action.hostId] };
        }),
      };
    }

    case "setNotification": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const group = { ...settings.notifications[action.group], [action.channel]: action.on };
          return { ...u, settings: { ...settings, notifications: { ...settings.notifications, [action.group]: group } } };
        }),
      };
    }

    case "unblockUser": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          return { ...u, settings: { ...settings, blockedUserIds: settings.blockedUserIds.filter((id) => id !== action.userId) } };
        }),
      };
    }

    case "removePerson": {
      if (!me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          const removed = settings.removedPeopleIds ?? [];
          return removed.includes(action.userId) ? u : { ...u, settings: { ...settings, removedPeopleIds: [...removed, action.userId] } };
        }),
      };
    }

    case "blockUser": {
      if (!me || action.userId === me) return state;
      return {
        ...state,
        users: state.users.map((u) => {
          if (u.id !== me) return u;
          const settings = settingsOf(u);
          if (settings.blockedUserIds.includes(action.userId)) return u;
          return { ...u, settings: { ...settings, blockedUserIds: [...settings.blockedUserIds, action.userId] } };
        }),
        // Their open requests to my Houses are declined right away.
        joinRequests: state.joinRequests.map((r) =>
          r.userId === action.userId && r.status === "pending" && state.stays.some((s) => s.id === r.stayId && s.hostId === me)
            ? { ...r, status: "declined" }
            : r,
        ),
      };
    }

    case "report": {
      if (!me) return state;
      const r = action.report;
      let context: Partial<Report> = {};
      if (r.target.kind === "user") context = { subjectId: r.target.id };
      else if (r.target.kind === "stay") context = { subjectId: state.stays.find((x) => x.id === r.target.id)?.hostId, stayId: r.target.id };
      else if (r.target.kind === "message") {
        const thread = state.threads.find((t) => t.messages.some((m) => m.id === r.target.id));
        const said = (thread?.messages ?? []).filter((m) => m.senderId !== "system" && !m.event);
        const at = said.findIndex((m) => m.id === r.target.id);
        // Only the reported message and up to 3 before and after it – copied now; the admin never sees the whole chat.
        const excerpt = at < 0 ? [] : said.slice(Math.max(0, at - REPORT_CONTEXT), at + REPORT_CONTEXT + 1).map((m) => ({ id: m.id, senderId: m.senderId, text: m.text, at: m.createdAt, ...(m.id === r.target.id && { reported: true as const }) }));
        context = { subjectId: said[at]?.senderId, stayId: thread?.houseId, excerpt };
      }
      const report: Report = { ...r, ...context, ...r.subjectId && { subjectId: r.subjectId }, ...r.stayId && { stayId: r.stayId }, reporterId: me, source: "app" };
      const blocked = r.blocked && report.subjectId && report.subjectId !== me;
      return {
        ...state,
        reports: [...state.reports, report],
        ...(blocked && { users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), blockedUserIds: [...new Set([...settingsOf(u).blockedUserIds, report.subjectId!])] } } : u)) }),
      };
    }

    // The public form (/report-content): with or without an account. The target was resolved from the link (lib/contentReport.ts); the
    // confirmation goes out at once (in-app with an account, the email in any case – sent by the caller).
    case "reportContent": {
      const report: Report = { ...action.report, reporterId: me ?? null, source: "form" };
      return {
        ...state,
        reports: [...state.reports, report],
        ...(me && { notifications: notifyInApp(state, [me], "reportReceived", {}, `${report.id}-received`) }),
      };
    }

    case "setOnboarding": {
      if (!me) return state;
      const user = state.users.find((u) => u.id === me);
      const next = { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), onboarding: { ...settingsOf(u).onboarding, ...action.patch } } } : u)) };
      // The guest onboarding finished: one tip for what's still missing (catalogue "profileTips") – a face photo first, else the ID check.
      if (action.patch.guest !== "done" || settingsOf(user).onboarding?.guest === "done" || !user) return next;
      // Never a call to verify while just looking around (CLAUDE.md "Verifizierung in zwei Stufen") – the photo tip only.
      const tip = user.photos.length < 2 ? "systemPhoto" : null;
      return tip ? { ...next, notifications: notifyInApp(next, [me], tip, {}, `tip-${tip}-${me}`, undefined, undefined, { href: tip === "systemPhoto" ? "/settings/profile?section=photos" : "/money" }) } : next;
    }

    case "announceTerms": {
      // A new Terms version for someone who agreed to an older one: once per version (catalogue "termsUpdate").
      if (!me || state.notifications.some((n) => n.eventId === `n-terms-${action.version}` && n.userId === me)) return state;
      return { ...state, notifications: notifyInApp(state, [me], "termsUpdated", { version: action.version }, `terms-${action.version}`, undefined, undefined, { href: "/terms" }) };
    }

    case "setEmailConsent": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), emailConsent: { ...DEFAULT_EMAIL_CONSENT, ...settingsOf(u).emailConsent, ...action.patch } } } : u)) };
    }

    case "setIntentAlerts": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), intentAlerts: { ...settingsOf(u).intentAlerts, ...action.patch } } } : u)) };
    }

    case "setQuietHours": {
      if (!me) return state;
      return { ...state, users: state.users.map((u) => (u.id === me ? { ...u, settings: { ...settingsOf(u), quietHours: action.quiet } } : u)) };
    }

    case "setCoHost": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.hostId !== me || action.userId === me) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, coHostId: action.userId ?? undefined } : s)) };
    }

    case "decideStart": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.hostId !== me) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, startDecision: "anyway" as const } : s)) };
    }

    case "decideHandover": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.hostId !== me) return state;
      if (action.decision === "pass" && (!action.toId || !crewAtEnd(stay, roomsOfRound(stay, state.joinRequests)).includes(action.toId))) return state;
      const handover = action.decision === "pass" ? { decision: "pass" as const, toId: action.toId, askedAt: action.at } : { decision: "end" as const };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, handover } : s)) };
    }

    case "declineHandover": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me || !nextHostAsk(stay, me, action.at.slice(0, 10))) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, handover: { ...s.handover!, declinedAt: action.at } } : s)) };
    }

    case "setCover": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || !me) return state;
      const crew = state.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted");
      if (stay.hostId !== me && !(crew && stay.crewCanSetCover)) return state;
      const photos = [action.src, ...(stay.photos ?? []).filter((p) => p !== action.src)];
      const photoInfo = { ...stay.photoInfo, [action.src]: { source: "own" as const, uploadedBy: me } };
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, photos, photoInfo } : s)) };
    }
    case "setCrewCanSetCover": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.hostId !== me) return state;
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, crewCanSetCover: action.on || undefined } : s)) };
    }
    case "startNextRound": {
      // The next round at the same place, without a gap: it starts the day the old one ends. Whoever stays keeps their room (a confirmed stay
      // to the new end); the other rooms are free and on Explore at once. A House without a saved place gets one now (the place's first rounds).
      const old = state.stays.find((s) => s.id === action.stayId);
      if (!old || !me || action.endDate <= old.endDate || action.rentPerMonth <= 0) return state;
      const extend = old.hostId === me && !(old.handover && !old.handover.declinedAt && old.handover.decision !== "end");
      if (!extend && !nextHostAsk(old, me, action.at.slice(0, 10))) return state;
      const rooms = roomsOfRound(old, state.joinRequests);
      const lastDay = new Date(Date.parse(`${old.endDate}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
      const atEnd = (r: (typeof rooms)[number]) => r.stays.find((x) => holdsRoom(x) && x.personId && x.from <= lastDay && x.to > lastDay)?.personId;
      const staying = new Set([me, ...action.keep.filter((id) => crewAtEnd(old, rooms).includes(id) || id === old.hostId)]);
      const placeId = old.placeId ?? `pl-${old.id}`;
      const newRooms = rooms.map((r, i) => {
        const who = atEnd(r);
        return { id: `${action.newId}-r${i + 1}`, label: r.label, type: r.type, stays: who && staying.has(who) ? [{ personId: who, from: old.endDate, to: action.endDate, status: "confirmed" as const }] : [] };
      });
      // The new host without a room at the end takes the first free one.
      if (!newRooms.some((r) => r.stays.some((x) => x.personId === me))) newRooms.find((r) => r.stays.length === 0)?.stays.push({ personId: me, from: old.endDate, to: action.endDate, status: "confirmed" });
      const kept = newRooms.flatMap((r) => r.stays.map((x) => ({ room: r.id, id: x.personId }))).filter((x) => x.id !== me);
      const next: Stay = {
        ...old,
        id: action.newId,
        slug: `${old.slug}-${action.newId}`,
        hostId: me,
        coHostId: undefined,
        placeId,
        previousRoundId: old.id,
        startDate: old.endDate,
        endDate: action.endDate,
        rentPerMonth: action.rentPerMonth,
        rooms: newRooms,
        spotsTotal: newRooms.length,
        spotsFilled: 1 + kept.length,
        status: "published",
        acceptingRequests: true,
        visibility: "listed",
        createdAt: action.at,
        handover: undefined,
        startDecision: undefined,
        cancelledAt: undefined,
        takenDownAt: undefined,
        boostUntil: undefined,
        priorityUntil: undefined,
        paymentDueAt: undefined,
        allPaidAt: undefined,
        bookingConfirmedAt: undefined,
        firstNightStartedAt: undefined,
        agreement: undefined,
        dayMoments: undefined,
        peak: undefined,
        crewWords: undefined,
        groupPhoto: undefined,
        isExample: undefined,
        isFounding: undefined,
      };
      const place = old.placeId
        ? []
        : [{ id: placeId, ownerId: old.hostId, name: old.title, accommodationType: old.accommodationType ?? "house", photos: [...(old.photos ?? [])], rooms: rooms.length, freeSpots: Math.max(0, rooms.length - 1), rules: [...(old.houseRules ?? [])], address: { city: old.city, region: old.region }, rentFrom: old.startDate, rentTo: action.endDate, monthlyRent: action.rentPerMonth, currency: old.currency, allowedToHost: true, createdAt: action.at }];
      return {
        ...state,
        places: [...state.places, ...place],
        stays: [
          ...state.stays.map((s) => (s.id === old.id ? { ...s, placeId, handover: { ...(s.handover ?? { decision: "extend" as const }), decision: extend ? ("extend" as const) : ("pass" as const), acceptedAt: action.at, nextRoundId: action.newId } } : s)),
          next,
        ],
        joinRequests: [...state.joinRequests, ...kept.map((k) => ({ id: `${action.newId}-${k.id}`, stayId: action.newId, userId: k.id, message: "", status: "accepted" as const, createdAt: action.at, roomId: k.room, from: old.endDate, to: action.endDate }))],
      };
    }

    case "boostHouse":
      return { ...state, stays: state.stays.map((s) => (s.id === action.stayId ? { ...s, boostUntil: action.until ?? undefined } : s)) };

    case "setHostHelp":
      return { ...state, stays: state.stays.map((s) => (s.id === action.stayId ? { ...s, hostHelp: { items: action.items, at: action.at, done: [] } } : s)) };

    case "toggleHostHelp": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay?.hostHelp || stay.hostId !== me) return state;
      const done = stay.hostHelp.done.includes(action.item) ? stay.hostHelp.done.filter((i) => i !== action.item) : [...stay.hostHelp.done, action.item];
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, hostHelp: { ...stay.hostHelp!, done } } : s)) };
    }

    case "setProgram": {
      const stay = state.stays.find((s) => s.id === action.stayId);
      if (!stay || stay.hostId !== me || !stay.hostFeePerPerson) return state;
      // One item per moment: a moment set on an item moves there.
      const seen = new Set<string>();
      const items = action.items.toReversed().map((i) => (i.moment && seen.has(i.moment) ? { ...i, moment: undefined } : (i.moment && seen.add(i.moment), i))).toReversed();
      return { ...state, stays: state.stays.map((s) => (s.id === stay.id ? { ...s, program: items } : s)) };
    }

    // One level: only the host whose link brought them; set once; never yourself; the referrer must host (or be accepted) themselves.
    case "setHostReferredBy": {
      const user = state.users.find((u) => u.id === action.userId);
      const referrer = state.users.find((u) => u.id === action.referrerId);
      if (!user || !referrer || user.hostReferredBy || user.id === referrer.id) return state;
      if (!referrer.foundingHost && !state.stays.some((s) => s.hostId === referrer.id && s.status !== "draft")) return state;
      return { ...state, users: state.users.map((u) => (u.id === user.id ? { ...u, hostReferredBy: referrer.id } : u)) };
    }

    case "noteInviteOpened": {
      const invite = state.houseInvites.find((i) => i.token === action.token);
      if (!me || !invite || invite.status !== "pending" || invite.invitedBy === me || invite.openedBy?.includes(me)) return state;
      return { ...state, houseInvites: state.houseInvites.map((i) => (i === invite ? { ...i, openedBy: [...(i.openedBy ?? []), me] } : i)) };
    }

    case "appeal": {
      const notice = state.notices.find((n) => n.id === action.noticeId);
      if (!notice || notice.userId !== me || notice.appeal || !action.text.trim()) return state;
      return { ...state, notices: state.notices.map((n) => (n.id === notice.id ? { ...n, appeal: { text: action.text.trim().slice(0, 2000), at: action.at } } : n)) };
    }

    // Admin: the appeal stands or is granted. Granted undoes what can be undone – the account, the House, the photo come back; someone taken
    // out of a House isn't put back by itself (the admin talks to the host). The person hears it either way.
    case "decideAppeal": {
      const notice = state.notices.find((n) => n.id === action.noticeId);
      if (!notice?.appeal || notice.appeal.decision) return state;
      let next: StoreState = { ...state, notices: state.notices.map((n) => (n.id === notice.id ? { ...n, appeal: { ...n.appeal!, decision: { outcome: action.outcome, at: action.at } } } : n)) };
      if (action.outcome === "reversed") {
        if (notice.action === "suspended") next = { ...next, users: next.users.map((u) => (u.id === notice.userId ? { ...u, suspendedAt: undefined } : u)) };
        if (notice.action === "houseRemoved" && notice.stayId) next = { ...next, stays: next.stays.map((s) => (s.id === notice.stayId ? { ...s, takenDownAt: undefined } : s)) };
        if (notice.action === "photoRemoved" && notice.memoryId) next = { ...next, memories: next.memories.filter((m) => !(m.id === notice.memoryId && m.removedBy === "moderation")) };
      }
      return { ...next, notifications: notifyInApp(next, [notice.userId], action.outcome === "reversed" ? "appealReversed" : "appealUpheld", {}, `${notice.id}-appeal`, undefined, undefined, { href: `/notices#${notice.id}` }) };
    }

    case "decideReport": {
      const report = state.reports.find((r) => r.id === action.reportId);
      if (!report || report.decision) return state;
      let next: StoreState = { ...state, reports: state.reports.map((r) => (r.id === report.id ? { ...r, decision: { outcome: action.outcome, at: action.at, by: me ?? "admin" } } : r)) };
      const stay = report.stayId ? next.stays.find((x) => x.id === report.stayId) : undefined;
      const subject = report.subjectId;
      // Out of the House: only someone in it who isn't its host (a host's House is a case for "Konto sperren").
      if (action.outcome === "removed" && stay && subject && subject !== stay.hostId) {
        next = withoutMember(next, stay, subject, systemLine({ id: `${report.id}-removed`, createdAt: action.at }, crewThreadId(stay.id), "removed", { name: firstNameOf(next, subject) }), "moderation");
      }
      if (action.outcome === "suspended" && subject) next = { ...next, users: next.users.map((u) => (u.id === subject ? { ...u, suspendedAt: action.at } : u)) };
      // A House taken down: off Explore and its page (lib/launch.ts isPublished) – the host keeps the page and gets the reasons.
      if (action.outcome === "houseRemoved" && stay) next = { ...next, stays: next.stays.map((s) => (s.id === stay.id ? { ...s, takenDownAt: action.at } : s)) };
      // A photo taken down: kept as a removal record so it never comes back (like "Remove me").
      const memoryId = report.target.kind === "memory" ? report.target.id : undefined;
      if (action.outcome === "photoRemoved" && memoryId) {
        const known = next.memories.find((m) => m.id === memoryId);
        const removed: HouseMemory = { ...(known ?? { id: memoryId, houseId: report.stayId ?? "", userId: subject ?? "", kind: "photo" as const, src: report.memorySrc, at: report.createdAt, crewConsent: true as const, simpuloUse: false }), removedAt: action.at, removedBy: "moderation" };
        next = { ...next, memories: [...next.memories.filter((m) => m.id !== memoryId), removed] };
      }
      // The reporter hears that it was looked at – never what happened to the other person (the form's email: sent by the caller).
      if (report.reporterId) next = { ...next, notifications: notifyInApp(next, [report.reporterId], action.outcome === "unfounded" ? "reportUnfounded" : "reportActioned", {}, `${report.id}-reporter`) };
      // The person concerned: the statement of reasons – what, why, which rule, and "Appeal" (/notices).
      if (subject && action.outcome !== "unfounded") {
        const notice: ModerationNotice = { id: `${report.id}-notice`, userId: subject, action: action.outcome, reason: report.reason, reportId: report.id, ...(stay && { stayId: stay.id }), ...(memoryId && { memoryId }), at: action.at };
        const key = action.outcome === "warned" ? "accountWarning" : action.outcome === "removed" ? "removedModeration" : action.outcome === "suspended" ? "accountSuspended" : action.outcome === "houseRemoved" ? "houseTakenDown" : "photoTakenDown";
        next = { ...next, notices: [...next.notices, notice], notifications: notifyInApp(next, [subject], key, { title: stay?.title ?? "" }, `${report.id}-subject`, stay?.id, undefined, { href: `/notices#${notice.id}` }) };
      }
      return next;
    }

    case "deleteAccount":
      // Not while a House depends on you (lib/accountDeletion.ts) – the page explains it; this keeps the rule even without the page.
      if (!me || deletionBlockers(state, me, action.at.slice(0, 10)).length > 0) return state;
      return { ...state, currentUserId: null, savedSearches: state.savedSearches.filter((s) => s.userId !== me), users: state.users.map((u) => (u.id === me ? { ...u, deletedAt: action.at } : u)) };

    // Only the clock: settlePayments runs after this.
    case "settlePayments":
      return state;

    case "applyDeadlines":
      return applyDeadlineEvents(state, action.events, action.at);

    case "remindHost": {
      const request = state.joinRequests.find((r) => r.id === action.requestId);
      const stay = request && state.stays.find((s) => s.id === request.stayId);
      if (!request || !stay || request.userId !== me || request.status !== "pending" || request.remindedAt) return state;
      if (Date.parse(action.at) - Date.parse(request.createdAt) < MANUAL_REMINDERS.guestToHost.afterHours * HOUR_MS) return state;
      return {
        ...state,
        joinRequests: state.joinRequests.map((r) => (r.id === request.id ? { ...r, remindedAt: action.at } : r)),
        notifications: notifyInApp(state, [stay.hostId], MANUAL_REMINDERS.guestToHost.notice, { name: firstNameOf(state, request.userId), title: stay.title }, `remind-host-${request.id}`, stay.id, undefined, { href: `/h/${stay.id}?focus=requests` }),
      };
    }

    case "remindGuest": {
      const payment = state.payments.find((p) => p.id === action.paymentId);
      const stay = payment && state.stays.find((s) => s.id === payment.stayId);
      if (!payment || !stay || stay.hostId !== me || payment.status !== "pending" || payment.remindedAt || !stay.paymentDueAt) return state;
      return {
        ...state,
        payments: state.payments.map((p) => (p.id === payment.id ? { ...p, remindedAt: action.at } : p)),
        notifications: notifyInApp(state, [payment.userId], MANUAL_REMINDERS.hostToGuest.notice, { host: firstNameOf(state, stay.hostId), title: stay.title }, `remind-guest-${payment.id}`, stay.id, undefined, { href: `/houses/${stay.id}?movein=${stay.id}` }),
      };
    }

    case "lapsePaymentWindow":
      return { ...state, stays: state.stays.map((s) => (s.id !== action.stayId ? s : { ...s, ...(s.paymentDueAt && { paymentDueAt: action.at }), ...(s.allPaidAt && { allPaidAt: new Date(Date.parse(action.at) - BOOKING_WINDOW_HOURS * HOUR_MS).toISOString() }) })) };

    case "fireReminder": {
      const { reminder } = action;
      // Notification only – payment and arrival reminders stay out of the thread.
      return { ...state, notifications: notifyInApp(state, [reminder.userId], reminder.notifyKey, reminder.values, `${reminder.id}-${action.message.id}`, reminder.stayId) };
    }

    case "receiveMessage":
      return { ...state, threads: updateThread(state.threads, action.threadId, (t) => ({ ...t, messages: [...t.messages, action.message] })) };
  }
}

const StoreContext = createContext<StoreValue | null>(null);

/**
 * Feature flag hostPremium off: the host fee doesn't exist for anyone – Houses lose their fee and what it includes,
 * payments their fee part (and total), nobody is a Pro host. The state itself keeps everything, so switching the flag
 * back on brings it all back.
 */
function withoutHostPremium({ stays, payments, users }: Pick<StoreState, "stays" | "payments" | "users">) {
  return {
    stays: stays.map((stay) => {
      if (stay.hostFeePerPerson === undefined && stay.hostOffer === undefined) return stay;
      const rest = { ...stay };
      delete rest.hostFeePerPerson;
      delete rest.hostOffer;
      return rest;
    }),
    payments: payments.map((payment) => {
      if (!payment.hostFee) return payment;
      const { hostFee, ...rest } = payment;
      return { ...rest, total: payment.total - hostFee };
    }),
    users: users.map((user) => (user.isPro || user.canChargeHostFee ? { ...user, isPro: false, canChargeHostFee: false } : user)),
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const hostPremium = useFeatureFlag("hostPremium");
  const { currentUserId, threads, stays, houseInvites } = state;

  // The payments mock reads the payment records and who's verified from here (lib/payments/mock.ts); Stripe has its own.
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });
  // A share that became refunded (booking not confirmed, spot to the waitlist, left): the refund goes through the payment provider.
  const refundedBefore = useRef<Set<string> | null>(null);
  useEffect(() => {
    const now = new Set(state.payments.filter((p) => p.status === "refunded").map((p) => p.id));
    if (refundedBefore.current) {
      for (const payment of state.payments) {
        if (payment.status !== "refunded" || refundedBefore.current.has(payment.id) || payment.refundedAmount === 0) continue;
        const stay = state.stays.find((s) => s.id === payment.stayId);
        const reason = payment.refundedAmount !== undefined ? "spot_transferred" : stay?.status === "closed" ? "host_cancelled" : stay && stay.accommodationStatus !== "locked" ? "booking_not_confirmed" : "cancelled";
        void payments.refund(payment.id, payment.refundedAmount ?? payment.total, reason);
      }
    }
    refundedBefore.current = now;
  }, [state.payments, state.stays]);
  useEffect(() => {
    bindPaymentsMock({
      payments: () => latest.current.payments,
      currencyOf: (houseId) => latest.current.stays.find((s) => s.id === houseId)?.currency ?? "EUR",
      initiallyVerified: (userId) => Boolean(latest.current.users.find((u) => u.id === userId)?.verified),
      // The mock's hosts have their payout account set up already (paid out before, or hosting now – Lukas too); the Dev menu's "Host without
      // payouts" shows the other state.
      initiallyPaidOut: (userId) =>
        earningsFor(latest.current, userId, new Date().toISOString().slice(0, 10)).payouts.some((p) => p.status === "paid") ||
        latest.current.stays.some((s) => s.hostId === userId && (s.status === "published" || s.status === "booked" || s.status === "completed")),
    });
  }, []);

  // Invite links lapse after 48h: swept now, and again when the next one is due (and every minute as a backstop).
  const nextExpiry = houseInvites.filter((i) => i.status === "pending").reduce<string | null>((min, i) => (!min || i.expiresAt < min ? i.expiresAt : min), null);
  useEffect(() => {
    if (!nextExpiry) return;
    const sweep = () => dispatch({ type: "expireHouseInvites", at: new Date().toISOString() });
    sweep();
    const due = setTimeout(sweep, Math.min(Math.max(0, new Date(nextExpiry).getTime() - Date.now()) + 50, 2 ** 31 - 1));
    const backstop = setInterval(sweep, 60_000);
    return () => {
      clearTimeout(due);
      clearInterval(backstop);
    };
  }, [nextExpiry]);

  /** Events already in the console (or seeded/restored) – the log effect only prints new ones. */
  const loggedEvents = useRef<Set<string> | null>(null);
  /** Growth data is written back only after it was read, so the first render can't overwrite it. */
  const growthRestored = useRef(false);

  // The phase's mock data (Dev menu "Phase"): another phase than "live" is swapped in right after hydration. Runs before
  // the growth restore below, so restored claims and events land on top of it.
  const mockRestored = useRef(false);
  useEffect(() => {
    // Once: in development effects run twice, and a second load would land after the growth restore and drop its invite links.
    if (mockRestored.current) return;
    const phase = readPlatformPhase();
    // "Daten: Launch": the release day's empty state – never the saved Test data, never saved itself (see below).
    if (launchData()) {
      dispatch({ type: "loadDataset", state: buildLaunchState(buildInitialState(getData("live"), "live")) });
      mockRestored.current = true;
      return;
    }
    // What this browser saved for this phase wins over the shipped mock (it started from it).
    const saved = readPersistedMock(phase);
    if (saved) dispatch({ type: "loadDataset", state: { ...saved, typing: {} } });
    else if (phase !== "live") dispatch({ type: "loadDataset", state: buildInitialState(getData(phase), phase) });
    mockRestored.current = true;
  }, []);

  // Saved shortly after each change (not the login, not who's "typing").
  useEffect(() => {
    // Launch data is never saved – switching back to Test finds the Test data as it was.
    if (!mockRestored.current || !USES_MOCK_DATA || launchData()) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(mockKey(readPlatformPhase()), JSON.stringify({ storeVersion: MOCK_VERSION, state: { ...state, currentUserId: null, sessionRestored: false, typing: {} } } satisfies SavedEnvelope<StoreState>));
      } catch {
        // storage full or unavailable – it holds for this visit
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [state]);

  // Growth: remember where this browser came from (first touch), bring back what was saved here, clean the URL.
  useEffect(() => {
    // Read once: in development effects run twice, and the write below has by then put the not-yet-restored state back – a second read
    // would bring back nothing (invite links lost on every reload).
    if (growthRestored.current) return;
    // A marketing contact's demo link (?ref=mc-…): that contact has now seen the demo (Admin › Marketing › Kontakte).
    try {
      const ref = new URL(window.location.href).searchParams.get("ref");
      if (ref?.startsWith("mc-")) markContactDemoSeen(ref);
    } catch {
      // no URL to read
    }
    firstTouch();
    const saved = readPersistedGrowth();
    if (saved) {
      loggedEvents.current = new Set([...initialState.events, ...saved.events].map((e) => e.id));
      dispatch({ type: "restoreGrowth", saved });
    }
    growthRestored.current = true;
    stripAttributionParams();
  }, []);

  useEffect(() => {
    if (!growthRestored.current || !USES_MOCK_DATA) return;
    try {
      localStorage.setItem(GROWTH_KEY, JSON.stringify({ storeVersion: MOCK_VERSION, state: persistedGrowth(state) } satisfies SavedEnvelope<PersistedGrowth>));
    } catch {
      // storage full or unavailable – the data stays for this visit
    }
    // Only these parts are persisted; the rest of the state doesn't need a write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.events, state.alerts, state.applications, state.stays, state.users, state.houseInvites, state.savedSearches]);

  // Analytics: every new event goes to the console as well (mock – no analytics backend).
  useEffect(() => {
    const logged = (loggedEvents.current ??= new Set(initialState.events.map((e) => e.id)));
    for (const e of state.events) {
      // Seeded history (also a dataset's) isn't news.
      if (logged.has(e.id) || e.seed) continue;
      logged.add(e.id);
      console.info(`[analytics] ${e.name}`, e);
    }
  }, [state.events]);

  // Restore the mock user after a refresh (client only, so the server render stays logged out).
  useEffect(() => {
    try {
      // Read ?as= once, keep it for this tab, and take it out of the URL.
      const url = new URL(window.location.href);
      const as = url.searchParams.get(OPEN_AS_PARAM);
      if (as) {
        sessionStorage.setItem(TAB_USER_KEY, as);
        url.searchParams.delete(OPEN_AS_PARAM);
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      }
      // A tab-scoped user ("" = logged out in this tab) wins over the shared one.
      const tabUser = sessionStorage.getItem(TAB_USER_KEY);
      const saved = tabUser !== null ? tabUser : localStorage.getItem(MOCK_USER_KEY);
      if (saved) {
        dispatch({ type: "login", userId: saved });
        restoreNeedsSeen(saved, dispatch);
      }
    } catch {
      // storage unavailable – stay logged out
    }
    dispatch({ type: "sessionRestored" });
  }, []);

  // The Houses badge's mark on its own (the whole mock state is too big for localStorage): kept per user over reloads.
  const seenMe = state.users.find((u) => u.id === state.currentUserId);
  const seenAt = seenMe?.settings?.lastSeenNeedsAt;
  useEffect(() => {
    if (!USES_MOCK_DATA || !seenMe || !seenAt) return;
    try {
      localStorage.setItem(needsSeenKey(seenMe.id), JSON.stringify({ at: seenAt, seen: seenMe.settings?.seenNeeds ?? {} }));
    } catch {
      // storage unavailable – the mark holds for this visit
    }
    // Only when the mark changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenMe?.id, seenAt]);

  const login = useCallback((userId: string) => {
    dispatch({ type: "login", userId });
    restoreNeedsSeen(userId, dispatch);
    // Mock signup: the first login in this browser attaches its first touch to the account (an existing one wins).
    const attribution = firstTouch();
    dispatch({ type: "attributeUser", userId, attribution });
    dispatch({ type: "track", event: { id: makeId("ev"), name: "auth_completed", at: new Date().toISOString(), userId, ...attribution } });
    try {
      const storage = userStorage();
      storage.setItem(storage === sessionStorage ? TAB_USER_KEY : MOCK_USER_KEY, userId);
    } catch {
      // not persisted, still logged in for this visit
    }
  }, []);

  const logout = useCallback(() => {
    dispatch({ type: "logout" });
    try {
      // A tab opened "as" someone stays tab-scoped: logging out there keeps the marker (empty = logged out).
      if (userStorage() === sessionStorage) sessionStorage.setItem(TAB_USER_KEY, "");
      else localStorage.removeItem(MOCK_USER_KEY);
    } catch {
      // nothing to clean up
    }
  }, []);

  const updateCurrentUser = useCallback((patch: ProfilePatch) => dispatch({ type: "updateCurrentUser", patch }), []);

  const createStay = useCallback((input: NewStayInput, accommodationIdeas: string[] = [], crew: { invite: string[]; againFrom?: string; link?: boolean; claimFor?: { name: string; photoUrl: string; contactId: string }; entry?: OpenEntry } = { invite: [] }): { id: string; linkToken?: string; claimToken?: string } => {
    const id = makeId("s");
    const linkToken = crew.link ? inviteToken() : undefined;
    const now = Date.now();
    const slug = `${slugify(input.title) || "house"}-${id.slice(-4)}`;
    // Built for a future host (Admin › Launch › Onboarding, path B/C): a prepared House – no host, private (never on Explore), claimed once
    // with its link within CLAIM_LINK_DAYS.
    if (crew.claimFor) {
      const token = claimToken();
      const createdAt = new Date(now).toISOString();
      dispatch({
        type: "createClaimableStay",
        stay: {
          ...input,
          location: locationOf(input.city, input.region),
          id,
          slug,
          hostId: "",
          lat: 0,
          lng: 0,
          mapPreviewUrl: "",
          spotsFilled: 1,
          currency: input.currency ?? "EUR",
          status: "draft_unclaimed",
          acceptingRequests: false,
          featured: false,
          createdAt,
          claim: { token, name: crew.claimFor.name, photoUrl: crew.claimFor.photoUrl, sourceLink: "", createdAt, contactId: crew.claimFor.contactId, expiresAt: new Date(now + CLAIM_LINK_DAYS * 86_400_000).toISOString() },
        },
      });
      return { id, claimToken: token };
    }
    dispatch({
      type: "createStay",
      attribution: firstTouch(),
      invite: crew.invite,
      linkToken,
      ...(crew.entry && { entry: crew.entry }),
      stay: {
        ...input,
        location: locationOf(input.city, input.region),
        id,
        slug,
        ...(crew.againFrom && { duplicatedFrom: crew.againFrom }),
        // They open the House thread once somebody joins.
        ...(accommodationIdeas.length > 0 && { accommodationIdeas }),
        // No geocoding yet: created Houses have no coordinates and no static map preview.
        lat: 0,
        lng: 0,
        mapPreviewUrl: "",
        spotsFilled: 1,
        // Unset → from the host's country, like the create stepper suggests.
        currency: input.currency ?? "EUR",
        status: "published",
        acceptingRequests: true,
        featured: false,
        createdAt: new Date(now).toISOString(),
      },
    });
    return { id, linkToken };
  }, []);

  // Flag off, the form never shows the host fee – an edit then keeps whatever fee the House has.
  const updateStay = useCallback(
    (stayId: string, patch: NewStayInput) => {
      const kept = { ...patch };
      if (!hostPremium) delete kept.hostFeePerPerson;
      dispatch({ type: "updateStay", stayId, patch: kept });
    },
    [hostPremium],
  );
  const publishStay = useCallback(
    (stayId: string) => dispatch({ type: "publishStay", stayId, at: new Date().toISOString(), attribution: firstTouch() }),
    [],
  );
  const createClaimableStay = useCallback((input: ClaimableStayInput): string => {
    const id = makeId("s");
    const token = claimToken();
    const createdAt = new Date().toISOString();
    dispatch({
      type: "createClaimableStay",
      stay: {
        id,
        slug: `${slugify(input.title) || "house"}-${id.slice(-4)}`,
        title: input.title.trim(),
        hostId: "",
        vibe: "social",
        language: "en",
        city: input.city.trim(),
        region: input.region.trim(),
        location: locationOf(input.city.trim(), input.region.trim()),
        lat: 0,
        lng: 0,
        mapPreviewUrl: "",
        startDate: input.startDate,
        endDate: input.endDate,
        spotsTotal: input.spotsTotal,
        spotsFilled: 1,
        currency: "EUR",
        accommodationStatus: "open",
        description: input.pitch.trim(),
        whyText: input.pitch.trim(),
        dayText: "",
        // Left for the creator: who they're looking for is theirs to say (the stepper asks before publishing).
        lookingForText: "",
        houseRules: [],
        interests: [],
        status: "draft_unclaimed",
        acceptingRequests: false,
        featured: false,
        createdAt,
        claim: { token, name: input.name.trim(), photoUrl: input.photoUrl.trim(), sourceLink: input.sourceLink.trim(), createdAt },
      },
    });
    return token;
  }, []);
  const claimStay = useCallback((token: string) => dispatch({ type: "claimStay", token, at: new Date().toISOString() }), []);
  const respondToInvite = useCallback(
    (stayId: string, accept: boolean) =>
      dispatch({ type: "respondToInvite", stayId, accept, systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );
  const completeStay = useCallback((stayId: string) => dispatch({ type: "completeStay", stayId, at: new Date().toISOString() }), []);
  const inviteToStay = useCallback(
    (stayId: string, userId: string): InviteResult => {
      const at = new Date().toISOString();
      const stay = stays.find((s) => s.id === stayId);
      if (!stay || !currentUserId || !isCrewMember(state, stay, currentUserId) || inviteRoom(stay, state.joinRequests, stay.id) === 0) return "invalid";
      const blocked = inviteBlock(state, currentUserId, userId, at);
      if (blocked) return blocked;
      dispatch({ type: "inviteToStay", stayId, userId, at });
      return "sent";
    },
    [state, stays, currentUserId],
  );
  const withdrawInvite = useCallback((stayId: string, userId: string) => dispatch({ type: "withdrawInvite", stayId, userId }), []);
  const createHouseInvite = useCallback(
    (stayId: string, to: { name?: string; email?: string; spots?: number }): HouseInvite | null => {
      const stay = stays.find((s) => s.id === stayId);
      if (!stay || !currentUserId) return null;
      // Spots for friends: the host, or a member once paid – at most the House's limit (friendSpotsFor); 0: no link that holds a spot.
      const limit = friendSpotsFor(state, stay, currentUserId);
      if (limit === 0) return null;
      const spots = Math.max(1, Math.min(limit, to.spots ?? 1));
      // On the one clock (lib/clock.ts): the 48 hours run with the time travel too.
      const now = clockIso();
      const email = to.email?.trim().toLowerCase() || undefined;
      const invite: HouseInvite = {
        token: inviteToken(),
        houseId: stayId,
        ...(to.name?.trim() && { invitedName: to.name.trim() }),
        ...(email && { email, emailedAt: now }),
        createdAt: now,
        expiresAt: inviteExpiry(now),
        status: "pending",
        invitedBy: currentUserId,
        ...(spots > 1 && { spots }),
      };
      dispatch({ type: "createHouseInvite", invite });
      return invite;
    },
    [stays, state, currentUserId],
  );
  const resendHouseInvite = useCallback((token: string) => dispatch({ type: "resendHouseInvite", token, at: new Date().toISOString() }), []);
  const cancelHouseInvite = useCallback((token: string) => dispatch({ type: "cancelHouseInvite", token }), []);
  const redeemHouseInvite = useCallback(
    async (token: string, options: { reserveOnly?: boolean } = {}): Promise<"joined" | "invalid"> => {
      const invite = houseInvites.find((i) => i.token === token && i.status === "pending");
      const stay = invite && stays.find((s) => s.id === invite.houseId);
      if (!invite || !stay || invite.expiresAt <= new Date().toISOString()) return "invalid";
      if (invite.priority && (invite.invitedUserId !== currentUserId || openSpots(stay) === 0)) return "invalid";
      const now = new Date().toISOString();
      dispatch({ type: "redeemHouseInvite", token, systemMessage: { id: makeId("m"), createdAt: now }, reserveOnly: Boolean(options.reserveOnly) });
      return "joined";
    },
    [houseInvites, stays, currentUserId],
  );
  const track = useCallback(
    (name: GrowthEventName, props: { houseId?: string; channel?: ShareChannel; userId?: string; query?: string; country?: string; way?: EmptyWay; entry?: OpenEntry; card?: string } = {}) => {
      // A search without results keeps only the place and the country – no id, no attribution (CLAUDE.md "Analyse › Orte").
      if (name === "search_no_results") {
        dispatch({ type: "track", event: { id: makeId("ev"), name, at: new Date().toISOString(), ...(props.query && { query: props.query }), ...(props.country && { country: props.country }), ...(props.way && { way: props.way }) } });
        return;
      }
      const userId = props.userId ?? currentUserId ?? undefined;
      dispatch({
        type: "track",
        event: { id: makeId("ev"), name, at: new Date().toISOString(), ...firstTouch(), ...visitContext(isStandalone()), ...props, ...(userId && { userId }) },
      });
    },
    [currentUserId],
  );
  const addAlert = useCallback(
    (alert: Pick<DemandAlert, "email" | "region" | "from" | "to">) =>
      dispatch({
        type: "addAlert",
        alert: { ...alert, id: makeId("alert"), createdAt: new Date().toISOString(), ...(currentUserId && { userId: currentUserId }) },
      }),
    [currentUserId],
  );
  const saveSearch = useCallback(
    (input: Pick<SavedSearch, "place" | "month" | "category" | "userId" | "email" | "consent" | "confirmedAt" | "confirmToken">) =>
      dispatch({ type: "saveSearch", search: { ...input, id: makeId(input.userId ? "search" : `${LOCAL_SEARCH_PREFIX}search`), createdAt: new Date().toISOString(), notifiedAt: null } }),
    [],
  );
  const markNotificationRead = useCallback((id: string) => dispatch({ type: "markNotificationRead", id, at: new Date().toISOString() }), []);
  const markAllNotificationsRead = useCallback(() => dispatch({ type: "markAllNotificationsRead", at: new Date().toISOString() }), []);
  const addNotifications = useCallback((records: AppNotification[]) => dispatch({ type: "addNotifications", records }), []);
  const addApplication = useCallback(
    (application: Omit<AdminHostApplication, "id" | "createdAt" | "status" | "userId">) => {
      const added = addHostApplication({ ...application, ...(currentUserId && { userId: currentUserId }) });
      notifyByEmail(currentUserId ?? application.email ?? added.id, "applicationReceived");
      return added;
    },
    [currentUserId],
  );
  const leaveStay = useCallback(
    (stayId: string) => dispatch({ type: "leaveStay", stayId, systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );
  const undoDecline = useCallback((requestId: string) => dispatch({ type: "undoDecline", requestId }), []);
  const deleteDraft = useCallback((stayId: string) => dispatch({ type: "deleteDraft", stayId }), []);
  const withdrawRequest = useCallback((stayId: string) => dispatch({ type: "withdrawRequest", stayId, at: new Date().toISOString() }), []);
  const addSupportCase = useCallback((input: Pick<SupportCase, "stayId" | "category" | "text" | "photo">) => {
    const number = `SUP-${String(1000 + Math.floor(Math.random() * 9000))}`;
    dispatch({ type: "addSupportCase", supportCase: { ...input, id: makeId("sup"), number, userId: "", createdAt: new Date().toISOString(), status: "open" } });
    return number;
  }, []);
  const requestWaitlist = useCallback(
    (stayId: string, message: string) => dispatch({ type: "requestWaitlist", stayId, message, id: makeId("r"), at: new Date().toISOString() }),
    [],
  );
  const removeFromWaitlist = useCallback((requestId: string) => dispatch({ type: "removeFromWaitlist", requestId }), []);
  const takeWaitlistSpot = useCallback(
    (stayId: string) => dispatch({ type: "takeWaitlistSpot", stayId, systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );
  const removeMember = useCallback(
    (stayId: string, userId: string, reason?: string) =>
      dispatch({ type: "removeMember", stayId, userId, reason: reason?.trim().slice(0, 300) || undefined, systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );
  const castVote = useCallback((stayId: string, kind: VoteKind, optionId: string) => dispatch({ type: "castVote", stayId, kind, optionId, at: new Date().toISOString() }), []);
  const closeVote = useCallback((stayId: string, kind: VoteKind) => dispatch({ type: "closeVote", stayId, kind, at: new Date().toISOString() }), []);
  const decideVote = useCallback(
    (stayId: string, kind: VoteKind, optionId: string) => dispatch({ type: "decideVote", stayId, kind, optionId, message: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );
  const unlockAccommodation = useCallback(async (stayId: string) => {
    await sleep(MOCK_DELAY_MS);
    dispatch({ type: "unlockAccommodation", stayId, systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() } });
  }, []);
  const closeStay = useCallback(
    (stayId: string) => dispatch({ type: "closeStay", stayId, systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );

  const requestToJoin = useCallback((stayId: string, message: string, extra: { withFriend?: boolean; pairedWith?: string; period?: { roomId: string; from: string; to: string }; members?: GroupMember[] } = {}) => {
    const createdAt = new Date().toISOString();
    const id = makeId("r");
    dispatch({
      type: "requestToJoin",
      at: createdAt,
      // The browser's first touch – the reducer prefers the user's own signup attribution.
      request: {
        id,
        stayId,
        message: message.trim(),
        status: "pending",
        createdAt,
        ...firstTouch(),
        ...(extra.withFriend && { withFriend: true as const }),
        ...(extra.pairedWith && { pairedWith: extra.pairedWith }),
        ...(extra.period && { roomId: extra.period.roomId, from: extra.period.from, to: extra.period.to }),
        ...(extra.members?.length && { members: extra.members }),
      },
    });
    return id;
  }, []);
  const answerGroupInvite = useCallback((requestId: string, yes: boolean, token?: string) => dispatch({ type: "groupAnswer", requestId, yes, token, at: new Date().toISOString() }), []);
  const removeGroupMember = useCallback((requestId: string, index: number) => dispatch({ type: "groupRemoveMember", requestId, index }), []);
  const addGroupLink = useCallback((requestId: string) => {
    const token = makeInviteToken();
    dispatch({ type: "groupAddLink", requestId, token });
    return token;
  }, []);
  const continueGroupAlone = useCallback((requestId: string) => dispatch({ type: "groupContinueAlone", requestId, at: new Date().toISOString() }), []);

  const sendMessage = useCallback(
    (threadId: string, text: string, extra: { attachments?: Attachment[]; replyToId?: string; noPreview?: boolean } = {}) => {
      const written = text.trim();
      if (!written && !extra.attachments?.length) return;
      // Contact details stay in the text: each viewer sees them masked until they paid in this House (lib/contactFilter contactsUnlocked).
      const message: Omit<Message, "senderId" | "threadId"> = { id: makeId("m"), text: written, createdAt: new Date().toISOString(), ...extra };
      dispatch({ type: "sendMessage", threadId, message: { ...message, type: messageType({ ...message, threadId, senderId: "" }) } });

      // Dev only: someone else in the crew "types" and answers, so the chat feels alive while testing.
      if (process.env.NODE_ENV === "production") return;
      const thread = threads.find((t) => t.id === threadId);
      const others = thread?.participantIds.filter((id) => id !== currentUserId) ?? [];
      if (!thread || others.length === 0) return;
      const replier = others[Math.floor(Math.random() * others.length)];
      const typingAfter = 2000 + Math.random() * 2000;
      setTimeout(() => dispatch({ type: "setTyping", threadId, userId: replier }), typingAfter);
      setTimeout(() => {
        dispatch({ type: "setTyping", threadId, userId: null });
        dispatch({
          type: "receiveMessage",
          threadId,
          message: {
            id: makeId("m"),
            threadId,
            senderId: replier,
            text: CANNED_REPLIES[Math.floor(Math.random() * CANNED_REPLIES.length)],
            createdAt: new Date().toISOString(),
            type: "text",
          },
        });
      }, typingAfter + 1800);
    },
    [threads, stays, currentUserId],
  );
  const toggleReaction = useCallback(
    (threadId: string, messageId: string, emoji: string) => dispatch({ type: "toggleReaction", threadId, messageId, emoji }),
    [],
  );

  const openDirectThread = useCallback(
    (stayId: string, userId: string, asUserId?: string): string => {
      const me = asUserId ?? currentUserId;
      if (!me) return "";
      // DIRECT_MESSAGE_POLICY: only about a House – guest → its host, or the host → someone who asked or was invited.
      const stay = stays.find((s) => s.id === stayId);
      if (!stay) return "";
      // Blocked either way: no chat.
      const blocks = (a: string, b: string) => settingsOf(state.users.find((u) => u.id === a)).blockedUserIds.includes(b);
      if (blocks(me, userId) || blocks(userId, me)) return "";
      const toHost = userId === stay.hostId && me !== stay.hostId;
      const fromHost = me === stay.hostId && state.joinRequests.some((r) => r.stayId === stayId && r.userId === userId);
      const existing = threads.find(
        (t) =>
          t.type === "direct" &&
          t.houseId === stayId &&
          t.participantIds.includes(me) &&
          t.participantIds.includes(userId),
      );
      if (existing) return existing.id;
      if (!toHost && !fromHost) return "";
      // "Who can message me" (Settings › Privacy & safety): the other person's rule.
      if (!canMessage(state, me, userId, stay)) return "";
      const thread: Thread = {
        id: makeId("direct"),
        type: "direct",
        houseId: stayId,
        participantIds: [me, userId],
        messages: [],
      };
      dispatch({ type: "createThread", thread });
      return thread.id;
    },
    [threads, stays, state, currentUserId],
  );

  const openCrewThread = useCallback(
    (groupId: string, title: string, memberIds: readonly string[]): string => {
      const existing = threads.find((t) => t.type === "crew" && t.groupId === groupId);
      if (existing) return existing.id;
      const thread: Thread = { id: `crew-${groupId}`, type: "crew", groupId, title, participantIds: [...memberIds], messages: [] };
      dispatch({ type: "createThread", thread });
      return thread.id;
    },
    [threads],
  );

  const setIntentAlerts = useCallback((patch: { groups?: boolean; houses?: boolean; weekly?: boolean }) => dispatch({ type: "setIntentAlerts", patch }), []);
  const addSimpuloNotice = useCallback((id: string, card: ChatCard) => dispatch({ type: "simpuloNotice", id, card, at: new Date().toISOString() }), []);

  const openPersonThread = useCallback(
    (userId: string): string => {
      const me = currentUserId;
      if (!me || me === userId) return "";
      const blocks = (a: string, b: string) => settingsOf(state.users.find((u) => u.id === a)).blockedUserIds.includes(b);
      if (blocks(me, userId) || blocks(userId, me)) return "";
      const existing = threads.find((t) => t.type === "direct" && !t.houseId && t.participantIds.includes(me) && t.participantIds.includes(userId));
      if (existing) return existing.id;
      const thread: Thread = { id: makeId("direct"), type: "direct", participantIds: [me, userId], messages: [] };
      dispatch({ type: "createThread", thread });
      return thread.id;
    },
    [threads, state, currentUserId],
  );

  const acceptRequest = useCallback(
    (requestId: string) =>
      dispatch({
        type: "acceptRequest",
        requestId,
        systemMessage: { id: makeId("m"), createdAt: new Date().toISOString() },
      }),
    [],
  );
  const declineRequest = useCallback((requestId: string) => dispatch({ type: "declineRequest", requestId }), []);
  const joinOpenHouse = useCallback((stayId: string) => dispatch({ type: "joinInstant", stayId, id: makeId("r"), at: new Date(clockNow()).toISOString() }), []);
  const markThreadRead = useCallback(
    (threadId: string, at?: string) => {
      // `at`: a conversation that isn't a stored thread (Simpulo Support) says itself up to when it's read.
      const last = at ?? threads.find((t) => t.id === threadId)?.messages.at(-1)?.createdAt;
      if (last) dispatch({ type: "markThreadRead", threadId, at: last });
    },
    [threads],
  );
  const markHintSeen = useCallback((hint: string) => dispatch({ type: "markHintSeen", hint }), []);
  const markNeedsSeen = useCallback((at: string, snapshot: Record<string, string>) => dispatch({ type: "markNeedsSeen", at, snapshot }), []);
  const addFriend = useCallback((otherId: string) => dispatch({ type: "addFriend", otherId }), []);
  const setSharePromptsOff = useCallback((off: boolean) => dispatch({ type: "setSharePromptsOff", off }), []);
  const recordReferral = useCallback((otherId: string) => dispatch({ type: "recordReferral", otherId }), []);
  const spendCredit = useCallback((amount: number) => dispatch({ type: "spendCredit", amount }), []);
  const agree = useCallback((records: ConsentRecord[]) => dispatch({ type: "agree", records }), []);
  const resetConsents = useCallback(() => dispatch({ type: "resetConsents" }), []);
  const setArcStep = useCallback((houseId: string, stepId: string, state: "done" | "skipped" | "open", note?: string) => dispatch({ type: "setArcStep", houseId, stepId, state, note }), []);
  const setArcMuted = useCallback((muted: boolean) => dispatch({ type: "setArcMuted", muted }), []);
  const giveNods = useCallback((houseId: string, nods: Record<string, KnownForTag[]>) => dispatch({ type: "giveNods", houseId, nods }), []);
  const setWhoLived = useCallback((houseId: string, notLivedHere: string[]) => dispatch({ type: "setWhoLived", houseId, notLivedHere }), []);
  const toggleMuteThread = useCallback((threadId: string) => dispatch({ type: "toggleMuteThread", threadId }), []);
  const sendChatCard = useCallback((threadId: string, card: ChatCard) => dispatch({ type: "sendChatCard", threadId, card, id: `card-${Date.now().toString(36)}`, at: new Date().toISOString() }), []);
  const patchHouse = useCallback((stayId: string, patch: HousePatch) => dispatch({ type: "patchHouse", stayId, patch }), []);
  const shareIdea = useCallback((stayId: string) => dispatch({ type: "shareIdea", stayId, at: new Date().toISOString(), textVersion: IDEA_CONSENT_VERSION }), []);
  const withdrawIdea = useCallback((stayId: string) => dispatch({ type: "withdrawIdea", stayId }), []);
  const reviewIdea = useCallback((stayId: string, approve: boolean) => dispatch({ type: "reviewIdea", stayId, approve, at: new Date().toISOString() }), []);
  const autoStartHouse = useCallback((stay: Stay, memberIds: string[]) => dispatch({ type: "autoStartHouse", stay, memberIds, at: new Date().toISOString() }), []);
  const openFormingHouse = useCallback((stayId: string) => dispatch({ type: "openFormingHouse", stayId, at: new Date().toISOString() }), []);
  const claimSharePaid = useCallback((paymentId: string) => dispatch({ type: "claimSharePaid", paymentId, at: new Date().toISOString() }), []);
  const confirmSharePaid = useCallback((paymentId: string) => dispatch({ type: "confirmSharePaid", paymentId, at: new Date().toISOString() }), []);
  const addHouseTask = useCallback((stayId: string, title: string) => dispatch({ type: "addHouseTask", stayId, title, id: `tk-${Date.now().toString(36)}`, at: new Date().toISOString() }), []);
  const requestShares = useCallback((stayId: string, amountPerPerson: number) => dispatch({ type: "requestShares", stayId, amountPerPerson, id: `rent-${Date.now().toString(36)}`, at: new Date(clockNow()).toISOString() }), []);
  const changeSpots = useCallback((stayId: string, delta: 1 | -1) => dispatch({ type: "changeSpots", stayId, delta, id: `sp-${Date.now().toString(36)}`, at: new Date().toISOString() }), []);
  const updateHouseTask = useCallback((stayId: string, taskId: string, patch: { assigneeId?: string | null; done?: boolean }) => dispatch({ type: "updateHouseTask", stayId, taskId, patch }), []);
  const updateChatCard = useCallback((threadId: string, messageId: string, card: ChatCard) => dispatch({ type: "updateChatCard", threadId, messageId, card }), []);
  const pickPlace = useCallback((threadId: string, messageId: string) => dispatch({ type: "pickPlace", threadId, messageId }), []);
  const lotteryChoose = useCallback((stayId: string, choice: "draw" | "self") => dispatch({ type: "lotteryChoose", stayId, choice, at: new Date(clockNow()).toISOString() }), []);
  const pickRoom = useCallback((stayId: string, room: number) => dispatch({ type: "pickRoom", stayId, room, at: new Date(clockNow()).toISOString() }), []);
  const lotteryRedraw = useCallback((stayId: string) => dispatch({ type: "lotteryRedraw", stayId }), []);
  const drawLottery = useCallback((stayId: string, order: string[]) => dispatch({ type: "drawLottery", stayId, order, id: `lot-${stayId}-${clockNow()}`, at: new Date(clockNow()).toISOString() }), []);
  const answerMessageRequest = useCallback((threadId: string, accept: boolean) => dispatch({ type: "answerMessageRequest", threadId, accept, at: new Date().toISOString() }), []);
  const setIntention = useCallback((houseId: string, intention: ArcIntention) => dispatch({ type: "setIntention", houseId, intention }), []);
  const setArrival = useCallback((houseId: string, arrival: ArcArrival | null) => dispatch({ type: "setArrival", houseId, arrival }), []);
  const setPractical = useCallback((stayId: string, patch: StayPractical) => dispatch({ type: "setPractical", stayId, patch }), []);
  const setArrived = useCallback((houseId: string, arrived: boolean, at?: string) => dispatch({ type: "setArrived", houseId, arrived, at }), []);
  const startFirstNight = useCallback((stayId: string, at?: string) => dispatch({ type: "startFirstNight", stayId, at }), []);
  const voteAgreement = useCallback((stayId: string, questionId: string, option: string) => dispatch({ type: "voteAgreement", stayId, questionId, option }), []);
  const confirmAgreement = useCallback((stayId: string) => dispatch({ type: "confirmAgreement", stayId }), []);
  const voteMoment = useCallback((stayId: string, day: string, inFor: boolean) => dispatch({ type: "voteMoment", stayId, day, in: inFor }), []);
  const votePeak = useCallback((stayId: string, inFor: boolean) => dispatch({ type: "votePeak", stayId, in: inFor }), []);
  const setHostPeak = useCallback((stayId: string, text: string, date: string) => dispatch({ type: "setHostPeak", stayId, text, date }), []);
  const setHalftime = useCallback((houseId: string, score: number, help?: string) => dispatch({ type: "setHalftime", houseId, score, help }), []);
  const setAfter = useCallback((houseId: string, after: Omit<ArcAfter, "at">) => dispatch({ type: "setAfter", houseId, after }), []);
  const setClosingLed = useCallback((stayId: string, led: boolean) => dispatch({ type: "setClosingLed", stayId, led }), []);
  const setThirty = useCallback((houseId: string, thirty: Omit<ArcThirty, "at">) => dispatch({ type: "setThirty", houseId, thirty }), []);
  const addMemories = useCallback((items: HouseMemory[]) => dispatch({ type: "addMemories", items }), []);
  const removeMemory = useCallback((memory: HouseMemory) => dispatch({ type: "removeMemory", memory, at: new Date().toISOString() }), []);
  const setCrewWords = useCallback((stayId: string, text: string) => dispatch({ type: "setCrewWords", stayId, text }), []);
  const setGroupPhoto = useCallback((stayId: string, src: string | null, tagged: string[]) => dispatch({ type: "setGroupPhoto", stayId, src, tagged }), []);
  const answerGroupPhoto = useCallback((stayId: string, yes: boolean) => dispatch({ type: "answerGroupPhoto", stayId, yes }), []);
  const revealChosen = useCallback((houseId: string, otherIds: string[], endedAt: string) => dispatch({ type: "revealChosen", houseId, otherIds, endedAt, at: new Date().toISOString() }), []);
  const setAppearance = useCallback((appearance: ThemePref) => dispatch({ type: "setAppearance", appearance }), []);
  const setChatTheme = useCallback((threadId: string | null, theme: ChatThemeId | null) => dispatch({ type: "setChatTheme", threadId, theme }), []);
  const setFoundingHost = useCallback((userId: string, on: boolean) => dispatch({ type: "setFoundingHost", userId, on }), []);
  const setHostTier = useCallback((userId: string, tier: HostTier) => dispatch({ type: "setHostTier", userId, tier }), []);
  const setAcceptingRequests = useCallback(
    (stayId: string, accepting: boolean) => dispatch({ type: "setAcceptingRequests", stayId, accepting }),
    [],
  );
  const lockAccommodation = useCallback(
    async (stayId: string, input: { link: string; total: number; spots: number; currency: Currency; payBy: string }) => {
      const stay = stays.find((s) => s.id === stayId);
      if (!stay || input.total <= 0 || input.spots <= 0) return;
      await sleep(MOCK_DELAY_MS);
      const now = new Date().toISOString();
      const total = Math.round(input.total);
      dispatch({
        type: "lockAccommodation",
        stayId,
        patch: { currency: input.currency, totalPrice: total, payByDate: input.payBy, lockedAt: now },
        lock: {
          link: input.link,
          title: previewForUrl(input.link, stay.title).title,
          total,
          spots: input.spots,
          perPerson: Math.ceil(total / input.spots),
          payBy: input.payBy,
        },
        message: { id: makeId("m"), createdAt: now },
      });
    },
    [stays],
  );
  const payShare = useCallback(async (stayId: string, cardNumber: string): Promise<"paid" | "declined"> => {
    await sleep(MOCK_DELAY_MS);
    // Mock card network: 0000… is the test number for a declined card.
    if (cardNumber.replace(/\s/g, "").startsWith("0000")) return "declined";
    dispatch({ type: "payShare", stayId, message: { id: makeId("m"), createdAt: new Date().toISOString() } });
    return "paid";
  }, []);
  // The provider charged the share (lib/payments): only the record changes here.
  const markSharePaid = useCallback((stayId: string) => dispatch({ type: "payShare", stayId, message: { id: makeId("m"), createdAt: new Date().toISOString() } }), []);
  const confirmBooking = useCallback(async (stayId: string, file: File) => {
    await sleep(MOCK_DELAY_MS);
    // Mock upload: a local object URL stands in for the stored file.
    dispatch({ type: "confirmBooking", stayId, proofUrl: URL.createObjectURL(file), message: { id: makeId("m"), createdAt: new Date().toISOString() } });
  }, []);
  const resetPayments = useCallback((stayId: string) => dispatch({ type: "resetPayments", stayId }), []);
  const reloadData = useCallback(() => {
    if (launchData()) return;
    const saved = readPersistedMock(readPlatformPhase());
    if (saved) dispatch({ type: "loadDataset", state: { ...saved, typing: {} } });
  }, []);
  const toggleSaved = useCallback((stayId: string) => dispatch({ type: "toggleSaved", stayId }), []);
  const reserveSpot = useCallback((stayId: string) => dispatch({ type: "reserveSpot", stayId, id: makeId("r"), at: new Date().toISOString() }), []);
  const confirmLivedWith = useCallback((otherUserId: string) => dispatch({ type: "confirmLivedWith", otherUserId, at: new Date().toISOString() }), []);
  const toggleHostAlert = useCallback((hostId: string) => dispatch({ type: "toggleHostAlert", hostId }), []);
  const setNotification = useCallback(
    (group: NotificationGroup, channel: NotificationChannel, on: boolean) => dispatch({ type: "setNotification", group, channel, on }),
    [],
  );
  const unblockUser = useCallback((userId: string) => dispatch({ type: "unblockUser", userId }), []);
  const blockUser = useCallback((userId: string) => dispatch({ type: "blockUser", userId }), []);
  const removePerson = useCallback((userId: string) => dispatch({ type: "removePerson", userId }), []);
  const addInFor = useCallback(
    (draft: InForDraft) => {
      const createdAt = new Date().toISOString();
      if (!currentUserId || !canAddInFor(state.inFor, currentUserId, createdAt)) return false;
      dispatch({ type: "addInFor", signal: { ...draft, id: makeId("in"), userId: currentUserId, createdAt } });
      return true;
    },
    [currentUserId, state.inFor],
  );
  const removeInFor = useCallback((id: string) => dispatch({ type: "removeInFor", id }), []);
  const updatePlace = useCallback((id: string, patch: Partial<Place>, listing?: Partial<PlaceListing>) => dispatch({ type: "updatePlace", id, patch, listing }), []);
  const approvePlaces = useCallback(() => dispatch({ type: "approvePlaces" }), []);
  const adminBlockOwner = useCallback((ownerId: string) => dispatch({ type: "adminBlockOwner", ownerId }), []);
  const adminUpdateListing = useCallback((id: string, patch: Partial<PlaceListing>) => dispatch({ type: "adminUpdateListing", id, patch }), []);
  const reviewPlace = useCallback((id: string, overrides: Partial<Record<CrewCheck, boolean>>, status?: PlaceStatus) => dispatch({ type: "reviewPlace", id, overrides, status }), []);
  const answerPlaceRequest = useCallback((id: string, answer: "confirmed" | "declined") => dispatch({ type: "answerPlaceRequest", id, answer }), []);
  const addPlace = useCallback(
    (draft: Omit<Place, "id" | "ownerId" | "createdAt">) => {
      if (!currentUserId || (!draft.allowedToHost && draft.listing?.status !== "draft")) return null;
      const id = makeId("pl");
      dispatch({ type: "addPlace", place: { ...draft, id, ownerId: currentUserId, createdAt: new Date().toISOString() } });
      return id;
    },
    [currentUserId],
  );
  const toggleSavedPerson = useCallback((userId: string) => dispatch({ type: "toggleSavedPerson", userId }), []);
  const toggleSavedPlace = useCallback((placeId: string) => dispatch({ type: "toggleSavedPlace", placeId }), []);
  const toggleWantToGo = useCallback((placeId: string) => dispatch({ type: "toggleWantToGo", placeId }), []);
  const interestSuggested = useCallback((stayId: string) => dispatch({ type: "interestSuggested", stayId }), []);
  const addFoundPlace = useCallback((place: Omit<FoundPlace, "id" | "addedBy" | "createdAt" | "votes" | "chosen">) => dispatch({ type: "addFoundPlace", place }), []);
  const voteFoundPlace = useCallback((id: string, vote: 1 | -1) => dispatch({ type: "voteFoundPlace", id, vote }), []);
  const chooseFoundPlace = useCallback((id: string) => dispatch({ type: "chooseFoundPlace", id }), []);
  const stopInvitesFrom = useCallback((userId: string) => dispatch({ type: "stopInvitesFrom", userId }), []);
  const declineInvite = useCallback(
    (stayId: string) => {
      const invite = state.joinRequests.find((r) => r.stayId === stayId && r.userId === state.currentUserId && r.status === "invited");
      respondToInvite(stayId, false);
      if (invite?.invitedBy) dispatch({ type: "countDeclinedInvite", userId: invite.invitedBy });
    },
    [state.joinRequests, state.currentUserId, respondToInvite],
  );
  const report = useCallback(
    (target: Report["target"], reason: ReportReason, options?: { text?: string; block?: boolean; extra?: Pick<Report, "subjectId" | "stayId" | "memorySrc"> }) =>
      dispatch({ type: "report", report: { id: makeId("rep"), target, reason, text: options?.text?.trim() || undefined, createdAt: new Date().toISOString(), ...(options?.block && { blocked: true }), ...options?.extra } }),
    [],
  );
  const decideReport = useCallback((reportId: string, outcome: ReportOutcome) => dispatch({ type: "decideReport", reportId, outcome, at: new Date().toISOString() }), []);
  const reportContent = useCallback((report: Omit<Report, "reporterId" | "source">) => dispatch({ type: "reportContent", report: { ...report, reporterId: null } }), []);
  const announceTerms = useCallback((version: string) => dispatch({ type: "announceTerms", version }), []);
  const setOnboarding = useCallback((patch: NonNullable<UserSettings["onboarding"]>) => dispatch({ type: "setOnboarding", patch }), []);
  const payDeposit = useCallback((stayId: string, record: CheckoutRecord) => dispatch({ type: "payDeposit", stayId, record, message: { id: makeId("m"), createdAt: new Date().toISOString() } }), []);
  const confirmSavedSearch = useCallback(
    (token: string) => {
      const found = state.savedSearches.some((x) => x.confirmToken === token);
      if (found) dispatch({ type: "confirmSavedSearch", token, at: new Date().toISOString() });
      return found;
    },
    [state.savedSearches],
  );
  const devAccept = useCallback((stayId: string) => dispatch({ type: "devAccept", stayId, message: { id: makeId("m"), createdAt: new Date().toISOString() } }), []);
  const updateCheckout = useCallback(
    (paymentId: string, patch: Partial<CheckoutRecord>, notice?: "restFailed" | "restPaid" | "refund", amount?: string) => dispatch({ type: "updateCheckout", paymentId, patch, notice, amount, at: new Date().toISOString() }),
    [],
  );
  const nudgeCard = useCallback((threadId: string, messageId: string, amounts: Record<string, string>) => dispatch({ type: "nudgeCard", threadId, messageId, at: new Date().toISOString(), amounts }), []);
  const setQuietHours = useCallback((quiet: QuietHours) => dispatch({ type: "setQuietHours", quiet }), []);
  const setEmailConsent = useCallback((patch: Partial<EmailConsent>) => dispatch({ type: "setEmailConsent", patch: patch.news ? { ...patch, newsAt: new Date().toISOString() } : patch }), []);
  const setProgram = useCallback((stayId: string, items: ProgramItem[]) => dispatch({ type: "setProgram", stayId, items }), []);
  const boostHouse = useCallback((stayId: string, until: string | null) => dispatch({ type: "boostHouse", stayId, until }), []);
  const setCoHost = useCallback((stayId: string, userId: string | null) => dispatch({ type: "setCoHost", stayId, userId }), []);
  const decideStart = useCallback((stayId: string) => dispatch({ type: "decideStart", stayId }), []);
  const decideHandover = useCallback((stayId: string, decision: "pass" | "end", toId?: string) => dispatch({ type: "decideHandover", stayId, decision, toId, at: clockIso() }), []);
  const declineHandover = useCallback((stayId: string) => dispatch({ type: "declineHandover", stayId, at: clockIso() }), []);
  const setCover = useCallback((stayId: string, src: string) => dispatch({ type: "setCover", stayId, src }), []);
  const setCrewCanSetCover = useCallback((stayId: string, on: boolean) => dispatch({ type: "setCrewCanSetCover", stayId, on }), []);
  const startNextRound = useCallback((stayId: string, next: { endDate: string; rentPerMonth: number; keep: string[] }) => {
    const newId = `rd${Date.now().toString(36)}`;
    dispatch({ type: "startNextRound", stayId, newId, at: clockIso(), ...next });
    return newId;
  }, []);
  const setHostHelp = useCallback((stayId: string, items: HostHelpItem[]) => dispatch({ type: "setHostHelp", stayId, items, at: new Date().toISOString() }), []);
  const toggleHostHelp = useCallback((stayId: string, item: HostHelpItem) => dispatch({ type: "toggleHostHelp", stayId, item }), []);
  const setHostReferredBy = useCallback((userId: string, referrerId: string) => dispatch({ type: "setHostReferredBy", userId, referrerId }), []);
  const noteInviteOpened = useCallback((token: string) => dispatch({ type: "noteInviteOpened", token }), []);
  const appeal = useCallback((noticeId: string, text: string) => dispatch({ type: "appeal", noticeId, text, at: new Date().toISOString() }), []);
  const decideAppeal = useCallback((noticeId: string, outcome: "upheld" | "reversed") => dispatch({ type: "decideAppeal", noticeId, outcome, at: new Date().toISOString() }), []);
  const deleteAccount = useCallback(() => {
    // The goodbye goes by email only (catalogue "accountDeleted") – there is no account left to show it in. Sent before the account goes.
    const leaving = latest.current.users.find((u) => u.id === latest.current.currentUserId);
    if (leaving && deletionBlockers(latest.current, leaving.id, new Date().toISOString().slice(0, 10)).length === 0) notifyByEmail(leaving.email ?? leaving.id, "accountDeleted");
    dispatch({ type: "deleteAccount", at: new Date().toISOString() });
    try {
      localStorage.removeItem(MOCK_USER_KEY);
      sessionStorage.removeItem(TAB_USER_KEY);
    } catch {
      // nothing to clean up
    }
  }, []);
  const lapsePaymentWindow = useCallback((stayId: string) => dispatch({ type: "lapsePaymentWindow", stayId, at: new Date().toISOString() }), []);
  const remindHost = useCallback((requestId: string) => dispatch({ type: "remindHost", requestId, at: clockIso() }), []);
  const remindGuest = useCallback((paymentId: string) => dispatch({ type: "remindGuest", paymentId, at: clockIso() }), []);
  // The clock runs in the browser for now (later a server job, the same lib/deadlines.ts as a Cloud Function every hour): on load, once a
  // minute and when the Dev menu shifts the time (lib/clock.ts). First the deadlines (each due step once; every one taken goes into the
  // admin log as "System"), then the payments.
  const clockState = useRef(state);
  useEffect(() => {
    clockState.current = state;
  });
  const tick = useCallback(() => {
    // Only on the browser's own data (after the saved mock and the login are back) – never on the first render's: the deadlines first, so
    // a lapse is always their step (with its notice and log line), then the payments with the same moment.
    if (!clockState.current.sessionRestored) return;
    const at = clockIso();
    const events = dueDeadlines(clockState.current, Date.parse(at));
    if (events.length > 0) {
      dispatch({ type: "applyDeadlines", events, at });
      logDeadlineSteps(events, clockState.current);
    }
    dispatch({ type: "settlePayments", at });
  }, []);
  useEffect(() => {
    tick();
    const timer = window.setInterval(tick, SETTLE_EVERY_MS);
    const unsub = subscribeDevSettings(tick);
    return () => {
      window.clearInterval(timer);
      unsub();
    };
  }, [tick]);
  // Right after the browser's data is back: one tick for what fell due meanwhile.
  useEffect(() => {
    if (state.sessionRestored) tick();
  }, [state.sessionRestored, tick]);
  const fireReminder = useCallback(
    (reminder: Reminder) => dispatch({ type: "fireReminder", reminder, message: { id: makeId("m"), createdAt: new Date().toISOString() } }),
    [],
  );

  const premiumView = useMemo(
    () => (hostPremium ? null : withoutHostPremium({ stays: state.stays, payments: state.payments, users: state.users })),
    [hostPremium, state.stays, state.payments, state.users],
  );

  const value = useMemo<StoreValue>(
    () => ({
      ...state,
      ...premiumView,
      login,
      logout,
      updateCurrentUser,
      createStay,
      updateStay,
      publishStay,
      createClaimableStay,
      claimStay,
      respondToInvite,
      completeStay,
      inviteToStay,
      withdrawInvite,
      createHouseInvite,
      resendHouseInvite,
      cancelHouseInvite,
      redeemHouseInvite,
      track,
      addAlert,
      saveSearch,
      markNotificationRead,
      markAllNotificationsRead,
      addNotifications,
      addApplication,
      leaveStay,
      requestWaitlist,
      withdrawRequest,
      answerGroupInvite,
      removeGroupMember,
      addGroupLink,
      continueGroupAlone,
      deleteDraft,
      undoDecline,
      addSupportCase,
      removeFromWaitlist,
      takeWaitlistSpot,
      closeStay,
      removeMember,
      unlockAccommodation,
      requestToJoin,
      joinOpenHouse,
      reserveSpot,
      castVote,
      closeVote,
      decideVote,
      acceptRequest,
      declineRequest,
      sendMessage,
      openDirectThread,
      openPersonThread,
      openCrewThread,
      addSimpuloNotice,
      setIntentAlerts,
      markThreadRead,
      setChatTheme,
      markHintSeen,
      markNeedsSeen,
      addFriend,
      setSharePromptsOff,
      recordReferral,
      spendCredit,
      agree,
      resetConsents,
      setArcStep,
      giveNods,
      setWhoLived,
      setArcMuted,
      toggleMuteThread,
      answerMessageRequest,
      sendChatCard,
      updateChatCard,
      pickPlace,
      lotteryChoose,
      pickRoom,
      lotteryRedraw,
      drawLottery,
      setIntention,
      setArrival,
      setPractical,
      patchHouse, shareIdea, withdrawIdea, reviewIdea,
      autoStartHouse,
      openFormingHouse,
      claimSharePaid,
      confirmSharePaid,
      addHouseTask,
      changeSpots,
      requestShares,
      updateHouseTask,
      setArrived,
      startFirstNight,
      voteAgreement,
      confirmAgreement,
      voteMoment,
      votePeak,
      setHostPeak,
      setHalftime,
      setAfter,
      setClosingLed,
      setCrewWords,
      setGroupPhoto,
      answerGroupPhoto,
      addMemories,
      removeMemory,
      setThirty,
      revealChosen,
      setAppearance,
      toggleReaction,
      lockAccommodation,
      payShare,
      markSharePaid,
      confirmBooking,
      resetPayments,
      reloadData,
      setAcceptingRequests,
      setFoundingHost,
      setHostTier,
      toggleSaved,
      confirmLivedWith,
      toggleHostAlert,
      setNotification,
      unblockUser,
      blockUser,
      removePerson,
      addInFor,
      removeInFor,
      addPlace,
      updatePlace,
      approvePlaces,
      answerPlaceRequest,
      reviewPlace,
      adminUpdateListing,
      adminBlockOwner,
      toggleSavedPerson,
      toggleSavedPlace,
      toggleWantToGo,
      interestSuggested,
      addFoundPlace,
      voteFoundPlace,
      chooseFoundPlace,
      stopInvitesFrom,
      declineInvite,
      report,
      deleteAccount,
      fireReminder,
      lapsePaymentWindow,
      remindHost,
      remindGuest,
      reportContent,
      setOnboarding,
      announceTerms,
      setQuietHours,
      setEmailConsent,
      nudgeCard,
      payDeposit,
      devAccept,
      confirmSavedSearch,
      updateCheckout,
      setProgram,
      boostHouse,
      setCoHost,
      decideStart,
      decideHandover,
      declineHandover,
      startNextRound,
      setCover,
      setCrewCanSetCover,
      setHostHelp,
      toggleHostHelp,
      setHostReferredBy,
      noteInviteOpened,
      appeal,
      decideAppeal,
      decideReport,
    }),
    [state, premiumView, login, logout, updateCurrentUser, createStay, updateStay, publishStay, createClaimableStay, claimStay, respondToInvite, completeStay, inviteToStay, withdrawInvite, createHouseInvite, resendHouseInvite, cancelHouseInvite, redeemHouseInvite, track, addAlert, saveSearch, markNotificationRead, markAllNotificationsRead, addNotifications, addApplication, leaveStay, withdrawRequest, answerGroupInvite, removeGroupMember, addGroupLink, continueGroupAlone, deleteDraft, undoDecline, addSupportCase, requestWaitlist, removeFromWaitlist, takeWaitlistSpot, closeStay, removeMember, castVote, closeVote, decideVote, unlockAccommodation, requestToJoin, joinOpenHouse, reserveSpot, acceptRequest, declineRequest, sendMessage, openDirectThread, openPersonThread, openCrewThread, addSimpuloNotice, setIntentAlerts, markThreadRead, setChatTheme, markHintSeen, markNeedsSeen, agree, resetConsents, setArcStep, giveNods, setWhoLived, setArcMuted, setIntention, setArrival, setPractical, patchHouse, shareIdea, withdrawIdea, reviewIdea, autoStartHouse, openFormingHouse, claimSharePaid, confirmSharePaid, addHouseTask, changeSpots, requestShares, updateHouseTask, setArrived, startFirstNight, voteAgreement, confirmAgreement, voteMoment, votePeak, setHostPeak, setHalftime, setAfter, setClosingLed, setCrewWords, spendCredit, recordReferral, setGroupPhoto, answerGroupPhoto, addMemories, removeMemory, setThirty, revealChosen, setAppearance, toggleReaction, lockAccommodation, payShare, markSharePaid, confirmBooking, resetPayments, reloadData, setAcceptingRequests, setFoundingHost, setHostTier, toggleSaved, confirmLivedWith, toggleHostAlert, setNotification, unblockUser, blockUser, removePerson, addInFor, removeInFor, addPlace, updatePlace, approvePlaces, answerPlaceRequest, reviewPlace, adminUpdateListing, adminBlockOwner, toggleSavedPerson, toggleSavedPlace, toggleWantToGo, interestSuggested, addFoundPlace, voteFoundPlace, chooseFoundPlace, stopInvitesFrom, report, reportContent, setOnboarding, announceTerms, setQuietHours, setEmailConsent, nudgeCard, payDeposit, devAccept, confirmSavedSearch, updateCheckout, setProgram, boostHouse, setCoHost, decideStart, decideHandover, declineHandover, startNextRound, setCover, setCrewCanSetCover, setHostHelp, toggleHostHelp, setHostReferredBy, noteInviteOpened, appeal, decideAppeal, deleteAccount, fireReminder, lapsePaymentWindow, remindHost, remindGuest, decideReport],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}


const needsSeenKey = (userId: string) => `simpulo:mock:needs-seen:${userId}`;

/** Bring back the Houses badge's mark saved for this user (mock; later on the account). Right after the login, before the session counts as restored. */
function restoreNeedsSeen(userId: string, dispatch: (action: StoreAction) => void) {
  if (!USES_MOCK_DATA) return;
  try {
    const raw = localStorage.getItem(needsSeenKey(userId));
    if (!raw) return;
    const saved = JSON.parse(raw) as { at?: unknown; seen?: unknown };
    if (typeof saved.at === "string" && saved.seen && typeof saved.seen === "object") dispatch({ type: "markNeedsSeen", at: saved.at, snapshot: saved.seen as Record<string, string> });
  } catch {
    // unreadable – the first visit to the tab sets it again
  }
}

export function useStore(): StoreValue {
  const store = useContext(StoreContext);
  // While a component hydrates it must render what the server did: the live data, logged out. The phase's mock data and the mock user come
  // from localStorage in effects, which can run before late Suspense boundaries (footer, nav, dynamic routes) hydrate – those would otherwise
  // render the browser's data against the server's HTML (a hydration error, e.g. the footer's "Popular" column with fewer cities). During
  // hydration useHydrated is false; React renders again with the real data right after.
  const hydrated = useHydrated();
  if (!store) throw new Error("useStore must be used inside <StoreProvider>");
  if (hydrated) return store;
  return store.currentUserId === null && store.stays === initialState.stays ? store : { ...store, ...serverData, currentUserId: null };
}

/** What the server renders: the initial (live) data, before any browser state is applied – with the server's flags (host premium off by its
 *  env default: the same view without host fees as the provider renders there). */
const serverData: Partial<StoreState> = {
  ...initialState,
  ...(DEFAULT_FLAGS.hostPremium ? null : withoutHostPremium({ stays: initialState.stays, payments: initialState.payments, users: initialState.users })),
  currentUserId: null,
};

// Selectors – pure helpers over store state.


/** Whether the current user blocked `userId` (their Houses, profile and direct threads are hidden). */
export function isBlocked(store: Pick<StoreState, "users" | "currentUserId">, userId: string): boolean {
  return settingsOf(getCurrentUser(store)).blockedUserIds.includes(userId);
}

/** Ready to send requests / publish: a face photo, a first name, an age (18+) and a country. */
export function isProfileComplete(user: Pick<User, "photos" | "name" | "age" | "country">): boolean {
  return Boolean(user.photos[0]) && user.name.trim() !== "" && user.age >= 18 && user.country.trim() !== "";
}

/** A user's settings with defaults filled in (everything on, nobody blocked). */
export function settingsOf(user: Pick<User, "settings"> | undefined): UserSettings {
  // Only the groups that exist now – settings saved before (requests, payments …) are dropped; those are always on.
  const stored: Partial<NotificationPrefs> = user?.settings?.notifications ?? {};
  const notifications = Object.fromEntries(
    (Object.keys(DEFAULT_NOTIFICATION_PREFS) as (keyof NotificationPrefs)[]).map((key) => [key, { ...DEFAULT_NOTIFICATION_PREFS[key], ...stored[key] }]),
  ) as NotificationPrefs;
  return {
    notifications,
    blockedUserIds: user?.settings?.blockedUserIds ?? [],
    removedPeopleIds: user?.settings?.removedPeopleIds ?? [],
    savedPeopleIds: user?.settings?.savedPeopleIds ?? [],
    noInvitesFrom: user?.settings?.noInvitesFrom ?? [],
    chatTheme: user?.settings?.chatTheme,
    chatThemes: user?.settings?.chatThemes ?? {},
    seenHints: user?.settings?.seenHints ?? [],
    sharePromptsOff: user?.settings?.sharePromptsOff,
    referredBy: user?.settings?.referredBy,
    creditUsed: user?.settings?.creditUsed,
    appearance: user?.settings?.appearance,
    language: user?.settings?.language,
    arc: user?.settings?.arc,
    arcNotes: user?.settings?.arcNotes,
    arcMuted: user?.settings?.arcMuted,
    mutedThreads: user?.settings?.mutedThreads,
    intentions: user?.settings?.intentions,
    arrivals: user?.settings?.arrivals,
    arrived: user?.settings?.arrived,
    halftime: user?.settings?.halftime,
    after: user?.settings?.after,
    thirty: user?.settings?.thirty,
    consents: user?.settings?.consents ?? [],
    quietHours: user?.settings?.quietHours,
    onboarding: user?.settings?.onboarding,
    // The Houses badge's mark (CLAUDE.md "Houses-Badge = neue Needs-you-Einträge") – without these two the badge never cleared.
    lastSeenNeedsAt: user?.settings?.lastSeenNeedsAt,
    seenNeeds: user?.settings?.seenNeeds,
  };
}

/** The switchable channels of a notification group (in-app is always on). */
export type NotificationChannel = "push" | "email" | "inApp";

export type StoreData = Pick<StoreState, "users" | "stays" | "joinRequests" | "currentUserId">;

export function findUser(store: Pick<StoreState, "users">, userId: string): User | undefined {
  return store.users.find((u) => u.id === userId);
}

/** The logged-in user, or undefined when logged out. */
export function getCurrentUser(store: Pick<StoreState, "users" | "currentUserId">): User | undefined {
  return store.currentUserId ? findUser(store, store.currentUserId) : undefined;
}

/** Host first, then accepted guests. */
/** How many are in: the host counts (never "0 of 4"), plus the accepted members – never less than the stored spotsFilled. Every "N of M" uses it. */
/** "N of M in" and the mosaic: only the confirmed – the host and the accepted members (CLAUDE.md "Beitritts-Modus pro House"); no open
 *  request, invite or held spot counts. */
/** A person's open requests across all Houses: waiting for the host or on a waitlist (CLAUDE.md "House-Detailseite: Crew first"). */
/** Open requests per person – own ones and the group requests they're in (lib/invites/group.ts). */
export function openRequestCount(requests: readonly JoinRequest[], userId: string): number {
  return openRequestsOf(requests, userId);
}

export function crewInOf(store: StoreData, stay: Stay): number {
  // Never "7 of 6": at most the House's spots.
  return Math.min(Math.max(getCrew(store, stay).length, 1), Math.max(1, stay.spotsTotal));
}

export function getCrew(store: StoreData, stay: Stay): User[] {
  const memberIds = [
    stay.hostId,
    ...store.joinRequests
      .filter((r) => r.stayId === stay.id && r.status === "accepted")
      .map((r) => r.userId),
  ];
  return memberIds.map((id) => findUser(store, id)).filter((u): u is User => Boolean(u));
}

/**
 * "Spots for friends" (CLAUDE.md "Teilen und Einladen"): how many spots one link of this person may hold – the host always, a member once their
 * share is paid (beta: their spot reserved), at most the House's limit (Stay.friendSpotsMax, else INVITE_POLICY.maxSpotsPerLink) and the open
 * spots. 0: none.
 */
export function friendSpotsFor(store: StoreData & Pick<StoreState, "payments">, stay: Stay, userId: string | null): number {
  if (!userId || !isCrewMember(store, stay, userId) || (stay.status !== "published" && stay.status !== "booked")) return 0;
  const paid =
    stay.hostId === userId ||
    store.payments.some((p) => p.stayId === stay.id && p.userId === userId && p.status === "paid") ||
    store.joinRequests.some((r) => r.stayId === stay.id && r.userId === userId && r.status === "accepted" && r.reserved);
  if (!paid) return 0;
  return Math.max(0, Math.min(stay.friendSpotsMax ?? INVITE_POLICY.maxSpotsPerLink, INVITE_POLICY.maxSpotsPerLink, openSpots(stay)));
}

export function isCrewMember(store: StoreData, stay: Stay, userId: string | null): boolean {
  if (!userId) return false;
  return (
    stay.hostId === userId ||
    store.joinRequests.some((r) => r.stayId === stay.id && r.userId === userId && r.status === "accepted")
  );
}

export function getMyRequest(store: StoreData, stayId: string): JoinRequest | undefined {
  if (!store.currentUserId) return undefined;
  return store.joinRequests.findLast((r) => r.stayId === stayId && r.userId === store.currentUserId);
}

export function pendingRequestCount(store: StoreData, stayId: string): number {
  return store.joinRequests.filter((r) => r.stayId === stayId && (r.status === "pending" || r.status === "waitlist_requested")).length;
}

export function getCrewThread(store: Pick<StoreState, "threads">, stayId: string): Thread | undefined {
  return store.threads.find((t) => t.id === crewThreadId(stayId));
}

/** Unread = the newest message is from someone else (or the system) and newer than the last read mark. */
/** Unread = the chat's lastMessageAt is after my lastReadAt (and the newest message isn't my own). */
/** Your own "Simpulo" chat (notices about your plans): `${SIMPULO_THREAD_ID}-{userId}`, type "support". */
export const SIMPULO_THREAD_ID = "simpulo";
export const isSimpuloThread = (thread: Pick<Thread, "id" | "type">) => thread.type === "support" && thread.id.startsWith(`${SIMPULO_THREAD_ID}-`);

/** Unread Simpulo notices – the badge on Houses and Manage. */
export function simpuloUnreadCount(store: Pick<StoreState, "lastReadAt" | "currentUserId" | "threads">): number {
  const me = store.currentUserId;
  const thread = me ? store.threads.find((t) => t.id === `${SIMPULO_THREAD_ID}-${me}`) : undefined;
  if (!thread || !me) return 0;
  const mark = [thread.lastReadAt?.[me], store.lastReadAt[thread.id]].filter((m): m is string => Boolean(m)).sort().at(-1) ?? "";
  return thread.messages.filter((m) => m.createdAt > mark).length;
}

export function isThreadUnread(store: Pick<StoreState, "lastReadAt" | "currentUserId">, thread: Thread): boolean {
  const last = thread.messages.at(-1);
  const me = store.currentUserId;
  if (!last || !me || last.senderId === me) return false;
  const lastMessageAt = lastMessageAtOf(thread)!;
  // The member's mark on the chat, or this browser's (a support conversation isn't a stored thread).
  const marks = [thread.lastReadAt?.[me], store.lastReadAt[thread.id]].filter((m): m is string => Boolean(m));
  const readAt = marks.sort().at(-1);
  return !readAt || lastMessageAt > readAt;
}

/**
 * Unread as a CONVERSATION (the Messages badge, CLAUDE.md "Nachrichten vs. Aufgaben"): only what people wrote – Simpulo's system lines and cards
 * (rent, "joined", lottery …) never count here; what they ask for is a task in the Houses badge. No event counts in both badges.
 */
function hasUnreadConversation(store: Pick<StoreState, "lastReadAt" | "currentUserId">, thread: Thread): boolean {
  const me = store.currentUserId;
  if (!me) return false;
  let last: Message | undefined;
  for (const m of thread.messages) if (m.senderId !== "system") last = m;
  if (!last || last.senderId === me) return false;
  const marks = [thread.lastReadAt?.[me], store.lastReadAt[thread.id]].filter((m): m is string => Boolean(m));
  const readAt = marks.sort().at(-1);
  return !readAt || last.createdAt > readAt;
}

/** How many of the current user's threads have unread messages (direct chats with people they blocked don't count). */
export function unreadThreadCount(store: Pick<StoreState, "threads" | "lastReadAt" | "currentUserId" | "users">): number {
  const me = store.currentUserId;
  if (!me) return 0;
  // Simpulo's own "updates" chat isn't a chat any more: what it says is in Messages › Updates (the notifications). The Simpulo thread
  // (support, simpulo-{me}) is history only – it never counts into the badge (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite").
  const muted = settingsOf(store.users.find((u) => u.id === me)).mutedThreads ?? [];
  return store.threads.filter(
    (t) => t.type !== "updates" && t.type !== "owner" && t.type !== "support" && t.participantIds.includes(me) && !muted.includes(t.id) && hasUnreadConversation(store, t) && !(t.type === "direct" && t.participantIds.some((id) => id !== me && isBlocked(store, id))),
  ).length;
}

/** How many messages from others are unread across the same chats unreadThreadCount counts (the top bar's Messages badge). */
export function unreadMessageCount(store: Pick<StoreState, "threads" | "lastReadAt" | "currentUserId" | "users">): number {
  const me = store.currentUserId;
  if (!me) return 0;
  const muted = settingsOf(store.users.find((u) => u.id === me)).mutedThreads ?? [];
  return store.threads
    .filter((t) => t.type !== "updates" && t.type !== "owner" && t.type !== "support" && t.participantIds.includes(me) && !muted.includes(t.id) && hasUnreadConversation(store, t) && !(t.type === "direct" && t.participantIds.some((id) => id !== me && isBlocked(store, id))))
    .reduce((sum, t) => {
      const readAt = t.lastReadAt?.[me];
      return sum + Math.max(1, t.messages.filter((m) => m.senderId !== me && m.senderId !== "system" && (!readAt || m.createdAt > readAt)).length);
    }, 0);
}

/** Links shared in a House's thread, oldest first, each once – before anyone joined: the host's accommodation ideas. */
export function getCrewLinks(store: Pick<StoreState, "threads" | "stays">, stayId: string): string[] {
  const thread = getCrewThread(store, stayId);
  if (!thread) return store.stays.find((s) => s.id === stayId)?.accommodationIdeas ?? [];
  return [...new Set(thread.messages.filter((m) => m.senderId !== "system").flatMap((m) => findUrls(m.text)))];
}

/** When someone joined: their accepted request's date (the host: when the House was opened). */
export function joinedAt(store: Pick<StoreState, "joinRequests">, stay: Stay, userId: string): string {
  if (userId === stay.hostId) return stay.createdAt;
  return store.joinRequests.find((r) => r.stayId === stay.id && r.userId === userId && r.status === "accepted")?.createdAt ?? "";
}

/** Payments of a stay's current lock (refunded ones from an earlier lock are left out). */
export function getPayments(store: Pick<StoreState, "payments">, stayId: string): Payment[] {
  return store.payments.filter((p) => p.stayId === stayId && p.status !== "refunded");
}

/** The current user's open or paid share of a stay, if any. */
export function getMyPayment(store: Pick<StoreState, "payments" | "currentUserId">, stayId: string): Payment | undefined {
  return getPayments(store, stayId).find((p) => p.userId === store.currentUserId);
}

export interface PaymentProgress {
  paidCount: number;
  count: number;
  /** What guests paid so far (shares + fees) */
  paidAmount: number;
  /** What guests pay in total (shares + fees) */
  totalAmount: number;
  /** Everyone paid – the shares (without fees) are released to the host */
  allPaid: boolean;
}

export function paymentProgress(store: Pick<StoreState, "payments">, stayId: string): PaymentProgress {
  const payments = getPayments(store, stayId);
  const paid = payments.filter((p) => p.status === "paid");
  return {
    paidCount: paid.length,
    count: payments.length,
    paidAmount: paid.reduce((sum, p) => sum + p.total, 0),
    totalAmount: payments.reduce((sum, p) => sum + p.total, 0),
    allPaid: payments.length > 0 && paid.length === payments.length,
  };
}

/** "paid" / "pending" for a member's share (no share yet counts as pending). */
export function paymentStatus(store: Pick<StoreState, "payments">, stayId: string, userId: string): PaymentStatus {
  return getPayments(store, stayId).some((p) => p.userId === userId && p.status === "paid") ? "paid" : "pending";
}

/** Paid shares of the current lock. */
export function paidCount(store: Pick<StoreState, "payments">, stay: Stay): number {
  return paymentProgress(store, stay.id).paidCount;
}

/** The lock card behind a locked stay (title, total, per person, spots, pay-by date). */
export function getLockDetails(_store: unknown, stay: Stay): LockDetails | undefined {
  return lockFromStay(stay);
}

/** @deprecated use messageType */
export const messageKind = messageType;

/** One of a person's past Houses with everyone else who lived in it. */
export interface CrewGroup {
  crew: Crew;
  stay: Stay;
  /** The other members (never the person themselves), host first */
  people: User[];
}

/** Every completed House `userId` lived in (host or member), most recent first, each with its whole crew. */
export function crewsOf(store: Pick<StoreState, "crews" | "stays" | "users">, userId: string): CrewGroup[] {
  return store.crews
    .filter((c) => c.memberIds.includes(userId))
    .toSorted((a, b) => b.endedAt.localeCompare(a.endedAt))
    .flatMap((crew) => {
      const stay = store.stays.find((s) => s.id === crew.houseId);
      if (!stay) return [];
      const people = crew.memberIds
        .filter((id) => id !== userId)
        .map((id) => store.users.find((u) => u.id === id))
        .filter((u): u is User => u !== undefined && !u.deletedAt);
      return [{ crew, stay, people }];
    });
}

/**
 * Everyone `userId` has lived with, each person once – under the most recent House they shared – grouped by House
 * (most recent first). Houses whose people all appear under a later one are left out.
 */
export function peopleLivedWith(store: Pick<StoreState, "crews" | "stays" | "users">, userId: string): CrewGroup[] {
  const seen = new Set<string>();
  return crewsOf(store, userId)
    .map((group) => ({ ...group, people: group.people.filter((u) => !seen.has(u.id) && seen.add(u.id)) }))
    .filter((group) => group.people.length > 0);
}

/** Invites of a House still waiting for an answer – these people hold a spot each. */
export function getInvited(store: Pick<StoreState, "joinRequests" | "users">, stayId: string): User[] {
  return store.joinRequests
    .filter((r) => r.stayId === stayId && r.status === "invited")
    .map((r) => store.users.find((u) => u.id === r.userId))
    .filter((u): u is User => u !== undefined);
}

/** Someone from your People and the Houses you shared, most recent first. */
export interface PersonEntry {
  user: User;
  houses: Stay[];
}

/**
 * "People": everyone `userId` has lived with or is about to – the crews of their completed Houses plus of the Houses
 * whose place is locked (booked together) – each person once, the one with the most recent shared House first.
 */
export function getPeople(store: Pick<StoreState, "crews" | "stays" | "users" | "joinRequests">, userId: string): PersonEntry[] {
  const together = new Map<string, Stay[]>();
  const add = (stay: Stay, memberIds: string[]) => {
    if (!memberIds.includes(userId)) return;
    for (const id of memberIds) {
      if (id === userId) continue;
      const houses = together.get(id) ?? [];
      if (!houses.includes(stay)) together.set(id, [...houses, stay]);
    }
  };
  for (const crew of store.crews) {
    const stay = store.stays.find((s) => s.id === crew.houseId);
    if (stay) add(stay, crew.memberIds);
  }
  for (const stay of store.stays) {
    if (stay.accommodationStatus !== "locked" || (stay.status !== "published" && stay.status !== "booked")) continue;
    add(stay, [stay.hostId, ...store.joinRequests.filter((r) => r.stayId === stay.id && r.status === "accepted").map((r) => r.userId)]);
  }
  const newestFirst = (a: Stay, b: Stay) => b.endDate.localeCompare(a.endDate);
  return [...together]
    .map(([id, houses]) => ({ user: store.users.find((u) => u.id === id), houses: houses.toSorted(newestFirst) }))
    .filter((p): p is PersonEntry => p.user !== undefined && !p.user.deletedAt)
    .toSorted((a, b) => newestFirst(a.houses[0], b.houses[0]) || a.user.name.localeCompare(b.user.name));
}

/** One person the user lived with: the most recent House they shared. */
export interface LivedWithEntry {
  user: User;
  house: Stay;
  endedAt: string;
}

/**
 * Everyone `userId` lived with (from LivedWith), each person once with the most recent House they shared, most recent
 * first. Deleted accounts are left out.
 */
/** The days two people were in the same House at the same time: their room stays when it has rooms, else the whole House. */
export function daysTogether(house: Stay, a: string, b: string): number {
  const periods = (id: string) => {
    const own = (house.rooms ?? []).flatMap((r) => r.stays.filter((st) => st.personId === id && st.status !== "requested"));
    return own.length ? own.map((st) => [st.from, st.to] as const) : [[house.startDate, house.endDate] as const];
  };
  const day = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`) / 86_400_000;
  let days = 0;
  for (const [af, at] of periods(a)) for (const [bf, bt] of periods(b)) days += Math.max(0, Math.min(day(at), day(bt)) - Math.max(day(af), day(bf)));
  return days;
}

export function livedWithFor(store: Pick<StoreState, "livedWith" | "stays" | "users">, userId: string): LivedWithEntry[] {
  const latest = new Map<string, LivedWith>();
  for (const entry of store.livedWith) {
    if (entry.userId !== userId) continue;
    const seen = latest.get(entry.otherUserId);
    if (!seen || entry.endedAt > seen.endedAt) latest.set(entry.otherUserId, entry);
  }
  return [...latest.values()]
    .toSorted((a, b) => b.endedAt.localeCompare(a.endedAt))
    .flatMap((entry) => {
      const user = store.users.find((u) => u.id === entry.otherUserId);
      const house = store.stays.find((s) => s.id === entry.houseId);
      // Lived with comes by itself (CLAUDE.md "Profile luftiger"): at least LIVED_WITH_MIN_DAYS together in this House, and not left out by its
      // host's "Who lived here?".
      if (!user || !house || user.deletedAt) return [];
      if (house.notLivedHere?.some((id) => id === userId || id === user.id)) return [];
      if (daysTogether(house, userId, user.id) < LIVED_WITH_MIN_DAYS) return [];
      return [{ user, house, endedAt: entry.endedAt }];
    });
}

/** The current user has an open invite to this House ("You're invited"). */
export function isInvitedTo(store: Pick<StoreState, "joinRequests" | "currentUserId">, stayId: string): boolean {
  return store.currentUserId !== null && store.joinRequests.some((r) => r.stayId === stayId && r.userId === store.currentUserId && r.status === "invited");
}

/** Invite links stay valid this long – from creating (or resending) them. */
export const INVITE_VALID_MS = INVITE_POLICY.inviteHoldHours * 60 * 60 * 1000;
export type InviteResult = "sent" | "limit" | "optedOut" | "invalid";

/**
 * Why `from` can't invite `to` right now (null: they can): blocked either way or "Don't invite me again" → "optedOut"; already
 * INVITE_POLICY.inviteNonConnectionsPerDay invites today to people with no tie (not Your people, not saved, not in for one of your Houses).
 */
export function inviteBlock(state: StoreState, from: string, to: string, at: string): "optedOut" | "limit" | null {
  const sender = settingsOf(state.users.find((u) => u.id === from));
  const target = settingsOf(state.users.find((u) => u.id === to));
  if (sender.blockedUserIds.includes(to) || target.blockedUserIds.includes(from) || (target.noInvitesFrom ?? []).includes(from)) return "optedOut";
  if (isConnection(state, from, to)) return null;
  const day = at.slice(0, 10);
  const today = state.joinRequests.filter((r) => r.invitedBy === from && r.createdAt.slice(0, 10) === day && !isConnection(state, from, r.userId)).length;
  return today >= INVITE_POLICY.inviteNonConnectionsPerDay ? "limit" : null;
}

/** A tie that lifts the daily limit: Your people, or saved. */
export function isConnection(state: StoreState, from: string, to: string): boolean {
  const saved = settingsOf(state.users.find((u) => u.id === from)).savedPeopleIds ?? [];
  return saved.includes(to) || yourPeople(state, from).some((p) => p.user.id === to);
}

const inviteExpiry = (from: string) => new Date(new Date(from).getTime() + INVITE_VALID_MS).toISOString();

/** Every House's reserved spots, counted from its pending invite links. */
function withReservedSpots(stays: Stay[], invites: HouseInvite[]): Stay[] {
  const reserved = new Map<string, number>();
  // A link holds its spots (1–3) minus the ones already taken through it.
  for (const i of invites) if (i.status === "pending" && !i.priority) reserved.set(i.houseId, (reserved.get(i.houseId) ?? 0) + Math.max(0, (i.spots ?? 1) - (i.usedByAll?.length ?? 0)));
  return stays.map((s) => {
    const count = reserved.get(s.id);
    if ((s.spotsReserved ?? 0) === (count ?? 0)) return s;
    return { ...s, spotsReserved: count };
  });
}

/** New invite list – and the reserved spots that follow from it. */
function withInvites(state: StoreState, houseInvites: HouseInvite[]): StoreState {
  return { ...state, houseInvites, stays: withReservedSpots(state.stays, houseInvites) };
}

/** A House's invite links still waiting to be used (Host view), newest first. */
export function openHouseInvites(store: Pick<StoreState, "houseInvites">, stayId: string): HouseInvite[] {
  return store.houseInvites.filter((i) => i.houseId === stayId && i.status === "pending" && !i.priority).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** The invite behind ?invite=token on this House – only while it can still be used (pending; expiry is swept). */
export function validHouseInvite(store: Pick<StoreState, "houseInvites" | "currentUserId">, stayId: string, token: string | null): HouseInvite | undefined {
  return token ? store.houseInvites.find((i) => i.token === token && i.houseId === stayId && i.status === "pending" && (!i.priority || i.invitedUserId === store.currentUserId)) : undefined;
}

/** The current user's updates chat from Simpulo. */
export const updatesThreadId = (userId: string) => `updates-${userId}`;

/**
 * The invite link. A friend's invite: the House page with token, referrer and channel (/house/{slug}?invite=…&ref=…&src=invite – the chat shows
 * the House's preview, the page leads on to /invite/[token]); a saved search's head start: its own page directly.
 */
export function houseInviteUrl(origin: string, stay: Pick<Stay, "slug">, invite: Pick<HouseInvite, "token" | "priority" | "invitedBy">): string {
  if (invite.priority) return `${origin}/invite/${invite.token}`;
  const query = new URLSearchParams({ invite: invite.token, ...(invite.invitedBy && { ref: invite.invitedBy }), src: "invite" });
  return `${origin}/house/${encodeURIComponent(stay.slug)}?${query.toString()}`;
}

/** An unguessable token for an invite link. */
function inviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The chat background the signed-in person sees in a chat: its own choice, else theirs for all chats, else "house". */
export function chatThemeOf(store: Pick<StoreState, "users" | "currentUserId">, threadId: string): ChatThemeId {
  const settings = settingsOf(store.users.find((u) => u.id === store.currentUserId));
  return settings.chatThemes?.[threadId] ?? settings.chatTheme ?? "house";
}
