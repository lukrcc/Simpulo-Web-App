"use client";

// The review of a House started from a Suggested House (CLAUDE.md "Suggested Houses haben keine eigene Seite"): the last step of Start a House
// (/start?template=<id>&step=review). What came from the proposal only shows (title, picture, description, tags, vibe, city); the exact dates,
// the spots, the budget range per person and how people join can change here – everything else through Back. The place isn't chosen yet ("pick it
// later, alone or with your crew"); the host lives in the House. The very first House: "I agree to the Host terms". An incomplete profile: the
// missing parts right here. "Publish House →" sits in the flow's bar (publishRef); after it TemplatePublished (Copy link · Invite people · View).
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { BIO_MAX } from "@/components/profile/ProfileCard";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { Input, Textarea } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { copyText } from "@/lib/clipboard";
import { clockIso } from "@/lib/clock";
import { consentRecords, useConsentVersions } from "@/lib/consent";
import { publicHouseLink } from "@/lib/links";
import { START_SPOTS } from "@/lib/startSuggested";
import { useStore } from "@/lib/store";
import type { Currency, Stay, User } from "@/lib/types";
import { nightsBetween } from "@/lib/utils";
import type { FormState } from "./model";

const LANGUAGES = ["English", "German", "Spanish", "French", "Portuguese", "Italian"] as const;

type Missing = "photo" | "name" | "language" | "bio";
const missingOf = (u: Pick<User, "photos" | "name" | "languages" | "bio">): Missing[] => [
  ...(u.photos[0] ? [] : (["photo"] as const)),
  ...(u.name.trim() ? [] : (["name"] as const)),
  ...(u.languages.length > 0 ? [] : (["language"] as const)),
  ...(u.bio.trim() ? [] : (["bio"] as const)),
];

export function TemplateReview({
  form,
  patch,
  me,
  today,
  currency,
  placeLabel,
  publishRef,
  onPublish,
}: {
  form: FormState;
  patch: (changes: Partial<FormState>) => void;
  me: User | undefined;
  today: string;
  currency: Currency;
  /** "Canggu, Bali" */
  placeLabel: string;
  /** The flow's bar calls this ("Publish House →"). */
  publishRef: RefObject<() => void>;
  /** Makes the House (signed out: signs in first). */
  onPublish: () => void;
}) {
  const t = useTranslations("startHouse");
  const format = useFormat();
  const store = useStore();
  const versions = useConsentVersions();
  const firstHouse = me ? !store.stays.some((s) => s.hostId === me.id && !s.isExample) : false;
  const [terms, setTerms] = useState(false);
  // The profile's missing parts, filled in right here (saved with "Publish").
  const [missingAtStart] = useState<Missing[]>(() => (me ? missingOf(me) : []));
  const [photo, setPhoto] = useState("");
  const [name, setName] = useState(me?.name ?? "");
  const [languages, setLanguages] = useState<string[]>(me?.languages ?? []);
  const [bio, setBio] = useState(me?.bio ?? "");
  const [tried, setTried] = useState(false);

  const budgetMin = Math.round(Number(form.budgetMin));
  const budgetMax = Math.round(Number(form.budgetMax));
  const errors = {
    dates: !form.startDate || !form.endDate || (today !== "" && form.startDate < today) || nightsBetween(form.startDate, form.endDate) < 1,
    budget: !(budgetMin > 0 && budgetMax >= budgetMin),
    terms: firstHouse && !terms,
    photo: missingAtStart.includes("photo") && !photo,
    name: missingAtStart.includes("name") && !name.trim(),
    language: missingAtStart.includes("language") && languages.length === 0,
    bio: missingAtStart.includes("bio") && !bio.trim(),
  };
  const valid = !Object.values(errors).some(Boolean);

  const publish = () => {
    setTried(true);
    if (!me) return onPublish();
    if (!valid) return;
    if (missingAtStart.length > 0) store.updateCurrentUser({ ...(photo && { photos: [photo, ...me.photos] }), name: name.trim(), languages, bio: bio.trim() });
    if (firstHouse) store.agree(consentRecords(["hostCode"], versions, clockIso()));
    onPublish();
  };
  useEffect(() => {
    publishRef.current = publish;
  });

  const flag = (on: boolean) => tried && on;
  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" && setPhoto(reader.result);
    reader.readAsDataURL(file);
  };
  const setDates = (start: string, end: string) => patch({ datesMode: "exact", startDate: start, endDate: end, month: start.slice(0, 7), monthEnd: "" });
  const vibe = [form.lifestyle ? form.lifestyle[0].toUpperCase() + form.lifestyle.slice(1) : null, form.vibe ? format.vibe(form.vibe) : null].filter(Boolean).join(" · ");
  const takenOver: [string, ReactNode][] = [
    [t("taken.title"), form.title],
    [t("taken.photo"), t("taken.photoValue", { count: form.photos.length })],
    ...(form.whyText.trim() ? ([[t("taken.description"), <span key="d" className="line-clamp-2">{form.whyText}</span>]] as [string, ReactNode][]) : []),
    ...(form.tags.length ? ([[t("taken.tags"), form.tags.join(" · ")]] as [string, ReactNode][]) : []),
    ...(vibe ? ([[t("taken.vibe"), vibe]] as [string, ReactNode][]) : []),
    [t("taken.city"), placeLabel],
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* From the proposal – shown, not edited (Back reaches every step). */}
      <section aria-labelledby="start-taken" className="flex items-start gap-4">
        {form.photos[0] && (
          <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-(--fill)">
            <Img src={form.photos[0]} alt="" fill sizes="64px" className="object-cover" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 id="start-taken" className="text-small font-semibold text-muted">{t("takenTitle")}</h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {takenOver.map(([label, value]) => (
              <li key={label} className="flex items-start gap-2 text-body">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={2.5} />
                <span className="w-24 shrink-0 text-muted">{label}</span>
                <span className="min-w-0 text-ink">{value}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* No place yet – picked after publishing. The host lives in the House. */}
      <div className="flex flex-col gap-1">
        <p className="text-body text-ink">{t("placeLine")}</p>
        <p className="text-small text-muted">{t("hostNote")}</p>
      </div>

      {/* What you can change. */}
      <section aria-labelledby="start-yours" className="flex flex-col gap-4">
        <h2 id="start-yours" className="text-small font-semibold text-muted">{t("yoursTitle")}</h2>
        <Field label={t("dates")} error={flag(errors.dates) ? t("errors.dates") : undefined}>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" aria-label={t("from")} value={form.startDate} min={today || undefined} onChange={(e) => setDates(e.target.value, form.endDate)} aria-invalid={flag(errors.dates) || undefined} />
            <Input type="date" aria-label={t("to")} value={form.endDate} min={form.startDate || today || undefined} onChange={(e) => setDates(form.startDate, e.target.value)} aria-invalid={flag(errors.dates) || undefined} />
          </div>
        </Field>
        <Field label={t("spots")}>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: START_SPOTS.max - START_SPOTS.min + 1 }, (_, i) => START_SPOTS.min + i).map((n) => (
              <PanelCapsule key={n} type="button" on={form.spotsTotal === n} aria-pressed={form.spotsTotal === n} onClick={() => patch({ spotsTotal: n })} className="min-w-10 tabular-nums">
                {n}
              </PanelCapsule>
            ))}
          </div>
        </Field>
        <Field label={t("budget", { currency })} error={flag(errors.budget) ? t("errors.budget") : undefined} hint={t("budgetHint")}>
          <div className="grid grid-cols-2 gap-2">
            <Input inputMode="numeric" aria-label={t("budgetMin")} placeholder={t("budgetMin")} value={form.budgetMin} onChange={(e) => patch({ budgetMin: e.target.value.replace(/[^\d]/g, ""), budgetTbd: false })} aria-invalid={flag(errors.budget) || undefined} />
            <Input inputMode="numeric" aria-label={t("budgetMax")} placeholder={t("budgetMax")} value={form.budgetMax} onChange={(e) => patch({ budgetMax: e.target.value.replace(/[^\d]/g, ""), budgetTbd: false })} aria-invalid={flag(errors.budget) || undefined} />
          </div>
        </Field>
        <Field label={t("join")}>
          <div className="flex flex-wrap gap-2">
            {(["request", "instant"] as const).map((mode) => (
              <PanelCapsule key={mode} type="button" on={form.joinMode === mode} aria-pressed={form.joinMode === mode} onClick={() => patch({ joinMode: mode })}>
                {t(`joinModes.${mode}`)}
              </PanelCapsule>
            ))}
          </div>
        </Field>
      </section>

      {/* An incomplete profile: the missing parts, here. */}
      {missingAtStart.length > 0 && (
        <section aria-labelledby="start-profile" className="flex flex-col gap-4 rounded-2xl bg-(--create-option) p-4">
          <div>
            <h2 id="start-profile" className="text-body font-semibold text-ink">{t("profile.title")}</h2>
            <p className="text-small text-muted">{t("profile.text")}</p>
          </div>
          {missingAtStart.includes("photo") && (
            <Field label={t("profile.photo")} error={flag(errors.photo) ? t("errors.required") : undefined}>
              <label className="flex cursor-pointer items-center gap-3">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-(--fill)">{photo && <Img src={photo} alt="" fill sizes="56px" className="object-cover" />}</span>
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
                  <Link href="/terms" target="_blank" className="font-semibold underline underline-offset-4">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          {flag(errors.terms) && <p className="mt-1 text-small text-danger">{t("errors.terms")}</p>}
        </div>
      )}

      {tried && !valid && (
        <p role="alert" className="text-small text-danger">
          {t("errors.summary")}
        </p>
      )}
    </div>
  );
}

/** After publishing: "Your House is live 🎉" with Copy link · Invite people · View House. */
export function TemplatePublished({ stay, me }: { stay: Stay; me: User | undefined }) {
  const t = useTranslations("startHouse");
  const router = useRouter();
  const showToast = useToast();
  const copy = async () => {
    try {
      await copyText(new URL(publicHouseLink(stay.slug, me?.id), window.location.origin).toString());
      showToast(t("done.copied"));
    } catch {}
  };
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-center gap-4 py-16 text-center">
      <p className="text-h1 text-ink">{t("done.title")}</p>
      <p className="text-body text-muted">{t("done.text")}</p>
      <div className="flex w-full flex-col gap-2">
        <Button type="button" variant="primary" onClick={copy}>
          {t("done.copy")}
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.push(`/h/${stay.id}?focus=invite`)}>
          {t("done.invite")}
        </Button>
        <Button type="button" variant="tertiary" onClick={() => router.push(`/house/${stay.slug}`)}>
          {t("done.view")}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-small font-medium text-ink">{label}</p>
      {children}
      {hint && !error && <p className="mt-1 text-small text-muted">{hint}</p>}
      {error && <p className="mt-1 text-small text-danger">{error}</p>}
    </div>
  );
}
