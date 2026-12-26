"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { NOTICE_TOAST_MS } from "@/config/inAppNotices";
import { markNoticeRead, pushNotice, useNotices, type InAppNotice, type NoticeType } from "@/lib/inAppNotices";
import { shortNameOf } from "@/lib/shortName";
import { findUser, useStore } from "@/lib/store";
import type { AppNotification } from "@/lib/data/notifications";
import { cn, openSpots } from "@/lib/utils";
import { checkoutHref } from "@/lib/checkout";
import { hostManageHref, houseHref, hubHref } from "@/lib/houseTasks";
import type { Stay } from "@/lib/types";

/** Which store notifications become an in-app notice (the rest stays email/push/Activity only). */
const TYPE_OF_KEY: Partial<Record<AppNotification["key"], NoticeType>> = {
  newRequest: "join_request",
  waitlistRequest: "join_request",
  paymentDue: "payment_due",
  reminderPayDue: "payment_due",
  deadlinePayReminder: "payment_due",
  deadlinePayLastHours: "payment_due",
  newMessage: "chat",
};

/**
 * In-app notifications (CLAUDE.md "In-App-Benachrichtigungen", mock): turns the store's new notifications for the person using this tab
 * into notices (lib/inAppNotices.ts, bundled per type + House within 15 min) and shows the newest as a toast top right under the nav –
 * avatar, one sentence, the House; a tap → its deep link (the Manage page's black card, a chat → the chat). Hides after 6 s. A single
 * join request is answered right in the toast. No bell, no inbox.
 */
export function NoticeToast() {
  const store = useStore();
  const t = useTranslations("inAppNotice");
  const router = useRouter();
  const pathname = usePathname();
  const notices = useNotices();
  const me = store.currentUserId;

  // Only what happens from now on (set after the mount – no clock while rendering).
  const since = useRef<string | null>(null);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    since.current = new Date().toISOString();
  }, []);
  useEffect(() => {
    const from = since.current;
    if (!from || !me) return;
    for (const n of store.notifications) {
      if (n.userId !== me || n.mock || n.createdAt < from || seen.current.has(n.id)) continue;
      seen.current.add(n.id);
      const kind = TYPE_OF_KEY[n.key];
      if (!kind || !n.stayId) continue;
      let type: NoticeType = kind;
      let actor: string | undefined;
      let requestId: string | undefined;
      let preview: string | undefined;
      if (kind === "join_request") {
        const req = store.joinRequests.filter((r) => r.stayId === n.stayId && (r.status === "pending" || r.status === "waitlist_requested")).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        actor = req?.userId;
        requestId = req?.status === "pending" ? req.id : undefined;
      } else if (kind === "chat" && n.threadId) {
        const msg = store.threads.find((th) => th.id === n.threadId)?.messages.find((m) => m.id === n.eventId);
        actor = msg && msg.senderId !== "system" ? msg.senderId : undefined;
        // A poll card in the House chat is a vote, not a chat line.
        if (msg?.card?.kind === "poll") type = "vote";
        else preview = typeof n.values.preview === "string" ? n.values.preview : undefined;
      }
      pushNotice({
        id: n.id,
        type,
        houseId: n.stayId,
        actorIds: actor ? [actor] : [],
        createdAt: n.createdAt,
        read: false,
        deepLink: type === "chat" && n.threadId ? `/messages/${n.threadId}` : noticeLink(store.stays.find((s) => s.id === n.stayId), type, n.stayId),
        count: 1,
        requestId,
        preview,
      });
    }
    // The store's other data is read for each new record only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.notifications, me]);

  // The newest unread notice, once per state (a growing bundle shows again).
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const current = notices.find((n) => !n.read);
  const key = current ? `${current.id}:${current.count}` : null;
  const onItsChat = current?.type === "chat" && pathname === current.deepLink;
  const visible = Boolean(current && key && !hidden.has(key) && !onItsChat);
  useEffect(() => {
    if (!visible || !key) return;
    const timer = window.setTimeout(() => setHidden((h) => new Set(h).add(key)), NOTICE_TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [visible, key]);
  if (!visible || !current || !key) return null;

  const stay = store.stays.find((s) => s.id === current.houseId);
  const actor = current.actorIds[0] ? findUser(store, current.actorIds[0]) : undefined;
  const name = actor?.name.split(" ")[0] ?? t("someone");
  const sentence = sentenceOf(current, name, t);
  const request = current.requestId ? store.joinRequests.find((r) => r.id === current.requestId && r.status === "pending") : undefined;
  const full = stay ? openSpots(stay) < 1 : false;
  const close = () => {
    markNoticeRead(current.id);
    setHidden((h) => new Set(h).add(key));
  };
  const open = () => {
    close();
    router.push(current.deepLink);
  };
  const pill = "h-9 flex-1 rounded-full border border-(--line) text-nav font-semibold text-ink transition-colors hover:border-ink/40 disabled:opacity-40";

  return (
    <div role="status" aria-live="polite" data-notice-toast={current.type} className="fixed right-4 top-[calc(var(--header-total)+12px)] z-60 w-full max-w-90 pl-8 md:right-6">
      <div className="flex flex-col gap-3 rounded-(--card-radius) bg-(--surface-elevated) p-3.5 shadow-(--surface-elevated-shadow)">
        <button type="button" onClick={open} className="flex items-center gap-3 text-left">
          <span className="flex shrink-0 -space-x-2">
            {(current.actorIds.length ? current.actorIds.slice(0, 3) : [""]).map((id, i) => {
              const u = id ? findUser(store, id) : undefined;
              return <PersonPhoto key={`${current.id}-${i}`} src={u?.photos[0]} alt="" name={u?.name} size={40} className={cn("size-10 rounded-full ring-2 ring-(--surface-elevated)", i > 0 && "size-8 self-end")} />;
            })}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold text-ink">{sentence}</span>
            {stay && <span className="block truncate text-small text-muted">{shortNameOf(stay)}</span>}
          </span>
        </button>
        {current.type === "join_request" && request && (
          <span className="flex gap-2">
            <button
              type="button"
              disabled={full}
              onClick={() => {
                store.acceptRequest(request.id);
                close();
              }}
              className={pill}
            >
              {t("accept")}
            </button>
            <button
              type="button"
              onClick={() => {
                store.declineRequest(request.id);
                close();
              }}
              className={pill}
            >
              {t("decline")}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

function sentenceOf(n: InAppNotice, name: string, t: ReturnType<typeof useTranslations<"inAppNotice">>): string {
  if (n.type === "join_request") return n.count > 1 ? t("requests", { count: n.count }) : t("request", { name });
  if (n.type === "payment_due") return n.count > 1 ? t("payments", { count: n.count }) : t("payment");
  if (n.type === "vote") return n.count > 1 ? t("votes", { count: n.count }) : t("vote", { name });
  return n.count > 1 ? t("messages", { count: n.count }) : n.preview ? t("messageWith", { name, preview: n.preview }) : t("message", { name });
}

/** Where a notice leads (CLAUDE.md "Manage-Seite entfernt"): the House page – requests at #house-requests, a payment with the pay sheet
 *  open, a vote at #house-plan; the old /houses/[id] (which forwards) only when the House isn't loaded. */
function noticeLink(stay: Stay | undefined, type: NoticeType, stayId: string): string {
  if (!stay) return `/houses/${stayId}`;
  if (type === "join_request") return hostManageHref(stay, "requests");
  if (type === "payment_due") return checkoutHref(stay);
  if (type === "vote") return hubHref(stay, "plan");
  return houseHref(stay);
}

/** Dev menu: a test join request on a House you host – a pending request there if there is one, so Accept / Decline work. */
export function fireTestNotice(store: ReturnType<typeof useStore>, nowIso: string): boolean {
  const me = store.currentUserId;
  if (!me) return false;
  const hosted = store.stays.filter((s) => s.hostId === me && !s.isExample);
  const req = store.joinRequests.find((r) => r.status === "pending" && hosted.some((s) => s.id === r.stayId));
  const stay = req ? hosted.find((s) => s.id === req.stayId) : hosted[0];
  if (!stay) return false;
  const actor = req?.userId ?? store.users.find((u) => u.id !== me && u.photos.length > 0)?.id;
  pushNotice({ id: `test-${nowIso}`, type: "join_request", houseId: stay.id, actorIds: actor ? [actor] : [], createdAt: nowIso, read: false, deepLink: noticeLink(stay, "join_request", stay.id), count: 1, requestId: req?.id });
  return true;
}
