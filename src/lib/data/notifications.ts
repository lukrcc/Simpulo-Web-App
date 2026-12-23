// Notifications: one record per recipient. The mock keeps them in the store; Firebase will keep the same documents
// (e.g. users/{uid}/notifications) and serve the same queries – a page by cursor, the unread count, mark read.
// Retention: read notifications older than 90 days may be deleted (a TTL on readAt + 90 days) – nothing relies on
// old read ones.

/** What happened – picks the icon and the tab. */
export type NotificationType =
  | "request_received"
  | "request_accepted"
  | "request_declined"
  | "crew_full"
  | "house_locked"
  | "payment_due"
  | "new_message"
  | "house_opened_in_place"
  | "crew_invite"
  | "do_it_again"
  | "system";

/** Tabs on /notifications (besides "All"). */
export const NOTIFICATION_CATEGORIES = ["requests", "houses", "messages", "system"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const TYPE_CATEGORY: Record<NotificationType, NotificationCategory> = {
  request_received: "requests",
  request_accepted: "requests",
  request_declined: "requests",
  crew_full: "houses",
  house_locked: "houses",
  payment_due: "houses",
  house_opened_in_place: "houses",
  crew_invite: "houses",
  do_it_again: "houses",
  new_message: "messages",
  system: "system",
};

/** The events the app sends; each is shown as its translation messages.notify.{key}. */
export type NotifyEventKey =
  | "newRequest"
  | "memberJoined"
  | "formatRun"
  | "accepted"
  | "declined"
  | "crewFull"
  | "locked"
  | "paid"
  | "paymentDue"
  | "paymentLapsed"
  | "bookingRefunded"
  | "bookingConfirmed"
  | "left"
  // The waitlist (src/lib/waitlist.ts)
  | "waitlistRequest"
  | "requestWithdrawn"
  // Group requests (lib/groupRequest.ts)
  | "groupInvite"
  | "groupConfirmed"
  | "groupDeclined"
  | "requestExpired"
  | "houseCancelled"
  | "waitlistAccepted"
  | "waitlistRemoved"
  | "waitlistOffer"
  | "waitlistMovedUp"
  | "waitlistOfferExpired"
  | "waitlistTookSpot"
  | "leftRefund"
  | "newMessage"
  // Find people's saved searches (lib/findAlerts.ts)
  | "findNewHouse"
  | "findNewPerson"
  | "autoStarted"
  // Scheduled reminders (src/lib/reminders.ts)
  | "reminderPayDue"
  | "reminderPayToday"
  | "reminderBookingUpload"
  | "reminderPendingRequests"
  | "reminderArrival"
  | "reminderSavedSoon"
  | "hostOpened"
  // A House opened that answers a search you saved
  | "searchOpened"
  // Crews: a past crew mate invited you to their new House / an invited person said yes (to the host)
  | "crewInvite"
  | "roomPickTurn"
  // A host invited you from their People to a House that's already open
  | "houseInvite"
  | "inviteAccepted"
  // Two days after a House ended, to everyone in its crew
  | "doItAgain"
  // From Simpulo itself
  | "systemWelcome"
  | "systemVerify"
  | "systemPhoto"
  // Simpulo answered "Help & feedback"
  | "supportReply"
  // Deadlines (lib/deadlines.ts, config/policies.ts DEADLINES) – bundled per person and day ({count})
  | "deadlineHostReminder"
  | "deadlineHostLastDay"
  | "deadlineRequestExpired"
  | "deadlinePayReminder"
  | "deadlinePayLastHours"
  | "deadlineYourPaymentLapsed"
  // "Remind" by hand (once each)
  | "guestRemindedHost"
  | "hostRemindedGuest"
  // A shared cost in the House chat: its maker reminds who still owes (CLAUDE.md "Payment-Karte als Status-Karte")
  | "costNudge"
  // The checkout (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the start check's rest failed / was charged; a refund by the rules
  | "restFailed"
  | "restPaid"
  | "checkoutRefund"
  // Moderation (Admin › Posteingang › Sicherheit): to the reporter, to the person reported
  | "reportActioned"
  | "reportUnfounded"
  | "accountWarning"
  | "removedModeration"
  | "accountSuspended"
  | "houseTakenDown"
  | "photoTakenDown"
  | "reportReceived"
  | "appealUpheld"
  | "appealReversed"
  | "friendSpotsExpired"
  | "friendSpotExpiredForYou"
  // The host took the guest out (config/notifications.ts "guestRemoved") – with or without a reason
  | "removedByHost"
  | "removedByHostReason"
  // The guest's own request, confirmed (config/notifications.ts "requestSent")
  | "requestSent"
  // A new Terms version · the account paused · Houses open where the waitlist wanted
  | "termsUpdated"
  | "accountPaused"
  | "waitlistOpen"
  // A saved House changed (CLAUDE.md "Merken als Beobachten", lib/savedWatch.ts)
  | "savedLastSpot"
  | "savedPriceChanged"
  | "savedJoined"
  | "savedFull";

export const KEY_TYPE: Record<NotifyEventKey, NotificationType> = {
  newRequest: "request_received",
  memberJoined: "request_received",
  reminderPendingRequests: "request_received",
  groupInvite: "crew_invite",
  groupConfirmed: "request_received",
  groupDeclined: "request_received",
  accepted: "request_accepted",
  declined: "request_declined",
  crewFull: "crew_full",
  locked: "house_locked",
  paid: "payment_due",
  paymentDue: "payment_due",
  paymentLapsed: "payment_due",
  bookingRefunded: "payment_due",
  bookingConfirmed: "house_locked",
  reminderPayDue: "payment_due",
  reminderPayToday: "payment_due",
  reminderBookingUpload: "payment_due",
  newMessage: "new_message",
  hostOpened: "house_opened_in_place",
  findNewHouse: "house_opened_in_place",
  savedLastSpot: "house_opened_in_place",
  savedPriceChanged: "house_opened_in_place",
  savedJoined: "house_opened_in_place",
  savedFull: "house_opened_in_place",
  findNewPerson: "system",
  autoStarted: "crew_invite",
  roomPickTurn: "system",
  searchOpened: "house_opened_in_place",
  crewInvite: "crew_invite",
  formatRun: "crew_invite",
  houseInvite: "crew_invite",
  inviteAccepted: "request_accepted",
  doItAgain: "do_it_again",
  left: "system",
  waitlistRequest: "request_received",
  requestWithdrawn: "request_received",
  requestExpired: "request_declined",
  houseCancelled: "system",
  waitlistAccepted: "request_accepted",
  waitlistRemoved: "request_declined",
  waitlistOffer: "request_accepted",
  waitlistMovedUp: "system",
  waitlistOfferExpired: "system",
  waitlistTookSpot: "system",
  leftRefund: "payment_due",
  reminderArrival: "system",
  reminderSavedSoon: "system",
  systemWelcome: "system",
  systemVerify: "system",
  systemPhoto: "system",
  supportReply: "system",
  deadlineHostReminder: "request_received",
  deadlineHostLastDay: "request_received",
  deadlineRequestExpired: "request_declined",
  deadlinePayReminder: "payment_due",
  deadlinePayLastHours: "payment_due",
  deadlineYourPaymentLapsed: "payment_due",
  guestRemindedHost: "request_received",
  hostRemindedGuest: "payment_due",
  costNudge: "payment_due",
  restFailed: "payment_due",
  restPaid: "payment_due",
  checkoutRefund: "payment_due",
  reportActioned: "system",
  reportUnfounded: "system",
  accountWarning: "system",
  removedModeration: "system",
  accountSuspended: "system",
  houseTakenDown: "system",
  photoTakenDown: "system",
  reportReceived: "system",
  appealUpheld: "system",
  appealReversed: "system",
  friendSpotsExpired: "crew_invite",
  // "request_declined": three similar Houses under it (NotificationItem)
  removedByHost: "request_declined",
  removedByHostReason: "request_declined",
  requestSent: "request_received",
  termsUpdated: "system",
  accountPaused: "system",
  waitlistOpen: "house_opened_in_place",
  friendSpotExpiredForYou: "crew_invite",
};

/** One notification of one person. */
export interface AppNotification {
  id: string;
  /** The recipient */
  userId: string;
  /** Shared by everyone who got the same event (delivery shows once per event) */
  eventId: string;
  key: NotifyEventKey;
  values: Record<string, string | number>;
  /** ISO */
  createdAt: string;
  /** ISO, when the recipient read it – unset = unread. Read + older than 90 days = may be deleted. */
  readAt?: string;
  /** What it's about – where it leads */
  stayId?: string;
  threadId?: string;
  /** Explicit target (system notifications) */
  href?: string;
  /** Seeded mock history – never "delivered" again */
  mock?: true;
  /** Push and email went out with it already (notify() outside the store) – the bridge doesn't send them again */
  sent?: true;
}

export const typeOf = (n: Pick<AppNotification, "key">): NotificationType => KEY_TYPE[n.key];

export interface NotificationPage {
  items: AppNotification[];
  /** Pass to the next call; null = no more */
  nextCursor: string | null;
}

export interface NotificationQuery {
  category?: NotificationCategory;
  /** From a previous page */
  cursor?: string | null;
  limit: number;
}

/** What the UI needs – the mock implements it over the store, Firebase over a collection query. */
export interface NotificationRepository {
  list(query: NotificationQuery): NotificationPage;
  unreadCount(): number;
  markRead(id: string): void;
  markAllRead(): void;
}

/** Newest first; ties by id, so the order (and the cursor) is stable. */
const newestFirst = (a: AppNotification, b: AppNotification) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
const cursorOf = (n: AppNotification) => `${n.createdAt}|${n.id}`;

/** One page of a person's notifications (already filtered to what they see), after `cursor`. */
export function pageOf(all: readonly AppNotification[], { category, cursor, limit }: NotificationQuery): NotificationPage {
  const sorted = all.filter((n) => !category || TYPE_CATEGORY[typeOf(n)] === category).toSorted(newestFirst);
  const start = cursor ? sorted.findIndex((n) => cursorOf(n) < cursor) : 0;
  if (start === -1) return { items: [], nextCursor: null };
  const items = sorted.slice(start, start + limit);
  return { items, nextCursor: start + limit < sorted.length && items.length > 0 ? cursorOf(items.at(-1)!) : null };
}
