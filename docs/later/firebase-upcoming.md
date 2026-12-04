# Overview list with Firebase (later)

Today (mock): `src/lib/upcoming.ts`.

- **`getUpcoming(user, houses, ctx)` stays as it is** – a pure function. The client calls it with the Houses, requests and payments it reads
  from Firestore; nothing about the list is stored.
- **`expireDeadlines(items, now)` becomes a scheduled Cloud Function** (e.g. every 15 minutes): it finds passed deadlines and applies the
  outcome (release the spot, remind the host, keep the first accepted House, end as planned, mark the rest overdue, let an invite lapse).
  In the mock it only returns the outcomes; the real effects run today in `lib/deadlines.ts` through the store's clock.
- **`push` becomes FCM**: items with `push: true` (actions and dates) get a push at the right time – sent by the Cloud Function, never from
  the client.
- **Security Rules**: a person reads only their own Houses (host or crew) and their own requests and payments – exactly what
  `getUpcoming` needs.
