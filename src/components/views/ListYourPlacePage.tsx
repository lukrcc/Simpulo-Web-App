"use client";

// /list-your-place (CLAUDE.md "List your place"): the public page for owners – no login to read it. Hero "List your place on Simpulo" with
// "Start listing →" (the existing place flow /places/new; logged out it asks to sign in first), three cards (0 % · Whole months · Real people),
// "How it works" in four steps, a price calculator (you get · crews pay · on Airbnb you'd get ~) and a short FAQ. Words in en.ts listYourPlace.*.
import { CalendarRange, Percent, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useStore } from "@/lib/store";
import { useSetViewMode } from "@/lib/viewMode";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { Input } from "@/components/ui/Input";
import { FEE_MODEL } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { feeForMonth } from "@/lib/fees";

const CARDS = [
  { key: "zero", icon: Percent },
  { key: "months", icon: CalendarRange },
  { key: "people", icon: Users },
] as const;
const STEPS = ["list", "review", "request", "paid"] as const;
const FAQ = ["fee", "airbnb", "cancel"] as const;

export function ListYourPlacePage() {
  const t = useTranslations("listYourPlace");
  const f = useFormat();
  const router = useRouter();
  const store = useStore();
  const requireAuth = useRequireAuth();
  const setViewMode = useSetViewMode();
  // "Start listing" (CLAUDE.md "Einstieg für Besitzer"): signed in straight into the place flow in the Owner view; signed out the sign-in first
  // (reason "listPlace": only photo + name), then the same – new or existing account alike. The flow sets the Owner view itself too.
  const start = () => {
    if (store.currentUserId) {
      setViewMode("owner");
      router.push("/places/new");
    } else requireAuth(() => router.push("/places/new"), { reason: "listPlace" });
  };
  const [price, setPrice] = useState("3000");
  const amount = Number(price.replace(/[^\d]/g, "")) || 0;
  const crewsPay = Math.round(amount + feeForMonth(1, amount));
  const airbnb = Math.round(amount * FEE_MODEL.airbnbOwnerShare);
  return (
    <div data-list-your-place className="pb-16">
      <Container className="flex flex-col items-start gap-5 pt-10 md:pt-16">
        <h1 className="stage-title max-w-[16ch] text-ink">{t("title")}</h1>
        <p className="max-w-[560px] text-body-lg text-muted">{t("sub")}</p>
        <Button onClick={start}>{t("start")} →</Button>
      </Container>

      <Container className="mt-(--space-section)">
        <ul className="grid gap-(--card-gap) md:grid-cols-3">
          {CARDS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex flex-col gap-3 rounded-(--card-radius) bg-(--fill) p-6">
              <span className="grid size-11 place-items-center rounded-full bg-(--brand-action)/12 text-(--brand-action-fill)">
                <Icon aria-hidden className="size-5" />
              </span>
              <h2 className="text-h3 text-ink">{t(`cards.${key}.title`)}</h2>
              <p className="text-body text-muted">{t(`cards.${key}.text`)}</p>
            </li>
          ))}
        </ul>
      </Container>

      <Container className="mt-(--space-section)">
        <h2 className="text-h2 text-ink">{t("howTitle")}</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-4">
          {STEPS.map((key, i) => (
            <li key={key} className="flex flex-col gap-2">
              <span className="grid size-9 place-items-center rounded-full bg-ink text-small font-semibold text-inverse tabular-nums">{i + 1}</span>
              <h3 className="text-body font-semibold text-ink">{t(`how.${key}.title`)}</h3>
              <p className="text-body text-muted">{t(`how.${key}.text`)}</p>
            </li>
          ))}
        </ol>
      </Container>

      <Container className="mt-(--space-section)">
        <section aria-labelledby="calc-title" className="rounded-(--card-radius) bg-(--fill) p-6 md:p-8">
          <h2 id="calc-title" className="text-h2 text-ink">{t("calcTitle")}</h2>
          <label className="mt-5 flex max-w-[320px] flex-col gap-2">
            <span className="text-small text-muted">{t("calcLabel")}</span>
            <Input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, "").slice(0, 7))} inputMode="numeric" />
          </label>
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-small text-muted">{t("youGet")}</dt>
              <dd className="text-h2 text-ink tabular-nums">{f.price(amount, "EUR")}</dd>
            </div>
            <div>
              <dt className="text-small text-muted">{t("crewsPay", { percent: FEE_MODEL.serviceFeePercent })}</dt>
              <dd className="text-h2 text-ink tabular-nums">{f.price(crewsPay, "EUR")}</dd>
            </div>
            <div>
              <dt className="text-small text-muted">{t("airbnb")}</dt>
              <dd className="text-h2 text-muted tabular-nums">~{f.price(airbnb, "EUR")}</dd>
            </div>
          </dl>
          <p className="mt-4 text-small text-muted">{t("calcNote")}</p>
        </section>
      </Container>

      <Container className="mt-(--space-section)">
        {/* "Owner FAQ" in the footer links here (#faq). */}
        <h2 id="faq" className="scroll-mt-24 text-h2 text-ink">{t("faqTitle")}</h2>
        <div className="mt-4 flex max-w-[680px] flex-col divide-y divide-ink/8">
          {FAQ.map((key) => (
            <details key={key} className="group py-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-body font-semibold text-ink">
                {t(`faq.${key}.q`)}
                <span aria-hidden className="text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-body text-muted">{t(`faq.${key}.a`)}</p>
            </details>
          ))}
        </div>
        <div className="mt-10">
          <Button onClick={start}>{t("start")} →</Button>
        </div>
      </Container>
    </div>
  );
}
