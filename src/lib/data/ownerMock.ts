// ⚠ MOCK (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): what an owner's area shows beyond the places and requests in lib/mock-places.ts –
// blocks imported from an iCal link (Airbnb/Booking) and the payouts list. Deterministic, no clock; nothing is fetched, nothing is paid out.
// Later: the iCal import a server job, the payouts Stripe Connect transfers.
import { ownerFeeRate } from "@/lib/fees";
import { windowRent } from "@/lib/price";
import type { Place, PlaceRequest } from "@/lib/types";
import { PAYOUT_DELAY_HOURS, TRUSTED_OWNER_AFTER_STAYS, TRUSTED_PAYOUT_DELAY_HOURS } from "@/config/policies";

/** A night range taken elsewhere (an Airbnb or Booking booking, read from the iCal link). */
export interface ImportedBlock {
  placeId: string;
  from: string;
  to: string;
  source: "airbnb" | "booking";
}

/** Mock imported bookings per place – only for places with an import link (or the demo places below). */
const IMPORTED: readonly ImportedBlock[] = [
  { placeId: "pl-u1-canggu", from: "2027-03-01", to: "2027-03-14", source: "airbnb" },
  { placeId: "pl-u1-canggu", from: "2027-07-05", to: "2027-07-19", source: "booking" },
  { placeId: "pl-bkk-thonglor", from: "2027-02-01", to: "2027-02-10", source: "airbnb" },
];

export const importedBlocksOf = (placeId: string): ImportedBlock[] => IMPORTED.filter((b) => b.placeId === placeId);

/** The place's own Simpulo calendar link (mock) – owners paste it into Airbnb/Booking so a Simpulo booking blocks there too. */
export const simpuloIcalUrl = (placeId: string) => `https://simpulo.app/ical/${placeId}.ics`;

export interface OwnerPayout {
  key: string;
  title: string;
  placeName: string;
  from: string;
  to: string;
  /** The rent for the stay, in the place's currency */
  amount: number;
  /** Simpulo's owner fee on it (0 for founding owners) */
  fee: number;
  currency: string;
  /** Paid out the day after move-in */
  date: string;
  status: "paid" | "scheduled";
}

/** Money safety (CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung"): the payout leaves PAYOUT_DELAY_HOURS after move-in; an owner
 *  with TRUSTED_OWNER_AFTER_STAYS completed stays is trusted – TRUSTED_PAYOUT_DELAY_HOURS. New owners always wait the full delay. */
export function payoutDelayHours(completedStays: number): number {
  return completedStays >= TRUSTED_OWNER_AFTER_STAYS ? TRUSTED_PAYOUT_DELAY_HOURS : PAYOUT_DELAY_HOURS;
}
const afterHours = (iso: string, hours: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + hours * 3_600_000).toISOString().slice(0, 10);
const monthsBetween = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / (30.44 * 86_400_000));

/** The owner's payouts: one per confirmed request in their places, paid out the day after move-in. */
export function ownerPayoutsOf(places: readonly Place[], requests: readonly PlaceRequest[], today: string): OwnerPayout[] {
  const ids = new Set(places.map((p) => p.id));
  const completed = requests.filter((r) => ids.has(r.placeId) && r.status === "confirmed" && r.to < today).length;
  const delay = payoutDelayHours(completed);
  return places
    .flatMap((place) =>
      requests
        .filter((r) => r.placeId === place.id && r.status === "confirmed")
        .map((r) => {
          const amount = windowRent(place, r.from, r.to);
          const rate = ownerFeeRate(monthsBetween(place.listing?.liveSince ?? place.createdAt, r.from));
          const date = afterHours(r.from, delay);
          return { key: r.id, title: r.houseTitle, placeName: place.name, from: r.from, to: r.to, amount, fee: Math.round(amount * rate), currency: place.currency, date, status: today && date <= today ? ("paid" as const) : ("scheduled" as const) };
        }),
    )
    .toSorted((a, b) => b.date.localeCompare(a.date));
}
