"use client";

// /owners (CLAUDE.md "Owner-Akquise"): owners learn about Simpulo without meeting anyone and apply themselves. A calm head, three cards (how it
// works · what owners get · what we look for) and the application form. An application lands in the owner pipeline as "Bewerbung" with the
// channel "/owners" (lib/admin/store.ts addOwnerLead) – only then does the email flow start (mock). After sending: a calm confirmation.
import { useTranslations, useMessages } from "next-intl";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import { PLACES_OWNER } from "@/lib/flags";
import { cn } from "@/lib/utils";
import { Input, Textarea } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { addOwnerLead } from "@/lib/admin/store";
import { OWNER_PLACE_TYPES, type OwnerPlaceType } from "@/lib/data/ownerLeads";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function OwnersPage() {
  const t = useTranslations("ownersPage");
  const messages = useMessages() as unknown as { ownersPage: { hero: { benefits: { title: string; text: string }[] }; how: { steps: string[] }; get: { items: string[] }; look: { items: string[] } } };
  const m = messages.ownersPage;
  const cards = [
    { key: "how", title: t("how.title"), items: m.how.steps, ordered: true },
    { key: "get", title: t("get.title"), items: m.get.items, ordered: false },
    { key: "look", title: t("look.title"), items: m.look.items, ordered: false },
  ];
  return (
    <Container className="pb-(--section-gap) pt-10 md:pt-16">
      <header className="max-w-[680px]">
        <h1 className="text-h1 text-ink">{t("title")}</h1>
        <p className="mt-3 text-body-lg text-muted">{PLACES_OWNER ? t("hero.line") : t("sub")}</p>
        {/* The owners' area (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): straight into the onboarding – /places/new asks to log in first. */}
        {PLACES_OWNER && (
          <Link href="/places/new" className={cn(buttonStyles("primary"), "mt-6")}>
            {t("hero.cta")}
          </Link>
        )}
      </header>
      {PLACES_OWNER && (
        <ul className="mt-(--section-gap) grid gap-(--card-gap) md:grid-cols-3">
          {m.hero.benefits.map((b) => (
            <li key={b.title} className="flex flex-col gap-2 rounded-(--card-radius) bg-(--surface) p-6 shadow-(--shadow-card)">
              <h2 className="text-h3 text-ink">{b.title}</h2>
              <p className="text-body text-muted">{b.text}</p>
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-(--section-gap) grid gap-(--card-gap) md:grid-cols-3">
        {cards.map((c) => (
          <li key={c.key} className="flex flex-col gap-4 rounded-(--card-radius) bg-(--raised-plain) p-6">
            <h2 className="text-h3 text-ink">{c.title}</h2>
            <ul className="flex flex-col gap-2.5">
              {c.items.map((item, i) => (
                <li key={item} className="flex gap-3 text-body text-ink">
                  <span aria-hidden className="w-5 shrink-0 text-muted">{c.ordered ? `${i + 1}` : "·"}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <ApplyForm />
    </Container>
  );
}

function ApplyForm() {
  const t = useTranslations("ownersPage.form");
  const td = useTranslations("ownersPage.done");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState<OwnerPlaceType>("house");
  const [bedrooms, setBedrooms] = useState("");
  const [link, setLink] = useState("");
  const [kind, setKind] = useState<"owner" | "agency">("owner");
  const [properties, setProperties] = useState("");
  const [message, setMessage] = useState("");
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  const valid = name.trim() && EMAIL.test(email.trim()) && country.trim() && city.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!valid) return;
    addOwnerLead({
      name: name.trim(),
      email: email.trim(),
      country: country.trim(),
      city: city.trim(),
      type,
      kind,
      ...(Number(bedrooms) > 0 && { bedrooms: Math.round(Number(bedrooms)) }),
      ...(kind === "agency" && Number(properties) > 0 && { properties: Math.round(Number(properties)) }),
      ...(link.trim() && { link: link.trim() }),
      ...(message.trim() && { message: message.trim().slice(0, 1000) }),
    });
    setSent(true);
  };

  if (sent)
    return (
      <section role="status" className="mt-(--section-gap) max-w-[680px] rounded-(--card-radius) bg-(--raised-plain) p-8">
        <h2 className="text-h2 text-ink">{td("title")}</h2>
        <p className="mt-3 text-body-lg text-muted">{td("text")}</p>
      </section>
    );

  const label = (text: string, optional = false) => (
    <span className="text-small font-semibold text-ink">
      {text}
      {optional && <span className="font-normal text-muted"> · {t("optional")}</span>}
    </span>
  );
  return (
    <form onSubmit={submit} noValidate className="mt-(--section-gap) max-w-[680px] rounded-(--card-radius) bg-(--raised-plain) p-6 md:p-8">
      <h2 className="text-h2 text-ink">{t("title")}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          {label(t("name"))}
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={tried && !name.trim()} />
        </label>
        <label className="flex flex-col gap-2">
          {label(t("email"))}
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={tried && !EMAIL.test(email.trim())} />
        </label>
        <label className="flex flex-col gap-2">
          {label(t("country"))}
          <Input value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country-name" aria-invalid={tried && !country.trim()} />
        </label>
        <label className="flex flex-col gap-2">
          {label(t("city"))}
          <Input value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={tried && !city.trim()} />
        </label>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        {label(t("type"))}
        <div role="group" aria-label={t("type")} className="flex flex-wrap gap-2">
          {OWNER_PLACE_TYPES.map((v) => (
            <PanelCapsule key={v} on={type === v} aria-pressed={type === v} onClick={() => setType(v)}>
              {t(`types.${v}`)}
            </PanelCapsule>
          ))}
        </div>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          {label(t("bedrooms"))}
          <Input type="number" inputMode="numeric" min={1} max={30} value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} />
        </label>
        <label className="flex flex-col gap-2">
          {label(t("link"), true)}
          <Input type="url" inputMode="url" placeholder={t("linkPlaceholder")} value={link} onChange={(e) => setLink(e.target.value)} />
        </label>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        {label(t("who"))}
        <div role="group" aria-label={t("who")} className="flex flex-wrap gap-2">
          <PanelCapsule on={kind === "owner"} aria-pressed={kind === "owner"} onClick={() => setKind("owner")}>
            {t("owner")}
          </PanelCapsule>
          <PanelCapsule on={kind === "agency"} aria-pressed={kind === "agency"} onClick={() => setKind("agency")}>
            {t("agency")}
          </PanelCapsule>
        </div>
      </div>
      {kind === "agency" && (
        <label className="mt-5 flex max-w-xs flex-col gap-2">
          {label(t("properties"))}
          <Input type="number" inputMode="numeric" min={1} value={properties} onChange={(e) => setProperties(e.target.value)} />
        </label>
      )}
      <label className="mt-5 flex flex-col gap-2">
        {label(t("message"), true)}
        <Textarea rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      {tried && !valid && <p role="alert" className="mt-4 text-small text-danger">{t("invalid")}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button type="submit">{t("send")}</Button>
        <span className="text-small text-muted">{t("consent")}</span>
      </div>
    </form>
  );
}
