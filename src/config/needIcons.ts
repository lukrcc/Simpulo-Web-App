import { CalendarCheck, CalendarDays, CreditCard, Dices, DoorOpen, House, KeyRound, Landmark, Mail, MapPin, ShieldCheck, Split, UserPlus, UserRound, Users, Vote, type LucideIcon } from "lucide-react";

/**
 * ONE icon per kind of task (CLAUDE.md "Beitrittsanfragen in Needs you") – Needs you, the Houses dropdown and the Overview list read it here,
 * so a kind never borrows another's icon (choosing the place is a pin, not the person-plus of a join request). Unknown kinds: the House.
 */
export const NEED_ICON: Record<string, LucideIcon> = {
  pay: CreditCard,
  offer: CreditCard,
  payRest: CreditCard,
  confirmPaid: CreditCard,
  joinRequest: UserPlus,
  requests: UserPlus,
  invite: Mail,
  overlap: Split,
  choosePlace: MapPin,
  book: House,
  fill: Users,
  payouts: Landmark,
  verify: ShieldCheck,
  profile: UserRound,
  startCheck: CalendarCheck,
  handover: KeyRound,
  nextHost: KeyRound,
  poll: Vote,
  lottery: Dices,
  roomPick: DoorOpen,
  date: CalendarDays,
};

export const needIconOf = (kind: string): LucideIcon => NEED_ICON[kind] ?? House;
