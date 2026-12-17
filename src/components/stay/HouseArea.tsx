"use client";

import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { CrewRooms, managesHouse, ManageTab } from "./AreaPanels";
import { HouseOverview } from "./HouseOverview";

// /h/[id] for members (a guest with a request, a yes or a paid share) and the host – the House area (CLAUDE.md "House-Bereich"): the stage on
// top in the HeroBand pattern (photo, title, dates · place, the crew's faces, where the House stands: "Starts in 12 days" / "Day 4 of 14" /
// "Ended"), under it the tabs as capsules – Chat · Crew · Plan · Moments · Me, the host also Manage – their state in the URL (?tab=plan).
// Visitors keep the public House page (views/StayDetail.tsx). Everything from the store (mock); nothing here is a second copy of Messages.
import { HostHelpChecklist } from "./HostHelpChecklist";
import { HostChecklist } from "@/components/onboarding/HostOnboarding";
import { ProgramEditor, ProgramFeedbackSummary } from "./ProgramParts";
import { Check, ChevronLeft, Plus, Share } from "lucide-react";
import { useHouseShareSheet } from "@/components/share/HouseShare";
import { InviteSheet } from "@/components/InviteSheet";
import { useCanInvite } from "@/lib/invites";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HelpSheet, helpAvailable } from "@/components/help/HelpSheet";
import { PaymentsSection } from "@/components/payments/PaymentsCard";
import { HostKit } from "@/components/share/HostKit";
import { Button } from "@/components/ui/ActionButton";
import { Avatar } from "@/components/ui/Avatar";
import { openGetHelp } from "@/lib/support/feedback";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import type { ArcPhase } from "@/config/arc";
import { iconButtonStyles } from "@/components/ui/IconButton";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { HOUSE_VIBE_SCALES, hasVibe } from "@/config/houseVibe";
import { hostOverlapOf } from "@/lib/overlap";
import { crewThreadId, findUser, getCrew, getCrewThread, paymentStatus, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, openSpots } from "@/lib/utils";
import { yourPeople } from "@/lib/yourPeople";
import { afterAt, intentionOf, useArc, useArcNow } from "@/lib/arc";
import { CrewMenu } from "./CrewMenu";
import { HostInvitesSection } from "./HouseInvites";
import { CrewRows, WaitlistRows } from "./HouseManageParts";
import { ArcMute, ArcStepPanel, useArcEmails } from "./ArcParts";
import { HostTasks, IntentionView, sayHiDraft } from "./ArcBefore";
import { Sheet } from "@/components/ui/Sheet";
import { HalftimeAverage } from "./ArcMiddle";
import { HostAfterSummary, useChosenReveal } from "./ArcGoodbye";
import { LockSheet } from "./LockSheet";
import { PaySheet } from "./PaySheet";

/** The House area (CLAUDE.md "House-Bereich als Übersicht"): ONE overview page from cards – and Manage (host and co-host) as its own page. */
type View = "overview" | "manage";

/** `ended` (removed, the 48 hours ran out, moderation): kept for the callers; the overview shows the House as it is. */
export function HouseArea({ stay, role }: { stay: Stay; role: "member" | "host"; ended?: "removed" | "paymentLapsed" | "moderation" }) {
  const t = useTranslations("house.area");
  const store = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const crew = getCrew(store, stay);
  const isHost = role === "host";
  const request = store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === store.currentUserId);
  const thread = getCrewThread(store, stay.id);
  const inChat = Boolean(thread) && (isHost || request?.status === "accepted");
  // Today – or the Dev menu's simulated House day (lib/arc.ts useArcNow, never in production).
  const nowMs = useArcNow(stay);
  const today = new Date(nowMs).toISOString().slice(0, 10);
  useArcEmails(stay);
  // A day after the day after: mutual "with you again" become Your people.
  useChosenReveal(stay);
  // A Simpulo card opened this tab (?arc=step): the step on top of it.
  const arcStep = params.get("arc");

  // The tab: ?tab= (the browser's back walks through them); without one, where you'd look first.
  const focus = params.get("focus");
  const manages = managesHouse(stay, store.currentUserId);
  // No tabs any more (CLAUDE.md "House-Bereich als Übersicht"): the overview, or Manage for host and co-host (?tab=manage, a request or the
  // booking); old ?tab=chat links go to Messages.
  const askedRaw = params.get("tab");
  const tab: View = manages && (askedRaw === "manage" || focus === "requests" || (isHost && focus === "booking")) ? "manage" : "overview";
  // ?focus=pay opens the pay sheet once.
  const [paying, setPaying] = useState(false);
  const focusedPay = useRef(false);
  useEffect(() => {
    if (focus === "pay" && !focusedPay.current) {
      focusedPay.current = true;
      setPaying(true);
    }
  }, [focus]);

  const share = useHouseShareSheet(stay);
  // ?focus=invite (a member: "Invite a friend", Needs you "Fill spots"): the invite sheet once – the host's goes to Manage.
  const canBring = useCanInvite(stay.id);
  const [inviting, setInviting] = useState(false);
  const focusedInvite = useRef(false);
  useEffect(() => {
    if (focus === "invite" && !isHost && canBring && !focusedInvite.current) {
      focusedInvite.current = true;
      setInviting(true);
    }
  }, [focus, isHost, canBring]);
  const tShare = useTranslations("growth.share");
  // Plan: the Arc phase shown – the current one by default (a tap on another phase shows its blocks).
  const arcNow = useArc(stay);
  const planPhase: ArcPhase = arcNow?.phase ?? "before";
  // "···" › Need help with this House?: the case form in its window (3 days before to a day after), Get help otherwise.
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpNow] = useState(() => Date.now());
  const openHelp = () => (helpAvailable(stay, helpNow) ? setHelpOpen(true) : openGetHelp({ houseId: stay.id }));
  const tMenu = useTranslations("houses.crewMenu");
  const tArea = useTranslations("houseArea");
  const [kitOpen, setKitOpen] = useState(false);

  // The House chat lives in Messages only (CLAUDE.md "House-Bereich als Übersicht"): old ?tab=chat links go there.
  const chatHref = thread ? `/messages/${crewThreadId(stay.id)}` : "/messages";
  useEffect(() => {
    if (askedRaw === "chat") router.replace(chatHref);
  }, [askedRaw, chatHref, router]);
  const isManage = tab === "manage" && manages;

  return (
    // .house-area: the shared UI rule (CLAUDE.md "House-Bereich – gemeinsame UI-Regel"): capsules, white surfaces, filled fields.
    <div className="house-area">
      {share.sheet}
      {!isHost && canBring && <InviteSheet stay={stay} open={inviting} onClose={() => setInviting(false)} />}
      {/* A Simpulo card opened the House (?arc=step): the step on top of the overview. */}
      {arcStep && !isManage && (
        <div className="page-grid pt-6">
          <div className="max-w-[760px]">
            <ArcStepPanel key={arcStep} stay={stay} stepId={arcStep} />
          </div>
        </div>
      )}
      {isManage ? (
        // Manage (host and co-host): its own page with what Manage held – requests, price, rooms, rules, dates, tasks, payments, crew …
        <div className="page-grid flex flex-col gap-10 pb-16 pt-6">
          <header className="flex flex-col gap-2">
            <Link href={`/houses/${stay.id}`} className="inline-flex w-fit items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
              <ChevronLeft aria-hidden className="size-4" />
              {stay.title}
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-h1 text-ink">{tArea("view.manageTitle")}</h1>
              <div className="flex items-center gap-2">
                <button type="button" onClick={isHost ? () => setKitOpen(true) : share.open} aria-label={tShare("button")} className={iconButtonStyles("sm")}>
                  <Share aria-hidden />
                </button>
                <Link href={isHost ? `/house/${stay.slug}?preview=guest` : `/house/${stay.slug}`} className="panel-cap">
                  {t("viewPage")}
                </Link>
                {isHost && <CrewMenu stay={stay} afterLeaveHref="/you" minimal top={<ArcMute compact />} extraItems={[{ label: tMenu("edit"), href: `/manage/${stay.id}/edit` }, { label: t("me.helpLine"), onSelect: openHelp }]} buttonClassName={iconButtonStyles("sm")} />}
                {helpAvailable(stay, helpNow) && <HelpSheet stay={stay} open={helpOpen} onClose={() => setHelpOpen(false)} />}
              </div>
            </div>
          </header>
          {isHost && (
            <Sheet open={kitOpen} onClose={() => setKitOpen(false)} title={tShare("button")}>
              <HostKit stays={[stay]} />
            </Sheet>
          )}
          <ManageTab
            stay={stay}
            extra={
              isHost && (
                <>
                  <HostTodoParts stay={stay} />
                  <HostPaymentsPart stay={stay} />
                  <HostCrewParts stay={stay} />
                  <HostPlanParts stay={stay} phase={planPhase} />
                  <HostMomentsParts stay={stay} />
                </>
              )
            }
          />
        </div>
      ) : (
        <HouseOverview
          stay={stay}
          crew={crew}
          today={today}
          now={new Date(nowMs).toISOString()}
          crewList={
            <div className="flex flex-col gap-10">
              <CrewTab stay={stay} crew={crew} inChat={inChat} />
              <CrewRooms stay={stay} />
            </div>
          }
        />
      )}
      <PaySheet stay={stay} open={paying} onClose={() => setPaying(false)} />
    </div>
  );
}

/**
 * "Your House page · N % complete": the parts that were taken out of Open a House – About the space, description, photos of the place,
 * languages, who, crew age, house rules – each a row with its state and a link into editing (the layout of Manage follows separately).
 */
function HousePageParts({ stay }: { stay: Stay }) {
  const t = useTranslations("house.area.pageParts");
  const parts: Array<{ key: "space" | "description" | "placePhoto" | "languages" | "who" | "age" | "rules"; done: boolean; detail: "space" | "extras" }> = [
    { key: "space", done: Object.keys(stay.space ?? {}).length > 0, detail: "space" },
    { key: "description", done: Boolean(stay.whyText?.trim() || stay.description?.trim()), detail: "extras" },
    { key: "placePhoto", done: Boolean(stay.accommodationPhoto), detail: "extras" },
    { key: "languages", done: (stay.languages ?? []).length > 0, detail: "extras" },
    { key: "who", done: stay.who === "women", detail: "extras" },
    { key: "age", done: Boolean(stay.ageRange), detail: "extras" },
    { key: "rules", done: (stay.houseRules ?? []).length > 0, detail: "extras" },
  ];
  const percent = Math.round((parts.filter((p) => p.done).length / parts.length) * 100);
  return (
    <Part id="manage-page" title={t("title", { percent })}>
      <ul className="divide-y divide-ink/6">
        {parts.map((part) => (
          <li key={part.key}>
            <Link href={`/manage/${stay.id}/edit?detail=${part.detail}`} className="flex min-h-11 items-center gap-3 py-2 text-body text-ink hover:underline">
              <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", part.done ? "bg-ink text-inverse" : "border-2 border-ink/20")}>
                {part.done && <Check className="size-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">{t(`parts.${part.key}`)}</span>
              <span className="text-small text-muted">{part.done ? t("edit") : t("add")} →</span>
            </Link>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** A part of a tab: a heading (text-subhead, as on the House page) and its content. */
function Part({ title, id, children, aside }: { title: string; id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-[calc(var(--header-total)+88px)]">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-subhead text-ink">{title}</h2>
        {aside}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

// ── Crew ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Everyone in: photo, first name, vibe, where they stand (paid / waiting for payment / in), how you know them; the host first, in blue. */
export function CrewTab({ stay, crew, inChat }: { stay: Stay; crew: User[]; inChat: boolean }) {
  const t = useTranslations("house.area.crew");
  const tBefore = useTranslations("house.before");
  const tVibe = useTranslations("profile.vibe");
  const store = useStore();
  const router = useRouter();
  const me = store.currentUserId;
  const myName = findUser(store, me ?? "")?.name.split(" ")[0] ?? "";
  const mine = useMemo(() => new Set(me ? yourPeople(store, me).map((p) => p.user.id) : []), [store, me]);
  const lived = (id: string) => Boolean(me) && store.livedWith.some((l) => (l.userId === me && l.otherUserId === id) || (l.userId === id && l.otherUserId === me));
  const ordered = [...crew.filter((u) => u.id === stay.hostId), ...crew.filter((u) => u.id !== stay.hostId)];
  const locked = stay.accommodationStatus === "locked";
  // Only the host in: the host's row and one row per open spot (a filled grey circle with "+"); the host gets "Invite friends" under it.
  if (ordered.length <= 1) return <CrewOpen stay={stay} host={ordered[0]} />;
  return (
    <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))]">
      {ordered.map((member) => {
        const isHost = member.id === stay.hostId;
        const vibe = hasVibe(member.houseVibe) ? member.houseVibe : undefined;
        const paid = paymentStatus(store, stay.id, member.id) === "paid";
        const status = isHost ? null : paid ? t("paid") : locked && stay.paymentDueAt ? t("waitingPayment") : t("in");
        const known = member.id === me ? null : mine.has(member.id) ? t("yourPeople") : lived(member.id) ? t("livedWith") : null;
        return (
          <li key={member.id} className={cn("flex items-start gap-3 rounded-[20px] p-4", isHost ? "card-host text-on-image" : "card-soft")}>
            <Avatar user={member} size="lg" linked />
            <div className="min-w-0 flex-1">
              <p className="flex min-w-0 items-center gap-1 text-body font-semibold">
                <ProfileTrigger userId={member.id} className="truncate hover:underline">
                  {member.id === me ? `${member.name.split(" ")[0]} (${t("you")})` : member.name.split(" ")[0]}
                </ProfileTrigger>
                {member.verified && <VerifiedBadge />}
              </p>
              <p className={cn("mt-0.5 text-small", isHost ? "text-on-image/80" : "text-muted")}>{vibe ? HOUSE_VIBE_SCALES.flatMap(({ key }) => (vibe[key] ? [tVibe(`${key}.${vibe[key]}`)] : [])).join(" · ") : t("noVibe")}</p>
              <div className="mt-3">
                <IntentionView intention={intentionOf(store, member, stay)} onImage={isHost} />
              </div>
              {member.id !== me && inChat && (
                <Button
                  size="sm"
                  variant={isHost ? "cream" : "secondary"}
                  className="mt-3"
                  onClick={() => {
                    sayHiDraft(crewThreadId(stay.id), tBefore("crew.hiDraft", { name: myName }));
                    router.push(`/messages/${crewThreadId(stay.id)}`);
                  }}
                >
                  {tBefore("crew.sayHi")}
                </Button>
              )}
              <p className="mt-2 flex flex-wrap gap-1.5">
                {isHost && <span className="rounded-full bg-on-image/20 px-2.5 py-0.5 text-small font-semibold">{t("host")}</span>}
                {status && <span className={cn("rounded-full px-2.5 py-0.5 text-small", paid ? "bg-success/15 text-ink" : "bg-ink/6 text-ink")}>{status}</span>}
                {known && <span className={cn("rounded-full px-2.5 py-0.5 text-small", isHost ? "bg-on-image/20" : "bg-ink/6 text-ink")}>{known}</span>}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** The Crew tab while only the host is in: the host (photo, name, country, "Host"), "Open spot" per free place, the host's "Invite friends". */
function CrewOpen({ stay, host }: { stay: Stay; host?: User }) {
  const t = useTranslations("house.area.crew");
  const tInvite = useTranslations("invite");
  const store = useStore();
  const [inviting, setInviting] = useState(false);
  const isHost = store.currentUserId === stay.hostId;
  const free = openSpots(stay);
  return (
    <div className="flex max-w-[640px] flex-col gap-6">
      <ul className="flex flex-col gap-1">
        {host && (
          <li className="flex items-center gap-3 py-2">
            <Avatar user={host} size="md" linked />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-semibold text-ink">{host.name.split(" ")[0]}</p>
              <p className="truncate text-small text-muted">{host.country}</p>
            </div>
            <span className="text-small text-muted">{t("host")}</span>
          </li>
        )}
        {Array.from({ length: free }, (_, i) => (
          <li key={i} className="flex items-center gap-3 py-2">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--chip-bg) text-muted">
              <Plus className="size-4" strokeWidth={2} />
            </span>
            <p className="text-body text-muted">{t("openSpot")}</p>
          </li>
        ))}
      </ul>
      {isHost && free > 0 && (
        <div>
          <PanelCapsule onClick={() => setInviting(true)}>{tInvite("inviteFriends")}</PanelCapsule>
          <InviteSheet stay={stay} open={inviting} onClose={() => setInviting(false)} />
        </div>
      )}
    </div>
  );
}

// ── Plan ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The House's arc (Bogen) – Block 2: before (intention), arriving (question cards), in the middle (halftime), the closing round, after. Not
 * built yet and not visible: each slot renders nothing, so the Plan tab already has its places (config/depth.ts ARC_MODULES says which).
 */
export const ARC_SLOTS = ["before", "arrive", "middle", "closing", "after"] as const;
export type ArcSlotKey = (typeof ARC_SLOTS)[number];
// ── Moments ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Me ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Host parts (what Manage was, CLAUDE.md "House-Bereich mit Übersicht") ───────────────────────────────────────────────────────

/** To do: onboarding's checklist, Simpulo's tips, the host's tasks and the House page's optional parts. */
function HostTodoParts({ stay }: { stay: Stay }) {
  const tTasks = useTranslations("house.before.tasks");
  const tOverlap = useTranslations("overlap");
  const store = useStore();
  return (
    <div className="flex max-w-[860px] flex-col gap-12">
      {hostOverlapOf(store, stay) && <p className="text-small text-muted">{tOverlap("hostTwo")}</p>}
      {/* Host onboarding's checklist (welcome · place · payouts · first House) until it's done. */}
      <HostChecklist />
      {/* Simpulo's tips from Admin › Houses › Host helfen – ticked off here. */}
      <HostHelpChecklist stay={stay} />
      <Part id="manage-tasks" title={tTasks("title")}>
        <HostTasks stay={stay} />
      </Part>
      {/* What moved out of Open a House: the House page's optional parts, for now as a list. */}
      <HousePageParts stay={stay} />
    </div>
  );
}

/** Crew (host): the crew with its "…" and the waitlist, the invites and spots for friends (the requests are in Manage). */
function HostCrewParts({ stay }: { stay: Stay }) {
  const t = useTranslations("houses.view");
  const open = stay.status === "published" || stay.status === "booked";
  return (
    <div className="flex max-w-[860px] flex-col gap-12">
      <Part id="manage-crew" title={t("crewList")}>
        <CrewRows stay={stay} manage />
        <WaitlistRows stay={stay} />
      </Part>
      {open && (
        <Part id="manage-share" title={t("invites")}>
          <HostInvitesSection stay={stay} />
        </Part>
      )}
    </div>
  );
}

/** Plan (host, a Pro House): the programme editor and the crew's progress (halftime, anonymous) – with the phase they belong to. */
function HostPlanParts({ stay, phase }: { stay: Stay; phase: ArcPhase }) {
  const tProgram = useTranslations("program");
  if (!stay.hostFeePerPerson) return null;
  return (
    <>
      {phase === "before" && (
        <Part id="manage-program" title={tProgram("title")}>
          <ProgramEditor stay={stay} />
        </Part>
      )}
      {phase === "together" && (
        <Part id="manage-halftime" title={tProgram("crewProgress")}>
          <HalftimeAverage stay={stay} />
        </Part>
      )}
    </>
  );
}

/** Moments (host, after the House): the crew's ratings (averages, no names) and their sentences; a Pro host's programme feedback. */
function HostMomentsParts({ stay }: { stay: Stay }) {
  const tGoodbye = useTranslations("house.goodbye");
  const tProgram = useTranslations("program");
  const afterOpen = useArcNow(stay) >= afterAt(stay);
  if (!afterOpen) return null;
  return (
    <>
      <Part id="manage-after" title={tGoodbye("hostTitle")}>
        <HostAfterSummary stay={stay} />
      </Part>
      {stay.hostFeePerPerson ? (
        <Part id="manage-program-feedback" title={tProgram("feedbackTitle")}>
          <ProgramFeedbackSummary stay={stay} />
        </Part>
      ) : null}
    </>
  );
}

// ── Overview ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Manage (host): the crew's payments (and choosing the place once the crew is complete). */
function HostPaymentsPart({ stay }: { stay: Stay }) {
  const t = useTranslations("houses.view");
  const [locking, setLocking] = useState(false);
  const open = stay.status === "published" || stay.status === "booked";
  const full = stay.spotsFilled >= stay.spotsTotal;
  return (
    <Part id="manage-payments" title={t("payments")}>
      <PaymentsSection stay={stay} onLock={open && full ? () => setLocking(true) : undefined} />
      {locking && <LockSheet stay={stay} onClose={() => setLocking(false)} />}
    </Part>
  );
}
