"use client";

// Your people's outer circles (CLAUDE.md "Your people: vier Kreise, Vorschläge"): the invites from new people (View House · Not interested),
// then suggestions as sideways rows by their strongest source – Through your people · In {hub} now · Heading to {place} too · Into {interest}
// like you · Crossed paths. Every action points at a House: "Invite to a House" (one of your open Houses or a new one), "I'm going too"
// (same plans); a message to someone new is a message request. At most NEW_PEOPLE_PER_DAY a day to Circles 2–4. No age, no city.
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { Heart, HousePlus, MapPin, Milestone, Plane, Users, type LucideIcon } from "lucide-react";
import { GridPager } from "@/components/views/YourPeople";
import { useInForLine } from "@/components/InFor";
import { activeInForOf } from "@/lib/inFor";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Anchored } from "@/components/ui/Anchored";
import { buttonStyles } from "@/components/ui/ActionButton";
import { ChevronRight } from "lucide-react";
import { canSee, viewContextOf } from "@/lib/privacy";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePlanTogether } from "@/components/people/InviteToHousePanel";
import { useMonthName } from "@/components/explore/SearchFields";
import { Button } from "@/components/ui/ActionButton";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Shelf } from "@/components/ui/Shelf";
import { useToast } from "@/components/ui/Toast";
import { LIVING_EMOJI, livingOf } from "@/config/living";
import { requestsSentToday } from "@/lib/messageRequest";
import { shortNameOf } from "@/lib/shortName";
import { isConnection, useStore } from "@/lib/store";
import { NEW_PEOPLE_PER_DAY, sectionOf, suggestionsFor, type Suggestion, type SuggestionReason } from "@/lib/suggestions";
import { firstName } from "@/lib/utils";
import { shortPlace } from "@/lib/data/placeShort";
import { yourPeopleIds } from "@/lib/suggestions";

/** What's left today of the invites and message requests to people beyond Circle 1 (CLAUDE.md 7). */
export function useNewPeopleLeft(today: string | null): number {
  const store = useStore();
  const me = store.currentUserId;
  if (!me || !today) return 0;
  const invites = store.joinRequests.filter((r) => r.invitedBy === me && r.createdAt.slice(0, 10) === today && !isConnection(store, me, r.userId)).length;
  return Math.max(0, NEW_PEOPLE_PER_DAY - invites - requestsSentToday(store, me, today));
}

/** An interest as words: a theme id ("remote-work") → its name ("Remote work"), anything else as typed. */
function useInterestName() {
  const tv = useTranslations("common.vibes");
  return (what: string) => (tv.has(what as Parameters<typeof tv>[0]) ? tv(what as Parameters<typeof tv>[0]) : what).toLowerCase();
}

/** One reason in words ("Lived with Hannah", "In Canggu now", "Heading to Lisbon · Apr", "also into surfing", "Crossed paths in Surf Bali"). */
function useReasonText() {
  const t = useTranslations("people.suggest.reasons");
  const month = useMonthName();
  const interest = useInterestName();
  return (r: SuggestionReason) =>
    r.kind === "through"
      ? t("through", { name: firstName(r.via) })
      : r.kind === "placeNow"
        ? t("placeNow", { hub: r.hub })
        : r.kind === "plans"
          ? t("plans", { place: r.place, month: month(r.month, "bare") })
          : r.kind === "crossed"
            ? t("crossed", { house: r.house })
            : t("interest", { what: interest(r.what) });
}

/** The invites from people beyond Your people: "{Name} invites you to {House}" – View House · Not interested (twice hides the sender). */
export function PeopleInvites() {
  const t = useTranslations("people.suggest");
  const store = useStore();
  const me = store.currentUserId;
  if (!me) return null;
  const mine = yourPeopleIds(store, me);
  const invites = store.joinRequests.filter((r) => r.userId === me && r.status === "invited" && r.invitedBy && !mine.has(r.invitedBy));
  if (invites.length === 0) return null;
  return (
    <section aria-label={t("invitesTitle")} className="mt-8 flex flex-col gap-3">
      {invites.map((r) => {
        const from = store.users.find((u) => u.id === r.invitedBy);
        const stay = store.stays.find((s) => s.id === r.stayId);
        if (!from || !stay) return null;
        return (
          <div key={r.id} data-people-invite-card className="flex flex-wrap items-center gap-4 rounded-(--card-radius) bg-surface p-5">
            <PersonPhoto src={from.photos[0]} alt="" name={from.name} size={48} className="size-12 shrink-0" />
            <p className="min-w-0 flex-1 text-body text-ink">{t("invites", { name: firstName(from), house: shortNameOf(stay) })}</p>
            <div className="flex gap-2">
              <Button href={`/h/${stay.id}`} variant="primary" size="sm">
                {t("viewHouse")}
              </Button>
              <Button variant="tertiary" size="sm" onClick={() => store.declineInvite(stay.id)}>
                {t("notInterested")}
              </Button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** The suggestion rows – only sections with people; each person once, in the section of their strongest reason. */
export function SuggestionSections({ suggestions, today }: { suggestions: Suggestion[]; today: string | null }) {
  const t = useTranslations("people.suggest");
  const reason = useReasonText();
  const left = useNewPeopleLeft(today);
  const interestName = useInterestName();
  // "Into {interest} like you": each person under the shared interest most suggested people have – fewer, fuller rows.
  const interestCount = new Map<string, number>();
  for (const s of suggestions) for (const r of s.reasons) if (r.kind === "interest") interestCount.set(r.what.toLowerCase(), (interestCount.get(r.what.toLowerCase()) ?? 0) + 1);
  const topInterest = (s: Suggestion) =>
    s.reasons
      .filter((r): r is Extract<SuggestionReason, { kind: "interest" }> => r.kind === "interest")
      .toSorted((a, b) => (interestCount.get(b.what.toLowerCase()) ?? 0) - (interestCount.get(a.what.toLowerCase()) ?? 0))[0];
  // Sections by the strongest source; "Heading to …" per place, "Into …" per interest.
  const sections = new Map<string, { id: string; title: string; people: Suggestion[] }>();
  for (const s of suggestions) {
    const strongest = sectionOf(s);
    const top = strongest.kind === "interest" ? (topInterest(s) ?? strongest) : strongest;
    const key = top.kind === "plans" ? `plans-${top.placeId}` : top.kind === "interest" ? `interest-${top.what.toLowerCase()}` : top.kind === "placeNow" ? `now-${top.hub}` : top.kind;
    const title =
      top.kind === "through" ? t("sections.through") : top.kind === "placeNow" ? t("sections.placeNow", { hub: top.hub }) : top.kind === "plans" ? t("sections.plans", { place: top.place }) : top.kind === "interest" ? t("sections.interest", { what: interestName(top.what) }) : t("sections.crossed");
    const section = sections.get(key) ?? { id: key, title, people: [] };
    section.people.push(s);
    sections.set(key, section);
  }
  const order = ["through", "now-", "plans-", "interest-", "crossed"];
  const list = [...sections.values()].toSorted((a, b) => order.findIndex((o) => a.id.startsWith(o)) - order.findIndex((o) => b.id.startsWith(o)));
  if (list.length === 0) return null;
  return (
    <div data-suggestions className="mt-(--section-gap) flex flex-col gap-(--section-gap)">
      {left === 0 && <p className="text-small text-muted">{t("limit", { count: NEW_PEOPLE_PER_DAY })}</p>}
      {list.map((section) => (
        <section key={section.id} id={section.id.startsWith("plans-") ? "heading" : undefined} aria-label={section.title} data-suggest-section={section.id} className="scroll-mt-24">
          <h2 className="text-row text-ink">{section.title}</h2>
          <Shelf variant="flat" hoverArrows top="mt-4">
            {section.people.map((s) => (
              <SuggestionCard key={s.user.id} s={s} line={s.reasons.slice(0, 2).map(reason).join(" · ")} blocked={left === 0} today={today} />
            ))}
          </Shelf>
        </section>
      ))}
    </div>
  );
}

/** A compact card: avatar, first name, country, one lifestyle symbol, the context line; Invite to a House (+ "I'm going too" for same plans). */
function SuggestionCard({ s, line, blocked, today }: { s: Suggestion; line: string; blocked: boolean; today: string | null }) {
  const inviteRef = useRef<HTMLSpanElement>(null);
  const plan = usePlanTogether(s.user, today, inviteRef);
  const t = useTranslations("people.suggest");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const month = useMonthName();
  const { user } = s;
  const living = livingOf(user);
  const symbol = living.social ? LIVING_EMOJI.social[living.social] : living.rhythm ? LIVING_EMOJI.rhythm[living.rhythm] : null;
  const plans = s.reasons.find((r): r is Extract<SuggestionReason, { kind: "plans" }> => r.kind === "plans");
  // A message to someone new is a message request (lib/messageRequest.ts) – one open thread per person (openPersonThread reuses it).
  const request = (text?: string) => {
    const id = store.openPersonThread(user.id);
    if (text) store.sendMessage(id, text);
    return id;
  };
  const going = () => {
    if (!plans) return;
    request(t("goingText", { place: plans.place, month: month(plans.month) }));
    showToast(t("goingSent", { name: firstName(user) }));
  };
  return (
    <div data-suggest-card={user.id} className="group relative flex w-72 flex-col gap-3 rounded-(--card-radius) bg-surface p-5">
      <ProfileTrigger userId={user.id} aria-label={firstName(user)} className="absolute inset-0 rounded-(--card-radius) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" />
      <div className="flex items-start gap-3">
        <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={56} className="size-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold text-ink">
            {firstName(user)} {symbol && <span aria-hidden>{symbol}</span>}
          </p>
          <p className="truncate text-small text-muted">{user.country}</p>
          <p className="line-clamp-2 text-small text-ink">{line}</p>
        </div>
        {!blocked && (
          <div className="relative z-10 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
            <MoreMenu items={[{ label: t("messageRequest"), onSelect: () => router.push(`/messages/${request()}`) }]} label={t("more", { name: firstName(user) })} />
          </div>
        )}
      </div>
      <div className="relative z-10 flex flex-wrap gap-2">
        <span ref={inviteRef} className="inline-flex">
          <Button variant="secondary" size="sm" onClick={plan.start} disabled={blocked} aria-expanded={plan.open}>
            {t("invite")}
          </Button>
        </span>
        {plan.panel}
        {plans && (
          <Button variant="tertiary" size="sm" onClick={going} disabled={blocked}>
            {t("going")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** At most this many in the Spotlight. */
const SPOTLIGHT_MAX = 12;
/** One kind per reason: its symbol and its colour – only the plan (where they go) in orange, every other reason grey (CLAUDE.md "You-Tab" › Farben). */
const REASON_LOOK: Record<SuggestionReason["kind"], { icon: LucideIcon; color: string }> = {
  plans: { icon: Plane, color: "var(--card-icon-orange)" },
  through: { icon: Users, color: "var(--text-muted)" },
  crossed: { icon: Milestone, color: "var(--text-muted)" },
  interest: { icon: Heart, color: "var(--text-muted)" },
  placeNow: { icon: MapPin, color: "var(--text-muted)" },
};

/**
 * The strongest first, then the next strongest whose reason (the strongest of the person's) differs from the one before – never the same
 * kind twice in a row when it can be avoided.
 */
function mixed(list: Suggestion[]): Suggestion[] {
  const left = [...list];
  const out: Suggestion[] = [];
  while (left.length && out.length < SPOTLIGHT_MAX) {
    const before = out.at(-1)?.reasons[0]?.kind;
    const i = Math.max(0, left.findIndex((s) => s.reasons[0]?.kind !== before));
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}

/**
 * "Spotlight" (CLAUDE.md "Spotlight als gemischte Inspiration"): at most 12 people from every source mixed – a sideways row with the arrows
 * of every row. Under the name exactly one line: a coloured symbol and the short reason – plans "{place} · {Mon}", through "via {name}",
 * crossed paths "{place} '{yy}", interests "{interest}", the same place now "Also in {place}"; nothing is cut (3-letter months, places at
 * most 12 characters – lib/data/placeShort.ts). The first circle exactly on the page edge: each cell as wide as its circle, the words centred
 * under it and allowed to be wider.
 */
/** The short reason under a circle ("Lisbon · Apr", "via Hannah", "Bali ’25", "Surfing", "Also in Canggu"). */
function useSpotReasonLine() {
  const t = useTranslations("profile.grid");
  const month = (ym: string) => new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(`${ym.slice(0, 7)}-01T00:00:00Z`));
  return (r: SuggestionReason): string => {
    switch (r.kind) {
      case "plans":
        return t("spot.plans", { place: shortPlace(r.place), month: month(r.month) });
      case "through":
        return t("spot.through", { name: firstName(r.via) });
      case "crossed":
        return t("spot.crossed", { place: shortPlace(r.place), year: r.year });
      case "interest":
        return shortPlace(r.what.charAt(0).toUpperCase() + r.what.slice(1));
      case "placeNow":
        return t("spot.placeNow", { place: shortPlace(r.hub) });
    }
  };
}

export function SpotlightRow({ me, today }: { me: string; today: string }) {
  const t = useTranslations("profile.grid");
  const store = useStore();
  const reasonLine = useSpotReasonLine();
  const people = mixed(suggestionsFor(store, me, today));
  if (people.length === 0) return null;
  return (
    <section id="spotlight" aria-labelledby="spotlight-title" data-spotlight className="scroll-mt-24">
      <h2 id="spotlight-title" className="text-row text-ink">
        {t("spotlight")}
      </h2>
      <Shelf variant="flat" hoverArrows top="mt-4" mediaHeight="104px">
        {people.map(({ user, reasons }) => (
          <SpotPerson key={user.id} user={user} reason={reasons[0]} line={reasons[0] ? reasonLine(reasons[0]) : null} today={today} />
        ))}
      </Shelf>
    </section>
  );
}

/**
 * One person in the Spotlight (CLAUDE.md "Profil unterer Bereich ruhig"): the circle, the name, the reason line; a click opens a small glass
 * panel at the circle (no modal): avatar, name, the reason line, 2–3 Good-to-know chips, "Plan a House together" and "Message", "View profile ›".
 */
function SpotPerson({ user, reason, line, today }: { user: User; reason?: SuggestionReason; line: string | null; today: string }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const look = reason ? REASON_LOOK[reason.kind] : null;
  const reasonEl =
    reason && look && line ? (
      <span data-spot-reason={reason.kind} className="inline-flex items-center justify-center gap-1 whitespace-nowrap text-small text-muted">
        <look.icon aria-hidden className="size-3.5 shrink-0" style={{ color: look.color }} strokeWidth={2.25} />
        {line}
      </span>
    ) : null;
  return (
    // The cell is the circle's width (104px) and keeps 32px to the next one, so the wider words under it never meet.
    <div className="mr-4 w-26 shrink-0">
      {/* The button is exactly the circle's width – the wider words under it overflow both sides evenly, so the circle's left edge is the
          cell's (CLAUDE.md "Discover more": flush with --page-gutter). */}
      <button ref={anchor} type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-26 flex-col items-center transition-[filter] duration-150 hover:brightness-90">
        <span data-shelf-media>
          <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={104} className="size-26" />
        </span>
        <span className="mt-2 w-36 shrink-0 text-center text-body font-medium whitespace-nowrap text-ink">{firstName(user)}</span>
        {reasonEl && <span className="mt-0.5 flex w-36 shrink-0 justify-center">{reasonEl}</span>}
      </button>
      {open && <SpotPanel user={user} reason={reasonEl} anchor={anchor} today={today} onClose={() => setOpen(false)} />}
    </div>
  );
}

function SpotPanel({ user, reason, anchor, today, onClose }: { user: User; reason: React.ReactNode; anchor: RefObject<HTMLButtonElement | null>; today: string; onClose: () => void }) {
  const t = useTranslations("profile.grid.spot");
  const tv = useTranslations("profile.view");
  const tl = useTranslations("profile.living");
  const store = useStore();
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const planRef = useRef<HTMLSpanElement>(null);
  const plan = usePlanTogether(user, today, planRef);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element;
      // The "Plan a House together" panel hangs on its own – a click in it keeps this one open.
      if (panel.current?.contains(target) || anchor.current?.contains(target) || target.closest?.("[data-invite-panel]")) return;
      latestClose.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latestClose.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [anchor]);
  const me = store.currentUserId;
  const living = canSee(store, user, "living", viewContextOf(store, user.id, me)) ? livingOf(user) : {};
  const chips = [living.rhythm && tl(`rhythm.${living.rhythm}`), living.order && tl(`order.${living.order}`), living.social && tl(`social.${living.social}`)].filter((c): c is string => Boolean(c)).slice(0, 3);
  const message = () => {
    const id = store.openPersonThread(user.id);
    if (id) router.push(`/messages?id=${id}`);
  };
  return (
    <Anchored anchor={anchor} ref={panel} align="start" width={320} className="z-50">
      <div data-spot-panel role="dialog" aria-label={t("about", { name: firstName(user) })} className="flex w-80 flex-col gap-4 rounded-3xl border border-line bg-(--panel-solid) p-5 text-ink shadow-(--panel-solid-shadow) backdrop-blur-[8px]">
        <div className="flex items-center gap-3">
          <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={56} className="size-14 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-h3 text-ink">{firstName(user)}</p>
            {reason}
          </div>
        </div>
        {chips.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <li key={c} className="inline-flex h-8 items-center rounded-full bg-(--fill) px-3 text-small text-ink">
                {c}
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <span ref={planRef} className="inline-flex flex-1">
            <button type="button" onClick={plan.start} aria-expanded={plan.open} className={cn(buttonStyles("primary", "sm"), "w-full")}>
              {tv("planTogether")}
            </button>
          </span>
          <button type="button" onClick={message} className={buttonStyles("secondary", "sm")}>
            {tv("message")}
          </button>
        </div>
        {plan.panel}
        <ProfileTrigger userId={user.id} className="inline-flex items-center gap-1 self-start text-body font-medium text-ink hover:underline">
          {t("viewProfile")}
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </ProfileTrigger>
      </div>
    </Anchored>
  );
}

/** "People for you" pages through at most this many pages (CLAUDE.md "Profil-Vorschläge – zwei Blöcke"). */
const FOR_YOU_PAGES = 3;

/** The card's look: same height in a row (the track stretches its children), the button always bottom left, the card grey, no shadow. */
const DISCOVER_CARD = "flex h-full w-72 flex-col gap-3 rounded-(--card-radius) bg-(--fill) p-5 transition-transform duration-150 hover:scale-[0.98] motion-reduce:hover:scale-100";

/** The first line of "People for you": grey for every reason (CLAUDE.md "You-Tab" › Farben – orange only for where someone goes). */
const FOR_YOU_LOOK: Record<Exclude<SuggestionReason["kind"], "plans">, { icon: LucideIcon; color: string }> = {
  crossed: { icon: Milestone, color: "var(--text-muted)" },
  through: { icon: Users, color: "var(--text-muted)" },
  interest: { icon: Heart, color: "var(--text-muted)" },
  placeNow: { icon: MapPin, color: "var(--text-muted)" },
};

/**
 * Suggestions on the profile as two blocks (CLAUDE.md "Profil-Vorschläge – zwei Blöcke statt Themen-Reihen"). "Heading your way": one card
 * a destination and month – "✈ {place} · {month}", the faces side by side, "Ingrid, Freya +1", "Open a House in {place} →" (Open a House
 * with the place, the month and these people) – sideways, from one card. "People for you": Your people's look (avatar 64px, name, no card),
 * line 1 the coloured reason, line 2 the detail; every source mixed by score, paged like Your people (at most 3 pages); on hover a small 🏠+
 * (Plan a House together); a click on the person opens their profile.
 */
export function DiscoverMore({ me, today, part, lead = [], leadIds = [] }: { me: string; today: string; /** Only one block (the profile puts the Spotlight between them); "merged" – You's one section "Heading your way" (CLAUDE.md "You-Tab") */ part?: "heading" | "forYou" | "merged"; /** merged: cards first in the row (Going soon) and the people on them – nobody twice */ lead?: ReactNode[]; leadIds?: readonly string[] }) {
  const t = useTranslations("profile.grid.discover");
  const store = useStore();
  const suggestions = suggestionsFor(store, me, today);
  // Heading your way: one card per destination and starting month.
  const groups = new Map<string, { key: string; placeId: string; place: string; month: string; people: Suggestion[]; score: number }>();
  for (const s of suggestions)
    for (const r of s.reasons)
      if (r.kind === "plans") {
        const key = `${r.placeId}-${r.month}`;
        const g = groups.get(key) ?? { key, placeId: r.placeId, place: r.place, month: r.month, people: [], score: 0 };
        if (!g.people.includes(s)) g.people.push(s);
        g.score += s.score;
        groups.set(key, g);
      }
  const heading = [...groups.values()].toSorted((a, b) => b.score - a.score);
  // People for you: everyone with a reason beyond plans, by score.
  const forYou = suggestions.filter((s) => s.reasons.some((r) => r.kind !== "plans")).toSorted((a, b) => b.score - a.score);
  // You (CLAUDE.md "You-Tab"): ONE section – Going soon (lead), the plans cards, then the people for you; each person once on the page.
  if (part === "merged") {
    const seen = new Set(leadIds);
    const plans = heading.flatMap((g) => {
      const people = g.people.filter((p) => !seen.has(p.user.id));
      people.forEach((p) => seen.add(p.user.id));
      return people.length ? [{ ...g, people }] : [];
    });
    const rest = forYou.filter((x) => !seen.has(x.user.id));
    if (lead.length === 0 && plans.length === 0 && rest.length === 0) return null;
    return (
      <section aria-labelledby="heading-title" data-spotlight data-discover data-discover-block="merged" className="flex flex-col gap-4">
        <h2 id="heading-title" className="text-row text-ink">
          {t("headingYourWay")}
        </h2>
        {(lead.length > 0 || plans.length > 0) && (
          <Shelf variant="flat" hoverArrows>
            {[...lead, ...plans.map((g) => <PlansCard key={g.key} group={g} />)]}
          </Shelf>
        )}
        {rest.length > 0 && <GridPager items={rest} maxPages={FOR_YOU_PAGES} render={(x) => <ForYouPerson key={x.user.id} s={x} today={today} />} />}
      </section>
    );
  }
  const showHeading = part !== "forYou" && heading.length > 0;
  const showForYou = part !== "heading" && forYou.length > 0;
  if (!showHeading && !showForYou) return null;
  return (
    <div data-spotlight data-discover className="flex flex-col gap-(--section-gap)">
      {showHeading && (
        <section aria-labelledby="heading-title" data-discover-block="heading">
          <h2 id="heading-title" className="text-row text-ink">
            {t("headingYourWay")}
          </h2>
          <Shelf variant="flat" hoverArrows top="mt-4">
            {heading.map((g) => (
              <PlansCard key={g.key} group={g} />
            ))}
          </Shelf>
        </section>
      )}
      {showForYou && (
        <section aria-labelledby="for-you-title" data-discover-block="forYou">
          <h2 id="for-you-title" className="text-row text-ink">
            {t("peopleForYou")}
          </h2>
          <GridPager items={forYou} maxPages={FOR_YOU_PAGES} render={(s) => <ForYouPerson key={s.user.id} s={s} today={today} />} />
        </section>
      )}
    </div>
  );
}

/** "Ingrid & Freya", from three "Ingrid, Freya +1". */
function useNames() {
  const t = useTranslations("profile.grid.discover");
  return (users: User[]) => {
    const names = users.map((u) => firstName(u));
    if (names.length <= 1) return names[0] ?? "";
    if (names.length === 2) return t("twoNames", { a: names[0], b: names[1] });
    return t("moreNames", { a: names[0], b: names[1], count: names.length - 2 });
  };
}

function PlansCard({ group }: { group: { placeId: string; place: string; month: string; people: Suggestion[] } }) {
  const t = useTranslations("profile.grid.discover");
  const names = useNames();
  const users = group.people.map((p) => p.user);
  const monthName = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(new Date(`${group.month.slice(0, 7)}-01T00:00:00Z`));
  // Open a House with the place, the month and these people invited.
  const href = `/create?${new URLSearchParams({ place: group.placeId, month: group.month.slice(0, 7), invite: users.map((u) => u.id).join(","), entry: "planWith" }).toString()}`;
  const look = REASON_LOOK.plans;
  return (
    // A dark card among the profile's discover rows: --surface-dark, the button in it light.
    <div data-discover-card="plans" className={cn(DISCOVER_CARD, "ground-dark")}>
      <ul className="flex flex-wrap gap-1.5">
        {users.map((u) => (
          <li key={u.id}>
            <ProfileTrigger userId={u.id} aria-label={firstName(u)}>
              <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={56} className="size-14" />
            </ProfileTrigger>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-0.5">
        <p className="text-body font-semibold text-ink">{names(users)}</p>
        <p className="inline-flex items-center gap-1.5 text-small text-muted">
          <look.icon aria-hidden className="size-3.5 shrink-0" style={{ color: look.color }} strokeWidth={2.25} />
          {t("planLine", { place: group.place, month: monthName })}
        </p>
      </div>
      <Link href={href} className={cn(buttonStyles("primary", "sm"), "mt-auto w-fit")}>
        {t("openIn", { place: group.place })} →
      </Link>
    </div>
  );
}

/** One person in "People for you": Your people's look; line 1 the coloured reason, line 2 the detail; on hover the 🏠+ (Plan a House together). */
function ForYouPerson({ s, today }: { s: Suggestion; today: string }) {
  const t = useTranslations("profile.grid.discover");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const interestName = useInterestName();
  const line = useInForLine();
  const { user } = s;
  const reason = s.reasons.find((r) => r.kind !== "plans") as Exclude<SuggestionReason, { kind: "plans" }>;
  const look = FOR_YOU_LOOK[reason.kind];
  const interests = s.reasons.filter((r): r is Extract<SuggestionReason, { kind: "interest" }> => r.kind === "interest").slice(0, 2);
  const first =
    reason.kind === "crossed" ? t("crossed") : reason.kind === "through" ? t("via", { name: firstName(reason.via) }) : reason.kind === "placeNow" ? t("alsoIn", { place: reason.hub }) : interests.map((r) => capitalize(interestName(r.what))).join(" · ");
  const next = activeInForOf(store.inFor, user.id, today)[0];
  const second = reason.kind === "crossed" ? t("crossedDetail", { place: reason.place, year: reason.year }) : reason.kind === "through" ? t("livedWith", { name: firstName(reason.via) }) : next ? `✈ ${line(next)}` : null;
  const planRef = useRef<HTMLDivElement>(null);
  const plan = usePlanTogether(user, today, planRef, "end");
  return (
    <li data-for-you={user.id} className="group relative -m-2 flex min-w-0 items-center gap-4 rounded-2xl p-2 transition-colors duration-150 hover:bg-ink/5">
      <ProfileTrigger userId={user.id} aria-label={firstName(user)} className="absolute inset-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" />
      <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={64} className="size-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold text-ink">{firstName(user)}</p>
        <p className="flex items-center gap-1.5 text-small text-muted">
          <look.icon aria-hidden className="size-3.5 shrink-0" style={{ color: look.color }} strokeWidth={2.25} />
          {first}
        </p>
        {second && <p className="text-small text-muted">{second}</p>}
      </div>
      <div ref={planRef} className="relative z-10 shrink-0 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <button type="button" onClick={plan.start} aria-expanded={plan.open} aria-label={tv("planTogether")} data-tooltip={tv("planTogether")} className="grid size-9 place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-ink/10">
          <HousePlus aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
      {plan.panel}
    </li>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
