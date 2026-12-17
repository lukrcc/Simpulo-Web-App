"use client";

// Houses search as an intent (CLAUDE.md "Suche = Intent auf /houses"; DECISIONS.md "Zwei Türen"): with a place or a month in the search
// capsule, the results are three sections – Open Houses (the feed's own cards, passed in), Groups forming, People going your way – each
// only with something in it; all empty: a calm "No one yet – be the first." with "Save · tell me when people go". "Save this trip" saves
// the search as an intent (lib/intents) with an inline confirmation – no popup. Groups and people come from the matcher (matchIntent).
// Houses only – never /places. The first render (server, hydration) shows the houses alone: the intents are read after the mount.
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/ActionButton";
import { CardTab } from "@/components/ui/CardTab";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { publicName } from "@/config/privacy";
import { useMatching } from "@/lib/intents/crowd";
import { matchIntent, matchingCount, showsPlans } from "@/lib/intents/match";
import { answerGroup, passGroup, saveIntent, useIntentState } from "@/lib/intents/store";
import type { GroupForming, Intent, IntentWhere } from "@/lib/intents/types";
import type { Vibe } from "@/lib/mock";
import type { SearchPlace } from "@/lib/savedSearches";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { isVerified } from "@/lib/verification";
import { blockedEitherWay } from "@/lib/yourPeople";
import { cn } from "@/lib/utils";
import { useMonthName } from "./SearchFields";

/** Without a month the search means "soon": the next this many months. */
const OPEN_MONTHS = 6;
const H2 = "text-row text-ink";
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-(--card-gap)";

/** The search as the criteria of an intent – a place (city, or region/country/world by its id), a month (else the next months), the themes. */
function criteriaOf(place: SearchPlace | null, month: string | null, vibes: readonly Vibe[], now: number, anywhere: string): Omit<Intent, "id" | "userId" | "createdAt" | "status" | "visible"> {
  const where: IntentWhere = place ? { type: place.id.includes(":") ? "region" : "city", label: place.name.split(",")[0] } : { type: "open", label: anywhere };
  const months = month
    ? [month]
    : Array.from({ length: OPEN_MONTHS }, (_, i) => {
        const d = new Date(now);
        const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1));
        return m.toISOString().slice(0, 7);
      });
  // No budget in the search yet: everything fits (the matcher's budget part is then 1).
  return { where, months, durationWeeks: { min: 2, max: 8 }, vibes: [...vibes], budget: { min: 0, max: 1_000_000, currency: "EUR" } };
}

/** "♡ Save search" on the results page (CLAUDE.md "Suche – Ergebnisseite"): the search as an intent – the same save as "Save this trip". */
export function useSaveTrip(place: SearchPlace | null, month: string | null, vibes: readonly Vibe[]) {
  const t = useTranslations("explore.intent");
  const store = useStore();
  const now = useNow();
  const requireAuth = useRequireAuth();
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const key = `${place?.id ?? ""}|${month ?? ""}|${vibes.join(",")}`;
  const save = () =>
    requireAuth(
      () => {
        const user = getCurrentUser(store);
        if (!user || now === null) return;
        const criteria = criteriaOf(place, month, vibes, now, t("anywhere"));
        saveIntent({ ...criteria, id: `int-${user.id}-${key}`, userId: user.id, createdAt: new Date(now).toISOString(), status: "active", visible: true });
        setSavedKey(key);
      },
      { reason: "save" },
    );
  return { save, saved: savedKey === key };
}

export function IntentResults({ place, month, vibes, houses, empty, only }: {
  place: SearchPlace | null;
  month: string | null;
  vibes: readonly Vibe[];
  /** The Open Houses section's content (the feed's grid) – null without results */
  houses: ReactNode | null;
  /** Under the empty state: what the feed shows without results (Open your own House) */
  empty?: ReactNode;
  /** "houses": /houses – only Open Houses (groups and people belong to "Find my people", CLAUDE.md "Houses aufräumen"); "people": /people – only
   *  Groups forming and People going your way. Without: all three. */
  only?: "houses" | "people";
}) {
  const t = useTranslations("explore.intent");
  const store = useStore();
  const me = getCurrentUser(store);
  const now = useNow();
  const { intents, groups } = useIntentState();
  const requireAuth = useRequireAuth();
  const [passed, setPassed] = useState<ReadonlySet<string>>(new Set());
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const criteria = useMemo(() => (now === null ? null : criteriaOf(place, month, vibes, now, t("anywhere"))), [place, month, vibes, now, t]);
  const key = `${place?.id ?? ""}|${month ?? ""}|${vibes.join(",")}`;

  const found = useMemo(() => {
    if (!criteria || now === null) return { groups: [] as GroupForming[], people: [] as { intent: Intent; userId: string }[] };
    const self: Intent = { ...criteria, id: "search", userId: me?.id ?? "", createdAt: "", status: "active", visible: false };
    // People: only verified users, never someone blocked either way (Intent-Engine privacy) – the matcher sees only them.
    const visibleIntents = intents.filter((i) => {
      const user = findUser(store, i.userId);
      return user && isVerified(user) && showsPlans(user) && !user.privacy?.paused && (!me || !blockedEitherWay(store, me.id, i.userId));
    });
    const m = matchIntent(self, { houses: [], groups, intents: visibleIntents }, now);
    if (only === "houses") return { groups: [], people: [] };
    return {
      groups: m.groups.map((g) => g.item).filter((g) => !passed.has(g.id)),
      people: m.people.map((p) => ({ intent: p.item, userId: p.item.userId })),
    };
  }, [criteria, now, intents, groups, store, me, passed, only]);

  const save = () =>
    requireAuth(
      () => {
        const user = getCurrentUser(store);
        if (!criteria || !user) return;
        saveIntent({ ...criteria, id: `int-${user.id}-${key}`, userId: user.id, createdAt: new Date(now ?? 0).toISOString(), status: "active", visible: true });
        setSavedKey(key);
      },
      { reason: "save" },
    );
  const saved = savedKey === key;
  // "So far: 14 people want Southeast Asia in March" (CLAUDE.md "Benachrichtigungen bei Intent-Treffern").
  const monthName = useMonthName();
  const soFar = saved && criteria ? matchingCount(criteria, intents, me?.id ?? null) : 0;
  const soFarLine = soFar > 0 && criteria ? t("soFar", { count: soFar, where: criteria.where.type === "open" ? t("anywhere") : criteria.where.label, month: monthName(criteria.months[0]) }) : null;
  const nothing = houses === null && found.groups.length === 0 && found.people.length === 0;
  // No Houses (CLAUDE.md "Such-Kapsel als Einstieg"): "No Houses yet – {n} people want this too. We'll let you know." (lib/intents/crowd).
  const wanting = useMatching({ where: criteria && criteria.where.type !== "open" ? criteria.where : null, months: month ? [month] : null, weeks: null, vibes: vibes.length ? [...vibes] : null }, intents, me?.id ?? null)?.count ?? 0;

  if (nothing) {
    return (
      <div data-intent-empty className="flex flex-col items-center gap-4 py-16 text-center">
        <h2 className="max-w-[560px] text-h2 text-ink">{t("noHouses", { count: wanting })}</h2>
        {saved ? <SavedLine text={t("saved")} sub={soFarLine} /> : <Button variant="secondary" onClick={save}>{t("emptySave")}</Button>}
        {empty}
      </div>
    );
  }

  return (
    <div data-intent-results className="flex flex-col gap-(--section-gap)">
      {/* "Save this trip": quiet, next to the results – the confirmation inline. */}
      <div className="flex justify-end">
        {saved ? (
          <SavedLine text={t("saved")} sub={soFarLine} />
        ) : (
          <button type="button" onClick={save} className="text-body font-semibold text-muted underline-offset-4 transition-colors hover:text-ink hover:underline">
            {t("saveTrip")}
          </button>
        )}
      </div>
      {houses === null && only !== "people" && <p className="text-body-lg text-ink">{t("noHouses", { count: wanting })}</p>}
      {houses !== null && only !== "people" && (
        <section aria-label={t("openHouses")} className="flex flex-col gap-4">
          <h2 className={H2}>{t("openHouses")}</h2>
          {houses}
        </section>
      )}
      {found.groups.length > 0 && (
        <section aria-label={t("groupsForming")} className="flex flex-col gap-4">
          <div>
            <h2 className={H2}>{t("groupsForming")}</h2>
            <p className="mt-1 text-body text-muted">{t("groupsFormingSub")}</p>
          </div>
          <ul className={GRID}>
            {found.groups.map((g) => (
              <li key={g.id}>
                <GroupCard
                  group={g}
                  joined={!!me && g.memberIds.includes(me.id)}
                  onIn={() => requireAuth(() => { const user = getCurrentUser(store); if (user && now !== null) answerGroup(g.id, user.id, true, now); }, { reason: "join" })}
                  // Signed in: gone for good (passGroup); signed out: for this page.
                  onPass={() => (me ? passGroup(g.id, me.id) : setPassed((s) => new Set(s).add(g.id)))}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {found.people.length > 0 && (
        <section aria-label={t("people")} className="flex flex-col gap-4">
          <h2 className={H2}>{t("people")}</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-x-(--card-gap) gap-y-8">
            {found.people.map((p) => (
              <li key={p.userId}>
                <PersonCard intent={p.intent} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SavedLine({ text, sub }: { text: string; sub?: string | null }) {
  return (
    <div role="status" className="flex flex-col gap-0.5">
      <p className="flex items-center gap-1.5 text-body text-ink">
        <Check aria-hidden className="size-4 shrink-0" strokeWidth={2.5} />
        {text}
      </p>
      {sub && <p className="pl-5.5 text-small text-muted">{sub}</p>}
    </div>
  );
}

/** "Bali · March" – the where and the months of an intent or a group (only month + city, Intent-Engine privacy). */
export function useWhereLine() {
  const t = useTranslations("explore.intent");
  const monthName = useMonthName();
  return (c: { where: IntentWhere; months: readonly string[] }, short = false) => {
    const months = c.months.length === 0 ? t("anyMonth") : c.months.length === 1 ? monthName(c.months[0], short ? "bare" : false) : `${monthName(c.months[0], "bare")}–${monthName(c.months[c.months.length - 1], "bare")}`;
    return t("where", { where: c.where.type === "open" ? t("anywhere") : c.where.label, month: months });
  };
}

/** A group forming as a cutout card (DESIGN.md: the notch holds a person – the first who said "I'm in"): where · month, "3 of 5" with the
 *  faces, "I'm in" and "Pass". The calm off-white of the Simpulo cards, no photo. */
export function GroupCard({ group, joined, onIn, onPass, tone = "light" }: { group: GroupForming; joined: boolean; onIn: () => void; /** Without: no "Pass" (the dark strip) */ onPass?: () => void; /** "dark": on a dark strip – a faint fill in the text colour instead of the light card (DESIGN.md: no white boxes on dark) */ tone?: "light" | "dark" }) {
  const t = useTranslations("explore.intent");
  const store = useStore();
  const me = getCurrentUser(store);
  const whereLine = useWhereLine();
  const members = group.memberIds.flatMap((id) => findUser(store, id) ?? []);
  const first = members[0];
  return (
    <NotchedCard
      className="w-full"
      clipClassName={cn("rounded-(--card-radius)", tone === "dark" ? "bg-ink/8" : "bg-(--next-step-bg)")}
      tabKey={first?.id}
      tab={first ? <CardTab host={first} label={publicName(first, me?.id ?? null)} /> : undefined}
    >
      <svg aria-hidden data-card-edge className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
        <path fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" style={{ stroke: tone === "dark" ? "color-mix(in srgb, var(--text) 12%, transparent)" : "var(--next-step-edge)" }} />
      </svg>
      <div data-group-forming={group.id} className="relative flex flex-col gap-4 p-5 pt-14">
        <p className="text-h3 text-ink">{whereLine(group.criteria)}</p>
        <div className="flex items-center gap-3">
          <span className="flex -space-x-2">
            {members.slice(0, 4).map((u) => (
              <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={28} className={cn("size-7 rounded-full ring-2", tone === "dark" ? "ring-(--surface-dark)" : "ring-(--next-step-bg)")} />
            ))}
            {Array.from({ length: Math.max(0, Math.min(4, group.targetSize) - Math.min(4, members.length)) }, (_, i) => (
              <span key={i} aria-hidden className={cn("size-7 rounded-full border border-dashed border-ink/25", tone === "dark" ? "bg-(--surface-dark)" : "bg-(--next-step-bg)")} />
            ))}
          </span>
          <span className="text-body font-semibold tabular-nums text-ink">{t("ofSize", { count: group.memberIds.length, size: group.targetSize })}</span>
        </div>
        <div className="flex items-center gap-2">
          {joined ? (
            <span className="flex items-center gap-1.5 text-body font-semibold text-ink">
              <Check aria-hidden className="size-4" strokeWidth={2.5} />
              {t("youreIn")}
            </span>
          ) : (
            <>
              <Button size="sm" onClick={onIn}>{t("imIn")}</Button>
              {onPass && <Button size="sm" variant="tertiary" onClick={onPass}>{t("pass")}</Button>}
            </>
          )}
        </div>
      </div>
    </NotchedCard>
  );
}

/** A person going your way: round face, first name, where · month, their vibes as chips, "Hi" (a direct message – a message request when
 *  there is no connection, lib/messageRequest). */
export function PersonCard({ intent }: { intent: Intent }) {
  const t = useTranslations("explore.intent");
  const tVibe = useTranslations("common.vibes");
  const store = useStore();
  const me = getCurrentUser(store);
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const whereLine = useWhereLine();
  const user = findUser(store, intent.userId);
  if (!user) return null;
  const hi = () =>
    requireAuth(
      () => {
        const id = store.openPersonThread(user.id);
        if (id) router.push(`/messages/${id}`);
      },
      { reason: "message" },
    );
  return (
    <div data-person-going={user.id} className="flex flex-col items-center gap-2 text-center">
      <PersonPhoto src={user.photos[0]} alt={publicName(user, me?.id ?? null)} size={88} className="size-22 rounded-full" />
      <p className="text-body font-semibold text-ink">{publicName(user, me?.id ?? null)}</p>
      <p className="text-small text-muted">{whereLine(intent, true)}</p>
      {intent.vibes.length > 0 && (
        <p className="flex flex-wrap justify-center gap-1.5">
          {intent.vibes.slice(0, 2).map((v) => (
            <span key={v} className={cn("rounded-full bg-(--chip-bg) px-2.5 py-0.5 text-small text-ink")}>
              {tVibe(v)}
            </span>
          ))}
        </p>
      )}
      <Button size="sm" variant="secondary" onClick={hi}>{t("hi")}</Button>
    </div>
  );
}
