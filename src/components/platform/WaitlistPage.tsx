"use client";

// /waitlist (CLAUDE.md "Warteliste-Seite"; can go live on its own later): a calm page of its own – no header, no tab bar, no footer. The
// wordmark, one line of claim, the intent's questions (Where · When · Vibe) and the email with the required "Send me updates" (double opt-in
// stays) → "Join the waitlist". It writes the waitlist entry (lib/waitlistSignup → Admin › Wachstum › Warteliste) and an intent with source
// "waitlist" (lib/intents – no account, only the email; Admin › Intents shows it). Afterwards: "You're in. 38 people want Bali in March too."
// – the number from the intents. Open in every phase (no pre-launch gate any more).
import { MapPin, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState, type FormEvent } from "react";
import { PlaceCombobox } from "@/components/explore/PlaceCombobox";
import { useMonthName } from "@/components/explore/SearchFields";
import { Wordmark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/ActionButton";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { VIBES } from "@/lib/catalog";
import { saveIntent, useIntentState } from "@/lib/intents/store";
import type { Intent } from "@/lib/intents/types";
import type { Vibe } from "@/lib/mock";
import type { SearchPlace } from "@/lib/savedSearches";
import { useNow } from "@/lib/useNow";
import { joinWaitlist } from "@/lib/waitlistSignup";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_VIBES = 3;
const H = "text-small font-semibold text-ink";

export function WaitlistPage() {
  const t = useTranslations("waitlistPage");
  const tVibe = useTranslations("common.vibes");
  const id = useId();
  const monthName = useMonthName();
  const now = useNow();
  const { intents } = useIntentState();
  const [place, setPlace] = useState<SearchPlace | null>(null);
  const [anywhere, setAnywhere] = useState(false);
  const [month, setMonth] = useState<string | null>(null);
  const [vibes, setVibes] = useState<Vibe[]>([]);
  const [email, setEmail] = useState("");
  const [updates, setUpdates] = useState(false);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState<{ count: number; where: string; month: string } | "plain" | null>(null);
  const valid = EMAIL.test(email.trim());
  // The next 12 months – only once the browser's clock is there (first render none).
  const months = useMemo(
    () =>
      now === null
        ? []
        : Array.from({ length: 12 }, (_, i) => {
            const d = new Date(now);
            return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1)).toISOString().slice(0, 7);
          }),
    [now],
  );
  const toggleVibe = (v: Vibe) => setVibes((list) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < MAX_VIBES ? [...list, v] : list));

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid || !updates) return;
    const label = place?.name.split(",")[0] ?? null;
    const source = new URLSearchParams(window.location.search).get("src");
    const entry = joinWaitlist({ email, where: label, category: vibes[0] ?? null, month, consent: true, source: source ?? "waitlist", referredBy: null });
    // The same answers as an intent – source "waitlist", no account yet (lib/intents; Admin › Intents shows it).
    if (month) {
      const intent: Intent = {
        id: `int-wl-${entry.id}`,
        userId: "",
        email: entry.email,
        source: "waitlist",
        where: place ? { type: place.id.includes(":") ? "region" : "city", label: label ?? "" } : { type: "open", label: t("anywhere") },
        months: [month],
        durationWeeks: { min: 2, max: 8 },
        vibes,
        budget: { min: 0, max: 1_000_000, currency: "EUR" },
        visible: false,
        createdAt: new Date().toISOString(),
        status: "active",
      };
      saveIntent(intent);
    }
    // "38 people want Bali in March too": the other active intents for this place and month.
    if (label && month) {
      const count = intents.filter((i) => i.status === "active" && i.where.type !== "open" && i.where.label.toLowerCase() === label.toLowerCase() && i.months.includes(month)).length;
      setDone(count > 0 ? { count, where: label, month: monthName(month) } : "plain");
    } else setDone("plain");
  }

  return (
    <div data-waitlist-page className="flex min-h-svh flex-col items-center px-(--page-margin) py-16">
      <div className="flex w-full max-w-[520px] flex-col gap-10">
        <Wordmark size="lg" />
        {done ? (
          <div className="flex flex-col gap-3">
            <h1 className="text-h1 text-ink">{done === "plain" ? t("doneTitle") : t("doneMatch", { count: done.count, where: done.where, month: done.month })}</h1>
            <p className="text-body-lg text-muted">{t("doneConfirm")}</p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-8">
            <h1 className="stage-title text-ink">{t("claim")}</h1>

            {/* Where: a city or region – or open to anywhere. */}
            <section aria-labelledby={`${id}-where`} className="flex flex-col gap-3">
              <h2 id={`${id}-where`} className={H}>{t("whereQ")}</h2>
              {place ? (
                <span className="flex w-fit items-center gap-2 rounded-full bg-(--chip-bg) py-1.5 pl-3 pr-1.5 text-body text-ink">
                  <MapPin aria-hidden className="size-4" />
                  {place.name.split(",")[0]}
                  <button type="button" aria-label={t("change")} onClick={() => setPlace(null)} className="grid size-7 place-items-center rounded-full hover:bg-ink/8">
                    <X aria-hidden className="size-4" />
                  </button>
                </span>
              ) : (
                <>
                  {!anywhere && <PlaceCombobox id={`${id}-place`} label={t("whereQ")} placeholder={t("wherePlaceholderPlace")} limit={5} onPick={(p) => setPlace(p)} />}
                  <PanelCapsule on={anywhere} aria-pressed={anywhere} onClick={() => setAnywhere((a) => !a)} className="w-fit">
                    {t("anywhere")}
                  </PanelCapsule>
                </>
              )}
            </section>

            {/* When: one month of the next 12. */}
            <section aria-labelledby={`${id}-when`} className="flex flex-col gap-3">
              <h2 id={`${id}-when`} className={H}>{t("whenQ")}</h2>
              <div className="flex flex-wrap gap-2">
                {months.map((m) => (
                  <PanelCapsule key={m} on={month === m} aria-pressed={month === m} onClick={() => setMonth(month === m ? null : m)}>
                    {monthName(m, true)}
                  </PanelCapsule>
                ))}
              </div>
            </section>

            {/* Vibe: up to three. */}
            <section aria-labelledby={`${id}-vibe`} className="flex flex-col gap-3">
              <h2 id={`${id}-vibe`} className={H}>
                {t("vibeQ")} <span className="font-normal text-muted">· {t("vibeHint")}</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {VIBES.map(({ key }) => (
                  <PanelCapsule key={key} on={vibes.includes(key)} aria-pressed={vibes.includes(key)} onClick={() => toggleVibe(key)}>
                    {tVibe(key)}
                  </PanelCapsule>
                ))}
              </div>
            </section>

            {/* Email and the required opt-in. */}
            <label className="flex flex-col gap-2">
              <span className={H}>{t("email")}</span>
              <Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !valid} />
              {touched && !valid && <span className="text-small text-danger">{t("invalid")}</span>}
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={updates} onChange={(e) => setUpdates(e.target.checked)} className="mt-1 size-4 accent-(--text)" />
              <span>
                <span className="block text-body text-ink">{t("updates")}</span>
                <span className="block text-small text-muted">{t("updatesNote")}</span>
              </span>
            </label>
            <Button type="submit" disabled={!valid || !updates} className="w-full">
              {t("submit")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
