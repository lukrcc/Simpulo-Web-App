"use client";


import { rentStatus } from "@/lib/payments/money";
import { useHouseMoneyCtx } from "@/lib/payments/money/useHouseMoney";
import { tierOf } from "@/lib/payments/money/client";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { clockNow } from "@/lib/clock";
import { profileHref } from "@/lib/privacy";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { useReloadOnReturn } from "@/lib/useReloadOnReturn";
import { BackLink } from "@/components/ui/BackButton";
import { Camera, ChevronLeft, ChevronRight, MessageCircle, Compass, Heart, HousePlus, MapPinPlus, Repeat, ShieldCheck, Sparkles, UserPlus, UserRound, Wallet } from "lucide-react";
import { NextStepCard } from "@/components/yourhouses/NextStepCard";
import { track } from "@/lib/analytics";
import { activeInForOf } from "@/lib/inFor";
import { lifestyleOf } from "@/lib/houseModel";
import { Shelf } from "@/components/ui/Shelf";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { checkoutHref, checkoutQuote, startCheckDate } from "@/lib/checkout";
import { Fragment, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { clearDraft, readDraft, toInput } from "@/components/create/model";
import { CardStatusAction, CardStatusChip, HouseCard, PHOTO_BADGE } from "@/components/HouseCard";
import { Container } from "@/components/layout/Container";
import { upNextOf } from "@/config/upnext";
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
import { CardTab, cornerBelow, cornerRight } from "@/components/ui/CardTab";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { placeImageOf } from "@/config/place-images";
import { getPlaceImage } from "@/lib/data/placeImage";
import { ACTION_OF, ComingUp, UpCircle, type UpLine } from "@/components/yourhouses/ComingUp";
import { getUpcoming } from "@/lib/upcoming";
import { Sheet } from "@/components/ui/Sheet";
import { DarkBand } from "@/components/ui/DarkBand";
import { canPay, usePlatformPhase } from "@/config/platform";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { CardRow, RowHead } from "@/components/ui/CardRow";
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
import { Avatar } from "@/components/ui/Avatar";
import { useCardTask, useNeedsYou } from "@/lib/needsYou";
import { useGridColumns } from "@/lib/useGridColumns";
import { didntWorkOut } from "@/lib/requests";
import { crewInOf, crewThreadId, findUser, getCrew, getCrewThread, getCurrentUser, getMyPayment, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { JoinRequest, Stay } from "@/lib/types";
import { cn, housePhotos, openSpots } from "@/lib/utils";
import { waitlistPosition } from "@/lib/waitlist";

/**
 * /your-houses – everything you're part of, as calm as Explore. On top "Up next": the House that starts next (hosted or joined) as one
 * Panel row as high as a HouseCard, with its one action. Under it "All · Hosting · Joined · Past" (?tab=, text tabs with an underline) and ONE grid of HouseCards
 * (footer="status": crew + "N of M", one pill – the action or the status; All leaves out Up next and what didn't work out) – what asks something of you first, then by start date (Past: the
 * newest first). Drafts are cards too ("Draft" + Continue, "…" › Delete draft); the dashed "Open a House" card only under Hosting. The
 * money ("€7,510 received · View payouts →") beside the segment, for hosts. A new account: one calm empty state.
 */
export function YourHouses({ group }: { /** "See all": only this row, as a grid */ group?: YourRowKey } = {}) {
  // The installed app coming back to the front: read again (no pull-to-refresh there).
  useReloadOnReturn();
  const t = useTranslations("houses");
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginDescription")}>
      {/* useSearchParams (the Joining · Hosting tab) suspends while prerendering – its own boundary. */}
      <Suspense fallback={null}>
        <YourHousesContent group={group} />
      </Suspense>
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

function YourHousesContent({ group }: { group?: YourRowKey }) {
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

  // The Open a House flow's own draft (this browser), shown with the draft Houses.
  const [localDraft, setLocalDraft] = useState<ReturnType<typeof readDraft>>(() => (typeof window === "undefined" ? null : readDraft()));
  const ownLocalDraft = localDraft && (!localDraft.ownerId || localDraft.ownerId === me) ? localDraft : null;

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
  const localStay: Stay | null = ownLocalDraft
    ? {
        ...toInput(ownLocalDraft.form, { me: meUser, today, preferredCurrency: "EUR" }),
        title: ownLocalDraft.form.title || t("localDraft"),
        location: locationOf(ownLocalDraft.form.city.trim(), ownLocalDraft.form.region.trim()),
        id: "local-draft",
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
      }
    : null;

  const items: Item[] = [
    ...(localStay
      ? [{ key: "local-draft", stay: localStay, waits: false, kind: "draft" as const, node: <DraftCard stay={localStay} href="/create" onDelete={() => { clearDraft(); setLocalDraft(null); }} /> }]
      : []),
    ...drafts.map((stay) => ({ key: stay.id, stay, waits: false, kind: "draft" as const, node: <DraftCard stay={stay} href={`/manage/${stay.id}/edit`} onDelete={() => store.deleteDraft(stay.id)} /> })),
    ...hosting.map((stay) => ({ key: stay.id, stay, waits: waits(stay), kind: "hosting" as const, node: <YourHouseCard stay={stay} now={now} /> })),
    ...joined.map(({ request, stay }) => ({ key: stay.id, stay, waits: waits(stay), kind: "joined" as const, node: <YourHouseCard stay={stay} now={now} request={request} /> })),
  ];
  // Up next: exactly one House (config/upnext.ts) – on right now, else the next to start; no carousel.
  // The hero (CLAUDE.md "Your houses: Overview"): a House on right now or starting within HERO_SOON_DAYS – else the Simpulo card.
  const upNextAny = upNextOf([...hosting, ...joined.filter((j) => j.request.status === "accepted").map((j) => j.stay)], today);
  const upNext = upNextAny && (upNextAny.startDate <= today || (Date.parse(upNextAny.startDate) - Date.parse(today)) / 86_400_000 <= HERO_SOON_DAYS) ? upNextAny : undefined;
  // Each House's news of the last days (config/activity.ts): for its card's line, dot and ring – and the order.
  const notifications = repo.list({ limit: Number.MAX_SAFE_INTEGER }).items;
  const activity = new Map(items.map((item) => [item.stay.id, activitySummary(notifications.filter((n) => n.stayId === item.stay.id), now)]));
  const unread = (item: Item) => Boolean(activity.get(item.stay.id)?.unread);
  // Lived in: the past Houses you were part of, the newest first. What didn't work out appears nowhere.
  const livedIn = past.toSorted((a, b) => b.startDate.localeCompare(a.startDate));

  const nextTrip = useNextTripPicks();
  // How many cards a row shows at once: the grid's real column count (4 at 1440px) – "See all" only with more.
  const [columnProbe, setColumnProbe] = useState<HTMLDivElement | null>(null);
  const cols = useGridColumns(columnProbe) || 4;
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
  // A refund on the way: my refunded payments for a House that isn't over yet (mock – the provider will say when it arrives).
  const refundOnTheWay = store.payments
    .filter((p) => p.userId === me && p.status === "refunded")
    .reduce((sum, p) => {
      const stay = store.stays.find((st) => st.id === p.stayId);
      return stay && stay.endDate >= today ? sum + convertApprox(p.refundedAmount ?? p.total, stay.currency, viewer) : sum;
    }, 0);
  // A deposit held until move-in: paid, the rest still to come, the House not started yet.
  const depositHeld = store.payments
    .filter((p) => p.userId === me && p.checkout && p.checkout.restStatus !== "paid")
    .reduce((sum, p) => {
      const stay = store.stays.find((st) => st.id === p.stayId);
      return stay && stay.startDate > today ? sum + convertApprox(p.checkout!.deposit, stay.currency, viewer) : sum;
    }, 0);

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
  // Every row ends with its next step (CLAUDE.md "Your houses – Nächster Schritt"), alone in an empty row – it replaces "+ Open another House".
  // Explore with a filter → the event next_step_click (the row); Open a House → ?entry= (open_house_entry).
  const savedStays = (store.users.find((u) => u.id === me)?.savedStayIds ?? []).flatMap((id) => store.stays.filter((st) => st.id === id));
  const goingStays = groups.find((g) => g.key === "going")!.items.map((item) => item.stay);
  const mostOf = <T extends string>(list: T[]) => [...list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, number>())].sort((a, b) => b[1] - a[1])[0]?.[0];
  const next = me ? activeInForOf(store.inFor, me, today)[0] : undefined;
  const myLifestyle = mostOf([...goingStays, ...livedIn, ...hosting].map((st) => lifestyleOf(st)));
  const exploreHref = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
    return `/houses${q.size ? `?${q}` : ""}`;
  };
  const tNext = (row: string, key: "title" | "line", empty: boolean) => tDash(`nextStep.${row}.${empty ? `${key}Empty` : key}` as "nextStep.going.title");
  const nextCard = (row: "going" | "hosting" | "places" | "livedIn" | "saved", empty: boolean): { key: string; node: ReactNode } => {
    const tracked = (href: string) => ({ href, onClick: () => track("next_step_click", { row }) });
    const target =
      row === "going"
        ? { ...tracked(exploreHref({ place: next?.placeId, month: next?.monthFrom, life: myLifestyle })), icon: Compass }
        : row === "hosting"
          ? { href: lastHosted ? withEntry(`${againHref(lastHosted.id)}&${WITH_PARAM}=`, "hostAnother") : withEntry("/create", "firstHouse"), icon: HousePlus }
          : row === "places"
            ? { href: "/list-your-place", icon: MapPinPlus }
            : row === "livedIn"
              ? livedIn[0]
                ? { href: withEntry(againHref(livedIn[0].id), "doItAgain"), icon: Repeat }
                : { ...tracked("/houses"), icon: Repeat }
              : { ...tracked(exploreHref({ vibe: mostOf(savedStays.map((st) => st.vibe)), life: mostOf(savedStays.map((st) => lifestyleOf(st))) })), icon: Heart };
    return { key: `next-${row}`, node: <NextStepCard row={row} title={tNext(row, "title", empty)} line={tNext(row, "line", empty)} {...target} /> };
  };
  const withNext = (row: "going" | "hosting" | "places" | "livedIn" | "saved", cards: { key: string; node: ReactNode }[]) => [...cards, nextCard(row, cards.length === 0)];
  // The rows only with content (CLAUDE.md "Your houses als Verwaltungsseite"); each ends with its next step. Nothing at all yet: one row
  // "Get started" with three next steps – Find a House · Open a House · Add a place.
  const withContent = (row: "going" | "hosting" | "places" | "livedIn" | "saved", cards: { key: string; node: ReactNode }[]) => (cards.length > 0 ? [{ key: row, cards: withNext(row, cards) }] : []);
  const sections: { key: "going" | "hosting" | "places" | "livedIn" | "saved" | "getStarted"; cards: { key: string; node: ReactNode }[] }[] = [
    // The hero card's House ("Happening now" / "In {n} days") isn't shown in Going a second time.
    ...withContent("hosting", groupCards("hosting")),
    ...withContent("going", [...groupCards("going"), ...groupCards("waiting")].filter((c) => c.key !== upNext?.id)),
    // Your places live in the Owner view now (CLAUDE.md "Besitzer-Ansicht"); Hosted Houses stay in Hosting.
    ...withContent("livedIn", rows.find((row) => row.key === "livedIn")!.cards),
    ...withContent("saved", savedCards),
  ];
  if (sections.length === 0)
    sections.push({
      key: "getStarted",
      cards: [
        { key: "find", node: <NextStepCard row="getStarted" href="/houses" icon={Compass} title={tDash("getStarted.find.title")} line={tDash("getStarted.find.line")} onClick={() => track("next_step_click", { row: "getStarted" })} /> },
        { key: "open", node: <NextStepCard row="getStarted" href={withEntry("/create", "firstHouse")} icon={HousePlus} title={tDash("getStarted.open.title")} line={tDash("getStarted.open.line")} /> },
        { key: "place", node: <NextStepCard row="getStarted" href={"/list-your-place"} icon={MapPinPlus} title={tDash("getStarted.place.title")} line={tDash("getStarted.place.line")} /> },
      ],
    });

  // "See all": one row as a grid, under the way back.
  if (group) {
    const row = rows.find((r) => r.key === group)!;
    return (
      <Container className="explore-width explore-root pb-16 pt-8 md:pt-10">
        <BackLink href="/manage" className="inline-flex items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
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

  return (
    <>
      {/* One page grid (CLAUDE.md "Seitenraster"): everything flush with --page-gutter, blocks --section-gap apart, cards --card-gap. */}
      {/* The column probe outside the stack – as a child it would take a --section-gap of its own. */}
      <div className="page-grid h-0 overflow-hidden">{probe}</div>
      <div data-your-houses data-yh-rows className="page-grid flex flex-col gap-(--section-gap) pt-(--section-gap)">
        {/* Rules (CLAUDE.md "Your houses neu geordnet"): Eine Reihe hat eine Höhe. Kein leerer Kasten. Max. 6 Kästen über dem ersten Scroll.
            The top row at the standard card height (--card-h-standard, a House card of Explore): Up next (column 1) · To do (2–4). */}
        {/* "Coming up" over the whole row (hero card and list), at the page edge – the same heading and 16px below it as "Going". */}
        {/* The cockpit in a dark band (CLAUDE.md "Your houses Overview: dunkler Streifen"): the same band as "For your next trip" – full width, the
            same room inside, the heading light; on the page grid, so its columns line up with the rows below. The cards stay white
            (.page-tokens: the page's own colours on the dark ground). It starts right under the header. */}
        {/* CLAUDE.md "Coming up breit, Money als eine Zeile": the band flat graphite (the profile capsule's tone), "Overview", the hero
            (column 1) and Coming up over columns 2–4 – --page-gutter between them, like the window edge → hero; its last line the money line. */}
        {/* "Open a House" at the top (CLAUDE.md "Header-Kapseln nur auf Houses/Places"): the header has no capsule here – a card in the
            NextStepCard's look (off-white, the orange icon circle) starts the flow. */}
        <OpenHouseTopCard />
        <DarkBand inner="page-grid" className="ground-dark mb-0" padding="pt-10 pb-10 md:pt-14 md:pb-14">
        <section aria-labelledby="overview-title" data-overview-band className="@container">
          {/* No visible heading (CLAUDE.md "Overview kompakter") – only for screen readers. */}
          <h2 id="overview-title" className="sr-only">
            {tDash("overview")}
          </h2>
          <div
            data-top-row
            className="grid gap-(--card-gap) split:grid-cols-[calc((100cqw-3*var(--card-gap))/4)_minmax(0,1fr)] split:gap-x-(--page-gutter)"
            style={{ ["--card-h-standard" as string]: "calc((100cqw - 3 * var(--card-gap)) / 4 * 1.25)" }}
          >
            <div data-up-next className="min-w-0 split:h-(--card-h-standard)">
              <HeroCard stay={upNext} now={now} placeId={next?.placeId} fresh={livedIn.length === 0 && !hasHosted && joined.length === 0} />
            </div>
            {/* At least the hero's height; Coming up opened grows it (the band grows with it, the hero stays on top). */}
            <div className="min-w-0 split:min-h-(--card-h-standard)">
              <ComingUp
                lines={coming}
                now={now}
                bare
                footer={
                  <MoneyLine
                    host={hasHosted && payOk}
                    refund={refundOnTheWay}
                    held={depositHeld}
                    earned={convertApprox(hostStats.type === "pro" ? hostStats.earningsThisYear : earnings.thisYear, "EUR", viewer)}
                  />
                }
              />
            </div>
          </div>
        </section>
        </DarkBand>
        {/* No second row of cards (CLAUDE.md "Your houses als Verwaltungsseite"): the host's money and level are one line over Hosting. */}
        {sections.map((section) => (
          <SectionRow
            key={section.key}
            id={section.key}
            title={tDash(`rows.${section.key}`)}
            cards={section.cards}
          />
        ))}
        <SavedPeople />
      </div>
      <PayoutSetupSheet open={payoutSheet} onClose={() => setPayoutSheet(false)} />
      <PickOneSheet pairs={picking} onClose={() => setPicking(null)} />
      <RoundTaskSheet task={roundTask} onClose={() => setRoundTask(null)} />
      {nextTripCards.length > 0 && <NextTripBand cards={nextTripCards} cols={cols} title={tDash("rows.nextTrip")} />}
    </>
  );
}

/**
 * A section of Your houses (CLAUDE.md "Your houses – Reihen vereinheitlicht"): its heading, then the one carousel of the app (ui/Shelf – the
 * same as "For your next trip"): the first card on the page grid's edge, the row running on to the window's right edge (and back to its left
 * when scrolled), no fade, the arrows over the cards only on hover and only where it can go, snap points on the cards; it only scrolls sideways
 * (the cards' notch has room above). No card motion here.
 */
function SectionRow({ id, title, cards, aside }: { id: string; title: string; cards: { key: string; node: ReactNode }[]; /** Right of the heading (Hosting: "Host level ●●●○○ →") */ aside?: ReactNode }) {
  // Opened with #row-{id} (the profile's Houses → Lived in): the rows render after the data – go there once they're here.
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === `#row-${id}`) sectionRef.current?.scrollIntoView({ block: "start" });
  }, [id]);
  return (
    <section ref={sectionRef} aria-labelledby={`row-${id}-title`} id={`row-${id}`} className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={`row-${id}-title`} className="text-row text-ink">
          {title}
        </h2>
        {aside}
      </div>
      <Shelf variant="flat" hoverArrows top="mt-4">
        {cards.map((c) => (
          <div key={c.key} className="yh-slide shrink-0">
            {c.node}
          </div>
        ))}
      </Shelf>
    </section>
  );
}


/**
 * The hero card (CLAUDE.md "Your houses als Verwaltungsseite"), always a House card's size, by the situation:
 *   · in a House: "Happening now", "Day {x} of {y}", tonight's next item ("Tonight: {item} {time}"), "Open chat";
 *   · a House ahead: "In {n} days", "Check-in {date}" (+ the host's check-in time), within 14 days "Rent: {x} of {y} paid", "Open chat";
 *   · nothing: a Simpulo card – the wordmark in the notch, a place photo (the curated place images, else a House's cover there), "Your first
 *     House is out there", "Find a House" (→ Explore) and "Open a House".
 */
function HeroCard({ stay, now, placeId, fresh }: { stay?: Stay; now: string; placeId?: string; /** Nothing ever: "Your first House …" */ fresh: boolean }) {
  const td = useTranslations("houses.home.dash");
  const f = useFormat();
  const store = useStore();
  const openEntry = useOpenHouseEntry();
  const today = now.slice(0, 10);
  const shade = "absolute inset-0 bg-[linear-gradient(to_bottom,transparent_35%,rgba(12,10,9,0.78)_100%)]";
  if (!stay) {
    const photo = [placeId, "canggu", "bali", "lisbon"].flatMap((id) => (id ? [placeImageOf(id) ?? getPlaceImage(id, store.stays)] : [])).find(Boolean) ?? null;
    return (
      <NotchedCard
        className="aspect-4/5 w-full split:aspect-auto split:h-full"
        clipClassName="rounded-(--card-radius) bg-stage"
        tab={
          <div data-card-tab aria-hidden style={{ "--tab-bg": "var(--bg)" } as React.CSSProperties} className={cn("card-tab pointer-events-none absolute left-0 top-0 z-10 flex h-10 items-center rounded-br-[20px] bg-(--tab-bg) py-1.5 pl-4 pr-3.5", cornerRight, cornerBelow)}>
            {/* The wordmark (brand – the one place its words stay in code). */}
            <span className="text-nav font-bold tracking-tight text-ink">
              simpulo<span className="text-(--brand-action)">.</span>
            </span>
          </div>
        }
      >
        <div data-hero="empty" className="relative flex h-full flex-col justify-end">
          {photo && <Img src={photo} alt="" fill sizes="(min-width: 1100px) 25vw, 100vw" className="object-cover" />}
          <span aria-hidden className={shade} />
          <div className="relative flex flex-col gap-3 p-5">
            <p className="text-h3 text-on-image">{fresh ? td("hero.firstTitle") : td("hero.nextTitle")}</p>
            {/* Dark glass capsules with light text – no white buttons (CLAUDE.md "Hero ohne Knopf"); "Find a House" with a small orange dot. */}
            <div className="flex flex-wrap gap-2">
              <Link href="/houses" className="press inline-flex h-9 items-center gap-2 rounded-full bg-shade/45 px-4 text-body font-semibold text-on-image backdrop-blur-md transition-colors duration-150 hover:bg-shade/60">
                <span aria-hidden className="size-1.5 rounded-full bg-(--brand-action)" />
                {td("hero.find")}
              </Link>
              <Link href={openEntry.href} className="press inline-flex h-9 items-center rounded-full bg-shade/45 px-4 text-body font-semibold text-on-image backdrop-blur-md transition-colors duration-150 hover:bg-shade/60">
                {openEntry.allowed ? td("hero.open") : openEntry.label}
              </Link>
            </div>
          </div>
        </div>
      </NotchedCard>
    );
  }
  const days = Math.round((Date.parse(stay.startDate) - Date.parse(today)) / 86_400_000);
  const running = stay.startDate <= today;
  const endsIn = Math.round((Date.parse(stay.endDate) - Date.parse(today)) / 86_400_000);
  const chat = getCrewThread(store, stay.id) ? `/messages/${crewThreadId(stay.id)}` : `/houses/${stay.id}?tab=chat`;
  const host = findUser(store, stay.hostId);
  const photo = housePhotos(stay, host)[0];
  // Only the label, the name, "dates · place" and "Open chat" (CLAUDE.md "Your houses: eine Liste").
  const lines = [`${f.stayDates(stay)} · ${placeShortOf(stay)}`];
  return (
    <NotchedCard
      className="aspect-4/5 w-full transition-transform duration-150 hover:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100 split:aspect-auto split:h-full"
      clipClassName="rounded-(--card-radius) bg-stage"
      tabKey={stay.id}
      tab={host ? <CardTab host={host} bg="var(--bg)" /> : null}
    >
      <Link href={`/houses/${stay.id}`} data-hero={running ? "now" : "soon"} className="relative flex h-full flex-col justify-end">
        {photo && <Img src={photo} alt="" fill sizes="(min-width: 1100px) 25vw, 100vw" className="object-cover" />}
        <span aria-hidden className={shade} />
        <span className={cn(PHOTO_BADGE, "absolute right-4 top-4")}>
          {/* Concrete (CLAUDE.md "Your houses Overview – Feinschliff"): Check-in today · In n days · Ends in n days · Move out today. */}
          {days === 0 ? td("hero.checkInToday") : !running ? td("hero.inDays", { days }) : endsIn <= 0 ? td("hero.moveOutToday") : td("hero.endsIn", { days: endsIn })}
        </span>
        <span className="relative flex flex-col gap-1 p-5 pr-16">
          <span className="line-clamp-2 text-card-title text-on-image">{stay.title}</span>
          {lines.filter(Boolean).map((line) => (
            <span key={line} className="truncate text-small text-on-image/85">
              {line}
            </span>
          ))}
        </span>
      </Link>
      {/* No button (CLAUDE.md "Hero ohne Knopf"): the whole card opens the House's overview; only the chat as a dark glass circle – a
          shortcut to the House chat in Messages. */}
      <Link href={chat} aria-label={td("hero.openChat")} className="press absolute bottom-5 right-5 z-10 grid size-10 place-items-center rounded-full bg-shade/45 text-on-image backdrop-blur-md transition-colors duration-150 hover:bg-shade/60">
        <MessageCircle aria-hidden className="size-[18px]" />
      </Link>
    </NotchedCard>
  );
}

/**
 * "For your next trip": the last section, a dark band like Explore's (ui/DarkBand – hard edges, 64px inside, title and "See all" cream), 64px of
 * the light page above it; no count beside the title.
 */
function NextTripBand({ cards, cols, title }: { cards: { key: string; node: ReactNode }[]; cols: number; title: string }) {
  return (
    // The page's end: the band reaches under the tab bar to the window's foot; its cards end --tabbar-safe above it (as far from the tab bar
    // as the tab bar from the edge).
    <DarkBand className="mb-[calc(-1*var(--tabbar-safe))] mt-(--section-gap)" padding="pt-10 md:pt-16 pb-(--tabbar-safe)" pageEnd>
      <CardRow id="nextTrip" title={title} cards={cards} cols={cols} showCount={false} seeAll="/manage/all/nextTrip" />
    </DarkBand>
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

/** What a task asks, as the tile's label: "Review 4 requests", "Pay · 48h", "Answer invite" (houses.home.task.*.action). */
function useTaskLabel() {
  const t = useTranslations("houses.home.task");
  return (task: NonNullable<ReturnType<ReturnType<typeof useCardTask>>>, now: string) => {
    const hours = task.date ? Math.max(1, Math.ceil((Date.parse(task.date) - Date.parse(now)) / 3_600_000)) : 0;
    return t(`${task.kind}.action`, { count: task.count ?? 0, hours });
  };
}

/**
 * The card pill's text when nothing is asked of you – short, so it never needs an ellipsis: "Cancelled", "Didn't work out", "Waiting for host",
 * "Waitlist #2", "Happening now", "Booked", "You're in", "2 spots left", "Crew complete".
 */
function useStatusText() {
  const t = useTranslations("houses.home");
  const store = useStore();
  return (stay: Stay, now: string, request?: JoinRequest): string => {
    const today = now.slice(0, 10);
    if (stay.status === "closed") return t("guest.cancelled");
    if (request && didntWorkOut(request)) return t("guest.didntWorkOut");
    if (request?.status === "pending" || request?.status === "waitlist_requested") return t("guest.waitingForHost");
    if (request?.status === "waitlisted") return t("guest.waitlisted", { position: waitlistPosition(store, stay.id, request.userId) ?? 1 });
    // A spot reserved in the beta (no payment until launch).
    if (request?.reserved && request.status === "accepted") return t("guest.reserved");
    if (stay.startDate <= today) return t("liveNow");
    if (stay.bookingConfirmedAt) return t("guest.booked");
    // A guest who's in (accepted, paid or not): "You're in". The host: the spots still open, else the crew is complete.
    if (request) return t("guest.youreIn");
    const spots = openSpots(stay);
    if (spots > 0 && stay.acceptingRequests) return t("liveSpotsLeft", { count: spots });
    return t("host.complete");
  };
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


/** The hero shows a House starting within this many days; later ones wait in Going. */
const HERO_SOON_DAYS = 14;
const dayOf = (date: string) => date.slice(0, 10);

/**
 * The Overview list (CLAUDE.md "Logik der Overview-Liste", lib/upcoming.ts): the pure getUpcoming computes the items from the House state;
 * here only the words and the targets are added. The date column shows the deadline (an overdue one as today); "Anytime" only for optional.
 */
function useComingUp(todo: TodoEntry[], houses: Stay[], now: string, store: ReturnType<typeof useStore>): UpLine[] {
  const td = useTranslations("houses.home.dash.coming");
  const tC = useTranslations("houses.home.dash");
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
  return items.map((item): UpLine => {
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
  });
}

/**
 * Money as one Coming-up row (CLAUDE.md "Money als Zeile"), 24px above it: "Money" in the date column, the green square, the text a step larger
 * and bolder than the other rows, "›"; the glass capsule on hover; → /money. At most two parts, by priority: an open payment "€x due {date}" ·
 * a refund "€x refund on the way" · a deposit held "€x deposit held until move-in" · hosts only "€x earned · next payout {date}". None of it:
 * "All paid ✓". Never "€0".
 */
function MoneyLine({ host, refund, held, earned }: { host: boolean; refund: number; held: number; earned: number }) {
  const td = useTranslations("houses.home.dash.money");
  const f = useFormat();
  const viewer = usePreferredCurrency();
  const euro = (n: number) => f.price(Math.round(n), viewer);
  const some = (n: number) => Math.round(n) > 0;
  // Only an overview (CLAUDE.md "Your houses Overview – Feinschliff"): what's due stays a Pay line in the list – "€174 held · €918 earned",
  // the parts without a value left out.
  const parts = [
    ...(some(held) ? [td("held", { amount: euro(held) })] : []),
    ...(host && some(earned) ? [td("lineEarned", { amount: euro(earned) })] : []),
    ...(some(refund) ? [td("refundShort", { amount: euro(refund) })] : []),
  ];
  // Only when something is due, held or earned (CLAUDE.md "Logik der Overview-Liste").
  if (parts.length === 0) return null;
  return (
    <div className="-mx-3 px-3">
      <Link href="/money" data-money-line className="-mx-3 flex h-12 w-[calc(100%+24px)] items-center gap-3 rounded-full px-3 transition-colors duration-150 hover:bg-(--header-pill) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)">
        <span className="w-[110px] shrink-0 text-body text-muted">{td("title")}</span>
        <UpCircle icon={Wallet} tone="money" />
        <span className="min-w-0 flex-1 truncate text-body text-ink">{parts.join(" · ")}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
      </Link>
    </div>
  );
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


/** "Saved people" (Save on a profile – private): avatars 56px with the first name, each to their profile. Only when there's someone. */
function SavedPeople() {
  const tRows = useTranslations("houses.rows");
  const store = useStore();
  const me = getCurrentUser(store);
  const saved = (settingsOf(me).savedPeopleIds ?? []).flatMap((id) => findUser(store, id) ?? []);
  if (saved.length === 0) return null;
  return (
    <section aria-labelledby="row-savedPeople">
      <RowHead id="row-savedPeople" title={tRows("savedPeople")} count={saved.length} />
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-5">
        {saved.map((user) => (
          <li key={user.id}>
            <Link href={profileHref(user.id)} className="flex w-20 flex-col items-center text-center">
              <Avatar user={user} size="lg" />
              <span className="mt-2 max-w-full truncate text-body font-semibold text-ink">{user.name.split(" ")[0]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Manage's top card: off-white like the NextStepCards, an orange icon circle, "Open a House" and one line – the whole card starts the flow
 *  (before the launch without an accepted application "Apply to host"). */
function OpenHouseTopCard() {
  const t = useTranslations("houses.home.dash.openCard");
  const entry = useOpenHouseEntry();
  return (
    <Link
      href={entry.href}
      data-preview-action
      className="group flex items-center gap-4 rounded-(--card-radius) bg-(--next-step-bg) p-4 pr-6 shadow-[inset_0_0_0_1px_var(--next-step-edge)] transition-[scale] duration-150 hover:scale-[0.99] motion-reduce:hover:scale-100 md:p-5"
    >
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--next-step-circle) text-(--brand-action) transition-colors group-hover:bg-(--next-step-circle-hover)">
        <HousePlus className="size-6" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-h3 text-ink">{entry.allowed ? t("title") : entry.label}</span>
        <span className="mt-0.5 block text-body text-muted">{t("line")}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </Link>
  );
}
