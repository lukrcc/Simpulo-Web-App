"use client";

// "Start this House" (CLAUDE.md "Suggested → Start this House"): a Suggested House taken over and published in two clicks – one sheet, no page
// change (the request's style; phones the full-height sheet). What comes from the proposal only shows with ✓ (title, photo, description, tags,
// vibe, city); only the dates, the spots (2–8), the budget per person and how people join can change. The very first House: "I agree to the
// Host terms". A profile without photo, first name, a language or a bio: "Complete your profile to host" with the missing fields right here.
// "Edit details" opens the full Open a House flow (?template=); "Publish House →" makes a real House (kind real, templateId, the host the
// signed-in person) – then "Your House is live 🎉" with Copy link · Invite people · View House. Mounted once in AppShell.
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { BIO_MAX } from "@/components/profile/ProfileCard";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { Input, Textarea } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PHONE_FOOTER, Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { useTodayIso } from "@/lib/birthDate";
import { copyText } from "@/lib/clipboard";
import { clockIso } from "@/lib/clock";
import { consentRecords, useConsentVersions } from "@/lib/consent";
import { publicHouseLink } from "@/lib/links";
import { closeStartHouse, openStartHouse, datesFromTemplate, nightsBetween, START_SPOTS, templateHref, useStartHouseOpen } from "@/lib/startSuggested";
import { getCurrentUser, useStore } from "@/lib/store";
import type { NewStayInput, Stay, User } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "Start this House" on a Suggested card or page: signed in the sheet opens at once, guests sign in first (then it opens). */
export function useStartHouse() {
  const requireAuth = useRequireAuth();
  return (stayId: string) => requireAuth(() => openStartHouse(stayId), { reason: "open" });
}

/** The Suggested card's hover action (top right, on touch always there): opens the sheet – never the card's link. */
export function StartHouseHover({ stayId }: { stayId: string }) {
  const t = useTranslations("startHouse");
  const start = useStartHouse();
  return (
    <button
      type="button"
      data-start-house
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(stayId);
      }}
      className="absolute right-4 top-4 z-30 rounded-full bg-(--image-badge) px-3 py-1.5 text-small font-semibold text-on-image opacity-0 backdrop-blur-md transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-(--focus-ring) pointer-coarse:opacity-100"
    >
      {t("open")}
    </button>
  );
}

const LANGUAGES = ["English", "German", "Spanish", "French", "Portuguese", "Italian"] as const;

export function StartHouseSheet() {
  const id = useStartHouseOpen();
  const store = useStore();
  const template = id ? store.stays.find((s) => s.id === id) : undefined;
  const me = getCurrentUser(store);
  const today = useTodayIso();
  // One form per opened proposal (a fresh one each time – the key resets it).
  return (
    <Sheet open={Boolean(template && me)} onClose={closeStartHouse} title={template?.title ?? ""} titleNode={template ? <Head template={template} /> : undefined} focusOverlay fullOnPhone>
      {template && me && today && <StartForm key={template.id} template={template} me={me} today={today} />}
    </Sheet>
  );
}

function Head({ template }: { template: Stay }) {
  const t = useTranslations("startHouse");
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-(--fill)">{template.photos?.[0] && <Img src={template.photos[0]} alt="" fill sizes="40px" className="object-cover" />}</span>
      <span className="min-w-0 truncate">{t("title", { title: template.title })}</span>
    </span>
  );
}

type Missing = "photo" | "name" | "language" | "bio";
const missingOf = (u: Pick<User, "photos" | "name" | "languages" | "bio">): Missing[] => [
  ...(u.photos[0] ? [] : (["photo"] as const)),
  ...(u.name.trim() ? [] : (["name"] as const)),
  ...(u.languages.length > 0 ? [] : (["language"] as const)),
  ...(u.bio.trim() ? [] : (["bio"] as const)),
];

function StartForm({ template, me, today }: { template: Stay; me: User; today: string }) {
  const t = useTranslations("startHouse");
  const format = useFormat();
  const store = useStore();
  const router = useRouter();
  const versions = useConsentVersions();
  const initial = datesFromTemplate(template, today);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [spots, setSpots] = useState(Math.min(START_SPOTS.max, Math.max(START_SPOTS.min, template.spotsTotal)));
  const [min, setMin] = useState(String(template.budgetPerPerson?.min ?? ""));
  const [max, setMax] = useState(String(template.budgetPerPerson?.max ?? ""));
  const [joinMode, setJoinMode] = useState<"request" | "instant">("request");
  const firstHouse = !store.stays.some((s) => s.hostId === me.id && !s.isExample);
  const [terms, setTerms] = useState(false);
  // The profile's missing parts, filled in right here (saved with "Publish").
  const missingAtStart = missingOf(me);
  const [photo, setPhoto] = useState("");
  const [name, setName] = useState(me.name);
  const [languages, setLanguages] = useState<string[]>(me.languages);
  const [bio, setBio] = useState(me.bio);
  const [tried, setTried] = useState(false);
  const [published, setPublished] = useState<string | null>(null);

  const currency = template.currency ?? "EUR";
  const budgetMin = Math.round(Number(min));
  const budgetMax = Math.round(Number(max));
  const errors = {
    dates: !start || !end || start < today || nightsBetween(start, end) < 1,
    budget: !(budgetMin > 0 && budgetMax >= budgetMin),
    terms: firstHouse && !terms,
    photo: missingAtStart.includes("photo") && !photo,
    name: missingAtStart.includes("name") && !name.trim(),
    language: missingAtStart.includes("language") && languages.length === 0,
    bio: missingAtStart.includes("bio") && !bio.trim(),
  };
  const valid = !Object.values(errors).some(Boolean);

  if (published) return <Published stayId={published} me={me} />;

  const publish = () => {
    setTried(true);
    if (!valid) return;
    if (missingAtStart.length > 0) store.updateCurrentUser({ ...(photo && { photos: [photo, ...me.photos] }), name: name.trim(), languages, bio: bio.trim() });
    if (firstHouse) store.agree(consentRecords(["hostCode"], versions, clockIso()));
    const input: NewStayInput = {
      title: template.title,
      city: template.city,
      region: template.region,
      startDate: start,
      endDate: end,
      spotsTotal: spots,
      vibe: template.vibe,
      language: template.language,
      pricePerPerson: template.pricePerPerson,
      budgetPerPerson: { min: budgetMin, max: budgetMax },
      accommodationLink: template.accommodationLink,
      crewGroupUrl: template.crewGroupUrl,
      accommodationStatus: "open",
      description: template.description,
      whyText: template.whyText,
      dayText: template.dayText,
      lookingForText: template.lookingForText,
      interests: template.interests,
      houseRules: template.houseRules,
      hostNote: template.hostNote,
      currency,
      photos: template.photos,
      lifestyle: template.lifestyle,
      tags: template.tags,
      kind: "real",
      templateId: template.id,
      joinMode,
    };
    const { id } = store.createStay(input);
    setPublished(id);
  };

  const flag = (on: boolean) => tried && on;
  const edit = () => {
    closeStartHouse();
    router.push(templateHref(template, { start, end, spots, min: budgetMin, max: budgetMax }));
  };
  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" && setPhoto(reader.result);
    reader.readAsDataURL(file);
  };
  const vibe = [template.lifestyle ? template.lifestyle[0].toUpperCase() + template.lifestyle.slice(1) : null, format.vibe(template.vibe)].filter(Boolean).join(" · ");
  const city = [template.location?.city ?? template.city, template.location?.country].filter(Boolean).join(", ");
  const takenOver: [string, ReactNode][] = [
    [t("taken.title"), template.title],
    [t("taken.photo"), t("taken.photoValue", { count: template.photos?.length ?? 0 })],
    ...(template.description ? ([[t("taken.description"), <span key="d" className="line-clamp-2">{template.description}</span>]] as [string, ReactNode][]) : []),
    ...(template.tags?.length ? ([[t("taken.tags"), template.tags.join(" · ")]] as [string, ReactNode][]) : []),
    [t("taken.vibe"), vibe],
    [t("taken.city"), city],
  ];

  return (
    <div className="flex min-h-full flex-col gap-6">
      {/* From the proposal – shown, not edited. */}
      <section aria-labelledby="start-taken">
        <h3 id="start-taken" className="text-small font-semibold text-muted">{t("takenTitle")}</h3>
        <ul className="mt-2 flex flex-col gap-1.5">
          {takenOver.map(([label, value]) => (
            <li key={label} className="flex items-start gap-2 text-body">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={2.5} />
              <span className="w-24 shrink-0 text-muted">{label}</span>
              <span className="min-w-0 text-ink">{value}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* What you can change. */}
      <section aria-labelledby="start-yours" className="flex flex-col gap-4">
        <h3 id="start-yours" className="text-small font-semibold text-muted">{t("yoursTitle")}</h3>
        <Field label={t("dates")} error={flag(errors.dates) ? t("errors.dates") : undefined}>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" aria-label={t("from")} value={start} min={today} onChange={(e) => setStart(e.target.value)} aria-invalid={flag(errors.dates) || undefined} />
            <Input type="date" aria-label={t("to")} value={end} min={start || today} onChange={(e) => setEnd(e.target.value)} aria-invalid={flag(errors.dates) || undefined} />
          </div>
        </Field>
        <Field label={t("spots")}>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: START_SPOTS.max - START_SPOTS.min + 1 }, (_, i) => START_SPOTS.min + i).map((n) => (
              <PanelCapsule key={n} type="button" on={spots === n} aria-pressed={spots === n} onClick={() => setSpots(n)} className="min-w-10 tabular-nums">
                {n}
              </PanelCapsule>
            ))}
          </div>
        </Field>
        <Field label={t("budget", { currency })} error={flag(errors.budget) ? t("errors.budget") : undefined}>
          <div className="grid grid-cols-2 gap-2">
            <Input inputMode="numeric" aria-label={t("budgetMin")} placeholder={t("budgetMin")} value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ""))} aria-invalid={flag(errors.budget) || undefined} />
            <Input inputMode="numeric" aria-label={t("budgetMax")} placeholder={t("budgetMax")} value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, ""))} aria-invalid={flag(errors.budget) || undefined} />
          </div>
        </Field>
        <Field label={t("join")}>
          <div className="flex flex-wrap gap-2">
            {(["request", "instant"] as const).map((mode) => (
              <PanelCapsule key={mode} type="button" on={joinMode === mode} aria-pressed={joinMode === mode} onClick={() => setJoinMode(mode)}>
                {t(`joinModes.${mode}`)}
              </PanelCapsule>
            ))}
          </div>
        </Field>
      </section>

      {/* An incomplete profile: the missing parts, here. */}
      {missingAtStart.length > 0 && (
        <section aria-labelledby="start-profile" className="flex flex-col gap-4 rounded-2xl bg-(--fill) p-4">
          <div>
            <h3 id="start-profile" className="text-body font-semibold text-ink">{t("profile.title")}</h3>
            <p className="text-small text-muted">{t("profile.text")}</p>
          </div>
          {missingAtStart.includes("photo") && (
            <Field label={t("profile.photo")} error={flag(errors.photo) ? t("errors.required") : undefined}>
              <label className="flex cursor-pointer items-center gap-3">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-(--surface)">{photo && <Img src={photo} alt="" fill sizes="56px" className="object-cover" />}</span>
                <span className="text-small font-semibold text-ink underline-offset-4 hover:underline">{t("profile.pickPhoto")}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
              </label>
            </Field>
          )}
          {missingAtStart.includes("name") && (
            <Field label={t("profile.name")} error={flag(errors.name) ? t("errors.required") : undefined}>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" aria-invalid={flag(errors.name) || undefined} />
            </Field>
          )}
          {missingAtStart.includes("language") && (
            <Field label={t("profile.languages")} error={flag(errors.language) ? t("errors.required") : undefined}>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((l) => (
                  <PanelCapsule key={l} type="button" on={languages.includes(l)} aria-pressed={languages.includes(l)} onClick={() => setLanguages((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]))}>
                    {l}
                  </PanelCapsule>
                ))}
              </div>
            </Field>
          )}
          {missingAtStart.includes("bio") && (
            <Field label={t("profile.bio")} error={flag(errors.bio) ? t("errors.required") : undefined}>
              <Textarea value={bio} maxLength={BIO_MAX} rows={2} onChange={(e) => setBio(e.target.value)} aria-invalid={flag(errors.bio) || undefined} />
            </Field>
          )}
        </section>
      )}

      {firstHouse && (
        <div>
          <label className="flex items-start gap-3 text-body text-ink">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 size-4 accent-(--text)" aria-invalid={flag(errors.terms) || undefined} />
            <span>
              {t.rich("terms", {
                link: (chunks) => (
                  <Link href="/legal/terms" target="_blank" className="font-semibold underline underline-offset-4">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          {flag(errors.terms) && <p className="mt-1 text-small text-danger">{t("errors.terms")}</p>}
        </div>
      )}

      <div className={cn("flex flex-wrap items-center justify-between gap-3 pt-2", PHONE_FOOTER)}>
        <Button type="button" variant="secondary" onClick={edit}>
          {t("edit")}
        </Button>
        <Button type="button" variant="primary" onClick={publish} aria-disabled={!valid || undefined} className={cn(!valid && "opacity-50")}>
          {t("publish")}
        </Button>
      </div>
      {tried && !valid && (
        <p role="alert" className="text-small text-danger">
          {t("errors.summary")}
        </p>
      )}
    </div>
  );
}

function Published({ stayId, me }: { stayId: string; me: User }) {
  const t = useTranslations("startHouse");
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const stay = store.stays.find((s) => s.id === stayId);
  const copy = async () => {
    if (!stay) return;
    try {
      await copyText(new URL(publicHouseLink(stay.slug, me.id), window.location.origin).toString());
      showToast(t("done.copied"));
    } catch {}
  };
  const go = (href: string) => {
    closeStartHouse();
    router.push(href);
  };
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <p className="text-h2 text-ink">{t("done.title")}</p>
      <p className="text-body text-muted">{t("done.text")}</p>
      <div className="flex w-full flex-col gap-2 sm:max-w-[360px]">
        <Button type="button" variant="primary" onClick={copy} disabled={!stay}>
          {t("done.copy")}
        </Button>
        <Button type="button" variant="secondary" onClick={() => go(`/h/${stayId}?focus=invite`)}>
          {t("done.invite")}
        </Button>
        <Button type="button" variant="tertiary" onClick={() => stay && go(`/house/${stay.slug}`)} disabled={!stay}>
          {t("done.view")}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-small font-medium text-ink">{label}</p>
      {children}
      {error && <p className="mt-1 text-small text-danger">{error}</p>}
    </div>
  );
}
