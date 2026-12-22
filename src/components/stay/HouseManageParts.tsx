"use client";

// The host's building blocks for one House – the requests (with the waitlist), the crew with its "…", the waitlist in order, a look into the
// crew chat. Used by the House area (stay/HouseArea.tsx: Chat, Manage) and Your houses ("Review" sheet). The old detail view is gone.

import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { hidesPhotoUntilAccepted } from "@/lib/privacy";
import { knownThrough } from "@/lib/yourPeople";
import { useIntoName } from "@/components/profile/IntoSkills";
import { useLivingRows } from "@/components/profile/livingRows";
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

/** A row that does something: only it gets a surface, and only on hover. */
const ROW_HOVER = "rounded-2xl transition-colors duration-150 hover:bg-(--chip-bg)";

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
    <ul className="flex flex-col gap-2">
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
 * A request: the person, their socials and message, how long it still waits ("Expires in 31h", ink under 12h); two buttons: Accept (primary)
 * and "Not a fit" (tertiary) – no reason, no confirmation, a toast "Declined · Undo" for 5s instead. Waitlist requests don't expire.
 */
export function RequestRow({ request, applicant, stay }: { request: JoinRequest; applicant: User; stay: Stay }) {
  const t = useTranslations("houses.requests");
  const f = useFormat();
  const store = useStore();
  const { acceptRequest, declineRequest, undoDecline } = store;
  const showToast = useToast();
  const firstName = applicant.name.split(" ")[0];
  // Mutual people: someone the host lived with whom the guest lived with too (lib/yourPeople.ts).
  const known = knownThrough(store, stay.hostId, applicant.id);
  // Spots held by open invites count as taken – a full crew can't take anyone else.
  const waitlist = request.status === "waitlist_requested";
  const now = useNow();
  // A group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): one card – everyone's faces, "Lukas + Ben · 2 spots · 1 of 2 confirmed";
  // Accept takes the whole group (spots for everyone still in it).
  const group = isGroup(request) ? membersOf(request) : null;
  const groupSize = group ? groupSpots(request, now ?? 0) : 1;
  const isFull = !waitlist && openSpots(stay) < Math.max(1, groupSize);
  const left = !waitlist && now !== null ? hoursLeft(request, now) : null;


  // "Hide my photo until I'm accepted" (lib/privacy.ts): no photo on the request until the host said yes. Last names never.
  const photoHidden = request.status !== "accepted" && hidesPhotoUntilAccepted(applicant);
  return (
    <li className={cn("-mx-3 flex gap-3 p-3", ROW_HOVER)}>
      <Avatar user={applicant} size="md" linked={!photoHidden} mode={photoHidden ? "hidden" : "full"} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1 text-body font-semibold text-ink">
          <ProfileTrigger userId={applicant.id} className="truncate hover:underline">
            {firstName}
          </ProfileTrigger>
          {applicant.verified && <VerifiedBadge />}
        </p>
        {group && (
          <div data-group-request className="mt-1 flex flex-wrap items-center gap-2">
            <span className="flex -space-x-2">
              {group.map((m, i) => {
                const user = m.userId ? store.users.find((u) => u.id === m.userId) : undefined;
                return user ? (
                  <ProfileTrigger key={user.id} userId={user.id} className="rounded-full ring-2 ring-(--surface)">
                    <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={28} className="size-7" />
                  </ProfileTrigger>
                ) : (
                  <span key={m.inviteToken ?? i} className="grid size-7 place-items-center rounded-full bg-(--fill) text-small text-muted ring-2 ring-(--surface)">?</span>
                );
              })}
            </span>
            <span className="text-small text-ink">
              {t("group", {
                names: t("comesWith", { names: group.slice(1).map((m) => (m.userId ? (store.users.find((u) => u.id === m.userId)?.name.split(" ")[0] ?? "") : t("groupLink"))).join(" & ") }),
                spots: groupSize,
                confirmed: confirmedCount(request),
                total: group.length,
              })}
            </span>
          </div>
        )}
        <p className="text-small text-muted">
          {f.ageAndCountry(applicant, true)} · {f.day(request.createdAt)}
          {applicant.photos.length === 0 && ` · ${t("noPhoto")}`}
        </p>
        {/* The profile card the host decides from (CLAUDE.md "Join-Sheet ohne Nachricht"): interests, "Good to know", whom you both know – no note. */}
        <RequestProfile applicant={applicant} hostId={stay.hostId} />
        {known.length > 0 && (
          <p data-request-track className="mt-2 flex items-center gap-1.5 text-small font-semibold text-ink">
            <Avatar user={known[0]} size="xs" />
            {t("track.livedWith", { name: known[0].name.split(" ")[0] })}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {!isFull && (
            <Button
              onClick={() => {
                acceptRequest(request.id);
                showToast(t(waitlist ? "waitlistedToast" : "acceptedToast", { name: firstName }));
              }}
            >
              {t("accept")}
            </Button>
          )}
          <Button
            variant="tertiary"
            onClick={() => {
              declineRequest(request.id);
              showToast(t("declinedToast"), "done", undefined, { ms: UNDO_MS, action: { label: t("undo"), onClick: () => undoDecline(request.id) } });
            }}
          >
            {t("decline")}
          </Button>
        </div>
        {left !== null && <p className={cn("mt-2 text-small", left < REQUEST_POLICY.urgentHours ? "text-ink" : "text-muted")}>{t("expiresIn", { hours: left })}</p>}
      </div>
    </li>
  );
}

/** The requester as a short profile card: up to 4 interests, "Good to know" (the living rows), whom the host and they both know. */
function RequestProfile({ applicant, hostId }: { applicant: User; hostId: string }) {
  const t = useTranslations("houses.requests");
  const store = useStore();
  const intoName = useIntoName();
  const rows = useLivingRows(applicant, "hostReviewingRequest");
  const into = (applicant.into ?? []).filter(isInto).slice(0, 4);
  const both = sharedPeople(store, hostId, applicant.id);
  return (
    <div data-request-profile className="mt-2 flex max-w-[640px] flex-col gap-2">
      {into.length > 0 && (
        <ul aria-label={t("into")} className="flex flex-wrap gap-1.5">
          {into.map((k) => (
            <li key={k} className="rounded-full bg-(--fill) px-3 py-1 text-small text-ink">
              {intoName(k)}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && (
        <ul aria-label={t("goodToKnow")} className="grid grid-cols-2 gap-x-4 gap-y-1 md:grid-cols-3">
          {rows.slice(0, 6).map((r) => (
            <li key={r.key} className="flex min-w-0 items-center gap-1.5 text-small text-ink">
              <span aria-hidden className="w-4 shrink-0 text-center text-caption">
                {r.emoji}
              </span>
              <span className="truncate">{r.text}</span>
            </li>
          ))}
        </ul>
      )}
      {both.length > 0 && <p className="text-small text-muted">{t("bothKnow", { names: both.slice(0, 2).map((u) => u.name.split(" ")[0]).join(" & "), count: Math.max(0, both.length - 2) })}</p>}
    </div>
  );
}

/** "Declined · Undo" stays this long. */
const UNDO_MS = 5000;


