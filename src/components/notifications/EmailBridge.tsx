"use client";

// Email as its own channel (CLAUDE.md "E-Mail als eigener Kanal"), mounted once in the root layout: tells lib/email who consents (accounts:
// Settings › Notifications › Email; the waitlist: confirmed and not unsubscribed) and which templates the admin switched off – and, in the
// mock, runs the email clock for the signed-in person (lib/email/schedule.ts) every minute. Later a Cloud Function does both on the server.
import { useEffect } from "react";
import { DEFAULT_EMAIL_CONSENT } from "@/config/email";
import { useAdminData } from "@/lib/admin/store";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { clockNow } from "@/lib/clock";
import { consentsOf } from "@/lib/consent";
import { startedRequest } from "@/lib/email/requestStarted";
import { dueEmails, dueWaitlistWinback, dueWinback } from "@/lib/email/schedule";
import { launchDateOf, launchPhasesOf } from "@/lib/launchCockpit";
import { waitlistUnsubscribeHref } from "@/lib/waitlistSignup";
import { friendsOf, livedWithPeople } from "@/lib/yourPeople";
import { sendTemplate, setEmailContext } from "@/lib/email/send";
import { settingsOf, useStore } from "@/lib/store";

export function EmailBridge() {
  const store = useStore();
  const admin = useAdminData();
  const { users, stays, joinRequests, payments, currentUserId, events, livedWith } = store;

  useEffect(() => {
    setEmailContext({
      consents(to) {
        const user = users.find((u) => u.id === to);
        if (user) return { ...DEFAULT_EMAIL_CONSENT, ...settingsOf(user).emailConsent };
        // A waitlist entry (no account): news and the one launch email after "Send me updates"; win-back only the waitlist's own (below).
        const entry = admin.waitlist.find((e) => e.email.toLowerCase() === to.toLowerCase());
        // The waitlist opted in to news with "Send me updates" – once confirmed, until unsubscribed. No lifecycle emails without an account.
        if (entry) {
          const subscribed = entry.confirmedAt !== null && !entry.unsubscribedAt;
          return { lifecycle: subscribed, news: subscribed, people: false };
        }
        return null;
      },
      isActive: (id) => admin.emailTemplates?.[id] ?? true,
    });
  }, [users, admin.waitlist, admin.emailTemplates]);

  // The clock (mock only): what's due for the signed-in person, once each (the outbox remembers).
  useEffect(() => {
    if (!USES_MOCK_DATA || !currentUserId) return;
    const run = () => {
      const me = users.find((u) => u.id === currentUserId);
      if (!me) return;
      const signedUpAt = consentsOf(me).findLast((c) => c.kind === "terms")?.at ?? null;
      const now = clockNow();
      const inputs = { me, stays, requests: joinRequests, payments, started: startedRequest(), signedUpAt };
      const data = { ...store, livedWith };
      const people = [...livedWithPeople(data, me.id), ...friendsOf(data, me.id)];
      // The House emails first, then win-back (one a week at most – lib/email/send.ts).
      for (const due of [...dueEmails(inputs, now), ...dueWinback({ ...inputs, events, people, users }, now)]) {
        sendTemplate(me.id, due.templateId, due.values, { ref: due.ref, ...(due.url && { url: due.url }) }, new Date(now));
      }
      // The waitlist without an account, 14 days after the launch (Admin › Launch › Fahrplan).
      for (const w of dueWaitlistWinback(admin.waitlist, users, launchDateOf(launchPhasesOf(admin)), now)) {
        sendTemplate(w.to, "waitlistNoAccount", {}, { ref: "launch", ...(w.token && { unsubscribeHref: waitlistUnsubscribeHref(w.token) }) }, new Date(now));
      }
    };
    run();
    const timer = setInterval(run, 60_000);
    return () => clearInterval(timer);
  }, [currentUserId, users, stays, joinRequests, payments, events, livedWith, admin, store]);

  return null;
}
