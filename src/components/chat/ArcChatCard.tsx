"use client";

// A Simpulo card in the House chat (CLAUDE.md "Bogen"): an arc step that's due (config/arc.ts, lib/arc.ts) – sender "Simpulo", title, a short
// text, its action (opens the tab that keeps the result, ?tab=…&arc=…) and "Skip". Done: "Done · 4 of 5". Never stored as a message: the
// list adds it when it's due. Signals only (seen, done, skipped) – never what anyone wrote.
import { GroupPhotoForm, MemoryCard } from "@/components/stay/GroupPhoto";
import { againHref } from "@/components/create/model";
import Link from "next/link";
import { withEntry } from "@/config/open-house-entries";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/format";
import { useEffect, useState } from "react";
import { buttonStyles } from "@/components/ui/ActionButton";
import { ARC_STEPS } from "@/config/arc";
import { track } from "@/lib/analytics";
import { agreementOf, arcStateOf, crewDoneCount } from "@/lib/arc";
import { getCrew, useStore } from "@/lib/store";
import { KNOWN_FOR, KNOWN_FOR_PER_PERSON, type KnownForTag } from "@/config/living";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SimpuloAvatar } from "./SimpuloAvatar";
import type { Stay } from "@/lib/types";
import { AgreementPanel, ArrivedPanel, FirstNightPanel } from "@/components/stay/ArcArrival";
import { DayMomentPanel, PeakPanel } from "@/components/stay/ArcMiddle";
import { ChosenLink, ClosingPanel, useChosenTitle } from "@/components/stay/ArcGoodbye";
import { AlbumAsk, AlbumReady } from "@/components/stay/Album";
import { DoItAgainPanel } from "@/components/stay/ArcAfterwards";
import { cn, firstName } from "@/lib/utils";

/** Cards already counted as seen in this page load (memory only). */
const seenCards = new Set<string>();

export function ArcChatCard({ stay, stepId, at, now }: { stay: Stay; stepId: string; at: number; now: number }) {
  const t = useTranslations("house.arc");
  const tThread = useTranslations("messages.thread");
  const fmt = useFormat();
  const store = useStore();
  const step = ARC_STEPS.find((s) => s.id === stepId);
  const me = store.users.find((u) => u.id === store.currentUserId);
  const state = arcStateOf(me, stay.id, stepId);
  // "You and Ana chose each other" – the card names the people (only mutual choices).
  const chosenTitle = useChosenTitle(stay);

  // "Card seen" once per House and step and page load (a signal, data point arc.cardSeen) – kept in memory, nothing stored.
  useEffect(() => {
    const key = `${stay.id}:${stepId}`;
    if (seenCards.has(key)) return;
    seenCards.add(key);
    track("arc_card_seen", { house: stay.id, step: stepId });
  }, [stay.id, stepId]);

  if (!step) return null;
  const count = crewDoneCount(store, stay, stepId, at, now);
  const isHost = stay.hostId === store.currentUserId;
  // Three steps act right in the card: "I'm here", the first night's cards, the House agreement's votes.
  // …and the moment of the day and the high point's proposal (a vote each), and the closing circle's cards.
  const inline =
    stepId === "arrive" ? (
      <ArrivedPanel stay={stay} compact />
    ) : stepId === "firstNight" ? (
      <FirstNightPanel stay={stay} isHost={isHost} />
    ) : stepId === "agreement" ? (
      <AgreementPanel stay={stay} isHost={isHost} compact />
    ) : stepId === "moment" ? (
      <DayMomentPanel stay={stay} at={at} />
    ) : stepId === "peakVote" ? (
      <PeakPanel stay={stay} isHost={isHost} compact />
    ) : stepId === "groupPhoto" ? (
      stay.groupPhoto ? <MemoryCard stay={stay} /> : <GroupPhotoForm stay={stay} compact />
    ) : stepId === "closing" ? (
      <ClosingPanel stay={stay} isHost={isHost} compact />
    ) : stepId === "chosen" ? (
      <ChosenLink />
    ) : stepId === "albumReady" ? (
      <AlbumReady stay={stay} />
    ) : stepId === "whoLived" ? (
      <WhoLivedPanel stay={stay} done={state === "done"} />
    ) : stepId === "nod" ? (
      <NodPanel stay={stay} done={state === "done"} />
    ) : stepId === "doItAgain" ? (
      <DoItAgainPanel stay={stay} compact />
    ) : stepId === "nextHouse" ? (
      // 28 days before the end: Open a House from this one, the crew invited (CLAUDE.md "Einstiege in Open a House" e).
      <Link href={withEntry(againHref(stay.id), "chatNext")} className={cn(buttonStyles("primary", "sm"), "self-center")}>
        {t("steps.nextHouse.action")}
      </Link>
    ) : stepId === "anniversary" ? (
      // A year on: the album and "Do it again" (the old crew picked in Fill your House) – no skip needed, it's a hello.
      <div className="flex flex-wrap gap-2">
        <Link href={`/h/${stay.id}?tab=moments`} className={buttonStyles("primary", "sm")}>
          {t("steps.anniversary.action")}
        </Link>
        <Link href={againHref(stay.id)} className={buttonStyles("secondary", "sm")}>
          {t("steps.anniversary.doItAgain")}
        </Link>
      </div>
    ) : null;
  const href = `/h/${stay.id}?tab=${step.tab}&arc=${stepId}`;
  return (
    // A Simpulo card (CLAUDE.md "Messages – harte Kante oben"): centred, white (dark the raised surface) – orange only in the dot and the word
    // "simpulo" (lower case, the wordmark's spelling, 13px semibold); the title in the primary colour, the text grey, the primary button
    // graphite, "Skip" a text button.
    // CLAUDE.md "Messages: Simpulo-Mitteilungen und Aktions-Karten dunkel": the dark band's ground, radius 24, centred, at most 520px; the head
    // the wordmark "simpulo." (white, the orange dot – like the logo); title and text light, the main button white with dark text, "Skip" a
    // light text button, the progress ("1 of 3") in the light secondary colour.
    // CLAUDE.md "Messages – Kopfzeile, ausklappbare Leiste, System-Karten leichter": a light card (.chat-card), the head like a person's
    // message – the S avatar, "Simpulo", the time; no wordmark. ONE black main button, "Skip" a text button.
    <div data-arc-card={stepId} className="chat-card mx-auto my-3 w-full max-w-[520px] p-5 text-center">
      <p className="flex items-center justify-center gap-2 text-small font-semibold text-ink">
        <SimpuloAvatar size={24} />
        {tThread("simpuloName")}
        <span className="font-normal tabular-nums text-muted">{fmt.time(new Date(at).toISOString())}</span>
      </p>
      <p className="mt-1.5 text-body font-semibold text-ink">{stepId === "chosen" && chosenTitle ? chosenTitle : t(`steps.${stepId}.title` as "steps.welcome.title", { title: stay.title })}</p>
      <p className="mt-0.5 text-small text-muted">{t(`steps.${stepId}.text` as "steps.welcome.text")}</p>
      {inline && (
        <div className="mt-3 flex flex-col gap-2">
          {inline}
          {state === "open" && stepId !== "chosen" && stepId !== "albumReady" && stepId !== "anniversary" && !(stepId === "agreement" && agreementOf(store, stay, now).closed) && (
            <button
              type="button"
              onClick={() => {
                store.setArcStep(stay.id, stepId, "skipped");
                track("arc_step_skipped", { house: stay.id, step: stepId });
              }}
              className={cn(buttonStyles("tertiary", "sm"), "self-start")}
            >
              {t("skip")}
            </button>
          )}
        </div>
      )}
      <div className={cn("mt-3 flex flex-wrap items-center justify-center gap-2", inline && "hidden")}>
        {state === "open" ? (
          <>
            <Link href={href} className={buttonStyles("primary", "sm")}>
              {t(`steps.${stepId}.action` as "steps.welcome.action")}
            </Link>
            <button
              type="button"
              onClick={() => {
                store.setArcStep(stay.id, stepId, "skipped");
                track("arc_step_skipped", { house: stay.id, step: stepId });
              }}
              className={buttonStyles("tertiary", "sm")}
            >
              {t("skip")}
            </button>
          </>
        ) : (
          <Link href={href} className={cn("text-small font-semibold underline-offset-4 hover:underline", state === "done" ? "text-ink" : "text-muted")}>
            {state === "done" ? t("done", { done: count.done, of: count.of }) : t("skipped")}
          </Link>
        )}
        {state === "open" && count.done > 0 && <span className="text-small text-muted">{t("done", { done: count.done, of: count.of })}</span>}
      </div>
      {/* The last evening and the day after: "Add 3 photos to the album" – inside the card (one Simpulo card a day). */}
      {(stepId === "closing" || stepId === "again") && (
        <div className="mt-3">
          <AlbumAsk stay={stay} />
        </div>
      )}
    </div>
  );
}

/**
 * "Who lived here?" (CLAUDE.md "Profile luftiger"): only the host, on moving out – the crew with everyone ticked; untick who wasn't really
 * there. "Save": Lived with comes by itself for everyone ticked (and at least LIVED_WITH_MIN_DAYS together), never for the unticked.
 */
function WhoLivedPanel({ stay, done }: { stay: Stay; done: boolean }) {
  const t = useTranslations("house.arc.whoLived");
  const store = useStore();
  const me = store.currentUserId;
  const crew = getCrew(store, stay).filter((u) => u.id !== me);
  const [left, setLeft] = useState<string[]>(stay.notLivedHere ?? []);
  if (done) return <p className="text-small font-semibold text-ink">{t("saved")}</p>;
  return (
    <div data-who-lived className="flex flex-col gap-1 text-left">
      {crew.map((u) => {
        const on = !left.includes(u.id);
        return (
          <label key={u.id} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-(--fill)">
            <input type="checkbox" checked={on} onChange={() => setLeft((l) => (on ? [...l, u.id] : l.filter((x) => x !== u.id)))} className="size-4 accent-(--text)" />
            <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={28} className="size-7" />
            <span className="text-body text-ink">{firstName(u)}</span>
          </label>
        );
      })}
      <button type="button" onClick={() => store.setWhoLived(stay.id, left)} className={cn(buttonStyles("primary", "sm"), "mt-2 self-center")}>
        {t("save")}
      </button>
    </div>
  );
}

/**
 * "Give your crew a nod" (CLAUDE.md "Profil: Wie ist es, mit dieser Person zu wohnen?"): each housemate with up to two positive labels to
 * tap – nothing negative, nothing required; "Send" adds them to their Known for. Once sent, a thank-you line.
 */
function NodPanel({ stay, done }: { stay: Stay; done: boolean }) {
  const tk = useTranslations("profile.knownFor");
  const store = useStore();
  const me = store.currentUserId;
  const crew = getCrew(store, stay).filter((u) => u.id !== me);
  const [picked, setPicked] = useState<Record<string, KnownForTag[]>>({});
  if (done) return <p className="text-small font-semibold text-ink">{tk("nodSent")}</p>;
  const toggle = (id: string, tag: KnownForTag) =>
    setPicked((p) => {
      const now = p[id] ?? [];
      const next = now.includes(tag) ? now.filter((x) => x !== tag) : now.length < KNOWN_FOR_PER_PERSON ? [...now, tag] : now;
      return { ...p, [id]: next };
    });
  const any = Object.values(picked).some((x) => x.length > 0);
  return (
    <div data-nod-panel className="flex flex-col gap-3 text-left">
      {crew.map((u) => (
        <div key={u.id} className="flex flex-col gap-1.5">
          <p className="flex items-center gap-2 text-small font-semibold text-ink">
            <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={24} className="size-6" />
            {firstName(u)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {KNOWN_FOR.map((tag) => {
              const on = (picked[u.id] ?? []).includes(tag);
              const full = !on && (picked[u.id]?.length ?? 0) >= KNOWN_FOR_PER_PERSON;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  disabled={full}
                  onClick={() => toggle(u.id, tag)}
                  className={cn("press rounded-full px-3 py-1 text-small transition-colors duration-150 disabled:opacity-40", on ? "bg-ink text-inverse" : "bg-(--fill) text-ink hover:bg-ink/8")}
                >
                  {tk(`tags.${tag}`)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <button type="button" disabled={!any} onClick={() => store.giveNods(stay.id, picked)} className={cn(buttonStyles("primary", "sm"), "self-center")}>
        {tk("nodSave")}
      </button>
    </div>
  );
}
