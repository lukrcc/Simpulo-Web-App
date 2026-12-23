"use client";

// The host's building blocks for one House – the requests (with the waitlist), the crew with its "…", the waitlist in order, a look into the
// crew chat. Used by the House area (stay/HouseArea.tsx: Chat, Manage) and Your houses ("Review" sheet). The old detail view is gone.

import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { hidesPhotoUntilAccepted } from "@/lib/privacy";
import { knownThrough } from "@/lib/yourPeople";
import { useIntoName } from "@/components/profile/IntoSkills";
import { isInto } from "@/lib/crewProfile";
import { sharedPeople } from "@/lib/profile";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Textarea } from "@/components/ui/Input";
import { REQUEST_POLICY } from "@/config/policies";
import { hoursLeft } from "@/lib/requests";
import { useNow } from "@/lib/useNow";
import { Button } from "@/components/ui/ActionButton";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { useFormat } from "@/i18n/format";
import { crewThreadId, findUser, getCrew, getCrewThread, getInvited, joinedAt, paymentStatus, useStore } from "@/lib/store";
import type { JoinRequest, Stay, User } from "@/lib/types";
import { cn, openSpots } from "@/lib/utils";
import { confirmedCount, groupSpots, isGroup, membersOf } from "@/lib/groupRequest";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { ListRow } from "./DetailSection";
import { hasOffer, waitlistOf, waitlistRequestsOf } from "@/lib/waitlist";

/** The crew's chat: its last messages (the same thread as Messages) and "Open in Messages". */
export function ChatBody({ stay, empty }: { stay: Stay; /** No thread yet: what to say instead */ empty: string }) {
  const t = useTranslations("house.area.chat");
  const f = useFormat();
  const store = useStore();
  const thread = getCrewThread(store, stay.id);
  if (!thread) return <p className="text-body text-muted">{empty}</p>;
  const last = thread.messages.filter((m) => m.senderId !== "system" && m.text.trim() !== "").slice(-8);
  return (
    <div className="flex flex-col gap-6">
      {last.length === 0 ? (
        <p className="text-body text-muted">{t("quiet")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {last.map((message) => {
            const sender = findUser(store, message.senderId);
            return (
              <li key={message.id} className="flex items-start gap-3">
                {sender && <Avatar user={sender} size="sm" />}
                <p className="min-w-0 flex-1 text-body text-ink">
                  <span className="font-semibold">{sender?.name.split(" ")[0]}</span> <span className="text-small text-muted">{f.time(message.createdAt)}</span>
                  <span className="block">{message.text}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <div>
        <Button size="md" href={`/messages/${crewThreadId(stay.id)}`}>
          {t("open")}
        </Button>
      </div>
    </div>
  );
}

/** A House's open requests: verified guests first (they put their ID behind it), then whichever expires first (the oldest); the waitlist's apart. */
export function openRequestsOf(store: ReturnType<typeof useStore>, stay: Stay) {
  const verified = (userId: string) => Boolean(findUser(store, userId)?.verified);
  const requests = store.joinRequests
    .filter((r) => r.stayId === stay.id && r.status === "pending")
    .toSorted((a, b) => Number(verified(b.userId)) - Number(verified(a.userId)) || a.createdAt.localeCompare(b.createdAt));
  return { requests, waitlistRequests: waitlistRequestsOf(store, stay.id) };
}

/** One House's open requests, exactly as on its Requests tab – for the sheet behind "Review" on Your houses. */
export function HouseRequests({ stay }: { stay: Stay }) {
  const store = useStore();
  const { requests, waitlistRequests } = openRequestsOf(store, stay);
  return <RequestsTab stay={stay} requests={requests} waitlistRequests={waitlistRequests} />;
}

/** The open requests, the newest first; under "Waitlist", separately, who asked to wait for a spot (oldest first – that's their order). */
export function RequestsTab({ stay, requests, waitlistRequests }: { stay: Stay; requests: JoinRequest[]; waitlistRequests: JoinRequest[] }) {
  const t = useTranslations("houses.requests");
  const store = useStore();
  if (requests.length === 0 && waitlistRequests.length === 0) return <p className="text-body text-muted">{t("none")}</p>;
  const rows = (list: JoinRequest[]) => (
    <ul className="flex flex-col gap-3">
      {list.map((request) => {
        const applicant = findUser(store, request.userId);
        return applicant ? <RequestRow key={request.id} request={request} applicant={applicant} stay={stay} /> : null;
      })}
    </ul>
  );
  return (
    <div className="flex flex-col gap-8">
      {requests.length > 0 && (
        <section>
          {waitlistRequests.length > 0 && <p className="mb-2 text-nav font-semibold text-muted">{t("joinRequests")}</p>}
          {rows(requests)}
        </section>
      )}
      {waitlistRequests.length > 0 && (
        <section>
          <p className="mb-2 text-nav font-semibold text-muted">{t("waitlist")}</p>
          {rows(waitlistRequests)}
        </section>
      )}
    </div>
  );
}

/** The waitlist in its order (#1 first); a running offer says until when; the host takes someone off from the row's "…". */
export function WaitlistRows({ stay }: { stay: Stay }) {
  const t = useTranslations("houses.crew");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  const [now] = useState(() => new Date().toISOString());
  const list = waitlistOf(store, stay.id);
  if (list.length === 0) return null;
  return (
    <section className="mt-8">
      <p className="mb-2 px-3 text-nav font-semibold text-muted">{t("waitlist")}</p>
      <ol>
        {list.map((request, i) => {
          const person = findUser(store, request.userId);
          if (!person) return null;
          const offered = hasOffer(request, now) && request.offerExpiresAt;
          return (
            <li key={request.id}>
              <ListRow
                lead={
                  <span className="flex items-center gap-3">
                    <span className="w-5 text-right text-body font-semibold tabular-nums text-muted">{i + 1}</span>
                    <Avatar user={person} size="md" linked />
                  </span>
                }
                title={
                  <ProfileTrigger userId={person.id} className="truncate hover:underline">
                    {person.name}
                  </ProfileTrigger>
                }
                subtitle={offered ? t("waitlistOffered", { time: `${f.day(offered)} ${f.time(offered)}` }) : `${person.country} · ${t("waitlistAsked", { date: f.day(request.createdAt) })}`}
                action={
                  <MoreMenu
                    label={t("waitlistRemoveLabel", { name: person.name })}
                    items={[
                      {
                        label: t("waitlistRemove"),
                        danger: true,
                        onSelect: () => {
                          store.removeFromWaitlist(request.id);
                          showToast(t("waitlistRemovedToast", { name: person.name.split(" ")[0] }));
                        },
                      },
                    ]}
                  />
                }
              />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Everyone in (avatar, name, country · joined, Paid / Pending); the host removes someone from the row's "…". */
export function CrewRows({ stay, manage = false }: { stay: Stay; manage?: boolean }) {
  const t = useTranslations("houses.crew");
  const tDetail = useTranslations("houses.detail");
  const tRounds = useTranslations("house.rounds");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  const [removing, setRemoving] = useState<User | null>(null);
  /** Why (optional) – the guest sees it in their notification and Me tab */
  const [removeReason, setRemoveReason] = useState("");
  const router = useRouter();
  const crew = getCrew(store, stay);
  const invited = getInvited(store, stay.id);
  const locked = stay.accommodationStatus === "locked" && stay.pricePerPerson !== undefined;

  return (
    <>
      <ul>
        {crew.map((member) => {
          const isHost = member.id === stay.hostId;
          const joined = joinedAt(store, stay, member.id);
          return (
            <li key={member.id}>
              <ListRow
                lead={<Avatar user={member} size="md" linked />}
                title={
                  <span className="flex min-w-0 items-center gap-1">
                    <ProfileTrigger userId={member.id} className="truncate hover:underline">
                      {member.id === store.currentUserId ? t("you", { name: member.name }) : member.name}
                    </ProfileTrigger>
                    {member.verified && <VerifiedBadge />}
                  </span>
                }
                subtitle={`${member.country}${joined ? ` · ${t(isHost ? "opened" : "joined", { date: f.day(joined) })}` : ""}`}
                aside={
                  <>
                    {locked && stay.status !== "completed" && (stay.paymentDueAt || paymentStatus(store, stay.id, member.id) === "paid") && <StatusBadge status={paymentStatus(store, stay.id, member.id)} />}
                    {isHost && <Badge>{t("host")}</Badge>}
                    {/* The co-host (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): on site, welcomes new people – the payments stay with the host. */}
                    {stay.coHostId === member.id && <span data-tooltip-info={tRounds("coHostNote")}><Badge>{tRounds("coHost")}</Badge></span>}
                  </>
                }
                action={
                  manage &&
                  !isHost && (
                    <MoreMenu
                      label={t("removeLabel", { name: member.name })}
                      items={[
                        stay.coHostId === member.id
                          ? { label: tRounds("removeCoHost"), onSelect: () => store.setCoHost(stay.id, null) }
                          : { label: tRounds("makeCoHost"), onSelect: () => { store.setCoHost(stay.id, member.id); showToast(tRounds("coHostNote")); } },
                        { label: tDetail("sections.remove"), danger: true, onSelect: () => setRemoving(member) },
                      ]}
                    />
                  )
                }
              />
            </li>
          );
        })}
        {/* Invited from a past crew: not in yet, but their spot is held until they answer. */}
        {invited.map((person) => (
          <li key={person.id}>
            <ListRow
              lead={<Avatar user={person} size="md" linked className="opacity-60" />}
              title={
                <ProfileTrigger userId={person.id} className="text-muted hover:underline">
                  {person.name}
                </ProfileTrigger>
              }
              subtitle={t("invitedNote")}
              aside={<StatusBadge status="invited" />}
              // The host may write to someone they invited (DIRECT_MESSAGE_POLICY).
              action={manage && <MoreMenu label={t("messageLabel", { name: person.name })} items={[{ label: t("message"), onSelect: () => router.push(`/messages?id=${store.openDirectThread(stay.id, person.id)}`) }]} />}
            />
          </li>
        ))}
      </ul>
      <ConfirmSheet
        open={removing !== null}
        title={t("removeTitle", { name: removing?.name.split(" ")[0] ?? "" })}
        description={t("removeDescription")}
        confirmLabel={t("removeConfirm")}
        onClose={() => {
          setRemoving(null);
          setRemoveReason("");
        }}
        onConfirm={() => {
          if (removing) {
            store.removeMember(stay.id, removing.id, removeReason);
            showToast(t("removedToast", { name: removing.name.split(" ")[0] }));
          }
          setRemoving(null);
          setRemoveReason("");
        }}
      >
        <label className="flex flex-col gap-2">
          <span className="text-small text-muted">{t("removeReason", { name: removing?.name.split(" ")[0] ?? "" })}</span>
          <Textarea rows={3} maxLength={300} value={removeReason} onChange={(e) => setRemoveReason(e.target.value)} placeholder={t("removeReasonPlaceholder")} />
        </label>
      </ConfirmSheet>
    </>
  );
}

/**
 * A request as one compact card (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"): the photo 48px, name ✓, age · country, at most three
 * interests, one line "You both know …" / "comes with …", when it runs out; "Accept" (primary) and "Decline" side by side, the same height.
 * A click on the photo or the name opens the profile pop-up. Nothing is cut: names and chips wrap. A full House keeps both buttons – Accept
 * waits greyed with one line why. A waitlist request's primary is "Let them move up" (onto the list, they move up by themselves).
 */
export function RequestRow({ request, applicant, stay }: { request: JoinRequest; applicant: User; stay: Stay }) {
  const t = useTranslations("houses.requests");
  const f = useFormat();
  const store = useStore();
  const intoName = useIntoName();
  const { acceptRequest, declineRequest, undoDecline } = store;
  const showToast = useToast();
  const firstName = applicant.name.split(" ")[0];
  const waitlist = request.status === "waitlist_requested";
  const now = useNow();
  // A group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): one card – Accept takes the whole group.
  const group = isGroup(request) ? membersOf(request) : null;
  const groupSize = group ? groupSpots(request, now ?? 0) : 1;
  const isFull = !waitlist && openSpots(stay) < Math.max(1, groupSize);
  const left = !waitlist && now !== null ? hoursLeft(request, now) : null;
  // "Hide my photo until I'm accepted" (lib/privacy.ts): no photo on the request until the host said yes. Last names never.
  const photoHidden = request.status !== "accepted" && hidesPhotoUntilAccepted(applicant);
  const into = (applicant.into ?? []).filter(isInto).slice(0, 3);
  // One line of context: whom you both know – or who comes along.
  const both = sharedPeople(store, stay.hostId, applicant.id);
  const known = knownThrough(store, stay.hostId, applicant.id);
  const others = group ? group.slice(1).map((m) => (m.userId ? (store.users.find((u) => u.id === m.userId)?.name.split(" ")[0] ?? "") : t("groupLink"))).join(" & ") : "";
  const context = group
    ? `${t("comesWith", { names: others })} · ${t("groupConfirmed", { confirmed: confirmedCount(request), total: group.length })}`
    : both.length > 0
      ? t("bothKnow", { names: both.slice(0, 2).map((u) => u.name.split(" ")[0]).join(" & "), count: Math.max(0, both.length - 2) })
      : known.length > 0
        ? t("track.livedWith", { name: known[0].name.split(" ")[0] })
        : null;
  const button = "inline-flex h-11 items-center justify-center rounded-full px-4 text-nav font-semibold transition-colors";
  return (
    <li data-request-card={request.id} className="flex flex-col gap-3 rounded-2xl bg-(--raised-plain) p-4">
      <div className="flex items-start gap-3">
        <ProfileTrigger userId={applicant.id} className="shrink-0 rounded-full">
          <PersonPhoto src={photoHidden ? undefined : applicant.photos[0]} alt="" name={applicant.name} size={48} className="size-12 rounded-full" />
        </ProfileTrigger>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex flex-wrap items-center gap-x-1 text-body font-semibold text-ink">
            <ProfileTrigger userId={applicant.id} className="break-words text-left hover:underline">
              {firstName}
            </ProfileTrigger>
            {applicant.verified && <VerifiedBadge />}
          </p>
          <p className="text-small text-muted">
            {f.ageAndCountry(applicant, true)}
            {applicant.photos.length === 0 && ` · ${t("noPhoto")}`}
          </p>
          {into.length > 0 && (
            <ul aria-label={t("into")} className="mt-1 flex flex-wrap gap-1.5">
              {into.map((k) => (
                <li key={`${applicant.id}-${k}`} className="whitespace-nowrap rounded-full bg-(--fill) px-2.5 py-0.5 text-small text-ink">
                  {intoName(k)}
                </li>
              ))}
            </ul>
          )}
          {context && <p className="text-small text-ink">{context}</p>}
        </div>
        {left !== null && <span className={cn("shrink-0 text-small", left < REQUEST_POLICY.urgentHours ? "font-semibold text-ink" : "text-muted")}>{t("expiresShort", { hours: left })}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={isFull}
          onClick={() => {
            acceptRequest(request.id);
            showToast(t(waitlist ? "waitlistedToast" : "acceptedToast", { name: firstName }));
          }}
          className={cn(button, "bg-(--action-bg) text-(--action-text) hover:bg-(--action-hover) disabled:cursor-not-allowed disabled:opacity-40")}
        >
          {waitlist ? t("moveUp") : t("accept")}
        </button>
        <button
          type="button"
          onClick={() => {
            declineRequest(request.id);
            showToast(t("declinedToast"), "done", undefined, { ms: UNDO_MS, action: { label: t("undo"), onClick: () => undoDecline(request.id) } });
          }}
          className={cn(button, "border border-(--line) text-ink hover:bg-ink/5")}
        >
          {t("decline")}
        </button>
      </div>
      {isFull && <p className="text-small text-muted">{t("full")}</p>}
    </li>
  );
}

/** "Declined · Undo" stays this long. */
const UNDO_MS = 5000;
