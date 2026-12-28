// Domain types live next to the mock data in ./mock.ts (the data contract). App-only types are added here.
import type { HouseSpace } from "@/config/space";
import type { Currency, HostTier, Stay, Thread, Vibe } from "./mock";

export type {
  Verification,
  VerificationLevel,
  AccommodationStatus,
  ArcArrival,
  ArcAfter,
  ArcThirty,
  ArcIntention,
  HouseMemory,
  GroupPhoto,
  HostHelpItem,
  StayPractical,
  HouseTodo,
  Attribution,
  Currency,
  JoinRequest,
  GroupMember,
  GroupMemberStatus,
  LockDetails,
  Message,
  ChatCard,
  CheckoutRecord,
  MessageEvent,
  MessageType,
  Attachment,
  Crew,
  LivedWith,
  TypicalDayStop,
  CrewVote,
  VoteKind,
  VoteOption,
  HouseInvite,
  HouseInviteStatus,
  Reaction,
  Report,
  ModerationNotice,
  ProgramItem,
  HostBusiness,
  HouseVibe,
  HostTier,
  ReportReason,
  ReportOutcome,
  NotificationGroup,
  Payment,
  SocialLink,
  SocialPlatform,
  PaymentRecordStatus,
  SystemEventKey,
  RequestStatus as JoinRequestStatus,
  Stay,
  StayIdea,
  StayExtra,
  Living,
  StayClaim,
  StayStatus,
  Thread,
  User,
  UserSettings,
  ConsentRecord,
  Vibe,
} from "./mock";

/** The platform's phase (config/platform.ts): before the launch, the founding hosts' beta, live. In dev the Dev menu's "Phase" picks it
 *  (and the mock data set that goes with it). */
export type PlatformPhase = "prelaunch" | "beta" | "live";

export type PaymentStatus = "paid" | "pending";

export type ThreadType = Thread["type"];

export type NewStayInput = Pick<
  Stay,
  | "title"
  | "city"
  | "region"
  | "startDate"
  | "endDate"
  | "spotsTotal"
  | "vibe"
  | "language"
  | "pricePerPerson"
  | "budgetPerPerson"
  | "accommodationLink"
  | "crewGroupUrl"
  | "accommodationStatus"
  | "description"
  | "whyText"
  | "dayText"
  | "lookingForText"
  | "interests"
  | "houseRules"
  | "hostNote"
> & Partial<Pick<Stay, "crewBudget" | "waitlistMax" | "friendSpotsMax" | "verifiedGuestsOnly" | "accommodationPhoto" | "currency" | "customVibe" | "hostFeePerPerson" | "accommodationVote" | "datesVote" | "datesOpen" | "languages" | "photos" | "totalPrice" | "who" | "audience" | "genderMix" | "genderMixDiverse" | "ageRange" | "accommodationType" | "space" | "depth" | "placeId" | "simpuloPlaceId" | "placeChoice" | "moreVibes" | "houseType" | "offer" | "extras" | "lifestyle" | "tags" | "livingForm" | "photoInfo" | "listing" | "linkPreview" | "roomPlan" | "listingRef" | "houseVibe" | "crewMix" | "placeSource" | "placeStatus" | "roomPrices" | "kind" | "templateId" | "joinMode" | "cover" | "coverImage" | "seriesId" | "seasonNumber" | "contentHouse" | "formatFrom" | "formatHostId" | "idea">>;

/**
 * "Host from your place": a place the host lives in and saved (Your houses › Your places). Each House opened from it is a "window" in
 * the host's rental period (`Stay.placeId`); the host lives there and counts as one of the crew, so a window has at most `freeSpots` + 1
 * people. Saved only with `allowedToHost` (the host's own statement – Simpulo checks nothing). Data points place.* (config/data-points.ts).
 */
export interface Place {
  id: string;
  ownerId: string;
  /** "Apartment in Barceloneta" – only the host sees it */
  name: string;
  /** The kind of place: a type id from config/accommodation.ts ("large-apartment", "villa") */
  accommodationType: string;
  photos: string[];
  /** All rooms, the host's own included */
  rooms: number;
  /** Rooms guests can have – a window's crew is at most this + the host */
  freeSpots: number;
  /** One rule per entry */
  rules: string[];
  /** City and region as Open a House stores them on a House; the street only for the host (shared with the crew after booking, later) */
  address: { city: string; region: string; street?: string };
  /** The host's rental period (YYYY-MM-DD): windows lie inside it */
  rentFrom: string;
  rentTo: string;
  /** The host's rent for the whole place per month, in `currency` – a window's price starts from it pro rata (lib/price.ts) */
  monthlyRent: number;
  currency: Currency;
  /** "I'm allowed to host guests here (sublet or guests allowed by my landlord and local rules)" – required to save */
  allowedToHost: boolean;
  /** "About the space", saved with the place – the next House from it starts with it (config/space.ts) */
  space?: HouseSpace;
  createdAt: string;
  /** An owner's listing (CLAUDE.md "Simpulo Places"): a place only ever booked as a House (Crew/Hosted) – no night calendar, no single guests */
  listing?: PlaceListing;
  /** "I'd join" (CLAUDE.md "Places-Karten – Menschen im Ausschnitt"): people who said they'd join a House here – an opt-in on the place's
   *  page, taken back any time. Only they show as "want to go"; a saved heart never does (it stays private). */
  wantToGo?: string[];
}

export type PlaceType = "villa" | "apartment" | "coliving" | "house" | "loft" | "other";
/** One room of a listed place (CLAUDE.md "Places für Nutzer"): its price a month in the place's currency. */
export interface PlaceRoom {
  id: string;
  name: string;
  sizeM2: number;
  ensuite: boolean;
  pricePerMonth: number;
  /** The room's own photos (the Places onboarding, CLAUDE.md "Preisaufteilung" › Places) */
  photos?: string[];
}
export type PlaceStatus = "draft" | "in_review" | "needs_changes" | "live" | "paused";
/** A listed place (Simpulo Places, mock): what the owner tells; the place's `name` is its title, `rooms` the room count. */
export interface PlaceListing {
  type: PlaceType;
  location: { city: string; area: string; country: string; /** "Bali", "Andalusia" – the wider region */ region?: string };
  /** One entry per room: private or shared */
  roomKinds: ("private" | "shared")[];
  beds: number;
  workspace: { wifiMbps: number | null; desks: number };
  extras: string[];
  /** At least 2 weeks */
  minStayWeeks: number;
  /** Periods it can be booked (YYYY-MM-DD) – never single nights */
  availability: { from: string; to: string }[];
  /** The whole place a month, or a room a month – in the place's currency */
  price: { mode: "month" | "room"; amount: number };
  /** The owner lives there too – a Hosted House */
  ownerHosts: boolean;
  status: PlaceStatus;
  /** "I'm allowed to rent this place for stays of 2+ weeks" – required */
  licenseConfirmed: boolean;
  /** The crew-ready standard's facts (CLAUDE.md "Crew-ready-Standard"); older listings may not have them yet */
  crew?: PlaceCrewFacts;
  /** The created-by-the-team marker: a place the Simpulo team listed for an owner (owner parts show for it even with OWNER_PLACES_ENABLED off) */
  createdByAdmin?: boolean;
  /** Team-listed places (CLAUDE.md "Einstieg für Besitzer"): Simpulo runs the listing for the owner (calendar, requests) */
  managedBySimpulo?: boolean;
  /** How the team reaches the owner of a team-listed place */
  ownerContact?: { whatsapp?: string; email?: string };
  /** Max guests (the owners' onboarding asks for it; older listings: beds) */
  maxGuests?: number;
  /** Bathrooms (the onboarding's stepper; older listings: crew.bathrooms) */
  bathrooms?: number;
  /** "Import calendar" – an iCal link from Airbnb/Booking (mock: stored, never fetched) */
  icalImportUrl?: string;
  /** Payouts (mock status): set up in the onboarding's payouts step */
  payoutStatus?: "none" | "pending" | "ready";
  /** When the listing first went live (the founding-owner fee runs 12 months from here) */
  liveSince?: string;
  /** The review note from Simpulo (Admin › Anfragen › Places zur Prüfung) */
  reviewNote?: string;
  /** CLAUDE.md "Eigentümer-Onboarding": the place's listing elsewhere (Airbnb …) – the team fills in details from it */
  listedUrl?: string;
  /** A registration / licence number, where local rules ask for one */
  registrationNumber?: string;
  /** "Finish your setup": house rules in a few lines */
  houseRules?: string;
  /** "Finish your setup": filming & streaming allowed (unset = not answered yet) */
  filmingAllowed?: boolean;
  /** "Save place" pressed: the onboarding is done – a draft with this waits only for the owner's identity check, then goes "In review" */
  submittedAt?: string;
  /** "Finish your setup" (optional): the proof – deed, utility bill or management contract (mock: the file's name only) */
  proofFile?: string;
  /** Admin › Anfragen › Places zur Prüfung: the team's checks – at least 2 before "Approve" */
  adminChecks?: Partial<Record<"listingReviews" | "videoTour" | "imageSearch" | "proof", boolean>>;
  /** The team blocked the owner (and all their places) after a crew's report */
  blockedAt?: string;
  /** "Auszahlungs-Link senden" (mock): when the payout onboarding link last went out */
  payoutLinkSentAt?: string;
  /** "Canggu, Bali" – the only place users see; never the exact address */
  area?: string;
  /** Internal only – shared with the crew after a booking, never shown before */
  exactAddress?: string;
  /** Who offers the place: an owner, or (later) Simpulo itself – never changes sorting or visibility */
  operator?: "owner" | "simpulo";
  /** The provider's legal details (mock), folded away at the foot of the place's page */
  legal?: { providerType: "private" | "business"; details: string };
  /** What users see (CLAUDE.md "Places für Nutzer"): one line about the place */
  shortDescription?: string;
  /** Checked by Simpulo – the badge "Curated" */
  curated?: boolean;
  /** A garden, a terrace, a roof – somewhere outside */
  outdoorSpace?: boolean;
  /** The rooms one by one with their price a month; the place's monthly rent is their sum (lib/simpuloPlaces.ts) */
  rooms?: PlaceRoom[];
  /** The months a House can live here (YYYY-MM); without, derived from `availability` */
  availableMonths?: string[];
  /** The admin review (Admin › Houses › Orte prüfen): per crew-ready point the team's word over the automatic one */
  review?: { overrides: Partial<Record<CrewCheck, boolean>>; decidedAt?: string };
}

export type PlaceExtra = "pool" | "garden" | "rooftop" | "design";
/** What a crew needs to live together (CLAUDE.md "Crew-ready-Standard"). Wi-Fi and desks stay in `workspace`. */
export interface PlaceCrewFacts {
  /** The whole place for the crew – nobody else living there */
  entireUnit: boolean;
  /** Bedrooms with a door that closes */
  bedroomsWithDoor: number;
  bathrooms: number;
  /** A shared living room or area */
  commonArea: boolean;
  kitchen: boolean;
  /** A photo of every bedroom */
  photosPerBedroom: boolean;
  extras: PlaceExtra[];
}
/** The crew-ready points (lib/crewReady.ts). */
export type CrewCheck = "entireUnit" | "bedrooms" | "bathrooms" | "commonKitchen" | "wifi" | "bedroomPhotos" | "minStay";

/**
 * A crew asks an owner for their listed place (CLAUDE.md "Besitzer-Ansicht", mock): the House it would become, the period, who's coming.
 * The owner confirms or declines within PLACE_REQUEST_HOURS. Firestore later: placeRequests/{id}, readable by the owner and the requester.
 */
export interface PlaceRequest {
  id: string;
  placeId: string;
  /** The House's working title */
  houseTitle: string;
  /** Who asks (the House's host) */
  hostId: string;
  /** Everyone coming, the host first */
  crewIds: string[];
  from: string;
  to: string;
  createdAt: string;
  status: "pending" | "confirmed" | "declined";
  /** The crew's House on Simpulo, once there is one – its info shows the owner chat */
  stayId?: string;
}

// Admin (/admin, lib/admin): the collections the waitlist and the host application write to. Mock through the data adapter; later Firestore.

/** One sign-up for the waitlist ("Join the waitlist"). */
export interface WaitlistEntry {
  id: string;
  email: string;
  createdAt: string;
  /** Ticked "I'd like to host" */
  wantsToHost: boolean;
  /** Categories they're into */
  interests: Vibe[];
  /** A city or region, free as they typed it ("Lisbon") – null = anywhere */
  where: string | null;
  /** The lifestyle they picked on /waitlist (config/house-model.ts) – unset = any */
  lifestyle?: import("@/config/house-model").Lifestyle;
  /** "YYYY-MM" – null = any time */
  when: string | null;
  /** ?src=… of the link they came through ("instagram", "tiktok") – null = direct */
  source: string | null;
  /** The person (user id or waitlist id) whose link brought them */
  referredBy: string | null;
  /** Ticked "Email me when Houses open here" – required to be taken in */
  consent?: boolean;
  /** Double opt-in: set when they clicked the link in the confirmation email; null = waiting for it. (Unset: from before the double opt-in – counts as confirmed.) */
  confirmedAt?: string | null;
  /** Unsubscribed (the link in every email) – no more emails, not counted */
  unsubscribedAt?: string;
  /** The secret in the confirm and unsubscribe links */
  token?: string;
  /** Their account, when they were logged in */
  userId?: string;
}

/** Where a sign-up stands: waiting for the confirmation click, confirmed, or unsubscribed. */
export function waitlistStatus(e: Pick<WaitlistEntry, "confirmedAt" | "unsubscribedAt">): "pending" | "confirmed" | "unsubscribed" {
  if (e.unsubscribedAt) return "unsubscribed";
  return e.confirmedAt === null ? "pending" : "confirmed";
}

export type ApplicationStatus = "new" | "yes" | "maybe" | "no";

/** An application to become a founding host. */
export interface HostApplication {
  id: string;
  /** Their account, when they have one – "Yes" makes it a founding host */
  userId?: string;
  name: string;
  /** The category of the House they want to run */
  topic: Vibe;
  /** The city they'd host in ("Lisbon", "Bangkok") */
  hub: string;
  hostType: "share" | "pro";
  /** Set by hand in the admin (unset = suggested: lib/admin/metrics.ts suggestTier) */
  hostTier?: HostTier;
  /** Instagram, TikTok, YouTube … – full URLs */
  audienceLinks: string[];
  /** Followers across those links (mock values) */
  audienceSize: number;
  /** One or two sentences: the House they have in mind ("Why I want to host") */
  pitch?: string;
  status: ApplicationStatus;
  createdAt: string;
  /** Their email (the confirmation and the answers go there) */
  email?: string;
  /** Roughly when ("YYYY-MM"), null = open */
  when?: string | null;
  /** The Marketing › Kontakte entry with the same email, linked on arrival */
  contactId?: string;
  /** The last question the admin sent (Rückfrage) – with its time */
  question?: { text: string; at: string };
  /** When it was decided (yes / no) */
  decidedAt?: string;
  /** Host brings host (HOST_REFERRAL, prepared): the host whose link (/host?ref=…&src=hostref) brought this application */
  referredBy?: string;
}

/** Every admin action, newest first in the Log. */
export interface AdminLogEntry {
  id: string;
  /** "phase_changed", "application_decided" … */
  action: AdminAction;
  /** What it was done to: a phase, an application's name */
  target: string;
  /** The admin's user id */
  by: string;
  createdAt: string;
  /** What it belongs to, when it is a House (its id) – Houses › Verlauf reads the log by it */
  ref?: string;
}

export type AdminAction =
  | "group_proposed"
  | "phase_changed"
  | "places"
  | "application_decided"
  | "application_question"
  | "deadline_step"
  | "report_viewed"
  | "report_decided"
  | "content_reported"
  | "notice_sent"
  | "appeal_received"
  | "appeal_decided"
  | "host_business_set"
  | "host_tax_submitted"
  | "founding_host_added"
  | "ticket_replied"
  | "ticket_status"
  | "ticket_tags"
  | "ticket_note"
  | "ticket_merged"
  | "payout_requested"
  | "withdrawal_added"
  | "host_tier_changed"
  | "house_highlighted"
  | "host_suggestions"
  | "alternative_proposed"
  | "waitlist_notified"
  | "host_reminded"
  | "guest_reminded"
  | "task_done"
  | "task_snoozed"
  | "receipt_attached"
  | "tax_question_updated"
  | "export_created"
  | "funding_doc"
  | "backlog_status"
  | "launch_check"
  | "lab_status"
  | "place_review"
  | "idea_review"
  | "inquiry_reply"
  | "inquiry_note"
  | "inquiry_done"
  | "audience_edited"
  | "host_types_edited"
  | "room_factor"
  | "principles"
  | "payment_flow"
  | "cover_review"
  | "content_piece"
  | "post_draft"
  | "lab_test"
  | "acq_contact"
  | "acq_status"
  | "acq_template"
  | "location_decided"
  | "marketing_step"
  | "roadmap_todo"
  | "cost_entry"
  | "roadmap_milestone"
  | "launch_task"
  | "prelaunch_board"
  | "owner_lead"
  | "content_post"
  | "marketing_contact_added"
  | "marketing_contact_updated"
  | "marketing_contact_deleted"
  | "marketing_demo_seen"
  | "marketing_clips"
  | "marketing_export"
  | "partner_added"
  | "partner_updated"
  | "partner_deleted"
  | "partner_note"
  | "partner_export"
  | "house_done"
  | "host_quote_asked"
  | "host_message"
  | "content_marked"
  | "contact_restricted"
  | "safety_subtype"
  | "host_warned"
  | "house_paused"
  | "report_replied";

// Support ("Help & feedback" → Admin › Support). Free text from support is never read by a model or for matching (config/data-points.ts).

export const TICKET_CATEGORIES = ["question", "bug", "idea", "safety"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
/** new → open → answered → closed; an idea also planned / done */
export type TicketStatus = "new" | "open" | "answered" | "closed" | "planned" | "done";

export interface TicketContext {
  /** The page it was sent from ("/house/surf-house-ericeira") */
  page: string;
  houseId?: string;
  /** "Desktop · Chrome", "iPhone · Safari" */
  device: string;
  /** px */
  screenWidth: number;
  phase: PlatformPhase;
}

export interface TicketReply {
  id: string;
  /** "admin" = Simpulo's answer, "user" = the person's follow-up */
  from: "admin" | "user";
  /** The admin's user id for "admin" */
  by?: string;
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId?: string;
  email: string;
  category: TicketCategory;
  message: string;
  context: TicketContext;
  /** Screenshots: their file name and size (the file itself goes to storage later) */
  attachments: readonly { name: string; size: number }[];
  status: TicketStatus;
  /** Safety: always high – first in the inbox */
  priority: "normal" | "high";
  tags: readonly string[];
  /** Ideas: how many asked for it (1 = this person; merged duplicates add theirs) */
  votes: number;
  /** A duplicate: the ticket it was merged into */
  mergedInto?: string;
  /** Opened by the team (Admin › Houses › Host helfen, Ausweichen): no message of the person – the conversation starts with Simpulo's */
  fromTeam?: true;
  /** Internal, never shown to the person */
  adminNotes: string;
  replies: readonly TicketReply[];
  createdAt: string;
  /** A request through "Contact Simpulo" (CLAUDE.md "Admin-Postfach für Crews, Hosts und Eigentümer"): who asks in which role, about what */
  inquiry?: TicketInquiry;
}

export type InquiryRole = "crew" | "host" | "owner";
/** "Contact Simpulo": the topics per role (en.ts contact.topics.<role>.<topic>). */
export const INQUIRY_TOPICS = {
  crew: ["booking", "payment", "house", "place", "other"],
  host: ["payout", "crew", "listing", "other"],
  owner: ["listing", "calendar", "payout", "other"],
} as const satisfies Record<InquiryRole, readonly string[]>;
export type InquiryTopic = (typeof INQUIRY_TOPICS)[InquiryRole][number];
export interface TicketInquiry {
  role: InquiryRole;
  topic: InquiryTopic;
  /** The House it's about (crews, hosts) */
  stayId?: string;
  /** The place it's about (owners) */
  placeId?: string;
  /** When the team first opened it (unread before) */
  readAt?: string;
  /** "Erledigt" in Admin › Anfragen */
  doneAt?: string;
  /** Internal notes, never shown to the person */
  notes: readonly { text: string; at: string; by: string }[];
}

/** Admin › Money: a private withdrawal from the company account, entered by hand. */
export interface Withdrawal {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** EUR */
  amount: number;
  note?: string;
}


/**
 * "Find your own place" (CLAUDE.md "Find your own place"): a link a person found elsewhere and pasted, with what they typed about it – never
 * anything fetched from the other site (no photos, no texts; the picture is the House's theme image). On a House's shortlist (`stayId`), or
 * still waiting for the House being opened (`stayId` null – createStay attaches it). Admin › Owner › Gefundene Orte lists them all as
 * contacts for a later word with the owners.
 */
export interface FoundPlace {
  id: string;
  url: string;
  title: string;
  /** Bedrooms with a door */
  bedrooms: number;
  bathrooms: number;
  /** The whole price for the stay, in `currency` */
  priceTotal: number;
  currency: string;
  /** Ticked by the person who pasted it */
  commonArea: boolean;
  kitchen: boolean;
  wifiMbps: number | null;
  /** What it was searched for */
  city: string;
  month: string;
  people: number;
  stayId: string | null;
  addedBy: string;
  createdAt: string;
  /** Per member: 1 👍 · -1 👎 */
  votes: Record<string, 1 | -1>;
  /** The host's pick ("Chosen place") – one per House */
  chosen?: boolean;
}
