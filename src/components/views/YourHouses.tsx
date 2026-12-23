"use client";


import { ManageInvites } from "@/components/stay/GroupInvite";
import { useMonthName } from "@/components/explore/SearchFields";
import { GoingSoonCard, useGoingSoon } from "@/components/views/PeopleHub";
import { HousePlusAccent, PeopleAccent } from "@/components/ui/AccentIcons";
import { placeByName } from "@/lib/data/places";
import { useIntentState } from "@/lib/intents/store";
import { rentStatus } from "@/lib/payments/money";
import { useHouseMoneyCtx } from "@/lib/payments/money/useHouseMoney";
import { tierOf } from "@/lib/payments/money/client";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { clockNow } from "@/lib/clock";
import { useReloadOnReturn } from "@/lib/useReloadOnReturn";
import { BackLink } from "@/components/ui/BackButton";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { CalendarClock, Camera, ChevronLeft, ChevronRight, House, Luggage, Plus, X, type LucideIcon, ShieldCheck, Sparkles, UserPlus, UserRound, UsersRound, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useFormatLocale } from "@/i18n/formatLocale";
import { useTranslations } from "next-intl";
import { checkoutHref, checkoutQuote, startCheckDate } from "@/lib/checkout";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Fragment, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useDevSetting } from "@/lib/devSettings";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { clearDraft, readDrafts, toInput, type Draft } from "@/components/create/model";
import { CardStatusAction, CardStatusChip, HouseCard } from "@/components/HouseCard";
import { Container } from "@/components/layout/Container";
import { PayoutSetupSheet } from "@/components/payouts/PayoutSetup";
import { RoundTaskSheet, type RoundTask } from "@/components/houses/RoundTaskSheet";
import { clockIso } from "@/lib/clock";
import { Button } from "@/components/ui/ActionButton";
import { againHref, WITH_PARAM } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { TODO_GROUP, type TodoKind } from "@/config/todo";
import { activitySummary, isDiscovery } from "@/config/activity";
import { useNotifications } from "@/components/notifications/useNotifications";
import { livingOf } from "@/config/living";
import { ACTION_OF, ComingRow, type UpLine } from "@/components/yourhouses/ComingUp";
import { useStatusText, useTaskLabel } from "@/components/yourhouses/houseStatus";
import { YouZones } from "@/components/you/YouZones";
import { getUpcoming } from "@/lib/upcoming";
import { Sheet } from "@/components/ui/Sheet";
import { canPay, usePlatformPhase } from "@/config/platform";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { RowHead } from "@/components/ui/CardRow";
import { convertApprox } from "@/lib/rates";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import type { Currency } from "@/lib/mock";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { iconButtonStyles } from "@/components/ui/IconButton";
import { Img } from "@/components/ui/Img";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { useToast } from "@/components/ui/Toast";
import { EXPLORE_GRID } from "@/config/explore";
import type { YourRowKey } from "@/config/yourHouses";
import { placeShortOf, shortNameOf } from "@/lib/shortName";
import { useFormat } from "@/i18n/format";
import { locationOf } from "@/lib/catalog";
import { earningsFor } from "@/lib/earnings";
import { hostStatsFor } from "@/lib/hostStats";
import { areaHref, focusOfTask, hostManageHref, stepHref } from "@/lib/houseTasks";
import { useCardTask, useNeedsYou } from "@/lib/needsYou";
import { useGridColumns } from "@/lib/useGridColumns";
import { didntWorkOut } from "@/lib/requests";
import { crewInOf, crewThreadId, findUser, getCrew, getCrewThread, getCurrentUser, getMyPayment, isCrewMember, useStore } from "@/lib/store";
import type { JoinRequest, Stay } from "@/lib/types";
import { cn, housePhotos, openSpots } from "@/lib/utils";
import { useHydrated } from "@/lib/useHydrated";

/**
 * /your-houses – everything you're part of, as calm as Explore. On top "Up next": the House that starts next (hosted or joined) as one
 * Panel row as high as a HouseCard, with its one action. Under it "All · Hosting · Joined · Past" (?tab=, text tabs with an underline) and ONE grid of HouseCards
 * (footer="status": crew + "N of M", one pill – the action or the status; All leaves out Up next and what didn't work out) – what asks something of you first, then by start date (Past: the
 * newest first). Drafts are cards too ("Draft" + Continue, "…" › Delete draft); the dashed "Open a House" card only under Hosting. The
 * money ("€7,510 received · View payouts →") beside the segment, for hosts. A new account: one calm empty state.
 */
export function YourHouses({ group, embedded = false }: { /** "See all": only this row, as a grid */ group?: YourRowKey; /** Inside You (CLAUDE.md "You-Tab"): "Needs you" on top, the page's top bar stays, the caller checks the login */ embedded?: boolean } = {}) {
  // The installed app coming back to the front: read again (no pull-to-refresh there).
  useReloadOnReturn();
  const t = useTranslations("houses");
  const content = (
    // useSearchParams (the Joining · Hosting tab) suspends while prerendering – its own boundary.
    <Suspense fallback={null}>
      <YourHousesContent group={group} embedded={embedded} />
    </Suspense>
  );
  if (embedded) return content;
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginDescription")}>
      {content}
    </RequireLogin>
  );
}

interface Item {
  key: string;
  stay: Stay;
  /** Starts the sort: something to do first */
  waits: boolean;
  kind: "draft" | "hosting" | "joined" | "past";
  /** A request that was declined or ran out: only under Past */
  failed?: boolean;
  node: ReactNode;
}

function YourHousesContent({ group, embedded = false }: { group?: YourRowKey; embedded?: boolean }) {
  const t = useTranslations("houses.home");
  const store = useStore();
  // The one clock (lib/clock.ts): in dev with the Dev menu's time shift, so the round tasks can be walked to.
  const [now] = useState(() => clockIso());
  const today = now.slice(0, 10);
  const me = store.currentUserId;
  const meUser = getCurrentUser(store);
  const earnings = earningsFor(store, me, today);
  const tDash = useTranslations("houses.home.dash");
  const f = useFormat();
  const moneyCtx = useHouseMoneyCtx();
  const factors = useRoomFactors();
  const viewer = usePreferredCurrency();
  const [payoutSheet, setPayoutSheet] = useState(false);
  const [picking, setPicking] = useState<[Stay, Stay][] | null>(null);
  const [roundTask, setRoundTask] = useState<RoundTask | null>(null);
  const repo = useNotifications();
  const monthName = useMonthName();
  const draftName = (city: string, month: string) => [city, month ? monthName(month, "bare") : ""].filter(Boolean).join(" · ");

  // The Open a House flow's drafts (this browser; several – CLAUDE.md "Start a House – mehrere Drafts"), shown with the draft Houses.
  // Read after the mount only (CLAUDE.md "Browser-only-Werte"): the server has no localStorage.
  const hydratedDraft = useHydrated();
  const [draftsGone, setDraftsGone] = useState<ReadonlySet<string>>(() => new Set());
  const localDrafts = hydratedDraft ? readDrafts().filter((d) => !draftsGone.has(d.id) && (!d.ownerId || d.ownerId === me)) : [];
  const ownLocalDraft = localDrafts[0] ?? null;

  const over = (s: Stay) => s.status === "completed" || s.endDate < today;
  // Example Houses (pre-launch, beta) belong to nobody: never yours, never "Lived in" (only the real ones count here).
  const hosting = store.stays.filter((s) => !s.isExample && s.hostId === me && (s.status === "published" || s.status === "booked" || s.status === "closed") && !over(s));
  const drafts = store.stays.filter((s) => s.hostId === me && s.status === "draft");
  const joined = store.joinRequests
    .filter((r) => r.userId === me && ["accepted", "pending", "invited", "waitlist_requested", "waitlisted"].includes(r.status))
    .flatMap((r) => {
      const stay = store.stays.find((s) => s.id === r.stayId);
      return stay && !over(stay) ? [{ request: r, stay }] : [];
    });
  const past = store.stays.filter((s) => !s.isExample && over(s) && (s.hostId === me || isCrewMember(store, s, me)));
  const hosts = hosting.length > 0 || drafts.length > 0 || Boolean(ownLocalDraft);
  const hasHosted = hosts || earnings.any || past.some((s) => s.hostId === me);

  const taskOf = useCardTask();
  const needsYou = useNeedsYou(now, Boolean(ownLocalDraft));
  // Before the launch and in the beta nothing is paid (config/platform.ts): no Pay column, no Payouts strip.
  const payOk = canPay(usePlatformPhase());
  const waits = (s: Stay) => taskOf(s, now) !== null;
  const localStayOf = (draft: Draft): Stay => ({
    ...toInput(draft.form, { me: meUser, today, preferredCurrency: "EUR" }),
    // A draft's name (CLAUDE.md "You-Tab – drei Zonen"): its typed title, else "{place} · {month}", only without both "Your draft".
    title: draft.form.title || draftName(draft.form.city.trim(), draft.form.month || draft.form.startDate.slice(0, 7)) || t("localDraft"),
    location: locationOf(draft.form.city.trim(), draft.form.region.trim()),
    id: `local-draft:${draft.id}`,
    slug: "",
    hostId: me ?? "",
    lat: 0,
    lng: 0,
    mapPreviewUrl: "",
    spotsFilled: 1,
    currency: "EUR",
    status: "draft",
    acceptingRequests: false,
    featured: false,
    createdAt: "",
  });

  const items: Item[] = [
    ...localDrafts.map((draft) => {
      const stay = localStayOf(draft);
      // Each draft goes on at its own step (/create?draft=<id>).
      return { key: stay.id, stay, waits: false, kind: "draft" as const, node: <DraftCard stay={stay} href={`/create?draft=${draft.id}`} onDelete={() => { clearDraft(draft.id); setDraftsGone((gone) => new Set(gone).add(draft.id)); }} /> };
    }),
    ...drafts.map((stay) => ({ key: stay.id, stay, waits: false, kind: "draft" as const, node: <DraftCard stay={{ ...stay, title: stay.title || draftName(stay.location.city, stay.startDate.slice(0, 7)) || t("localDraft") }} href={`/manage/${stay.id}/edit`} onDelete={() => store.deleteDraft(stay.id)} /> })),
    ...hosting.map((stay) => ({ key: stay.id, stay, waits: waits(stay), kind: "hosting" as const, node: <YourHouseCard stay={stay} now={now} /> })),
    ...joined.map(({ request, stay }) => ({ key: stay.id, stay, waits: waits(stay), kind: "joined" as const, node: <YourHouseCard stay={stay} now={now} request={request} /> })),
  ];
  // Up next: exactly one House (config/upnext.ts) – on right now, else the next to start; no carousel.
  // The hero (CLAUDE.md "Your houses: Overview"): a House on right now or starting within HERO_SOON_DAYS – else the Simpulo card.
  // "Now" (CLAUDE.md "Manage – Now-Zustände"): the House you're in right now, else the next one (hosting or accepted); the Dev menu can force
  // each state (Data & look › "Now tile").
  const mineNow = [...hosting, ...joined.filter((j) => j.request.status === "accepted").map((j) => j.stay)];
  // All Houses whose dates contain today (several: the tile pages through them); none – the next one.
  const realNow = mineNow.filter((s) => s.startDate <= today && s.endDate >= today).toSorted((a, b) => a.endDate.localeCompare(b.endDate));
  const realNext = mineNow.filter((s) => s.startDate > today).toSorted((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const nowTile = useDevSetting("nowTile");
  const anyStay = realNow[0] ?? realNext ?? store.stays.find((s) => !s.isExample && s.status === "published");
  const stayNow: Stay[] = nowTile === "none" || nowTile === "next" ? [] : nowTile === "now" ? (realNow.length > 0 ? realNow : anyStay ? [anyStay] : []) : realNow;
  const stayNext = nowTile === "none" || nowTile === "now" ? undefined : nowTile === "next" ? (realNext ?? anyStay) : realNext;
  // Each House's news of the last days (config/activity.ts): for its card's line, dot and ring – and the order.
  const notifications = repo.list({ limit: Number.MAX_SAFE_INTEGER }).items;
  const activity = new Map(items.map((item) => [item.stay.id, activitySummary(notifications.filter((n) => n.stayId === item.stay.id), now)]));
  const unread = (item: Item) => Boolean(activity.get(item.stay.id)?.unread);
  // Lived in: the past Houses you were part of, the newest first. What didn't work out appears nowhere.
  const livedIn = past.toSorted((a, b) => b.startDate.localeCompare(a.startDate));

  const nextTrip = useNextTripPicks();
  // How many cards a row shows at once: the grid's real column count (4 at 1440px) – "See all" only with more.
  const [columnProbe, setColumnProbe] = useState<HTMLDivElement | null>(null);
  useGridColumns(columnProbe);
  const probe = <div ref={setColumnProbe} aria-hidden className={cn(EXPLORE_GRID, "h-0")} />;
  // Saved: the Houses you hearted, as the same compact tile as your own (CLAUDE.md "Ein Seiten-Gerüst") – no large Explore cards; "See all" → /saved.
  const savedCards = (store.users.find((u) => u.id === me)?.savedStayIds ?? [])
    .map((id) => store.stays.find((s) => s.id === id))
    .filter((stay): stay is NonNullable<typeof stay> => Boolean(stay))
    .map((stay) => ({ key: stay.id, node: <SavedTile stay={stay} now={now} /> }));
  const nextTripCards = nextTrip.map((stay) => ({ key: stay.id, node: <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} /> }));

  // Never hosted, never joined: the same page (CLAUDE.md "Your houses als Verwaltungsseite") – the Simpulo hero card, To do with the
  // set-up steps, the row "Get started" and Houses for the first trip.
  // Every open task across your Houses, the payout account and the profile to set up – from lib/needsYou.ts, the same list as the header's
  // number on "Your houses" (ordered in TodoTile, config/todo.ts).
  const todo: TodoEntry[] = needsYou.map((entry): TodoEntry => {
    switch (entry.kind) {
      case "overlap":
        // Two acceptances on the same nights, neither paid: pick one (PARALLEL_POLICY). Several: ONE entry that opens all of them.
        return {
          key: entry.key,
          kind: "overlap",
          title: tDash("todo.overlap", { count: entry.overlaps.length }),
          sub: entry.overlaps.map(([a, b]) => `${a.title} · ${b.title}`).join(" · "),
          what: tDash("need.overlap", { count: entry.overlaps.length, amount: "" }),
          short: [...new Set(entry.overlaps.flat().map(shortNameOf))].join(" · "),
          photo: housePhotos(entry.overlaps[0][0], findUser(store, entry.overlaps[0][0].hostId))[0],
          onClick: () => setPicking(entry.overlaps),
        };
      case "fill":
        // A House of yours starting within 30 days and under half full: "Fill 3 spots" – the invite sheet (Reply).
        return {
          key: entry.key,
          kind: "fill",
          title: tDash("todo.fill", { count: openSpots(entry.stay) }),
          sub: entry.stay.title,
          what: tDash("need.fill", { count: openSpots(entry.stay), amount: "" }),
          short: shortNameOf(entry.stay),
          photo: housePhotos(entry.stay, findUser(store, entry.stay.hostId))[0],
          href: stepHref(entry.stay, "invite"),
        };
      case "startCheck":
      case "handover":
      case "nextHost": {
        // Rounds (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): start anyway or cancel · keep the House going · become the next host – a sheet.
        const kind = entry.kind;
        return {
          key: entry.key,
          kind,
          title: tDash(`todo.${kind}`),
          sub: entry.stay.title,
          what: tDash(`need.${kind}`, { count: 0, amount: "" }),
          short: shortNameOf(entry.stay),
          due: kind === "startCheck" ? entry.stay.startDate : entry.stay.endDate,
          photo: housePhotos(entry.stay, findUser(store, entry.stay.hostId))[0],
          onClick: () => setRoundTask({ kind, stay: entry.stay }),
        };
      }
      case "payouts":
        // Payouts only while no payout account is set up; the ID check is part of it ("Bank account + ID check, 5 min").
        return { key: "payouts", kind: "payouts", title: tDash("todo.payouts"), sub: tDash("setUpText"), what: tDash("need.payouts", { count: 0, amount: "" }), short: tDash("payoutsSetupSub"), icon: <Wallet aria-hidden />, onClick: () => setPayoutSheet(true) };
      case "verify":
        // "Verify your ID" on its own only for guests who don't host – and only as an option.
        // A host whose payout provider asks to confirm the ID again: "Confirm your ID for payouts".
        if (meUser?.verification?.payoutStatus === "restricted") return { key: "verify", kind: "verify", title: tDash("verifyPayouts"), sub: tDash("verifyPayoutsWhere"), what: tDash("verifyPayouts"), short: tDash("verifyPayoutsWhere"), icon: <ShieldCheck aria-hidden />, href: "/settings/verification" };
        return { key: "verify", kind: "verify", title: tDash("todo.verify"), sub: tDash("setupWhere"), what: tDash("need.verify", { count: 0, amount: "" }), short: tDash("optional"), icon: <ShieldCheck aria-hidden />, href: "/settings/verification" };
      case "profile":
        // Split below into "Add your photo" and "How you live" (only what's still missing).
        return { key: "profile", kind: "profile", title: tDash("todo.profile"), sub: tDash("profileText"), what: tDash("need.profile", { count: 0, amount: "" }), short: tDash("setupWhere"), icon: <UserRound aria-hidden />, href: "/profile?edit=1" };
      default: {
        const { stay, task } = entry;
        // Pay: the own share as an exact value in EUR ("Pay €315" – no "≈", CLAUDE.md "Overview-Liste: Aufgabe vs. Termin").
        // The start check's rest (CLAUDE.md "Bezahlen im Stripe-Testmodus"): what's still open, on the checkout's ?rest=1.
        const mine = getMyPayment(store, stay.id);
        const share = task.kind === "pay" ? (task.rest && mine?.checkout ? (mine.checkout.rest ?? mine.checkout.total - mine.checkout.deposit) : (mine?.total ?? checkoutQuote(stay, null, (now ?? "").slice(0, 10)).total)) : 0;
        const amount = f.price(Math.round(convertApprox(share, stay.currency, "EUR")), "EUR");
        return {
          key: entry.key,
          kind: task.kind,
          title: tDash(`todo.${task.kind}`, { count: task.count ?? 0 }),
          sub: stay.title,
          what: tDash(`need.${task.kind}`, { count: task.count ?? 0, amount }),
          short: shortNameOf(stay),
          due: task.date,
          money: task.kind === "pay" || task.kind === "offer" ? convertApprox(share, stay.currency, viewer) : undefined,
          photo: housePhotos(stay, findUser(store, stay.hostId))[0],
          href: task.kind === "pay" ? checkoutHref(stay, task.rest) : stepHref(stay, focusOfTask(task.kind)),
        };
      }
    }
  });

  // Each entry's House (lib/upcoming.ts computes its deadline from it) – before anything is spliced in.
  todo.forEach((e, i) => {
    const n = needsYou[i];
    if (n && "stay" in n) e.houseId = n.stay.id;
  });
  // Set up for a new account (CLAUDE.md "Your houses als Verwaltungsseite"): Add your photo · How you live · Verify your ID – each its own row.
  {
    const at = todo.findIndex((e) => e.key === "profile");
    if (at >= 0 && meUser) {
      const steps: TodoEntry[] = [
        ...(meUser.photos.length === 0 ? [{ key: "setup-photo", kind: "profile" as const, title: tDash("setupPhoto"), sub: tDash("setupProfileWhere"), what: tDash("setupPhoto"), short: tDash("setupProfileWhere"), icon: <Camera aria-hidden />, href: "/profile?edit=1" }] : []),
        ...(!Object.values(livingOf(meUser)).some(Boolean) ? [{ key: "setup-living", kind: "profile" as const, title: tDash("setupLiving"), sub: tDash("setupProfileWhere"), what: tDash("setupLiving"), short: tDash("setupProfileWhere"), icon: <Sparkles aria-hidden />, href: "/profile?edit=1" }] : []),
      ];
      todo.splice(at, 1, ...steps);
    }
  }

  // What you still owe in your Houses' chats (CLAUDE.md "Payment-Karte als Status-Karte"): a shared cost you haven't marked as paid, and the
  // rent where it isn't already a payment of its own – both in the "Pay" card.
  for (const thread of store.threads) {
    const stay = thread.type === "house" ? store.stays.find((st) => st.id === thread.houseId) : undefined;
    if (!stay || !me) continue;
    for (const m of thread.messages) {
      const c = m.card;
      if (c?.kind === "cost") {
        const part = c.split.find((x) => x.userId === me);
        if (!part || c.paidBy === me || c.settled.includes(me)) continue;
        const amount = f.price(Math.round(convertApprox(part.amount, c.currency as Currency, "EUR")), "EUR");
        todo.push({ key: `cost-${m.id}`, houseId: stay.id, kind: "pay", money: convertApprox(part.amount, c.currency as Currency, viewer), title: tDash("costTitle", { what: c.title }), sub: stay.title, what: tDash("need.pay", { count: 0, amount }), short: shortNameOf(stay), photo: housePhotos(stay, findUser(store, stay.hostId))[0], href: `/messages?id=${thread.id}` });
      }
      // A poll is a To do only with a deadline still ahead and your own vote missing (CLAUDE.md "To do als Spalten nach Art").
      if (c?.kind === "poll" && c.deadline && Date.parse(c.deadline) > Date.parse(now) && thread.participantIds.includes(me) && !c.options.some((o) => o.votes.includes(me))) {
        todo.push({ key: `poll-${m.id}`, houseId: stay.id, kind: "poll", title: c.question, sub: stay.title, what: c.question, short: shortNameOf(stay), due: c.deadline, photo: housePhotos(stay, findUser(store, stay.hostId))[0], href: `/messages?id=${thread.id}` });
      }
      // Rent from the ledger (CLAUDE.md "Geld im House-Chat"): what's due now, the rest by link after the start check.
      const rent = c?.kind === "payment" ? rentStatus(moneyCtx.ready ? moneyCtx.of(stay) : null, me, c.amountPerPerson, tierOf(stay, me, store.joinRequests, factors), new Date(clockNow()).toISOString().slice(0, 10)) : null;
      // Never twice: a House whose share is already a Pay task of its own doesn't add its rent card. Rent is only due once the place is booked.
      if (c?.kind === "payment" && rent && stay.accommodationStatus === "locked" && !todo.some((e) => e.kind === "pay" && e.key === stay.id) && stay.hostId !== me && thread.participantIds.includes(me) && !(c.paidIds ?? []).includes(me) && !rent.paid && (rent.rest || !store.payments.some((p) => p.stayId === stay.id && p.userId === me))) {
        const amount = f.price(Math.round(convertApprox(rent.due || c.amountPerPerson, (moneyCtx.ready ? moneyCtx.of(stay).state.plan.currency : c.currency) as Currency, "EUR")), "EUR");
        todo.push({ key: `rent-${m.id}`, houseId: stay.id, kind: "pay", money: convertApprox(rent.due || c.amountPerPerson, (moneyCtx.ready ? moneyCtx.of(stay).state.plan.currency : c.currency) as Currency, viewer), title: tDash("rentTitle"), sub: stay.title, what: tDash("need.pay", { count: 0, amount }), short: shortNameOf(stay), due: c.deadline, photo: housePhotos(stay, findUser(store, stay.hostId))[0], href: checkoutHref(stay, rent.rest) });
      }
    }
  }

  // Coming up (CLAUDE.md "Logik der Overview-Liste"): lib/upcoming.ts getUpcoming – the tasks above (no Pay before payments exist) and the
  // dates of your Houses (check-in, move out, the rest at the start check).
  // A House inside "Pick one" doesn't also ask to be paid – you pick first (PARALLEL_POLICY).
  const inPickOne = new Set(needsYou.flatMap((e) => (e.kind === "overlap" ? e.overlaps.flat().map((st) => st.id) : [])));
  const tasks = todo.filter((e) => !((e.kind === "pay" || e.kind === "offer") && (!payOk || inPickOne.has(e.key))));
  const coming = useComingUp(tasks, store.stays.filter((s) => !s.isExample), now, store);
  // Still to pay this month: the Pay lines due this month (or without a date / overdue).
  const month = today.slice(0, 7);
  const hostStats = hostStatsFor(store, earnings, me ?? "", today);

  // Your houses in three groups (empty ones hidden): Hosting (yours, drafts too), Going (accepted – paid and booked as well), Waiting
  // (requested, invited, on the waitlist). In each, what asks something of you first, then by start date.
  const order = (a: Item, b: Item) => Number(b.waits) - Number(a.waits) || (a.stay.startDate || "9999").localeCompare(b.stay.startDate || "9999");
  const requestOf = (stay: Stay) => joined.find((j) => j.stay.id === stay.id)?.request;
  const groups: { key: "hosting" | "going" | "waiting"; items: Item[] }[] = [
    { key: "hosting" as const, items: items.filter((item) => item.kind === "hosting" || item.kind === "draft").toSorted(order) },
    { key: "going" as const, items: items.filter((item) => item.kind === "joined" && requestOf(item.stay)?.status === "accepted").toSorted(order) },
    { key: "waiting" as const, items: items.filter((item) => item.kind === "joined" && requestOf(item.stay)?.status !== "accepted").toSorted(order) },
  ];
  const card = (item: Item) => (item.kind === "draft" ? item.node : <YourHouseCard stay={item.stay} now={now} request={requestOf(item.stay)} unread={unread(item)} onRead={() => activity.get(item.stay.id)?.events.forEach((e) => !e.readAt && repo.markRead(e.id))} />);

  // The rows, in their order: Hosting (ending with the dashed "Open a House") · Going · Waiting · Lived in (with "Do it again") · For your next trip.
  const groupCards = (key: "hosting" | "going" | "waiting") => groups.find((g) => g.key === key)!.items.map((item) => ({ key: item.key, node: card(item) }));
  const rows: { key: YourRowKey; cards: { key: string; node: ReactNode }[]; extra?: ReactNode }[] = [
    { key: "going", cards: groupCards("going") },
    { key: "waiting", cards: groupCards("waiting") },
    // Hosting ends with "Open a House" in the same size (a light placeholder with a plus).
    { key: "hosting", cards: groupCards("hosting") },
    { key: "livedIn", cards: livedIn.map((stay) => ({ key: stay.id, node: <LivedInCard stay={stay} /> })) },
    { key: "saved", cards: savedCards },
    { key: "nextTrip", cards: nextTripCards },
  ];
  // The sections (CLAUDE.md "Seitenraster"): Going (accepted, and the ones still waiting) · Hosting (yours and drafts, "Open a House", Your
  // places) · Lived in · Saved – the same Explore card in each, empty sections left out.
  // "+ Open another House" at the end of Hosting (CLAUDE.md "Einstiege in Open a House" g): Open a House from the last hosted House (its
  // values, no crew invited) – only for whoever hosts.
  const lastHosted = hosting.toSorted((a, b) => (b.createdAt || b.startDate).localeCompare(a.createdAt || a.startDate))[0];
  const hostAnotherHref = lastHosted ? withEntry(`${againHref(lastHosted.id)}&${WITH_PARAM}=`, "hostAnother") : withEntry("/create", "firstHouse");
  // The dashboard's lists (CLAUDE.md "Manage als Dashboard"): To do = lines with an action, Coming up = dates; Hosting = yours and drafts;
  // Going = accepted, asked, invited, waitlisted.
  const hostingItems = groups.find((g) => g.key === "hosting")!.items;
  const goingItems = [...groups.find((g) => g.key === "going")!.items, ...groups.find((g) => g.key === "waiting")!.items];
  // Money in EUR only, by role (CLAUDE.md "Manage – Money nach Rolle"): You pay – the Houses you're a guest in (open or paid, the deadline);
  // You earn – the Houses you host (next payout, paid out). The House's own currency small under a converted value.
  const earnedEur = hostStats.type === "pro" ? hostStats.earningsThisYear : convertApprox(earnings.thisYear, earnings.currency, "EUR");
  const nameOf = (stay?: Stay, fallback = "") => (stay ? shortNameOf(stay) : fallback);
  const payBy = new Map<string, PayRow>();
  const payRow = (key: string, name: string, stay?: Stay) => {
    const row = payBy.get(key) ?? { key, name, currency: stay?.currency ?? ("EUR" as Currency), open: 0, paid: 0, paidOrig: 0, due: undefined as string | undefined, past: stay ? stay.endDate < today : false };
    payBy.set(key, row);
    return row;
  };
  for (const e of tasks.filter((x) => x.kind === "pay" && x.money)) {
    const stay = e.houseId ? store.stays.find((st) => st.id === e.houseId) : undefined;
    const row = payRow(e.houseId ?? e.key, e.short ?? e.sub ?? "", stay);
    row.open += convertApprox(e.money ?? 0, viewer, "EUR");
    if (e.due && (!row.due || e.due < row.due)) row.due = e.due;
  }
  for (const p of store.payments.filter((x) => x.userId === me && x.status === "paid")) {
    const stay = store.stays.find((st) => st.id === p.stayId);
    if (!stay || stay.hostId === me) continue;
    const row = payRow(stay.id, nameOf(stay), stay);
    row.paid += convertApprox(p.total, stay.currency, "EUR");
    row.paidOrig += p.total;
  }
  const earnRows: EarnRow[] = earnings.rows.map((r) => ({
    key: r.stay?.id ?? r.id,
    name: nameOf(r.stay, r.title),
    currency: r.currency,
    next: r.status !== "paid" ? { amount: convertApprox(r.payout, r.currency, "EUR"), date: r.payoutDate } : null,
    paidOut: r.status === "paid" ? convertApprox(r.payout, r.currency, "EUR") : 0,
    paidOutOrig: r.status === "paid" ? r.payout : 0,
    past: r.endDate < today,
  }));
  const year = today.slice(0, 4);
  const openPays = [...payBy.values()].filter((r) => Math.round(r.open) > 0);
  const nextRow = earnings.rows.filter((r) => r.status !== "paid").toSorted((a, b) => a.payoutDate.localeCompare(b.payoutDate))[0];
  const dashMoney: DashMoney = {
    toPay: { total: openPays.reduce((sum, r) => sum + r.open, 0), houses: openPays.length },
    earned: hasHosted && payOk ? { total: earnedEur, houses: new Set(earnings.rows.filter((r) => r.status === "paid" && r.payoutDate.startsWith(year)).map((r) => r.stay?.id ?? r.id)).size } : null,
    next: earnings.next ? { amount: convertApprox(earnings.next.amount, earnings.next.currency, "EUR"), date: earnings.next.date, house: nextRow ? nameOf(nextRow.stay, nextRow.title) : "" } : null,
    pay: [...payBy.values()],
    earn: earnRows,
  };
  // The big Going / Hosting view's "Past": the Houses that are over (their archive), the newest first.
  const pastItems: DashItem[] = past.toSorted((a, b) => b.startDate.localeCompare(a.startDate)).map((stay) => ({ key: `past-${stay.id}`, stay, kind: "past" }));

  // "See all": one row as a grid, under the way back.
  if (group) {
    const row = rows.find((r) => r.key === group)!;
    return (
      <Container className="explore-width explore-root pb-16 pt-8 md:pt-10">
        <BackLink href="/you" className="inline-flex items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
          <ChevronLeft aria-hidden className="size-4" />
          {tDash("rows.back")}
        </BackLink>
        <RowHead id={`row-${group}`} title={tDash(`rows.${group}`)} count={row.cards.length} className="mt-3" />
        {/* Your own Houses as MyHouseTiles (5 · 4 · 3 a row; Lived in two more); For your next trip as Explore's grid. */}
        <ul className={cn(group === "nextTrip" ? EXPLORE_GRID : MY_GRID, "mt-4")}>
          {/* For your next trip in its grid: the grid's card with its gallery (the row's card shows the cover only). */}
          {(group === "nextTrip" ? nextTrip.map((stay) => ({ key: stay.id, node: <HouseCard stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} /> })) : row.cards).map((c) => (
            <li key={c.key}>{c.node}</li>
          ))}
          {row.extra && <li>{row.extra}</li>}
        </ul>
      </Container>
    );
  }

  // You (CLAUDE.md "You-Tab – drei Zonen"): Now (Needs you · Now + Next up) and Your Houses (Going · Hosting · Searching · Drafts) – nothing
  // twice. Needs you takes the payments, the join requests and the ID check; everything else with a date stands in Next up.
  if (embedded) {
    // Needs you is THE to-do list (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"): pay, requests, invites, picking, the season's
    // questions, votes with a deadline, the ID check – everything you have to do; only the optional nudges (fill spots, profile) stay out.
    const NEED_KINDS: readonly TodoKind[] = ["pay", "offer", "requests", "invite", "overlap", "book", "choosePlace", "payouts", "verify", "startCheck", "handover", "nextHost", "poll"];
    const needKeys = new Set(tasks.filter((e) => NEED_KINDS.includes(e.kind)).map((e) => e.key));
    const toItem = (item: Item) => ({ key: item.key, stay: item.stay, request: requestOf(item.stay) });
    return (
      <>
        <YouZones
          now={now}
          stay={stayNow[0] ?? stayNext}
          isNow={stayNow.length > 0}
          lines={coming.toSorted((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))}
          needKeys={needKeys}
          going={[...groups.find((g) => g.key === "going")!.items, ...groups.find((g) => g.key === "waiting")!.items].map(toItem)}
          hosting={groups.find((g) => g.key === "hosting")!.items.filter((i) => i.kind !== "draft").map(toItem)}
          drafts={items.filter((i) => i.kind === "draft").map((i) => ({ key: i.key, node: i.node }))}
          money={{ next: dashMoney.next ? { amount: dashMoney.next.amount, date: dashMoney.next.date } : null, toPay: dashMoney.toPay.total }}
          before={<ManageInvites className="page-grid" />}
        />
        <PayoutSetupSheet open={payoutSheet} onClose={() => setPayoutSheet(false)} />
        <PickOneSheet pairs={picking} onClose={() => setPicking(null)} />
        <RoundTaskSheet task={roundTask} onClose={() => setRoundTask(null)} />
      </>
    );
  }

  return (
    <>
      {/* One page grid (CLAUDE.md "Seitenraster"): everything flush with --page-gutter, blocks --section-gap apart, cards --card-gap. */}
      {/* The column probe outside the stack – as a child it would take a --section-gap of its own. */}
      <div className="page-grid h-0 overflow-hidden">{probe}</div>
      {/* CLAUDE.md "Manage – Kacheln füllen den Bildschirm": no head, no dark band – the page's own ground (light the grey of /houses, dark
          dark). From 1100 × 760 the 3 × 2 tiles fill the window: 24px above, left, right and between them, the grid ending 24px over the tab
          bar (it sits 12px inside --tabbar-safe), both rows equally high. Smaller: the tiles one under the other, the page scrolls. */}
      <div data-your-houses data-no-header={embedded ? undefined : true} className={embedded ? "page-grid" : "px-6 pt-6 max-md:px-(--page-margin)"}>
        <div data-manage-dashboard className="flex flex-col pb-6">
          <Dashboard
            now={now}
            running={stayNow}
            next={stayNext}
            upNext={coming.toSorted((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))}
            needs={embedded}
            hosting={hostingItems}
            going={goingItems}
            pastHosting={pastItems.filter((i) => i.stay.hostId === me)}
            pastGoing={pastItems.filter((i) => i.stay.hostId !== me)}
            requestOf={requestOf}
            hostAnotherHref={hostAnotherHref}
            money={dashMoney}
          />
        </div>
      </div>
      <PayoutSetupSheet open={payoutSheet} onClose={() => setPayoutSheet(false)} />
      <PickOneSheet pairs={picking} onClose={() => setPicking(null)} />
      <RoundTaskSheet task={roundTask} onClose={() => setRoundTask(null)} />
    </>
  );
}





/** The one grid of your own tiles: equal columns, 4 · 3 · 2. */
const MY_GRID = "grid grid-cols-2 gap-x-(--explore-gap) gap-y-8 md:grid-cols-3 split:grid-cols-4";

/** A saved House as the tile: its label "2 spots left" (or "Crew complete", "Happening now"). */
function SavedTile({ stay }: { stay: Stay; now: string }) {
  const store = useStore();
  // The Explore card as it is (CLAUDE.md "Seitenraster": the same card everywhere on Your houses).
  return <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />;
}




/**
 * One of your Houses (Going · Waiting · Hosting) as the tile (CLAUDE.md "Your houses – Reihen statt Reiter"). Its label, top left: what's
 * asked of you with the small orange dot ("Review 4 requests", "Pay · 48h", "Answer invite" – the tile opens the House right there), else
 * Going "in 66 days" (on now: "Happening now"), Waiting "Waiting for host" / "Waitlist #2", Hosting "2 of 4 in". Unread news: the dot too;
 * opening it marks it read.
 */
function YourHouseCard({ stay, now, request, unread = false, onRead }: { stay: Stay; now: string; request?: JoinRequest; unread?: boolean; onRead?: () => void }) {
  const t = useTranslations("houses.home");
  const store = useStore();
  const router = useRouter();
  const statusText = useStatusText();
  const taskLabel = useTaskLabel();
  const failed = request ? didntWorkOut(request) : false;
  const taskOf = useCardTask();
  const task = failed ? null : taskOf(stay, now);
  const hosting = stay.hostId === store.currentUserId;
  const today = now.slice(0, 10);
  const days = stay.startDate ? Math.round((Date.parse(stay.startDate) - Date.parse(today)) / 86_400_000) : null;
  const going = request?.status === "accepted";
  const calm = hosting
    ? t("tileCrewIn", { filled: crewInOf(store, stay), total: stay.spotsTotal })
    : going && days !== null && days > 0
      ? t("tileInDays", { days })
      : statusText(stay, now, request);
  // Where each row leads (CLAUDE.md "Klare Ziele für alle House-Karten"): Hosting → the area's Manage tab; Going → the area's Chat (a task
  // opens its place: Pay → Plan with the pay window); Waiting (asked, invited, waitlist) → the public House page, at its top.
  const href = hosting
    ? hostManageHref(stay, task ? focusOfTask(task.kind) : undefined)
    : going
      ? task
        ? areaHref(stay, undefined, focusOfTask(task.kind))
        : areaHref(stay, "chat")
      : `/house/${stay.slug}`;
  return (
    // The Explore card (CLAUDE.md "Seitenraster"): the crew and "N of M" left, one pill right – the task with its dot (it opens the task's
    // place), else the status; unread news a dot too, opening the card marks it read.
    <div onClickCapture={unread ? onRead : undefined}>
      <HouseCard
        variant="shelf"
        footer="status"
        stay={stay}
        host={findUser(store, stay.hostId)}
        crew={getCrew(store, stay)}
        notch={hosting ? "you" : "host"}
        href={href}
        status={task ? <CardStatusAction onClick={() => router.push(href)}>{taskLabel(task, now)}</CardStatusAction> : <CardStatusChip attention={unread}>{hosting ? statusText(stay, now) : calm}</CardStatusChip>}
      />
    </div>
  );
}

/**
 * A draft as a MyHouseTile: "● Continue draft"; without a photo the calm placeholder; "…" › "Delete draft" with a small
 * confirmation. The card and Continue lead into the flow.
 */
function DraftCard({ stay, href, onDelete }: { stay: Stay; href: string; onDelete: () => void }) {
  const t = useTranslations("houses.home");
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <HouseCard
        variant="shelf"
        footer="status"
        stay={stay}
        notch="you"
        href={href}
        status={<CardStatusChip attention>{t("draftLabel")}</CardStatusChip>}
        menu={<MoreMenu label={t("draftOptions")} buttonClassName={iconButtonStyles("sm", undefined, "onImage")} items={[{ label: t("deleteDraft"), danger: true, onSelect: () => setConfirming(true) }]} />}
      />
      <ConfirmSheet
        open={confirming}
        title={t("deleteDraftTitle")}
        description={t("deleteDraftText")}
        confirmLabel={t("deleteDraftConfirm")}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDelete();
          showToast(t("draftDeleted"));
        }}
      />
    </>
  );
}


// ─── Dashboard ───────────────────────────────────────────────────────────────────

interface TodoEntry {
  key: string;
  kind: TodoKind;
  title: string;
  /** The House it's about, small under the title */
  sub: string;
  /** ISO date or time it's due by */
  due?: string;
  /** What, with its number or amount, at most 3 words ("Pay €315", "4 requests", "Confirm booking") */
  what: string;
  /** Where: the House's short name (or "Your account" for setting up) */
  short: string;
  photo?: string;
  icon?: ReactNode;
  href?: string;
  onClick?: () => void;
  /** Pay: what it costs, in the viewer's currency (This month › Still to pay) */
  money?: number;
  /** The House it belongs to (its deadline, its full name) */
  houseId?: string;
}


const dayOf = (date: string) => date.slice(0, 10);

/**
 * The Overview list (CLAUDE.md "Logik der Overview-Liste", lib/upcoming.ts): the pure getUpcoming computes the items from the House state;
 * here only the words and the targets are added. The date column shows the deadline (an overdue one as today); "Anytime" only for optional.
 */
function useComingUp(todo: TodoEntry[], houses: Stay[], now: string, store: ReturnType<typeof useStore>): UpLine[] {
  const td = useTranslations("houses.home.dash.coming");
  const tC = useTranslations("houses.home.dash");
  const tIntent = useTranslations("explore.intent");
  const monthName = useMonthName();
  const { groups } = useIntentState();
  const today = dayOf(now);
  const me = store.currentUserId;
  if (!me) return [];
  const items = getUpcoming({ id: me }, houses, {
    tasks: todo.map((e) => ({ key: e.key, kind: e.kind, label: e.what, houseId: e.houseId, due: e.due })),
    payments: store.payments,
    joinRequests: store.joinRequests,
    now,
    restOn: (stay, p) => p.checkout?.restOn ?? startCheckDate(stay),
  });
  const entry = new Map(todo.map((e) => [e.key, e]));
  // Groups forming and crews in the making you're in (CLAUDE.md "I'm in → Crew in the making"): "Group forming · 3 of 5 · expires in 5 days"
  // (until its expiry), "Crew · picking a place" (to its chat).
  const groupLines = groups.flatMap((g): UpLine[] => {
    if (!g.memberIds.includes(me)) return [];
    const where = g.criteria.where.type === "open" ? tIntent("anywhere") : g.criteria.where.label;
    const month = g.criteria.months[0] ? monthName(g.criteria.months[0]) : tIntent("anyMonth");
    if (g.status === "forming") {
      const days = Math.max(1, Math.ceil((Date.parse(g.expiresAt) - Date.parse(now)) / 86_400_000));
      return [{ key: `group:${g.id}`, date: g.expiresAt, dueAt: g.expiresAt, type: "date", text: tC("coming.groupForming", { count: g.memberIds.length, size: g.targetSize, days }), house: tIntent("where", { where, month }), kind: "decide" }];
    }
    if (g.status === "crew") {
      const thread = store.threads.find((th) => th.type === "crew" && th.groupId === g.id);
      return [{ key: `crew:${g.id}`, date: today, type: "action", text: tC("coming.crewPicking"), house: tIntent("where", { where, month }), kind: "decide", href: thread ? `/messages/${thread.id}` : "/messages" }];
    }
    return [];
  });
  return [...items.map((item): UpLine => {
    const e = entry.get(item.key);
    const stay = item.houseId ? houses.find((h) => h.id === item.houseId) ?? store.stays.find((h) => h.id === item.houseId) : undefined;
    const base = { key: item.key, date: item.dueAt ? (dayOf(item.dueAt) < today ? today : item.dueAt) : undefined, dueAt: item.dueAt, type: item.type, push: item.push, houseId: item.houseId };
    if (item.kind === "checkIn" || item.kind === "moveOut") {
      // With the time from the House ("Check-in 15:00 · IRL Bangkok").
      const time = item.kind === "checkIn" ? stay?.practical?.checkInTime : stay?.practical?.checkOutTime;
      const text = time ? tC(item.kind === "checkIn" ? "coming.checkInAt" : "coming.moveOutAt", { time }) : tC(item.kind === "checkIn" ? "coming.checkIn" : "coming.moveOut");
      return { ...base, text, house: item.house, kind: "date", href: `/houses/${item.houseId}` };
    }
    if (item.kind === "payRest") return { ...base, text: tC("coming.payRest"), house: item.house, kind: "money", href: stay ? checkoutHref(stay, true) : "/money" };
    return {
      ...base,
      text: item.label,
      house: item.house || e?.short || "",
      action: td(`action.${ACTION_OF[item.kind]}`),
      kind: TODO_GROUP[item.kind] === "pay" ? "money" : TODO_GROUP[item.kind] === "decide" ? "decide" : "setup",
      icon: item.kind === "requests" ? UserPlus : undefined,
      href: e?.href,
      onClick: e?.onClick,
    };
  }), ...groupLines];
}


/**
 * Lived in: the one HouseCard (the host's tab, or "You"), footer "memory": left the crew's faces and "Lived with · Nov 2026", right the light
 * glass "Do it again" (Open a House filled in from it, the crew of then invited). Same size as the grid's cards, on a shelf.
 */
function LivedInCard({ stay, className }: { stay: Stay; className?: string }) {
  const td = useTranslations("houses.home.dash");
  const router = useRouter();
  const store = useStore();
  const format = useFormat();
  // The Explore card's "memory" footer: who you lived with and the month left, "Do it again" right (its own action); the card → Moments.
  return (
    <HouseCard
      variant="shelf"
      footer="memory"
      stay={stay}
      host={findUser(store, stay.hostId)}
      crew={getCrew(store, stay)}
      href={areaHref(stay, "moments")}
      className={className}
      live={td("livedWithMonth", { month: format.stayDates({ startDate: stay.startDate, endDate: stay.startDate, datesOpen: true }) })}
      status={<CardStatusAction dot={false} onClick={() => router.push(withEntry(againHref(stay.id), "doItAgain"))}>{td("doItAgain")}</CardStatusAction>}
    />
  );
}

/** Houses you're part of: hosting, in the crew, or with a request or an invite of yours (any state). */
function involvedIn(store: ReturnType<typeof useStore>, stay: Stay): boolean {
  const me = store.currentUserId;
  if (!me) return false;
  return stay.hostId === me || isCrewMember(store, stay, me) || store.joinRequests.some((r) => r.userId === me && r.stayId === stay.id);
}

/** How many Houses the "For your next trip" row offers. */
const NEXT_TRIP_MAX = 12;

/**
 * "For your next trip", always the last row: open Houses that fit the categories and places of your own Houses (else simply the soonest), none
 * of your own. New Houses you were told about (near your searches, from a host you follow) come first – no label over the card.
 */
function useNextTripPicks(): Stay[] {
  const store = useStore();
  const phase = usePlatformPhase();
  const me = store.currentUserId;
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const repo = useNotifications();
  const mine = store.stays.filter((s) => !s.isExample && involvedIn(store, s));
  const reasons = new Set<string>();
  for (const n of repo.list({ limit: Number.MAX_SAFE_INTEGER }).items) if (n.stayId && isDiscovery(n)) reasons.add(n.stayId);
  const vibes = new Set(mine.map((s) => s.vibe));
  const cities = new Set(mine.map((s) => s.location.city));
  // The Houses anyone may see in this phase (lib/data/visibleHouses.ts) – before the launch the examples.
  const open = getVisibleHouses(store.stays, phase).filter((s) => s.status === "published" && s.acceptingRequests && s.startDate >= today && s.hostId !== me && !mine.includes(s) && openSpots(s) > 0);
  const score = (s: Stay) => (reasons.has(s.id) ? 10 : 0) + Number(vibes.has(s.vibe)) + Number(cities.has(s.location.city));
  return open.toSorted((a, b) => score(b) - score(a) || a.startDate.localeCompare(b.startDate)).slice(0, NEXT_TRIP_MAX);
}

/**
 * "Pick one": two acceptances on the same nights, neither paid. Each House a row (photo, short name, dates) with "Keep …" – keeping one
 * leaves the other (its spot goes to the waitlist, or is open again).
 */
function PickOneSheet({ pairs, onClose }: { pairs: [Stay, Stay][] | null; onClose: () => void }) {
  const t = useTranslations("overlap");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  // Each conflict its own small list; a kept one closes the sheet once nothing's left to pick.
  const [settled, setSettled] = useState<string[]>([]);
  const open = (pairs ?? []).filter(([a, b]) => !settled.includes(`${a.id}-${b.id}`));
  return (
    <Sheet open={pairs !== null && open.length > 0} onClose={onClose} title={t("pickTitle")}>
      <p className="text-body text-muted">{t("pickText")}</p>
      {open.map((pair) => (
        <ul key={`${pair[0].id}-${pair[1].id}`} className="mt-5 flex flex-col gap-3">
          {pair.map((stay, i) => {
            const other = pair[1 - i];
            const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
            return (
              <li key={stay.id} className="flex items-center gap-3">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-ink/6">{cover && <Img src={cover} alt="" fill sizes="48px" className="object-cover" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold text-ink">{shortNameOf(stay)}</span>
                  <span className="block truncate text-small text-muted">{f.stayDatesLong(stay)}</span>
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    store.leaveStay(other.id);
                    showToast(t("kept", { name: shortNameOf(stay) }));
                    setSettled((done) => [...done, `${pair[0].id}-${pair[1].id}`]);
                    if (open.length <= 1) onClose();
                  }}
                >
                  {t("keep", { name: shortNameOf(stay) })}
                </Button>
              </li>
            );
          })}
        </ul>
      ))}
    </Sheet>
  );
}





/** A House row of the dashboard: the kind the page groups it under, and its stay. */
type DashItem = { key: string; stay: Stay; kind: "draft" | "hosting" | "joined" | "past" };
/** You pay: a House you're a guest in – what's open (and by when), what you paid (EUR; the House's own currency kept). */
type PayRow = { key: string; name: string; currency: Currency; open: number; paid: number; paidOrig: number; due?: string; past: boolean };
/** You earn: a House you host – the next payout, what's paid out (EUR; the House's own currency kept). */
type EarnRow = { key: string; name: string; currency: Currency; next: { amount: number; date: string } | null; paidOut: number; paidOutOrig: number; past: boolean };
type DashMoney = {
  toPay: { total: number; houses: number };
  earned: { total: number; houses: number } | null;
  next: { amount: number; date: string; house: string } | null;
  pay: PayRow[];
  earn: EarnRow[];
};
type TileKey = "next" | "hosting" | "going" | "plans" | "money";
const TILE_KEYS: readonly TileKey[] = ["next", "hosting", "going", "plans", "money"];

/** Every tile the same (CLAUDE.md "Manage überarbeitet"): neutral – light white, dark the raised graphite; the head an icon in the normal icon
 *  colour, the title, the count, ›. No colour of its own; orange only on open tasks inside. */
const TILE_ICON: Record<TileKey, LucideIcon> = { next: CalendarClock, going: Luggage, hosting: House, plans: UsersRound, money: Wallet };
const TILE = "relative flex min-h-[200px] min-w-0 flex-col overflow-hidden rounded-(--card-radius) bg-(--surface) p-5 text-ink shadow-(--shadow-card)";
/** Rows a tile shows before "+ n more". */
const TILE_ROWS: Record<Exclude<TileKey, "money">, number> = { next: 5, going: 3, hosting: 3, plans: 3 };
const GROW_MS = 350;
const GROW_EASE = "cubic-bezier(.2,.8,.2,1)";

/** A saved "Find my people" plan (lib/intents): where · month and its state – a group with you in it ("3 of 5 found", "Crew found"), else waiting. */
type PlanRow = { key: string; place: string; month: string; status: string; found: boolean; href: string };

function usePlans(): PlanRow[] {
  const t = useTranslations("houses.home.dash.tiles.plans");
  const tIntent = useTranslations("explore.intent");
  const monthName = useMonthName();
  const store = useStore();
  const { intents, groups } = useIntentState();
  const me = store.currentUserId;
  if (!me) return [];
  return intents
    .filter((i) => i.userId === me && i.status !== "expired")
    .toSorted((a, b) => (a.months[0] ?? "").localeCompare(b.months[0] ?? ""))
    .map((i) => {
      const group = groups.find((g) => g.memberIds.includes(me) && g.status !== "expired" && g.criteria.where.label === i.where.label && g.criteria.months.some((m) => i.months.includes(m)));
      const place = i.where.type === "open" ? tIntent("anywhere") : i.where.label;
      const q = new URLSearchParams();
      const id = i.where.type === "open" ? null : placeByName(i.where.label)?.id;
      if (id) q.set("place", id);
      if (i.months[0]) q.set("month", i.months[0]);
      if (i.vibes.length) q.set("vibe", i.vibes.join(","));
      return {
        key: i.id,
        place,
        month: i.months[0] ? monthName(i.months[0], "bare") : tIntent("anyMonth"),
        status: group ? (group.status === "crew" ? t("crew") : t("found", { count: group.memberIds.length, size: group.targetSize })) : t("waiting"),
        found: Boolean(group),
        href: `/go${q.size ? `?${q}` : ""}`,
      };
    });
}

/** The head of a tile: icon (normal icon colour), title, count, › – a button when the tile can grow. */
function TileHead({ tileKey, title, count, onOpen }: { tileKey: TileKey; title: string; count?: number; onOpen?: () => void }) {
  const Icon = TILE_ICON[tileKey];
  const label = (
    <>
      <Icon aria-hidden className="size-[18px] shrink-0 text-muted" strokeWidth={1.75} />
      <span className="truncate">{title}</span>
      {count !== undefined && count > 0 && <span className="font-normal tabular-nums text-muted">{count}</span>}
      {onOpen && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover/tile:translate-x-0.5" />}
    </>
  );
  const cls = "inline-flex min-w-0 items-center gap-2 text-body-lg font-semibold text-ink";
  return (
    <h2 id={`tile-${tileKey}`} className="mb-2 flex h-8 shrink-0 items-center">
      {onOpen ? (
        <button type="button" onClick={onOpen} data-tile-title className={cn("group/tile", cls)}>
          {label}
        </button>
      ) : (
        <span data-tile-title className={cls}>
          {label}
        </span>
      )}
    </h2>
  );
}

/**
 * Manage (CLAUDE.md "Manage überarbeitet"): top left "Now" as a compact strip (only with a House now or next), top right "Next up" (tasks and
 * dates mixed by date, at most 5, "+ n more"); below four neutral tiles Going · Hosting · Plans · Money – an empty one left out. Nothing at all
 * (no Houses, no plans, no tasks – or the Dev menu's "Manage: empty state"): "Nothing planned yet." with Find my people · Open a House and
 * "Going soon from your people". A tile's title or "+ n more" grows it over the whole grid (FLIP, transform, 350ms); ✕, Esc, back run it back.
 */
function Dashboard({ now, running, next, upNext: allUp, needs = false, hosting, going, pastHosting, pastGoing, requestOf, hostAnotherHref, money }: { now: string; running: Stay[]; next?: Stay; upNext: UpLine[]; /** You (CLAUDE.md "You-Tab"): the tasks as "Needs you" on top, Next up only the dates */ needs?: boolean; hosting: DashItem[]; going: DashItem[]; pastHosting: DashItem[]; pastGoing: DashItem[]; requestOf: (stay: Stay) => JoinRequest | undefined; hostAnotherHref: string; money: DashMoney }) {
  const tYou = useTranslations("you");
  const t = useTranslations("houses.home.dash.tiles");
  const router = useRouter();
  const params = useSearchParams();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const plans = usePlans();
  const raw = params.get("open");
  const open = TILE_KEYS.includes(raw as TileKey) ? (raw as TileKey) : null;
  const boxRef = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const [anim, setAnim] = useState<{ key: TileKey; from: string; full: boolean } | null>(null);
  const transformOf = (key: TileKey) => {
    const box = boxRef.current?.getBoundingClientRect();
    const tile = boxRef.current?.querySelector<HTMLElement>(`[data-tile="${key}"]`)?.getBoundingClientRect();
    if (!box || !tile || box.width === 0 || box.height === 0) return "none";
    return `translate(${tile.left - box.left}px, ${tile.top - box.top}px) scale(${tile.width / box.width}, ${tile.height / box.height})`;
  };
  useEffect(() => {
    if (open) {
      if (anim?.key === open && anim.full) return;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the tile's place is only known in the browser, when the URL opens it
      setAnim({ key: open, from: transformOf(open), full: false });
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnim((a) => (a ? { ...a, full: true } : a))));
      return () => cancelAnimationFrame(id);
    }
    if (!anim) return;
    setAnim((a) => (a ? { ...a, from: transformOf(a.key), full: false } : a));
    const id = setTimeout(() => setAnim(null), GROW_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the URL decides
  }, [open]);
  const openTile = (key: TileKey) => {
    pushed.current = true;
    const q = new URLSearchParams(params.toString());
    q.set("open", key);
    router.push(`?${q}`, { scroll: false });
  };
  const close = () => {
    if (pushed.current) {
      pushed.current = false;
      router.back();
      return;
    }
    const q = new URLSearchParams(params.toString());
    q.delete("open");
    router.replace(q.size ? `?${q}` : "/you", { scroll: false });
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close reads the current URL
  }, [open]);

  // You: the tasks with an action stand on top as "Needs you" (hidden when empty); Next up keeps the dates.
  const needsLines = needs ? allUp.filter((l) => l.action && l.type !== "date") : [];
  const upNext = needs ? allUp.filter((l) => !needsLines.includes(l)) : allUp;
  const strip = running[0] ?? next;
  const noHouses = !strip && hosting.length === 0 && going.length === 0;
  if (noHouses && plans.length === 0 && allUp.length === 0)
    return (
      <>
        <ManageInvites className="mb-8" />
        <ManageEmpty />
      </>
    );

  const hasMoney = money.toPay.total > 0 || (money.earned?.total ?? 0) > 0 || money.next !== null;
  const titleOf = (key: TileKey) => t(`${key}.title`);
  const countOf: Record<TileKey, number | undefined> = { next: upNext.length, going: going.length, hosting: hosting.length, plans: plans.length, money: undefined };
  const faded = anim !== null && (anim.full || !reduced);
  const others = cn("grid gap-6 transition-[opacity,scale] motion-reduce:transition-opacity", faded && anim?.full && "pointer-events-none scale-[.98] opacity-0");
  const othersStyle: CSSProperties = { transitionDuration: `${GROW_MS}ms`, transitionTimingFunction: GROW_EASE };
  const another = (
    <Link href={hostAnotherHref} className="-mx-2 flex items-center gap-3 rounded-[14px] px-2 py-1">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-(--fill) text-muted">
        <Plus className="size-5" strokeWidth={2} />
      </span>
      <span className="text-body font-medium text-ink">{t("hosting.another")}</span>
    </Link>
  );
  // The lower row: only what has something (a partly empty Manage hides its empty tiles instead of empty boxes).
  const lower: ReactNode[] = [];
  if (going.length > 0 || pastGoing.length > 0)
    lower.push(
      <ListTile key="going" tileKey="going" title={titleOf("going")} count={countOf.going} total={going.length} onOpen={openTile} forceOpen={pastGoing.length > 0} empty={t("going.empty")} render={(n) => going.slice(0, n).map((item) => <DashHouseRow key={item.key} item={item} now={now} request={requestOf(item.stay)} />)} />,
    );
  if (hosting.length > 0 || pastHosting.length > 0)
    lower.push(
      <ListTile key="hosting" tileKey="hosting" title={titleOf("hosting")} count={countOf.hosting} total={hosting.length} onOpen={openTile} forceOpen={pastHosting.length > 0} after={another} render={(n) => hosting.slice(0, n).map((item) => <DashHouseRow key={item.key} item={item} now={now} request={requestOf(item.stay)} />)} />,
    );
  if (plans.length > 0)
    lower.push(<ListTile key="plans" tileKey="plans" title={titleOf("plans")} count={countOf.plans} total={plans.length} onOpen={openTile} render={(n) => plans.slice(0, n).map((p) => <PlanLine key={p.key} plan={p} />)} />);
  if (hasMoney) lower.push(<MoneyTile key="money" money={money} title={titleOf("money")} onOpen={openTile} />);
  const LOWER_COLS = ["", "split:grid-cols-1", "split:grid-cols-2", "split:grid-cols-3", "split:grid-cols-4"];
  return (
    <div ref={boxRef} data-dashboard className="relative flex flex-col gap-6">
      {/* Asked along on a group request: Confirm · Decline only here (CLAUDE.md "Entscheidungen nur in Manage"). */}
      <ManageInvites />
      {needsLines.length > 0 && (
        <section aria-labelledby="needs-you-title" data-needs-you className={cn(others, "gap-3")} style={othersStyle}>
          <h2 id="needs-you-title" className="text-row text-ink">
            {tYou("needsYou")}
          </h2>
          <ul className={cn(TILE, "min-h-0 gap-0.5 py-3")}>
            {needsLines.map((l) => (
              <li key={l.key}>
                <ComingRow line={l} now={now} dense />
              </li>
            ))}
          </ul>
        </section>
      )}
      {(strip || upNext.length > 0) && (
        <div className={cn(others, strip && upNext.length > 0 && "split:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]", "items-start")} style={othersStyle}>
          {strip && <NowStrip stay={strip} isNow={running.length > 0} now={now} />}
          {upNext.length > 0 && (
            <ListTile tileKey="next" title={titleOf("next")} count={countOf.next} total={upNext.length} onOpen={openTile} render={(n) => upNext.slice(0, n).map((l) => <ComingRow key={l.key} line={l} now={now} dense />)} />
          )}
        </div>
      )}
      {needs && lower.length > 0 && <h2 className="text-row text-ink">{tYou("yourHouses")}</h2>}
      {lower.length > 0 && (
        <div className={cn(others, "md:grid-cols-2", LOWER_COLS[lower.length])} style={othersStyle}>
          {lower}
        </div>
      )}
      {anim && (
        <section
          aria-labelledby={`grown-${anim.key}`}
          data-tile-grown={anim.key}
          data-dash-tile
          className={cn(TILE, "absolute inset-0 z-10 min-h-[480px] origin-top-left shadow-(--shadow-md)")}
          style={{
            transform: reduced || anim.full ? "none" : anim.from,
            opacity: reduced && !anim.full ? 0 : 1,
            transition: reduced ? `opacity ${GROW_MS}ms ease` : `transform ${GROW_MS}ms ${GROW_EASE}`,
          }}
        >
          <div className="mb-4 flex shrink-0 items-center justify-between gap-4">
            <h2 id={`grown-${anim.key}`} className="flex items-center gap-2 text-h3 text-ink">
              {(() => {
                const Icon = TILE_ICON[anim.key];
                return <Icon aria-hidden className="size-5 text-muted" strokeWidth={1.75} />;
              })()}
              {titleOf(anim.key)}
            </h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-ink/8 hover:text-ink">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain transition-opacity duration-200" style={{ opacity: anim.full ? 1 : 0, transitionDelay: anim.full ? "150ms" : "0ms" }}>
            {anim.key === "next" && <ComingByMonth lines={upNext} now={now} />}
            {anim.key === "going" && <HouseHistory current={going} past={pastGoing} now={now} requestOf={requestOf} />}
            {anim.key === "hosting" && <HouseHistory current={hosting} past={pastHosting} now={now} requestOf={requestOf} after={another} />}
            {anim.key === "plans" && (
              <ul className="flex flex-col gap-1">
                {plans.map((p) => (
                  <li key={p.key}>
                    <PlanLine plan={p} />
                  </li>
                ))}
              </ul>
            )}
            {anim.key === "money" && <MoneyByRole money={money} />}
          </div>
        </section>
      )}
    </div>
  );
}

/** A plan: "Chiang Mai · Feb", its state ("3 of 5 found" in the text colour, "waiting" grey) – a click edits it (/go with its answers). */
function PlanLine({ plan }: { plan: PlanRow }) {
  return (
    <Link href={plan.href} className="-mx-2 flex h-12 items-center gap-3 rounded-[14px] px-2 transition-colors duration-150 hover:bg-(--fill)">
      <span className="min-w-0 flex-1 truncate text-body font-medium text-ink">
        {plan.place} · {plan.month}
      </span>
      <span className={cn("shrink-0 text-small", plan.found ? "font-semibold text-ink" : "text-muted")}>{plan.status}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
    </Link>
  );
}

/** A list tile: the neutral head (› only when it can grow), up to its rows, "+ n more", optional rows that always stay. */
function ListTile({ tileKey, title, count, total, onOpen, render, empty, after, forceOpen = false }: { tileKey: Exclude<TileKey, "money">; title: string; count?: number; total: number; onOpen: (key: TileKey) => void; render: (n: number) => ReactNode[]; empty?: ReactNode; /** A last row that always shows ("+ Open another House") */ after?: ReactNode; /** Openable even when everything fits (Going/Hosting with a past) */ forceOpen?: boolean }) {
  const t = useTranslations("houses.home.dash.tiles");
  const max = TILE_ROWS[tileKey];
  const shown = total <= max ? total : max;
  const more = total - shown;
  const openable = more > 0 || forceOpen;
  return (
    <section aria-labelledby={`tile-${tileKey}`} data-tile={tileKey} data-dash-tile className={TILE}>
      <TileHead tileKey={tileKey} title={title} count={count} onOpen={openable ? () => onOpen(tileKey) : undefined} />
      <div className="min-h-0 flex-1">
        {total === 0 && !after ? (
          <p className="text-body text-muted">{empty}</p>
        ) : (
          <ul className={cn("flex flex-col", tileKey === "going" || tileKey === "hosting" ? "gap-1" : "")}>
            {render(shown).map((node, i) => (
              <li key={i}>{node}</li>
            ))}
            {more > 0 && (
              <li className="flex h-10 items-center">
                <button type="button" onClick={() => onOpen(tileKey)} className="text-small font-semibold text-muted hover:text-ink">
                  {t("more", { count: more })}
                </button>
              </li>
            )}
            {after && <li>{after}</li>}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Going / Hosting grown: "Current · Past" as capsules, the Houses as white rounded rows (64px circles), 8px apart; Past = the archive. */
function HouseHistory({ current, past, now, requestOf, after }: { current: DashItem[]; past: DashItem[]; now: string; requestOf: (stay: Stay) => JoinRequest | undefined; after?: ReactNode }) {
  const t = useTranslations("houses.home.dash.tiles");
  const [view, setView] = useState<"current" | "past">("current");
  const items = view === "current" ? current : past;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        {(["current", "past"] as const).map((v) => (
          <PanelCapsule key={v} on={view === v} onClick={() => setView(v)}>
            {t(`history.${v}`)}
          </PanelCapsule>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="text-body text-muted">{t(`history.${view}Empty`)}</p>
      ) : (
        <ul data-grown-list className="grid gap-2 md:grid-cols-2">
          {items.map((item) => (
            <li key={item.key}>
              <DashHouseRow item={item} now={now} request={requestOf(item.stay)} large />
            </li>
          ))}
          {view === "current" && after && <li>{after}</li>}
        </ul>
      )}
    </div>
  );
}

/** Coming up grown: every date, grouped by month, as white rounded rows. */
function ComingByMonth({ lines, now }: { lines: UpLine[]; now: string }) {
  const locale = useFormatLocale();
  const groups = new Map<string, UpLine[]>();
  for (const l of lines) {
    const key = (l.date ?? "").slice(0, 7) || "—";
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  return (
    <div className="flex flex-col gap-6">
      {[...groups].map(([month, items]) => (
        <section key={month}>
          <h3 className="mb-2 text-nav font-semibold text-muted">
            {month === "—" ? "" : new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))}
          </h3>
          <ul data-grown-list className="flex flex-col gap-2">
            {items.map((l) => (
              <li key={l.key}>
                <ComingRow line={l} now={now} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * "Now" as a compact strip (CLAUDE.md "Manage überarbeitet"): a small rounded picture, "Now · {House}" or "Next · {House} · starts in X days",
 * a short line (dates · place), "Open chat". The whole strip opens the House; none now or next – no strip.
 */
function NowStrip({ stay, isNow, now }: { stay: Stay; isNow: boolean; now: string }) {
  const t = useTranslations("houses.home.dash.tiles.now");
  const td = useTranslations("houses.home.dash");
  const store = useStore();
  const f = useFormat();
  const today = now.slice(0, 10);
  const days = Math.max(0, Math.round((Date.parse(stay.startDate) - Date.parse(today)) / 86_400_000));
  const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
  const chat = getCrewThread(store, stay.id) ? `/messages/${crewThreadId(stay.id)}` : `/houses/${stay.id}?tab=chat`;
  const name = shortNameOf(stay);
  return (
    <section data-tile="now" data-now-state={isNow ? "now" : "next"} className="relative flex min-w-0 items-center gap-4 rounded-(--card-radius) bg-(--surface) p-4 shadow-(--shadow-card)">
      <Link href={`/houses/${stay.id}`} aria-label={stay.title} className="absolute inset-0 rounded-(--card-radius)" />
      <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-(--fill)">{cover && <Img src={cover} alt="" fill sizes="64px" className="object-cover" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-lg font-semibold text-ink">{isNow ? t("nowLine", { house: name }) : t("nextLine", { house: name, days })}</span>
        <span className="block truncate text-small text-muted">
          {f.stayDates(stay)} · {placeShortOf(stay)}
        </span>
      </span>
      <Link href={chat} className="press relative inline-flex h-9 shrink-0 items-center rounded-full border border-(--line) px-4 text-nav font-medium text-ink transition-colors duration-150 hover:border-ink/30">
        {td("hero.openChat")}
      </Link>
    </section>
  );
}

/**
 * Nothing at all (CLAUDE.md "Manage überarbeitet"): "Nothing planned yet.", two large cards that start the flows – Find my people (/go) and
 * Open a House – and under them "Going soon from your people" (1–3, with "Open a House together").
 */
function ManageEmpty() {
  const t = useTranslations("houses.home.dash.empty");
  const openEntry = useOpenHouseEntry();
  const going = useGoingSoon(3);
  const card = "press group flex min-h-[180px] flex-col justify-between gap-6 rounded-(--card-radius) bg-(--surface) p-6 shadow-(--shadow-card) transition-[scale] duration-150 hover:scale-[0.99]";
  return (
    <div data-manage-empty className="flex flex-col gap-6">
      <h1 className="text-h2 text-ink">{t("title")}</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <Link href="/go" className={card}>
          <PeopleAccent aria-hidden className="size-8 text-ink" />
          <span>
            <span className="block text-h3 text-ink">{t("find")}</span>
            <span className="mt-1 block text-body text-muted">{t("findText")}</span>
          </span>
        </Link>
        <Link href={openEntry.href} className={card}>
          <HousePlusAccent aria-hidden className="size-8 text-ink" />
          <span>
            <span className="block text-h3 text-ink">{openEntry.allowed ? t("open") : openEntry.label}</span>
            <span className="mt-1 block text-body text-muted">{t("openText")}</span>
          </span>
        </Link>
      </div>
      {going.length > 0 && (
        <section aria-labelledby="manage-going-soon">
          <h2 id="manage-going-soon" className="text-row text-ink">
            {t("goingSoon")}
          </h2>
          <ul className="mt-4 grid gap-(--card-gap) md:grid-cols-2 split:grid-cols-3">
            {going.map(({ user, plan }) => (
              <li key={`${user.id}-${plan.id}`}>
                <GoingSoonCard user={user} plan={plan} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** A House's line in Hosting or Going: where it leads, its state, its photo (CLAUDE.md "Klare Ziele für alle House-Karten"). */
function useDashHouse(item: DashItem, now: string, request?: JoinRequest) {
  const t = useTranslations("houses.home");
  const f = useFormat();
  const store = useStore();
  const statusText = useStatusText();
  const taskLabel = useTaskLabel();
  const taskOf = useCardTask();
  const { stay } = item;
  const draft = item.kind === "draft";
  const past = item.kind === "past";
  const hosting = stay.hostId === store.currentUserId;
  const task = draft || past || (request && didntWorkOut(request)) ? null : taskOf(stay, now);
  const going = request?.status === "accepted";
  const days = stay.startDate ? Math.round((Date.parse(stay.startDate) - Date.parse(now.slice(0, 10))) / 86_400_000) : null;
  const status = past
    ? f.stayDates(stay)
    : draft
      ? t("tiles.draft")
      : hosting
        ? [`${crewInOf(store, stay)}/${stay.spotsTotal}`, ...(task ? [taskLabel(task, now)] : [])].join(" · ")
        : task
          ? taskLabel(task, now)
          : going && days !== null && days > 0
            ? t("tileInDays", { days })
            : statusText(stay, now, request);
  // A past House its archive; a draft into the flow; hosting the House's area (Manage); going the area; asked, invited, waitlisted the page.
  const href = past ? `/house/${stay.slug}?archive=1` : draft ? (item.key.startsWith("local-draft:") ? `/create?draft=${item.key.slice("local-draft:".length)}` : `/manage/${stay.id}/edit`) : hosting ? hostManageHref(stay, task ? focusOfTask(task.kind) : undefined) : going ? areaHref(stay, task ? undefined : "chat", task ? focusOfTask(task.kind) : undefined) : `/house/${stay.slug}`;
  return { href, status, task, title: stay.title || t("tiles.untitled"), cover: housePhotos(stay, findUser(store, stay.hostId))[0] };
}

/** A House in Hosting or Going: a round picture (48px, grown 64px), the title, its state ("5/5 · Review 4 requests", "Draft", "in 70 days"). */
function DashHouseRow({ item, now, request, large = false }: { item: DashItem; now: string; request?: JoinRequest; large?: boolean }) {
  const t = useTranslations("houses.home.dash.tiles.hosting");
  const house = useDashHouse(item, now, request);
  // A draft from Open a House (CLAUDE.md "Manage überarbeitet"): "Draft: {name} · Continue →" – back into the flow where it stopped.
  if (item.kind === "draft")
    return (
      <Link href={house.href} className="-mx-2 flex h-12 items-center gap-2 rounded-[14px] px-2 transition-colors duration-150 hover:bg-(--fill)">
        <span className="min-w-0 flex-1 truncate text-body text-ink">{t("draft", { name: house.title })}</span>
        <span className="shrink-0 text-small font-semibold text-muted">{t("continue")}</span>
      </Link>
    );
  return (
    <Link href={house.href} className="-mx-2 flex items-center gap-3 rounded-[14px] px-2 py-1">
      <span className={cn("relative shrink-0 overflow-hidden rounded-full bg-(--fill)", large ? "size-16" : "size-12")}>{house.cover && <Img src={house.cover} alt="" fill sizes={large ? "64px" : "48px"} className="object-cover" />}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-medium text-ink", large ? "text-body-lg" : "truncate text-body")}>{house.title}</span>
        <span className={cn("block text-small", !large && "truncate", house.task ? "text-ink" : "text-muted")}>{house.status}</span>
      </span>
    </Link>
  );
}

/** Money in EUR (CLAUDE.md "Manage – Money nach Rolle"): To pay (sum, "2 Houses"), Earned (sum, "from 3 Houses"), Next payout (amount · date,
 *  the House) – no long lists of names. */
function MoneyTile({ money, title, onOpen }: { money: DashMoney; title: string; onOpen: (key: TileKey) => void }) {
  const t = useTranslations("houses.home.dash.tiles.money");
  const f = useFormat();
  const eur = (n: number) => f.price(Math.round(n), "EUR");
  const figures: { key: string; label: string; value: string; from: string }[] = [
    { key: "pay", label: t("toPay"), value: eur(money.toPay.total), from: money.toPay.houses > 0 ? t("houses", { count: money.toPay.houses }) : "" },
    ...(money.earned ? [{ key: "earned", label: t("earned"), value: eur(money.earned.total), from: money.earned.houses > 0 ? t("fromHouses", { count: money.earned.houses }) : "" }] : []),
    { key: "next", label: t("nextPayout"), value: money.next ? `${eur(money.next.amount)} · ${f.day(money.next.date)}` : "–", from: money.next?.house ?? "" },
  ];
  const openable = money.pay.length > 0 || money.earn.length > 0;
  return (
    <section aria-labelledby="tile-money" data-tile="money" data-dash-tile className={TILE}>
      <TileHead tileKey="money" title={title} onOpen={openable ? () => onOpen("money") : undefined} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
        {figures.map((x) => (
          <div key={x.key} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body text-muted">{x.label}</span>
              <span className="text-body-lg font-semibold tabular-nums text-ink">{x.value}</span>
            </div>
            {x.from && <p className="text-right text-small text-muted">{x.from}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Money grown: "Current · Past", then "You pay" (Houses as a guest: amount, open/paid, deadline) and "You earn" (Houses as host: next payout,
 *  paid out); EUR, the House's own currency small under it; at the foot "Payment methods & payouts". */
function MoneyByRole({ money }: { money: DashMoney }) {
  const t = useTranslations("houses.home.dash.tiles");
  const tm = useTranslations("houses.home.dash.tiles.money");
  const f = useFormat();
  const [view, setView] = useState<"current" | "past">("current");
  const eur = (n: number) => f.price(Math.round(n), "EUR");
  const own = (n: number, c: Currency) => (c !== "EUR" && Math.round(n) > 0 ? <span className="block text-small text-muted">{f.price(Math.round(n), c)}</span> : null);
  const pay = money.pay.filter((r) => (view === "past") === r.past);
  const earn = money.earn.filter((r) => (view === "past") === r.past);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        {(["current", "past"] as const).map((v) => (
          <PanelCapsule key={v} on={view === v} onClick={() => setView(v)}>
            {t(`history.${v}`)}
          </PanelCapsule>
        ))}
      </div>
      <section>
        <h3 className="mb-2 text-body-lg font-semibold text-ink">{tm("youPay")}</h3>
        {pay.length === 0 ? (
          <p className="text-body text-muted">{tm("nothingToPay")}</p>
        ) : (
          <ul data-grown-list className="flex flex-col gap-2">
            {pay.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{r.name}</span>
                  <span className="block text-small text-muted">{Math.round(r.open) > 0 ? (r.due ? tm("openBy", { date: f.day(r.due) }) : tm("openNow")) : tm("paidState")}</span>
                </span>
                <span className="text-right tabular-nums">
                  <span className={cn("block font-semibold", "text-ink")}>{eur(Math.round(r.open) > 0 ? r.open : r.paid)}</span>
                  {Math.round(r.open) === 0 && own(r.paidOrig, r.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {money.earn.length > 0 && (
        <section>
          <h3 className="mb-2 text-body-lg font-semibold text-ink">{tm("youEarn")}</h3>
          {earn.length === 0 ? (
            <p className="text-body text-muted">{tm("nothingEarned")}</p>
          ) : (
            <ul data-grown-list className="flex flex-col gap-2">
              {earn.map((r) => (
                <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-6 px-4 py-3">
                  <span className="min-w-0 font-medium text-ink">{r.name}</span>
                  <span className="text-right tabular-nums">
                    <span className="block text-small text-muted">{tm("nextPayout")}</span>
                    <span className="block font-semibold text-ink">{r.next ? `${eur(r.next.amount)} · ${f.day(r.next.date)}` : "–"}</span>
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="block text-small text-muted">{tm("paidOut")}</span>
                    <span className="block font-semibold text-ink">{Math.round(r.paidOut) > 0 ? eur(r.paidOut) : "–"}</span>
                    {own(r.paidOutOrig, r.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <Link href="/money#accounts" className="inline-flex items-center gap-1 self-start text-body font-semibold text-ink hover:underline">
        {tm("methods")}
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </div>
  );
}
