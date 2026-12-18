"use client";

// Asked along on a group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): "Lukas wants to join {House} with you" – Confirm ·
// Decline, a link to the House. Two places: the top of Messages (everyone asked by name) and /join/[token] (a link's token or the request's id).
// Without an account: "Create an account to join Lukas" – the sign-up keeps the page (and with it the token), then the same card.
import { Check, Link2Off } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { use, useEffect, useState } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { Container } from "@/components/layout/Container";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { buttonStyles } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useFormat } from "@/i18n/format";
import { memberIndex, membersOf, missed, requestOfToken } from "@/lib/groupRequest";
import { findUser, useStore } from "@/lib/store";
import type { JoinRequest } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import { cn, firstName, housePhotos } from "@/lib/utils";

/** The group requests waiting for my answer (by account): not answered, not run out, the request still open or accepted. */
export function useMyGroupInvites(): JoinRequest[] {
  const store = useStore();
  const now = useNow();
  const me = store.currentUserId;
  if (!me || now === null) return [];
  return store.joinRequests.filter((r) => {
    if (r.status !== "pending" && r.status !== "accepted") return false;
    const i = memberIndex(r, { userId: me });
    return i > 0 && r.members![i].status === "pending" && !missed(r.members![i], r, now);
  });
}

export function GroupInviteCard({ request, token, compact = false }: { request: JoinRequest; token?: string; compact?: boolean }) {
  const t = useTranslations("groupInvite");
  const f = useFormat();
  const store = useStore();
  const now = useNow();
  const stay = store.stays.find((s) => s.id === request.stayId);
  const requester = findUser(store, request.userId);
  if (!stay || !requester) return null;
  const me = store.currentUserId;
  const index = memberIndex(request, { userId: me, token });
  const mine = index > 0 ? request.members![index] : undefined;
  const taken = mine?.userId && mine.userId !== me;
  const ranOut = mine && now !== null && mine.status === "pending" && missed(mine, request, now);
  const answered = mine && mine.userId === me && mine.status !== "pending" ? mine.status : null;
  const name = firstName(requester);
  return (
    <div id={`invite-${request.id}`} data-group-invite className={cn("scroll-mt-24 flex gap-4 rounded-(--card-radius) bg-(--surface) p-4 shadow-(--shadow-card)", !compact && "md:p-6")}>
      <Link href={`/house/${stay.slug}`} className={cn("relative shrink-0 overflow-hidden rounded-2xl bg-(--fill)", compact ? "size-16" : "size-24")}>
        {housePhotos(stay)[0] && <Img src={housePhotos(stay)[0]} alt="" fill sizes="96px" className="object-cover" />}
      </Link>
      <div className="min-w-0 flex-1">
        <p className={cn("text-ink", compact ? "text-body font-semibold" : "text-h3")}>{t("title", { name, title: stay.title })}</p>
        <p className="mt-1 text-small text-muted">{f.stayDates(stay)} · {stay.location.city || stay.city}</p>
        <div className="mt-2 flex -space-x-2">
          {membersOf(request).map((m, i) => {
            const user = m.userId ? findUser(store, m.userId) : undefined;
            return user ? (
              <ProfileTrigger key={user.id} userId={user.id} className="rounded-full ring-2 ring-(--surface)">
                <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={28} className="size-7" />
              </ProfileTrigger>
            ) : (
              <span key={m.inviteToken ?? i} className="grid size-7 place-items-center rounded-full bg-(--fill) text-small text-muted ring-2 ring-(--surface)">?</span>
            );
          })}
        </div>
        <p className="mt-2 text-small text-muted">{t("ownShare")}</p>
        {!me ? null : answered ? (
          <p className="mt-3 flex items-center gap-2 text-body font-semibold text-ink" role="status">
            <Check aria-hidden className="size-4" />
            {answered === "confirmed" ? t("confirmed", { name }) : t("declined")}
          </p>
        ) : taken || ranOut || !mine ? (
          <p className="mt-3 text-small text-muted">{t("notOpen")}</p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => store.answerGroupInvite(request.id, true, token)} className={buttonStyles("brand", "sm")}>
              {t("confirm")}
            </button>
            <button type="button" onClick={() => store.answerGroupInvite(request.id, false, token)} className={buttonStyles("secondary", "sm")}>
              {t("decline")}
            </button>
            <Link href={`/house/${stay.slug}`} className="ml-1 text-small text-muted underline-offset-4 hover:text-ink hover:underline">
              {t("viewHouse")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Manage (CLAUDE.md "Entscheidungen nur in Manage"): every group request waiting for my answer – Confirm · Decline only here (the chat shows a
 * status card that links here). `?invite=` (from the chat card) scrolls to that one and marks it.
 */
export function ManageInvites({ className }: { className?: string }) {
  const t = useTranslations("groupInvite");
  const invites = useMyGroupInvites();
  const [focus, setFocus] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("invite");
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      setFocus(id);
      document.getElementById(`invite-${id}`)?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [invites.length]);
  if (invites.length === 0) return null;
  return (
    <section data-manage-invites aria-labelledby="manage-invites" className={cn("flex flex-col gap-3", className)}>
      <h2 id="manage-invites" className="text-row text-ink">{t("manageTitle")}</h2>
      {invites.map((r) => (
        <div key={r.id} className={cn("rounded-(--card-radius)", focus === r.id && "outline-2 outline-offset-2 outline-(--text)")}>
          <GroupInviteCard request={r} compact />
        </div>
      ))}
    </section>
  );
}

/** /join/[token] */
export function JoinGroupView({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const t = useTranslations("groupInvite");
  const store = useStore();
  const hydrated = useHydrated();
  const requireAuth = useRequireAuth();
  // The mock data and the sign-in are the browser's – the first render waits (CLAUDE.md "Hydration").
  if (!hydrated) return <Container className="min-h-[60svh] py-16">{null}</Container>;
  const request = requestOfToken(store.joinRequests, token);
  const requester = request ? findUser(store, request.userId) : undefined;
  const stay = request ? store.stays.find((s) => s.id === request.stayId) : undefined;
  return (
    <Container className="flex min-h-[60svh] flex-col items-center justify-center gap-6 py-16">
      <div className="w-full max-w-[560px]">
        {!request || !requester || !stay || (request.status !== "pending" && request.status !== "accepted") ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <Link2Off aria-hidden className="size-8 text-muted" />
            <h1 className="text-h2 text-ink">{t("invalid")}</h1>
            <Link href="/houses" className={buttonStyles("secondary", "md")}>
              {t("explore")}
            </Link>
          </div>
        ) : !store.currentUserId ? (
          <div className="flex flex-col gap-4">
            <GroupInviteCard request={request} token={token} />
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-body text-ink">{t("createAccount", { name: firstName(requester) })}</p>
              <button type="button" onClick={() => requireAuth(undefined, { reason: "signup" })} className={buttonStyles("brand", "md")}>
                {t("signUp")}
              </button>
            </div>
          </div>
        ) : request.userId === store.currentUserId ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <h1 className="text-h2 text-ink">{t("yours")}</h1>
            <Link href={`/house/${stay.slug}`} className={buttonStyles("secondary", "md")}>
              {t("viewHouse")}
            </Link>
          </div>
        ) : (
          <GroupInviteCard request={request} token={token} />
        )}
      </div>
    </Container>
  );
}
