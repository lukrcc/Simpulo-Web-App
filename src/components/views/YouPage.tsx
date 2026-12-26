"use client";

// You (CLAUDE.md "You-Tab – drei Zonen"): three zones, nothing twice.
//   Order (CLAUDE.md "Houses als Serien"): Needs you · Your Houses · Your series · Your people.
//   1 Now – Needs you (left) · Now + Next up (right)   2 Your Houses – Going · Hosting · Searching · Drafts, "€ Money →"   (both from
//   YourHouses embedded, components/you/YouZones.tsx)   3 Your people – Heading your way · Do it again · All (components/you/YouPeople.tsx).
// With a trip from Find my people in the address (?place=&month=…) it shows that's results (as /network did).
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { YouPeople, YouPeopleAll } from "@/components/you/YouPeople";
import { YourSeries } from "@/components/you/YourSeries";
import { SavedZone } from "@/components/you/SavedZone";
import { BackText } from "@/components/ui/BackButton";
import { FindPeople } from "@/components/views/FindPeople";
import { YourHouses } from "@/components/views/YourHouses";
import { GetAppBanner } from "@/components/GetAppBanner";
import { useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";

const TRIP_PARAMS = ["place", "month", "len", "vibe"] as const;

export function YouPage() {
  const params = useSearchParams();
  const t = useTranslations("you");
  if (TRIP_PARAMS.some((k) => params.get(k))) return <FindPeople />;
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginText")}>
      <YouContent />
    </RequireLogin>
  );
}

function YouContent() {
  const store = useStore();
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const me = store.currentUserId;
  if (!me) return null;
  return (
    <div data-you-page className="flex flex-col gap-(--section-gap) pb-(--section-gap) pt-6">
      <YourHouses embedded />
      {/* Saved = watching (CLAUDE.md "Merken als Beobachten"): the heart's list lives here, not in the navigation. */}
      {today && <SavedZone today={today} />}
      <YourSeries me={me} />
      {today && <YouPeople me={me} today={today} />}
      {/* Once, dismissable: "Get the app" (never in the installed app) – at the very bottom (CLAUDE.md "Houses-Tab auf zwei Bereiche"). */}
      <GetAppBanner className="page-grid" />
    </div>
  );
}

/** /houses/people (CLAUDE.md "You-Tab → Houses"): everyone in your network, with a search. */
export function HousesPeoplePage() {
  const t = useTranslations("you");
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginText")}>
      <HousesPeopleContent />
    </RequireLogin>
  );
}

function HousesPeopleContent() {
  const t = useTranslations("you.people");
  const store = useStore();
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const me = store.currentUserId;
  if (!me) return null;
  return (
    <div data-houses-people className="page-grid flex flex-col gap-6 pb-(--section-gap) pt-6">
      <header className="flex flex-col gap-2">
        <BackText fallback="/you" />
        <h1 className="text-h1 text-ink">{t("allTitle")}</h1>
      </header>
      {today && <YouPeopleAll me={me} today={today} />}
    </div>
  );
}
