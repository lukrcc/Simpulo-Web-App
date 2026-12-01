"use client";

// Admin › Marketing › Kanäle (CLAUDE.md "Marketing › Kanäle"): the account concept – on top the Simpulo account's phase (from the platform
// phase), one card per account (platform, type, handle, status as a dot, "diese Woche {ist}/{ziel}" per kind), the week grid Mo–So × Gründer /
// Simpulo with the posts of Content (empty required places "+ planen"), the checklist "Handles sichern". Posts are Content's
// (AdminData.contentPieces, edited in its side sheet); accounts AdminData.channelAccounts.
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { MACHINE_SLOTS, SIMPULO_FORMATS, SIMPULO_MACHINE_GOAL, type AccountStatus, type AccountType, type ChannelAccount, type GoalKind } from "@/config/channels";
import { PROFILE_CHECKS } from "@/config/launch-cockpit";
import { currentPhase, launchPhasesOf, profileProgress } from "@/lib/launchCockpit";
import { CONTENT_PLATFORMS } from "@/config/content-plan";
import { accountOf, accountPosts, channelAccountsOf, countByKind, inWeek, simpuloFormatOf } from "@/lib/channels";
import { isoAdd, mondayOf } from "@/lib/contentPlan";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, num } from "@/lib/i18n/adminFormat";
import { Sheet } from "@/components/ui/Sheet";
import { SOCIAL_ICONS } from "@/components/ui/socialIcons";
import { cn } from "@/lib/utils";
import { PieceSheet, StageLabel } from "./ContentPlan";

const STATUS_DOT: Record<AccountStatus, string> = { active: "bg-adm-good", secured: "bg-adm-chart-1", reserved: "bg-ink/30" };

export function Channels() {
  const t = useTranslations("admin.marketing.channels");
  const data = useAdminData();
  const { today } = useAdminInputs();
  const actions = useAdminActions();
  const accounts = channelAccountsOf(data);
  const pieces = data.contentPieces ?? [];
  // The launch phase (Admin › Launch › Fahrplan): Simpulo's goal and the required places only once the machine runs.
  const phase = currentPhase(launchPhasesOf(data), today);
  const machine = phase.id === "machine";
  const slots = machine ? MACHINE_SLOTS : [];
  const tl = useTranslations("admin.launchCockpit");
  const profile = profileProgress({ data, pieces });
  const [offset, setOffset] = useState(0);
  const monday = isoAdd(mondayOf(today), offset * 7);
  const week = inWeek(pieces, monday);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = pieces.find((p) => p.id === openId) ?? null;
  const thisWeek = inWeek(pieces, mondayOf(today));
  const plan = (account: AccountType, date: string, slot: (typeof MACHINE_SLOTS)[number]) => {
    const added = actions.addContentPiece({
      title: t("newPiece", { slot: t(`slots.${slot.kind}`), day: day(date) }),
      format: slot.format,
      source: slot.format === "hostIntro" ? "host" : "faceless",
      audience: null,
      hook: "",
      stage: "idea",
      pinned: false,
      gridPos: null,
      date,
      platforms: [...CONTENT_PLATFORMS],
      note: "",
      account,
      ...(slot.format === "hostIntro" ? { photoPermission: false } : {}),
    });
    setOpenId(added.id);
  };
  const simpuloWeek = thisWeek.filter((p) => accountOf(p) !== "founder");
  return (
    <div data-channels className="flex flex-col gap-(--adm-section)">
      {/* The principle, fixed on top (CLAUDE.md "Marketing › Kanäle – Social-Plan"). */}
      <p data-private-by-default className="text-body font-semibold text-ink">{t("privateByDefault")}</p>
      {/* The Simpulo account's phase (from Dev › Phase): posts a week and what they are. */}
      <section>
        <p className="text-h3 text-ink">{t("phaseTitle", { phase: tl(`phases.${phase.id}.name`) })}</p>
        <p className="text-body text-muted">{machine ? t("goalMachine", { min: SIMPULO_MACHINE_GOAL.min, max: SIMPULO_MACHINE_GOAL.max }) : t("goalNone")}</p>
      </section>
      {/* Simpulo's formats with their weekly goal (2–3 in all) – this week's posts by format; the crews' only as shared freely, no goal. */}
      <section data-simpulo-formats className="flex flex-col gap-2">
        <h3 className="text-h3 text-ink">{t("formats.title")}</h3>
        <ul className="flex flex-col">
          {SIMPULO_FORMATS.map((f) => {
            const n = simpuloWeek.filter((p) => simpuloFormatOf(p) === f.id).length;
            return (
              <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-t border-ink/8 py-2 text-body">
                <span className="text-ink">{t(`formats.${f.id}`)}</span>
                <span className="tabular-nums text-ink">
                  {num(n)} <span className="text-muted">/ {f.goal ? (f.goal.min === f.goal.max ? num(f.goal.min) : `${num(f.goal.min)}–${num(f.goal.max)}`) : t(`formats.goal.${f.id}`)}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="text-small text-muted">{t("formats.total", { min: SIMPULO_MACHINE_GOAL.min, max: SIMPULO_MACHINE_GOAL.max })}</p>
      </section>
      <ul className="grid gap-(--adm-grid-gap) md:grid-cols-2 split:grid-cols-3">
        {accounts.map((a) => (
          <AccountCard key={a.id} account={a} posts={accountPosts(a, thisWeek)} span={machine && a.type === "simpulo" ? SIMPULO_MACHINE_GOAL : null} />
        ))}
      </ul>
      {/* The week: Mo–So × Gründer / Simpulo; required places empty → "+ planen". */}
      <section>
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h3 className="text-h3 text-ink">{t("grid")}</h3>
          <button type="button" onClick={() => setOffset((o) => o - 1)} aria-label={t("prevWeek")} className="adm-press inline-flex size-8 items-center justify-center rounded-full hover:bg-ink/5">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="text-small tabular-nums text-ink">{t("weekRange", { from: day(monday), to: day(isoAdd(monday, 6)) })}</span>
          <button type="button" onClick={() => setOffset((o) => o + 1)} aria-label={t("nextWeek")} className="adm-press inline-flex size-8 items-center justify-center rounded-full hover:bg-ink/5">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[880px] grid-cols-[6rem_repeat(7,minmax(0,1fr))] gap-1.5">
            <span />
            {(t.raw("days") as string[]).map((d, i) => (
              <span key={d} className="px-1 text-small text-(--adm-label)">
                {d} · {day(isoAdd(monday, i))}
              </span>
            ))}
            {(["founder", "simpulo"] as const).map((type) => (
              <Row key={type} type={type} monday={monday} week={week} slots={slots} onOpen={setOpenId} onPlan={plan} />
            ))}
          </div>
        </div>
      </section>
      {/* "Profile einrichten": private 4–6 photos and the bio; Simpulo 3 handles (ticked per account), bio, 3 pinned videos (counted). */}
      <section>
        <h3 className="mb-1 text-h3 text-ink">{t("profiles")}</h3>
        <p className="mb-2 text-small text-muted">{t("profilesCount", { done: num(profile.done), all: num(PROFILE_CHECKS.length) })}</p>
        <ul className="flex flex-col gap-1">
          {PROFILE_CHECKS.map((k) => {
            const auto = k === "simpuloHandles" || k === "simpuloPinned";
            const on = profile.state[k];
            return (
              <li key={k}>
                <button type="button" role="checkbox" aria-checked={on} disabled={auto} onClick={() => actions.setProfileCheck(k, !on, t(`profileChecks.${k}`))} className="adm-press flex items-center gap-3 rounded-lg px-1 py-1.5 text-left hover:bg-ink/4 disabled:hover:bg-transparent">
                  <Tick on={on} />
                  <span className="text-body text-ink">{t(`profileChecks.${k}`)}</span>
                  {auto && <span className="text-small text-muted">{t("auto")}</span>}
                </button>
                {k === "simpuloHandles" && (
                  <ul className="ml-9 flex flex-col gap-0.5">
                    {accounts
                      .filter((a) => a.type === "simpulo")
                      .map((a) => (
                        <li key={a.id}>
                          <button type="button" role="checkbox" aria-checked={a.handleSecured} onClick={() => actions.setChannelAccount(a, { handleSecured: !a.handleSecured }, t("profileChecks.simpuloHandles"))} className="adm-press flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-ink/4">
                            <Tick on={a.handleSecured} />
                            <span className="text-small text-ink">
                              {t(`platforms.${a.platform}`)} · {a.handle}
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenId(null)} title={open?.title ?? ""}>
        {open && <PieceSheet key={open.id} piece={open} onDeleted={() => setOpenId(null)} />}
      </Sheet>
    </div>
  );
}

function Tick({ on }: { on: boolean }) {
  return <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px]", on ? "border-ink bg-ink text-inverse" : "border-ink/30")}>{on && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}</span>;
}

function AccountCard({ account, posts, span }: { account: ChannelAccount; posts: ReturnType<typeof accountPosts>; span: { min: number; max: number } | null }) {
  const t = useTranslations("admin.marketing.channels");
  const Icon = SOCIAL_ICONS[account.platform].icon;
  const counts = countByKind(posts);
  const kindLabel = (k: GoalKind) => t(`${account.platform === "instagram" ? "kindsInstagram" : account.platform === "youtube" ? "kindsYoutube" : "kinds"}.${k}`);
  const goals = Object.entries(account.goals ?? {}) as [GoalKind, number][];
  return (
    <li className="flex flex-col gap-2 rounded-xl bg-(--adm-block) p-4">
      <div className="flex items-center gap-2">
        <Icon className="size-5 text-ink" />
        <span className="text-body font-semibold text-ink">
          {t(`platforms.${account.platform}`)} · {t(`types.${account.type}`)}
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-small text-ink">
          <span aria-hidden className={cn("size-2 rounded-full", STATUS_DOT[account.status])} />
          {t(`statuses.${account.status}`)}
        </span>
      </div>
      <p className="text-small text-muted">
        {account.handle} · {account.role}
      </p>
      <p className="text-small text-(--adm-label)">{t("week")}</p>
      {span ? (
        <p className="text-body tabular-nums text-ink">{t("phaseGoal", { actual: num(posts.length), min: span.min, max: span.max })}</p>
      ) : goals.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {goals.map(([k, target]) => (
            <li key={k} className="grid grid-cols-[6rem_minmax(0,1fr)_3.5rem] items-center gap-2" data-tooltip-info={`${kindLabel(k)}: ${t("goal", { actual: num(counts[k]), target: num(target) })}`}>
              <span className="text-small text-ink">{kindLabel(k)}</span>
              <span aria-hidden className="relative block h-2.5 rounded-[4px] bg-adm-chart-track">
                <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${Math.min(1, counts[k] / target) * 100}%` }} />
              </span>
              <span className="text-right text-small tabular-nums text-ink">{t("goal", { actual: num(counts[k]), target: num(target) })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">{t("noGoal", { count: num(posts.length) })}</p>
      )}
    </li>
  );
}

function Row({ type, monday, week, slots, onOpen, onPlan }: { type: AccountType; monday: string; week: ReturnType<typeof inWeek>; slots: typeof MACHINE_SLOTS; onOpen: (id: string) => void; onPlan: (account: AccountType, date: string, slot: (typeof MACHINE_SLOTS)[number]) => void }) {
  const t = useTranslations("admin.marketing.channels");
  const tf = useTranslations("admin.marketing.contentPlan");
  return (
    <>
      <span className="self-start px-1 pt-2 text-small font-semibold text-ink">{t(`types.${type}`)}</span>
      {Array.from({ length: 7 }, (_, i) => {
        const date = isoAdd(monday, i);
        const here = week.filter((p) => p.date === date && (accountOf(p) === type || accountOf(p) === "collab"));
        const slot = slots.find((s) => s.account === type && s.day === i);
        return (
          <div key={date} className="flex min-h-20 min-w-0 flex-col gap-1 rounded-lg bg-(--adm-block) p-1.5">
            {here.map((p) => (
              <button key={p.id} type="button" onClick={() => onOpen(p.id)} className="adm-press flex min-w-0 flex-col gap-0.5 rounded-md bg-(--adm-row-on) px-2 py-1.5 text-left hover:bg-(--adm-block-hover)">
                <span className="truncate text-small font-semibold text-(--adm-page-color)">
                  {tf(`formats.${p.format}`)}
                  {accountOf(p) === "collab" ? ` · ${tf("accounts.collab")}` : ""}
                </span>
                <span className="truncate text-small text-ink">{p.title}</span>
                <StageLabel stage={p.stage} />
              </button>
            ))}
            {slot && here.length === 0 && (
              <button type="button" onClick={() => onPlan(type, date, slot)} className="adm-press flex flex-1 flex-col items-start justify-center rounded-md border border-dashed border-ink/15 px-2 py-1.5 text-left hover:border-ink/30">
                <span className="text-small font-medium text-ink">{t("plan")}</span>
                <span className="text-small text-muted">{t(`slots.${slot.kind}`)}</span>
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
