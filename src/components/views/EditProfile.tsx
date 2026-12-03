"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { GUEST_ONBOARDING, ONBOARDING_PHOTOS } from "@/config/onboarding";
import { markOnboardingThisLoad } from "@/lib/onboarding";
import { COMMUNITY_NEEDS, type CommunityNeed } from "@/config/depth";
import { useDepthChoice } from "@/config/platform";
import { CapsuleGroup } from "@/components/ui/CapsuleGroup";
import { BackLink } from "@/components/ui/BackButton";
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, Eye, Plus, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { VerifyIdSheet } from "@/components/account/VerifyIdSheet";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { FormField } from "@/components/form/FormLayout";
import { Container } from "@/components/layout/Container";
import { RequestRow } from "@/components/stay/HouseManageParts";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import { Avatar } from "@/components/ui/Avatar";
import { Combobox, type ComboOption } from "@/components/ui/Combobox";
import { Input, Textarea, inputStyles } from "@/components/ui/Input";
import { LanguageInput } from "@/components/ui/LanguageInput";
import { listItemStyles } from "@/components/ui/listSelection";
import { PhotoUploader } from "@/components/ui/PhotoUploader";
import { Sheet } from "@/components/ui/Sheet";
import { SOCIAL_ICONS } from "@/components/ui/socialIcons";
import { ProfilePreviewBody } from "@/components/views/ProfileView";
import { InForEditor, useInForLine } from "@/components/InFor";
import { activeInForOf } from "@/lib/inFor";
import { LIVING_EMOJI, LIVING_FIELDS, LIVING_OPTIONS, livingOf, livingToVibe } from "@/config/living";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PROFILE_SECTIONS, sectionStatus, type ProfileSectionKey, type ProfileSectionStatus } from "@/config/profile-sections";
import { MIN_AGE, ageOn, isoOf, partsOf, useTodayIso, type DateParts } from "@/lib/birthDate";
import { useIdentity } from "@/lib/payments/hooks";
import { COUNTRIES } from "@/lib/places";
import { HANDLE_PREFIX, MAX_SOCIAL_LINKS, SOCIAL_PLATFORMS, isValidHandle, isValidWebsite, normalizeSocialValue, socialHandle } from "@/lib/socialLinks";
import { getCurrentUser, useStore, type ProfilePatch } from "@/lib/store";
import { Switch } from "@/components/ui/Switch";
import { PRIVACY_DEFAULTS } from "@/config/privacy";
import type { HouseVibe, JoinRequest, Living, SocialLink, SocialPlatform, User } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The profile's stage shows 2–4 photos. */
/** Profile photos: 1 required (the face, it becomes the avatar), at most 3 (CLAUDE.md "Profil: Wie ist es …"). */
// ONE profile picture (CLAUDE.md "Profile luftiger"): one photo place, no captions.
const MAX_PHOTOS = 1;
/** The short text on the profile's stage. */
const BIO_MAX = 160;
/** One line per photo, at the bottom of it on the profile. */
export const CAPTION_MAX = 40;
/** The preview renders the real profile at this width, then scales it to its column. */
const PREVIEW_DESIGN_W = 1100;


export function EditProfile() {
  const t = useTranslations("profile.edit");
  return (
    <RequireLogin title={t("loginTitle")}>
      <EditProfileGate />
    </RequireLogin>
  );
}

function EditProfileGate() {
  const me = getCurrentUser(useStore());
  // Keyed by user: switching the dev user starts a fresh form.
  return me ? <EditProfileForm key={me.id} me={me} /> : null;
}

interface FormState {
  photos: string[];
  /** One line per photo (index-aligned) */
  photoCaptions: string[];
  name: string;
  birth: DateParts;
  country: string;
  languages: string[];
  bio: string;
  /** "Looking for" (CLAUDE.md "Profil – final"): short phrases; the profile shows three */
  lookingFor: string[];
  /** Public links as typed, in the order they were added (at most MAX_SOCIAL_LINKS) */
  socials: SocialLink[];
  /** How they live in a House (config/houseVibe.ts); unset until chosen – follows `living` (livingToVibe) */
  houseVibe?: HouseVibe;
  /** "How you live" (config/living.ts): rhythm · order · social · work hours · cooking (languages are `languages`) */
  living: Living;
  /** "How much community do you need?" (config/depth.ts); unset until chosen */
  communityNeed?: CommunityNeed;
}

function formOf(me: User): FormState {
  return {
    photos: me.photos,
    photoCaptions: me.photos.map((_, i) => me.photoCaptions?.[i] ?? ""),
    name: me.name,
    birth: partsOf(me.birthDate),
    country: me.country,
    languages: me.languages,
    bio: me.bio,
    lookingFor: me.lookingFor ?? [],
    socials: me.socials ?? [],
    houseVibe: me.houseVibe,
    living: livingOf(me),
    communityNeed: me.communityNeed,
  };
}

/** The profile as it would look after saving – drives the live preview, the sections' status and the saved patch. */
function draftOf(me: User, form: FormState, today: string | null): User {
  const birthDate = isoOf(form.birth);
  return {
    ...me,
    photos: form.photos,
    photoCaptions: form.photos.map((_, i) => (form.photoCaptions[i] ?? "").trim().slice(0, CAPTION_MAX)),
    name: form.name.trim() || me.name,
    // Only a date that's fully set counts – none, and there's no age (the preview leaves it out).
    birthDate: birthDate ?? undefined,
    age: birthDate && today ? ageOn(birthDate, today) : me.age,
    country: form.country.trim(),
    living: form.living,
    // The Crew fit model keeps reading houseVibe: its rhythm, social and tidiness follow "How you live".
    houseVibe: livingToVibe(form.living, form.houseVibe),
    communityNeed: form.communityNeed,
    languages: form.languages,
    lookingFor: form.lookingFor.map((w) => w.trim()).filter(Boolean).slice(0, LOOKING_FOR_MAX),
    // An older, longer bio stays as it is until it's edited (the profile shows its first 160 characters).
    bio: form.bio === me.bio ? me.bio : form.bio.trim().slice(0, BIO_MAX),
    // Empty rows are dropped; a handle is stored bare, a website as its full URL.
    socials: form.socials
      .map((link) => ({ platform: link.platform, value: normalizeSocialValue(link.platform, link.value) }))
      .filter((link) => link.value !== "")
      .slice(0, MAX_SOCIAL_LINKS),
  };
}

/** A link's problem, if any: a website must be a full, valid address; a handle only the characters handles use. */
function linkError(link: SocialLink): "website" | "handle" | null {
  const value = normalizeSocialValue(link.platform, link.value);
  if (!value) return null;
  if (link.platform === "website") return isValidWebsite(value) ? null : "website";
  return isValidHandle(value) ? null : "handle";
}

type FormError = "photo" | "name" | "birthDate" | "underAge" | "country" | "links";

/** Required: a photo, first name, date of birth (18+), country. Links are optional – but the ones given must be valid. */
function validate(form: FormState, today: string | null): FormError | null {
  if (form.photos.length === 0) return "photo";
  if (!form.name.trim()) return "name";
  const birthDate = isoOf(form.birth);
  if (!birthDate) return "birthDate";
  if (today && ageOn(birthDate, today) < MIN_AGE) return "underAge";
  if (!form.country.trim()) return "country";
  if (form.socials.some((link) => linkError(link))) return "links";
  return null;
}

/** How long after the last change the profile is saved (autosave, like Settings). */
const AUTOSAVE_MS = 600;

/** The part of the profile this page edits – what's compared to tell "saved" from "saving". */
const patchOf = (user: User): ProfilePatch => ({
  photos: user.photos,
  photoCaptions: user.photos.map((_, i) => user.photoCaptions?.[i] ?? ""),
  name: user.name,
  age: user.age,
  birthDate: user.birthDate,
  country: user.country,
  languages: user.languages,
  bio: user.bio,
  lookingFor: user.lookingFor ?? [],
  socials: user.socials ?? [],
  houseVibe: user.houseVibe,
  living: user.living,
  communityNeed: user.communityNeed,
});

/** ?setup=1 – the onboarding. From Next's search params (the page wraps it in Suspense): after `router.push` from the sign-up the URL in
 *  `window.location` isn't updated yet when this renders, so reading it there missed the onboarding. */
function useSetupParam(): boolean {
  return useSearchParams().get("setup") === "1";
}
const noSubscribe = () => () => {};

/** ?section=vibe – the own profile's sections open their editing here directly. */
function useSectionParam(): ProfileSectionKey | null {
  const raw = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("section"), () => null);
  return PROFILE_SECTIONS.some((s) => s.key === raw) ? (raw as ProfileSectionKey) : null;
}

/**
 * /settings/profile – Edit profile: the sections as one list on the left (an accordion, one open at a time), the live preview on the right.
 * Like Settings: no Save button, every valid change is saved by itself ("Saved ✓"). From 1024px one block centred, at most 1200px: the list
 * 440px, 48px, the preview (sticky 96px from the top). Onboarding (?setup=1, or an account still missing what's required) is the same page:
 * it starts at the first section to do, "Next" instead of "Done", at the end "See your profile". Phones: the list alone, "Preview" at the
 * bottom opens the preview in a sheet.
 */
function EditProfileForm({ me, only, onDone }: { me: User; /** One section alone, in a window (the profile's pencils) */ only?: ProfileSectionKey; onDone?: () => void }) {
  const t = useTranslations("profile.edit");
  const tLiving = useTranslations("profile.living");
  const tSettings = useTranslations("settings.ui");
  const store = useStore();
  const [form, setForm] = useState<FormState>(() => formOf(me));
  const [previewOpen, setPreviewOpen] = useState(false);
  const today = useTodayIso();
  const setupParam = useSetupParam();

  const draft = draftOf(me, form, today);
  const problem = validate(form, today);
  // Changed at all (the form against the saved profile) – and changed in what gets saved (the cleaned-up draft against the profile).
  const touched = JSON.stringify(form) !== JSON.stringify(formOf(me));
  const dirty = JSON.stringify(patchOf(draft)) !== JSON.stringify(patchOf(me));
  const status: "saved" | "saving" | "invalid" = touched && problem ? "invalid" : dirty ? "saving" : "saved";

  // Autosave: a moment after the last valid change, the draft goes to the profile. Nothing is set here – "saved" follows from the store.
  const pending = status === "saving" ? JSON.stringify(patchOf(draft)) : null;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => store.updateCurrentUser(JSON.parse(pending) as ProfilePatch), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [pending, store]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  // "I'm in for" lives in the store (lib/inFor.ts): done while one is running; not part of the progress.
  const myInFor = today ? activeInForOf(store.inFor, me.id, today) : [];
  const inForLine = useInForLine();
  const statuses = Object.fromEntries(
    PROFILE_SECTIONS.map(({ key }) => [key, key === "inFor" ? (myInFor.length > 0 ? "complete" : "optional") : sectionStatus(key, draft, today)]),
  ) as Record<ProfileSectionKey, ProfileSectionStatus>;
  const counted = PROFILE_SECTIONS.filter((s) => s.progress !== false);
  const doneCount = counted.filter(({ key }) => statuses[key] === "complete").length;
  // Onboarding: asked for (?setup=1), or a new account (no photo yet). Its own order (config/onboarding.ts): name → photos → a sentence → vibe →
  // socials → "I'm in for"; each step skippable; at the end three Houses (/welcome/done).
  const [setup] = useState(() => setupParam || me.photos.length === 0);
  const sections = setup ? GUEST_ONBOARDING.map((key) => PROFILE_SECTIONS.find((s) => s.key === key)!) : PROFILE_SECTIONS;
  const firstOpen = sections.find(({ key }) => statuses[key] !== "complete")?.key ?? sections[0]?.key ?? null;
  const router = useRouter();
  const onboardingState = me.settings?.onboarding?.guest;
  const { setOnboarding } = store;
  useEffect(() => {
    if (!setup) return;
    // The "Finish your profile" card waits for the next visit; the account remembers that onboarding began.
    markOnboardingThisLoad();
    if (onboardingState !== "done" && onboardingState !== "started") setOnboarding({ guest: "started" });
  }, [setup, onboardingState, setOnboarding]);
  const finish = () => {
    setOnboarding({ guest: "done" });
    router.push("/welcome/done");
  };
  const sectionParam = useSectionParam();
  const [open, setOpen] = useState<ProfileSectionKey | null>(() => (setup ? firstOpen : null));
  // Opened from a section of the own profile (?section=…): that one, once the browser's URL is read.
  const [paramUsed, setParamUsed] = useState(false);
  if (sectionParam && !paramUsed) {
    setParamUsed(true);
    setOpen(sectionParam);
  }
  const order = sections.map((s) => s.key);
  /** "Done": closes this one and opens the next section still to do (after it, then from the top); none left: all closed. */
  const done = (key: ProfileSectionKey) => {
    const i = order.indexOf(key);
    const next = [...order.slice(i + 1), ...order.slice(0, i)].find((k) => statuses[k] !== "complete") ?? null;
    setOpen(next);
  };
  /** Onboarding's "Next": simply the next section in order. */
  const next = (key: ProfileSectionKey) => setOpen(order[order.indexOf(key) + 1] ?? null);

  // A problem shows at its field once something has changed (a fresh page shows none).
  const errorText = (key: FormError) => (touched && problem === key ? t(`errors.${key}`) : null);

  const statusLine = (
    <span aria-live="polite" className={cn("inline-flex items-center gap-1 text-small", status === "invalid" ? "text-danger" : "text-muted")}>
      {status === "saved" && (
        <>
          {t("statusSaved")}
          <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
        </>
      )}
      {status === "saving" && t("statusSaving")}
      {status === "invalid" && t("statusInvalid")}
    </span>
  );

  const depthOn = useDepthChoice();
  const bodyOf = (key: ProfileSectionKey): ReactNode => {
    switch (key) {
      case "photos":
        return (
          <>
            <PhotoUploader
              photos={form.photos}
              onChange={(photos) => {
                // A caption follows its photo when photos are moved or removed.
                const byPhoto = new Map(form.photos.map((src, i) => [src, form.photoCaptions[i] ?? ""]));
                setForm((current) => ({ ...current, photos, photoCaptions: photos.map((src) => byPhoto.get(src) ?? "") }));
              }}
              slots={MAX_PHOTOS}
              labels="profile"
            />
            <p className={cn("text-small", errorText("photo") ? "text-danger" : "text-muted")}>{errorText("photo") ?? t("photosHint", { max: MAX_PHOTOS })}</p>
          </>
        );
      case "basics":
        return <BasicsSection form={form} update={update} today={today} errorText={errorText} />;
      case "vibe":
        return (
          <>
            <LivingSection living={form.living} languages={form.languages} onLiving={(living) => update("living", living)} onLanguages={(languages) => update("languages", languages)} />
            {/* Onboarding's "How much community do you need?" – it moves Houses of the fitting depth up on Explore (config/depth.ts); only
                while the depth choice is on. */}
            {depthOn && <CommunityNeedField value={form.communityNeed} onChange={(need) => update("communityNeed", need)} />}
          </>
        );
      case "about":
        return (
          <>
            <BioField value={form.bio} onChange={(bio) => update("bio", bio)} />
            <FormField label={t("lookingFor")} optional group>
              <LookingForInput value={form.lookingFor} onChange={(lookingFor) => update("lookingFor", lookingFor)} />
            </FormField>
            <FormField label={t("languages")} optional group>
              <LanguageInput languages={form.languages} onChange={(languages) => update("languages", languages)} />
            </FormField>
          </>
        );
      case "links":
        return <SocialLinksEditor links={form.socials} onChange={(socials) => update("socials", socials)} showErrors={Boolean(errorText("links"))} />;
      case "verify":
        return <VerifySection me={me} />;
      case "inFor":
        return <InForEditor />;
    }
  };

  // One section in a window (CLAUDE.md "Profil im Raster von Your houses": the pencil on a card) – its editor, the save state, "Done".
  if (only)
    return (
      <div className="flex flex-col gap-5 pb-2">
        {bodyOf(only)}
        <div className="flex items-center justify-between gap-3">
          {statusLine}
          <Button size="md" onClick={onDone}>
            {t("done")}
          </Button>
        </div>
      </div>
    );
  const step = open ? order.indexOf(open) + 1 : 0;
  const list = (
    <div className="flex flex-col gap-4">
      {/* Onboarding: where you are – "Step 3 of 6" and a thin bar; every step can be skipped. */}
      {setup && (
        <div data-onboarding-steps className="flex flex-col gap-2">
          <p className="text-small font-semibold text-ink">{step > 0 ? t("setupStep", { step, total: order.length }) : t("setupIntro")}</p>
          <div className="h-1 overflow-hidden rounded-full bg-ink/8" aria-hidden>
            <div className="h-full rounded-full bg-ink/70 transition-[width] duration-300" style={{ width: `${(Math.max(step, 0) / order.length) * 100}%` }} />
          </div>
        </div>
      )}
      <Progress done={doneCount} total={counted.length} />
      <ul className="overflow-hidden rounded-[20px] bg-(--surface)">
        {sections.map(({ key, icon: Icon }, i) => {
          const isOpen = open === key;
          const isLast = i === sections.length - 1;
          return (
            <li key={key} className={cn(i > 0 && "border-t border-ink/6")}>
              <button
                type="button"
                id={`section-${key}`}
                aria-expanded={isOpen}
                aria-controls={`section-${key}-body`}
                onClick={() => setOpen(isOpen ? null : key)}
                className="flex min-h-16 w-full items-center gap-3 px-5 text-left transition-colors duration-150 hover:bg-ink/3"
              >
                <Icon aria-hidden className="size-5 shrink-0 text-ink/70" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 py-2.5">
                  <span className="block text-body font-semibold text-ink">{t(`sections.${key}.title`)}</span>
                  {!isOpen && (
                    <span className="block truncate text-small text-muted">
                      {key === "vibe" && LIVING_FIELDS.some((f) => livingOf(draft)[f])
                        ? LIVING_FIELDS.flatMap((f) => {
                            const v = livingOf(draft)[f];
                            return v ? [tLiving((f === "work" && v !== "off" ? `work.${v}` : `${f}.${v}`) as Parameters<typeof tLiving>[0])] : [];
                          }).join(" · ")
                        : key === "inFor"
                          ? myInFor.length > 0
                            ? myInFor.map(inForLine).join(", ")
                            : t("sections.inFor.empty")
                          : summaryOf(key, draft, t, Boolean(isoOf(form.birth)))}
                    </span>
                  )}
                </span>
                <StatusMark status={statuses[key]} />
                <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-ink/40 transition-transform duration-200 motion-reduce:transition-none", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div id={`section-${key}-body`} role="region" aria-labelledby={`section-${key}`} className="flex flex-col gap-5 px-5 pb-5">
                  {setup && key === "photos" && <p className="text-small text-muted">{t("setupPhotos", { min: ONBOARDING_PHOTOS.min, max: ONBOARDING_PHOTOS.max })}</p>}
                  {bodyOf(key)}
                  <div className="flex items-center justify-end gap-2">
                    {setup && (
                      <Button variant="tertiary" size="md" onClick={() => (isLast ? finish() : next(key))}>
                        {t("skip")}
                      </Button>
                    )}
                    {setup && isLast ? (
                      <Button size="md" onClick={finish}>
                        {t("finish")}
                      </Button>
                    ) : (
                      <Button size="md" onClick={() => (setup ? next(key) : done(key))}>
                        {setup ? t("next") : t("done")}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <Container className="pb-28 pt-6 md:pt-8 lg:pb-(--space-section)">
      <div className="lg:mx-auto lg:max-w-[1200px]">
        {/* The head over both columns: the way back, the title; right the save state and "View profile ↗". */}
        <BackLink href="/settings" className="-ml-1 inline-flex items-center gap-0.5 text-small text-muted transition-colors hover:text-ink">
          <ChevronLeft aria-hidden className="size-4" />
          {tSettings("back")}
        </BackLink>
        <div className="mb-8 mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="text-h1 text-ink">{t("title")}</h1>
          <div className="flex items-center gap-5">
            {statusLine}
            {/* The profile as others see it (the same page in its preview, /profile?preview=1). */}
            <Link href="/profile?preview=1" className="text-body font-semibold text-muted underline-offset-4 transition-colors hover:text-ink hover:underline">
              {t("previewAsOthers")}
            </Link>
            <Link href="/profile" className="inline-flex items-center gap-1 text-body font-semibold text-ink underline-offset-4 hover:underline">
              {t("viewProfile")}
              <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </div>
        </div>
        <div className="lg:grid lg:grid-cols-[440px_minmax(0,1fr)] lg:items-start lg:gap-12">
          <div className="min-w-0">{list}</div>
          <aside className="hidden lg:sticky lg:top-24 lg:block">
            <ProfilePreview user={draft} ageKnown={Boolean(isoOf(form.birth))} focus={open} />
          </aside>
        </div>
      </div>
      {/* Phones: the list alone; the preview behind a fixed button at the bottom. */}
      <div className="fixed inset-x-(--page-margin) bottom-[calc(var(--bottom-clear)+1rem)] z-30 flex justify-center lg:hidden">
        <Button variant="secondary" onClick={() => setPreviewOpen(true)} className="shadow-(--shadow-lift-soft)">
          <Eye />
          {t("previewButton")}
        </Button>
      </div>
      <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} title={t("howOthersSeeYou")}>
        <ProfilePreview user={draft} ageKnown={Boolean(isoOf(form.birth))} focus={open} />
      </Sheet>
    </Container>
  );
}

/** "4 of 6 · Hosts see this first" with an orange ring (40px); all done: "Profile complete" with a check, no ring. */
function Progress({ done, total }: { done: number; total: number }) {
  const t = useTranslations("profile.edit");
  if (done === total) {
    return (
      <p className="flex items-center gap-2 text-body font-semibold text-ink">
        <span className="flex size-10 items-center justify-center rounded-full bg-ink/6">
          <Check aria-hidden className="size-5" strokeWidth={2.5} />
        </span>
        {t("progressComplete")}
      </p>
    );
  }
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <p className="flex items-center gap-3 text-body text-ink">
      <svg aria-hidden viewBox="0 0 40 40" className="size-10 shrink-0 -rotate-90">
        <circle cx="20" cy="20" r={r} fill="none" className="stroke-ink/10" strokeWidth="4" />
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - done / total)} className="stroke-accent transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none" />
      </svg>
      <span>
        <span className="font-semibold">{t("progressOf", { done, total })}</span>
        <span className="text-muted"> · {t("progressHint")}</span>
      </span>
    </p>
  );
}

/** A row's status on its right: a check (ink 40 %), an orange dot (required and missing), or "Optional". */
function StatusMark({ status }: { status: ProfileSectionStatus }) {
  const t = useTranslations("profile.edit");
  if (status === "complete") return <Check aria-label={t("statusComplete")} className="size-4 shrink-0 text-ink/40" strokeWidth={2.5} />;
  if (status === "missing") return <span role="img" aria-label={t("statusMissing")} className="size-2 shrink-0 rounded-full bg-accent" />;
  return <span className="shrink-0 text-small text-muted">{t("statusOptional")}</span>;
}

/** A section's one line when closed – from the data: "3 photos", "Aisha · 29 · Ireland", "Early bird · Social", … */
function summaryOf(key: ProfileSectionKey, user: User, t: ReturnType<typeof useTranslations<"profile.edit">>, ageKnown: boolean): string {
  switch (key) {
    case "photos":
      return user.photos.length > 0 ? t("sections.photos.summary", { count: user.photos.length }) : t("sections.photos.empty");
    case "basics":
      return [user.name.split(" ")[0], ageKnown ? String(user.age) : null, user.country || null].filter(Boolean).join(" · ") || t("sections.basics.empty");
    case "vibe": {
      const answered = Object.values(livingOf(user)).filter(Boolean).length;
      return answered > 0 ? t("sections.vibe.summary", { count: answered }) : t("sections.vibe.empty");
    }
    case "about":
      return user.bio.trim() || (user.languages.length > 0 ? user.languages.join(", ") : t("sections.about.empty"));
    case "links":
      return (user.socials?.length ?? 0) > 0 ? (user.socials ?? []).map(socialHandle).join(", ") : t("sections.links.empty");
    case "verify":
      return user.verified ? t("sections.verify.done") : t("sections.verify.empty");
    case "inFor":
      return t("sections.inFor.empty");
  }
}

/** Basics: first name; the date of birth as ONE field (DD / MM / YYYY) with "Shown as 29"; country and "based in" side by side. */
function BasicsSection({ form, update, today, errorText }: { form: FormState; update: <K extends keyof FormState>(key: K, value: FormState[K]) => void; today: string | null; errorText: (key: FormError) => string | null }) {
  const t = useTranslations("profile.edit");
  const countryOptions: ComboOption[] = (COUNTRIES.includes(form.country) || !form.country ? COUNTRIES : [form.country, ...COUNTRIES]).map((c) => ({ value: c, label: c }));
  const birth = isoOf(form.birth);
  const age = birth && today ? ageOn(birth, today) : null;
  return (
    <>
      <FormField id="edit-name" label={t("name")} error={errorText("name")}>
        <Input value={form.name} onChange={(e) => update("name", e.target.value)} autoComplete="given-name" aria-invalid={Boolean(errorText("name")) || undefined} />
      </FormField>
      <FormField id="edit-birth-date" label={t("birthDate")} error={errorText("birthDate") ?? errorText("underAge")} helper={age !== null && age >= MIN_AGE ? t("shownAsAge", { age }) : undefined}>
        <BirthField value={form.birth} onChange={(birthParts) => update("birth", birthParts)} invalid={Boolean(errorText("birthDate") ?? errorText("underAge"))} />
      </FormField>
      {/* "Show my age" (CLAUDE.md "Profil neu geordnet"): edited here too – the same setting as Settings › Privacy, saved at once. Off by default. */}
      <ShowAgeRow />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="edit-country" label={t("country")} error={errorText("country")} group>
          <Combobox
            value={form.country}
            options={countryOptions}
            onPick={(option) => update("country", option.value)}
            isSelected={(option) => option.value === form.country}
            placeholder={t("countryPlaceholder")}
            empty={t("noCountry")}
            invalid={Boolean(errorText("country"))}
            aria-label={t("country")}
          />
        </FormField>
      </div>
    </>
  );
}

/** "DD / MM / YYYY" as one field: digits only, the slashes come by themselves; a full, real date sets the parts, anything less clears them. */
function BirthField({ value, onChange, invalid }: { value: DateParts; onChange: (value: DateParts) => void; invalid: boolean }) {
  const t = useTranslations("profile.edit");
  const pad = (n: string) => (n ? n.padStart(2, "0") : "");
  const [text, setText] = useState(() => (value.day && value.month && value.year ? `${pad(value.day)} / ${pad(value.month)} / ${value.year}` : ""));
  function change(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean);
    setText(parts.join(" / "));
    if (digits.length === 8) {
      const next = { day: String(Number(digits.slice(0, 2))), month: String(Number(digits.slice(2, 4))), year: digits.slice(4, 8) };
      onChange(isoOf(next) ? next : { day: "", month: "", year: "" });
    } else onChange({ day: "", month: "", year: "" });
  }
  return <Input value={text} onChange={(e) => change(e.target.value)} inputMode="numeric" autoComplete="bday" placeholder={t("birthPlaceholder")} aria-invalid={invalid || undefined} />;
}

/**
 * "How you live" (CLAUDE.md "Profil: Wie ist es, mit dieser Person zu wohnen?"): the six fixed living fields as capsules – rhythm, order,
 * at home, work hours, food, languages; a capsule chosen again is taken back (each can be skipped). Work hours keep the device's time zone.
 */
const COMMON_LANGUAGES = ["English", "German", "Spanish", "French", "Portuguese", "Italian", "Dutch", "Indonesian"];
function LivingSection({ living, languages, onLiving, onLanguages }: { living: Living; languages: string[]; onLiving: (living: Living) => void; onLanguages: (languages: string[]) => void }) {
  const tl = useTranslations("profile.living");
  const word = (key: string) => tl(key as Parameters<typeof tl>[0]);
  const deviceTz = () => {
    try {
      return new Intl.DateTimeFormat("en", { timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? "";
    } catch {
      return "";
    }
  };
  return (
    <div className="flex flex-col gap-5" data-living-editor>
      {LIVING_FIELDS.map((field) => (
        <fieldset key={field} className="min-w-0">
          <legend className="mb-2 text-body font-semibold text-ink">{word(`fields.${field}`)}</legend>
          <div role="radiogroup" aria-label={word(`fields.${field}`)} className="flex flex-wrap gap-2">
            {LIVING_OPTIONS[field].map((value: string) => {
              const on = living[field] === value;
              return (
                <PanelCapsule
                  key={value}
                  role="radio"
                  aria-checked={on}
                  on={on}
                  onClick={() => onLiving({ ...living, [field]: on ? undefined : value, ...(field === "work" && !on && !living.workTz ? { workTz: deviceTz() } : {}) })}
                >
                  {(LIVING_EMOJI[field] as Record<string, string>)[value]} {word(field === "work" && value !== "off" ? `work.${value}` : `${field}.${value}`)}
                </PanelCapsule>
              );
            })}
          </div>
        </fieldset>
      ))}
      <fieldset className="min-w-0">
        <legend className="mb-2 text-body font-semibold text-ink">{tl("fields.languages")}</legend>
        <div className="flex flex-wrap gap-2">
          {[...new Set([...COMMON_LANGUAGES, ...languages])].map((language) => {
            const on = languages.includes(language);
            return (
              <PanelCapsule key={language} role="checkbox" aria-checked={on} on={on} onClick={() => onLanguages(on ? languages.filter((l) => l !== language) : [...languages, language])}>
                {language}
              </PanelCapsule>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/** "How much community do you need?" – A little · Some · A lot, one capsule group; nothing chosen until answered. */
function CommunityNeedField({ value, onChange }: { value?: CommunityNeed; onChange: (value: CommunityNeed) => void }) {
  const t = useTranslations("profile.edit.community");
  return (
    <div className="mt-6">
      <p className="mb-3 text-body font-semibold text-ink">{t("question")}</p>
      <CapsuleGroup size="sm" label={t("question")} value={value ? String(value) : null} onChange={(v) => onChange(Number(v) as CommunityNeed)} options={COMMUNITY_NEEDS.map((need) => ({ value: String(need), content: t(`options.${need}`) }))} />
      <p className="mt-2 text-small text-muted">{t("hint")}</p>
    </div>
  );
}

/** Verify ID: the state and "Verify" as an outline capsule; one line why – required before payouts for hosts, optional for guests. */
function VerifySection({ me }: { me: User }) {
  const t = useTranslations("profile.edit");
  const store = useStore();
  const { status } = useIdentity();
  const [open, setOpen] = useState(false);
  const hosts = store.stays.some((s) => s.hostId === me.id);
  const verified = me.verified || status === "verified";
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{verified ? t("verifyDone") : status === "processing" ? t("verifyChecking") : t("verifyNot")}</p>
        <p className="text-small text-muted">{hosts ? t("verifyHost") : t("verifyGuest")}</p>
      </div>
      {!verified && status !== "processing" && (
        <Button variant="tertiary" size="sm" onClick={() => setOpen(true)} className="shadow-[inset_0_0_0_1.5px_var(--text)]">
          {t("verifyAction")}
        </Button>
      )}
      <VerifyIdSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/** Bio: grows with the text, the counter bottom right (/600) – the section's one help line. */
function BioField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations("profile.edit");
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return (
    <FormField label={t("bio")} optional helper={<span className="flex justify-end tabular-nums">{t("bioCounter", { count: value.length, max: BIO_MAX })}</span>}>
      <Textarea ref={ref} rows={4} maxLength={BIO_MAX} value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

/**
 * The live preview, sticky: "Profile | On a House" as a capsule segment (the chosen one an outline capsule). Profile renders the public
 * profile's own head and Vibe row (ProfilePreviewBody) at 1100px and scales it to the column – not clickable. On a House: how you show in a
 * crew and in a host's requests (the same components as there). The open section's part is ringed (2px orange) and scrolled into view.
 */
function ProfilePreview({ user, ageKnown, focus }: { user: User; ageKnown: boolean; focus: ProfileSectionKey | null }) {
  const t = useTranslations("profile.edit");
  const [tab, setTab] = useState<"profile" | "house">("profile");
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [height, setHeight] = useState(0);

  // Scale the 1100px profile to the column; the frame takes its scaled height.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const inner = innerRef.current;
    if (!frame || !inner) return;
    const measure = () => {
      const s = frame.clientWidth / PREVIEW_DESIGN_W;
      setScale(s);
      setHeight(inner.offsetHeight * s);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [tab]);

  // The open section: its part ringed and brought into view inside the preview.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.querySelectorAll<HTMLElement>("[data-preview-focus]").forEach((el) => {
      el.removeAttribute("data-preview-focus");
    });
    if (!focus) return;
    const part = box.querySelector<HTMLElement>(`[data-preview-part="${focus}"]`);
    if (!part) return;
    part.setAttribute("data-preview-focus", "");
    const top = part.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 24;
    box.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [focus, tab, user]);

  return (
    <div>
      <div role="tablist" aria-label={t("howOthersSeeYou")} className="mb-4 flex items-center gap-1">
        {(["profile", "house"] as const).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn(listItemStyles(tab === key), "h-9 px-4 text-body", tab === key ? "font-semibold text-ink" : "text-ink/70")}>
            {t(key === "profile" ? "previewProfile" : "previewHouse")}
          </button>
        ))}
      </div>
      <div ref={boxRef} className="profile-preview no-scrollbar max-h-[calc(100dvh-96px-120px)] overflow-y-auto overscroll-contain rounded-3xl">
        {tab === "profile" ? (
          <div ref={frameRef} inert className="relative w-full overflow-hidden" style={{ height }}>
            <div ref={innerRef} data-preview-scaled className="absolute left-0 top-0 origin-top-left p-4" style={{ width: PREVIEW_DESIGN_W, transform: `scale(${scale})` }}>
              <ProfilePreviewBody user={user} hideAge={!ageKnown} />
            </div>
          </div>
        ) : (
          <HousePreview user={user} />
        )}
      </div>
    </div>
  );
}

/** "On a House": you in a crew (the face 72px and your first name, as THE CREW shows it) and your request as the host sees it (RequestRow). */
function HousePreview({ user }: { user: User }) {
  const t = useTranslations("profile.edit");
  const store = useStore();
  const [now] = useState(() => new Date().toISOString());
  const house = store.stays.find((s) => s.status === "published" && s.hostId !== user.id);
  const request: JoinRequest | null = house ? { id: "preview-request", stayId: house.id, userId: user.id, status: "pending", message: t("previewRequestMessage"), createdAt: now } as JoinRequest : null;
  return (
    <div inert className="flex flex-col gap-8 rounded-3xl bg-(--surface) p-6">
      <section data-preview-part="photos">
        <p className="mb-3 text-eyebrow uppercase text-ink/55">{t("previewInCrew")}</p>
        <div className="flex w-[88px] flex-col items-center text-center">
          <Avatar user={user} size="crew" />
          <span data-preview-part="basics" className="mt-2.5 max-w-full truncate text-body font-semibold text-ink">{user.name.split(" ")[0]}</span>
        </div>
      </section>
      {house && request && (
        <section data-preview-part="about">
          <p className="mb-3 text-eyebrow uppercase text-ink/55">{t("previewInRequests")}</p>
          <ul>
            <RequestRow request={request} applicant={user} stay={house} />
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * Public links in the order they were added, at most MAX_SOCIAL_LINKS: each row the platform's mark, the start of its URL ("instagram.com/",
 * grey) and the handle – or a full URL for a website – and × to remove it. "+ Add link" offers the platforms not used yet.
 */
function SocialLinksEditor({ links, onChange, showErrors }: { links: SocialLink[]; onChange: (links: SocialLink[]) => void; showErrors: boolean }) {
  const t = useTranslations("profile.edit");
  const tWebsite = useTranslations("common.ui.socialRow");
  const [picking, setPicking] = useState(false);
  const unused = SOCIAL_PLATFORMS.filter((p) => !links.some((l) => l.platform === p));
  const nameOf = (platform: SocialPlatform) => SOCIAL_ICONS[platform].brand ?? tWebsite("website");
  const set = (index: number, value: string) => onChange(links.map((l, i) => (i === index ? { ...l, value } : l)));

  return (
    <div className="space-y-3">
      {links.map((link, index) => {
        const { icon: Icon } = SOCIAL_ICONS[link.platform];
        const problem = showErrors ? linkError(link) : null;
        const name = nameOf(link.platform);
        return (
          <FormField key={link.platform} label={name} srOnlyLabel error={problem ? t(`errors.${problem}`) : null}>
            <span className={cn(inputStyles, "flex items-center gap-2 focus-within:border-ink/40 focus-within:ring-3 focus-within:ring-accent/15")}>
              <Icon className="size-4 shrink-0 text-ink" aria-hidden />
              {link.platform !== "website" && <span className="shrink-0 text-body text-muted">{HANDLE_PREFIX[link.platform]}</span>}
              <input
                value={link.value}
                onChange={(e) => set(index, e.target.value)}
                placeholder={link.platform === "website" ? "https://…" : t("handlePlaceholder")}
                inputMode={link.platform === "website" ? "url" : "text"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={Boolean(problem) || undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted"
              />
              <Button variant="tertiary" onClick={() => onChange(links.filter((_, i) => i !== index))} aria-label={t("removeLink", { platform: name })} className="-mr-2 size-8">
                <X />
              </Button>
            </span>
          </FormField>
        );
      })}

      {links.length < MAX_SOCIAL_LINKS ? (
        <div>
          <Button variant="tertiary" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>
            <Plus />
            {t("addLink")}
          </Button>
          {picking && (
            <ul role="menu" className="mt-1 flex flex-wrap gap-2">
              {unused.map((platform) => {
                const { icon: Icon } = SOCIAL_ICONS[platform];
                return (
                  <li key={platform}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onChange([...links, { platform, value: "" }]);
                        setPicking(false);
                      }}
                      className={buttonStyles("secondary", "md")}
                    >
                      <Icon aria-hidden />
                      {nameOf(platform)}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-small text-muted">{t("linksFull", { max: MAX_SOCIAL_LINKS })}</p>
      )}
    </div>
  );
}

/** "Show my age" on the profile and on House pages – the one privacy setting (Settings › Privacy has the same switch), saved at once. */
function ShowAgeRow() {
  const t = useTranslations("settings.privacy");
  const store = useStore();
  const me = getCurrentUser(store);
  if (!me) return null;
  const on = me.privacy?.showAge ?? PRIVACY_DEFAULTS.showAge;
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-body text-ink">{t("showAge")}</span>
        <span className="block text-small text-muted">{t("showAgeText")}</span>
      </span>
      <Switch on={on} label={t("showAge")} onChange={(next) => store.updateCurrentUser({ privacy: { ...me.privacy, showAge: next } })} />
    </div>
  );
}

/** At most this many "Looking for" phrases (the profile shows three), each at most 40 characters. */
const LOOKING_FOR_MAX = 5;

/** "Looking for": short phrases as capsules with ×, a field to add one (Enter or "Add"). */
function LookingForInput({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const t = useTranslations("profile.edit");
  const [draft, setDraft] = useState("");
  const add = () => {
    const word = draft.trim().slice(0, 40);
    if (!word || value.includes(word) || value.length >= LOOKING_FOR_MAX) return;
    onChange([...value, word]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((w) => (
            <li key={w} className="inline-flex items-center gap-1 rounded-full bg-(--fill) py-1 pl-3 pr-1 text-small text-ink">
              {w}
              <button type="button" onClick={() => onChange(value.filter((x) => x !== w))} aria-label={t("lookingForRemove", { word: w })} className="inline-flex size-6 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {value.length < LOOKING_FOR_MAX && (
        <div className="flex gap-2">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} placeholder={t("lookingForPlaceholder")} maxLength={40} />
          <Button variant="secondary" onClick={add} disabled={!draft.trim()}>
            {t("lookingForAdd")}
          </Button>
        </div>
      )}
    </div>
  );
}

/** The profile's pencil (CLAUDE.md "Profil im Raster von Your houses"): one part of the profile edited in a window – the same editor as Edit profile. */
export function EditSectionSheet({ me, section, onClose }: { me: User; section: ProfileSectionKey | null; onClose: () => void }) {
  const t = useTranslations("profile.edit");
  return (
    <Sheet open={section !== null} onClose={onClose} title={section ? t(`sections.${section}.title`) : ""}>
      {section && <EditProfileForm key={section} me={me} only={section} onDone={onClose} />}
    </Sheet>
  );
}
