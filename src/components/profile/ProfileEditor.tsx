"use client";

// The own profile in edit mode (CLAUDE.md "Profil final"): the same places as the profile, each part editable where it stands – the avatar
// with "+", name, age (date of birth) and country inline, "About" as one line, the links with × and "+ Add link", and in "Good to know"
// choice chips per field (Sleep, Tidy, Rhythm, Work hours, Speaks) – no free text except "Looking for". Every change saves itself ("Saved ✓"
// beside "Done"). The quick intro (QuickIntroSheet) reuses the parts.
import { Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Combobox, type ComboOption } from "@/components/ui/Combobox";
import { Input, Textarea } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { BirthField } from "@/components/views/EditProfile";
import { livingOf, livingToVibe } from "@/config/living";
import { MIN_AGE, ageOn, isoOf, partsOf, useTodayIso, type DateParts } from "@/lib/birthDate";
import { profileProgress } from "@/lib/onboarding";
import { COUNTRIES } from "@/lib/places";
import { markProfileSaved } from "@/lib/profileEdit";
import { useStore, type ProfilePatch } from "@/lib/store";
import type { Living, User } from "@/lib/types";
import { LANGUAGES, cn } from "@/lib/utils";

/** The languages offered as chips; others come in through "+". */
const COMMON_LANGUAGES = ["English", "German", "Spanish", "French", "Portuguese", "Italian", "Dutch", "Indonesian"];
/** The choice chips of "Good to know" – their field in Living and the words (profile.inline.options). */
export const QUICK_FIELDS = [
  { key: "sleep", field: "rhythm", options: ["early", "night"] },
  { key: "tidy", field: "order", options: ["tidy", "relaxed"] },
  { key: "rhythm", field: "social", options: ["social", "balanced", "quiet"] },
] as const;
const WORK_OPTIONS = ["nineToFive", "early", "late", "flexible", "off"] as const;
/** The About templates under the field (profile.inline.templates); their gap is "___". */
const ABOUT_TEMPLATES = ["remote", "here", "dayNight"] as const;
const GAP = "___";

/** Save a part of the profile at once – and "Saved ✓". */
export function useSaveProfile() {
  const store = useStore();
  return (patch: ProfilePatch) => {
    store.updateCurrentUser(patch);
    markProfileSaved();
  };
}

/** A living answer saved (the Crew fit model keeps reading houseVibe – it follows). */
export function useSaveLiving(me: User) {
  const save = useSaveProfile();
  return (next: Living) => save({ living: next, houseVibe: livingToVibe(next, me.houseVibe) });
}

/** A text field that saves a moment after the last keystroke (and on leaving it). */
function useDebounced(value: string, onSave: (v: string) => void, ms = 600) {
  const [text, setText] = useState(value);
  const saved = useRef(value);
  const latest = useRef(onSave);
  useEffect(() => {
    latest.current = onSave;
  });
  useEffect(() => {
    if (text === saved.current) return;
    const timer = setTimeout(() => {
      saved.current = text;
      latest.current(text);
    }, ms);
    return () => clearTimeout(timer);
  }, [text, ms]);
  const flush = () => {
    if (text === saved.current) return;
    saved.current = text;
    latest.current(text);
  };
  return [text, setText, flush] as const;
}

/** The avatar with a "+" to change it (the picked file, as an object URL in the mock). */
export function AvatarPicker({ src, onPick, size = 120, className }: { src?: string; onPick: (url: string) => void; size?: number; /** Sizes by breakpoint instead of the fixed `size` (the dark capsule: 120 → 192px) */ className?: string }) {
  const t = useTranslations("profile.inline");
  const input = useRef<HTMLInputElement>(null);
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onPick(URL.createObjectURL(file));
  };
  return (
    // The whole avatar is the button (CLAUDE.md "Profilkopf als dunkle Kapsel"): a click picks a new photo; the "+" only marks it.
    <div className={cn("relative shrink-0 self-start", className)} style={className ? undefined : { width: size, height: size }}>
      <button type="button" onClick={() => input.current?.click()} aria-label={src ? t("changePhoto") : t("addPhoto")} className="group/avatar block size-full rounded-full">
        <PersonPhoto src={src} alt="" size={size} className="size-full transition-[filter] duration-150 group-hover/avatar:brightness-90" />
        <span aria-hidden data-avatar-plus className="absolute bottom-1 right-1 grid size-10 place-items-center rounded-full bg-ink text-inverse ring-4 ring-(--bg)">
          <Plus className="size-5" strokeWidth={2.25} />
        </span>
      </button>
      <input ref={input} type="file" accept="image/*" onChange={onFile} className="hidden" />
    </div>
  );
}

/** One field's choice chips – a chip chosen again takes the answer back. */
export function ChoiceChips<T extends string>({ label, options, value, word, onPick }: { label: string; options: readonly T[]; value?: T; word: (o: T) => string; onPick: (o: T | undefined) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-small font-semibold text-muted">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <PanelCapsule key={o} role="radio" aria-checked={value === o} on={value === o} onClick={() => onPick(value === o ? undefined : o)}>
            {word(o)}
          </PanelCapsule>
        ))}
      </div>
    </fieldset>
  );
}

/** "Speaks": the common languages as chips, chosen ones first; "+" adds another one. */
export function LanguageChips({ languages, onChange, label }: { languages: string[]; onChange: (l: string[]) => void; label: string }) {
  const t = useTranslations("profile.inline");
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const add = () => {
    const name = text.trim();
    if (name && !languages.some((l) => l.toLowerCase() === name.toLowerCase())) onChange([...languages, name.charAt(0).toUpperCase() + name.slice(1)]);
    setText("");
    setAdding(false);
  };
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-small font-semibold text-muted">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {[...new Set([...languages, ...COMMON_LANGUAGES])].map((language) => {
          const on = languages.includes(language);
          return (
            <PanelCapsule key={language} role="checkbox" aria-checked={on} on={on} onClick={() => onChange(on ? languages.filter((l) => l !== language) : [...languages, language])}>
              {language}
            </PanelCapsule>
          );
        })}
        {adding ? (
          <Input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
              if (e.key === "Escape") setAdding(false);
            }}
            onBlur={add}
            placeholder={t("languagePlaceholder")}
            aria-label={t("addLanguage")}
            className="h-10 w-40"
          />
        ) : (
          <PanelCapsule onClick={() => setAdding(true)} aria-label={t("addLanguage")}>
            <Plus aria-hidden className="size-4" />
          </PanelCapsule>
        )}
      </div>
    </fieldset>
  );
}

/** The head in edit mode: avatar "+", name, date of birth (shown as the age) and country; "About" as one line; the links. */
export function ProfileEditHead({ me, avatar = true }: { me: User; /** The dark capsule renders the avatar in its own column */ avatar?: boolean }) {
  const t = useTranslations("profile.inline");
  const save = useSaveProfile();
  const today = useTodayIso();
  const [name, setName, flushName] = useDebounced(me.name, (v) => v.trim() && save({ name: v.trim() }));
  const [bio, setBio, flushBio] = useDebounced(me.bio, (v) => save({ bio: v.trim().slice(0, 160) }));
  const [birth, setBirth] = useState<DateParts>(() => partsOf(me.birthDate));
  const onBirth = (parts: DateParts) => {
    setBirth(parts);
    const iso = isoOf(parts);
    if (iso && today && ageOn(iso, today) >= MIN_AGE) save({ birthDate: iso, age: ageOn(iso, today) });
  };
  const birthIso = isoOf(birth);
  const age = birthIso && today ? ageOn(birthIso, today) : null;
  const about = useRef<HTMLTextAreaElement>(null);
  // A template's gap ("___") is selected after it's put in – typing replaces it.
  const applyTemplate = (line: string) => {
    setBio(line);
    requestAnimationFrame(() => {
      const el = about.current;
      if (!el) return;
      const at = line.indexOf(GAP);
      el.focus();
      if (at >= 0) el.setSelectionRange(at, at + GAP.length);
    });
  };
  const countries: ComboOption[] = (COUNTRIES.includes(me.country) || !me.country ? COUNTRIES : [me.country, ...COUNTRIES]).map((c) => ({ value: c, label: c }));
  return (
    <div className="flex min-w-0 items-start gap-6" data-profile-edit-head>
      {avatar && <AvatarPicker src={me.photos[0]} onPick={(url) => save({ photos: [url, ...me.photos.slice(1)] })} />}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={flushName} aria-label={t("name")} placeholder={t("name")} autoComplete="given-name" className="text-h2" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <BirthField value={birth} onChange={onBirth} invalid={Boolean(birthIso && age !== null && age < MIN_AGE)} />
            <span className="text-small text-muted">{age !== null && age >= MIN_AGE ? t("age", { age }) : t("birthDate")}</span>
          </div>
          <Combobox
            value={me.country}
            options={countries}
            onPick={(o) => save({ country: o.value })}
            isSelected={(o) => o.value === me.country}
            placeholder={t("country")}
            empty={t("noCountry")}
            aria-label={t("country")}
          />
        </div>
        <Textarea ref={about} rows={3} value={bio} onChange={(e) => setBio(e.target.value)} onBlur={flushBio} maxLength={160} placeholder={t("aboutPlaceholder")} aria-label={t("about")} data-edit-about className="min-h-0 resize-none" />
        <div role="group" aria-label={t("templatesLabel")} className="flex flex-wrap gap-2" data-about-templates>
          {ABOUT_TEMPLATES.map((key) => (
            <button key={key} type="button" onClick={() => applyTemplate(t(`templates.${key}`))} className="inline-flex h-8 items-center rounded-full bg-(--chip-bg) px-3 text-small text-ink transition-colors duration-150 hover:bg-(--chip-bg-hover)">
              {t(`templates.${key}`)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** "Good to know" in edit mode: choice chips per field – Sleep, Tidy, Rhythm, Work hours, Speaks; "Looking for" as a short field. */
export function ProfileEditBody({ me, heading = true }: { me: User; /** The dark capsule: no heading (CLAUDE.md "Profilkopf als dunkle Kapsel") */ heading?: boolean }) {
  const t = useTranslations("profile.inline");
  const tg = useTranslations("profile.grid");
  const tl = useTranslations("profile.living");
  const save = useSaveProfile();
  const saveLiving = useSaveLiving(me);
  const living = livingOf(me);
  const [looking, setLooking, flushLooking] = useDebounced((me.lookingFor ?? []).join(", "), (v) =>
    save({ lookingFor: v.split(",").map((w) => w.trim()).filter(Boolean).slice(0, 5) }),
  );
  return (
    <section aria-labelledby="good-to-know-edit" data-good-to-know data-profile-edit-body className="flex min-w-0 flex-col gap-5">
      <h2 id="good-to-know-edit" className={heading ? "text-body font-semibold text-ink" : "sr-only"}>
        {tg("goodToKnow")}
      </h2>
      {QUICK_FIELDS.map(({ key, field, options }) => (
        <ChoiceChips
          key={key}
          label={t(`fields.${key}`)}
          options={options}
          value={living[field] as (typeof options)[number] | undefined}
          word={(o) => t(`options.${key}.${o}` as Parameters<typeof t>[0])}
          onPick={(o) => saveLiving({ ...living, [field]: o })}
        />
      ))}
      <ChoiceChips
        label={t("fields.work")}
        options={WORK_OPTIONS}
        value={living.work}
        word={(o) => tl(o === "off" ? "work.off" : (`work.${o}` as Parameters<typeof tl>[0]))}
        onPick={(o) => saveLiving({ ...living, work: o })}
      />
      <LanguageChips label={t("fields.speaks")} languages={me.languages} onChange={(languages) => save({ languages })} />
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-small font-semibold text-muted">{t("fields.lookingFor")}</span>
        <Input value={looking} onChange={(e) => setLooking(e.target.value)} onBlur={flushLooking} maxLength={80} placeholder={t("lookingPlaceholder")} />
      </label>
    </section>
  );
}

/** "5 of 6 done" – small and grey, only in edit mode. */
export function EditProgress({ me }: { me: User }) {
  const t = useTranslations("profile.inline");
  const today = useTodayIso();
  const { done, total } = profileProgress(me, today);
  return (
    <p className="text-small text-muted" data-edit-progress>
      {t("progress", { done, total })}
    </p>
  );
}

/** Work hours as a short segmented choice (the long words stay on the profile). */
const WORK_SHORT = ["nineToFive", "early", "late", "flexible", "off"] as const;
const LABEL = "mb-1.5 block text-small text-muted";

/**
 * The dark capsule in edit mode (CLAUDE.md "Profilkopf – Stift auf der Kante"): a card (radius 32), everything visible without scrolling.
 * Row 1: the avatar 96px with "+" | name | date of birth | country, right "Shown as 30". Row 2: About over the full width, the three templates
 * in one row under it. A line, then Sleep · Tidy · Rhythm side by side as segmented controls (the Explore filters' look), Work hours
 * (segmented) left and Speaks right (the chosen languages as chips with ×, "+ Add" with a search), then Looking for. Autosave.
 */
export function CapsuleEditor({ me }: { me: User }) {
  const t = useTranslations("profile.inline");
  const save = useSaveProfile();
  const saveLiving = useSaveLiving(me);
  const living = livingOf(me);
  const today = useTodayIso();
  const [name, setName, flushName] = useDebounced(me.name, (v) => v.trim() && save({ name: v.trim() }));
  const [bio, setBio, flushBio] = useDebounced(me.bio, (v) => save({ bio: v.trim().slice(0, 160) }));
  const [looking, setLooking, flushLooking] = useDebounced((me.lookingFor ?? []).join(", "), (v) => save({ lookingFor: v.split(",").map((w) => w.trim()).filter(Boolean).slice(0, 5) }));
  const [birth, setBirth] = useState<DateParts>(() => partsOf(me.birthDate));
  const onBirth = (parts: DateParts) => {
    setBirth(parts);
    const iso = isoOf(parts);
    if (iso && today && ageOn(iso, today) >= MIN_AGE) save({ birthDate: iso, age: ageOn(iso, today) });
  };
  const birthIso = isoOf(birth);
  const age = birthIso && today ? ageOn(birthIso, today) : null;
  const countries: ComboOption[] = (COUNTRIES.includes(me.country) || !me.country ? COUNTRIES : [me.country, ...COUNTRIES]).map((c) => ({ value: c, label: c }));
  const about = useRef<HTMLTextAreaElement>(null);
  const applyTemplate = (line: string) => {
    setBio(line);
    requestAnimationFrame(() => {
      const el = about.current;
      if (!el) return;
      const at = line.indexOf(GAP);
      el.focus();
      if (at >= 0) el.setSelectionRange(at, at + GAP.length);
    });
  };
  return (
    <div data-capsule-editor className="flex min-w-0 flex-col gap-4">
      {/* Row 1 */}
      <div className="flex flex-wrap items-end gap-4">
        <AvatarPicker src={me.photos[0]} onPick={(url) => save({ photos: [url, ...me.photos.slice(1)] })} size={96} />
        <label className="min-w-[150px] flex-1">
          <span className={LABEL}>{t("name")}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={flushName} autoComplete="given-name" />
        </label>
        <div className="w-[190px]">
          <span className={LABEL}>{t("birthDate")}</span>
          <BirthField value={birth} onChange={onBirth} invalid={Boolean(birthIso && age !== null && age < MIN_AGE)} />
        </div>
        <div className="min-w-[170px] flex-1">
          <span className={LABEL}>{t("country")}</span>
          <Combobox value={me.country} options={countries} onPick={(o) => save({ country: o.value })} isSelected={(o) => o.value === me.country} placeholder={t("country")} empty={t("noCountry")} aria-label={t("country")} />
        </div>
        <span className="h-12 content-center text-small text-muted">{age !== null && age >= MIN_AGE ? t("age", { age }) : ""}</span>
      </div>
      {/* Row 2: About, the templates in one row */}
      <div>
        <Textarea ref={about} rows={2} value={bio} onChange={(e) => setBio(e.target.value)} onBlur={flushBio} maxLength={160} placeholder={t("aboutPlaceholder")} aria-label={t("about")} data-edit-about className="min-h-0 resize-none" />
        <div role="group" aria-label={t("templatesLabel")} className="mt-2 flex gap-2 overflow-x-auto" data-about-templates>
          {ABOUT_TEMPLATES.map((key) => (
            <button key={key} type="button" onClick={() => applyTemplate(t(`templates.${key}`))} className="inline-flex h-8 shrink-0 items-center rounded-full bg-(--chip-bg) px-3 text-small text-ink transition-colors duration-150 hover:bg-(--chip-bg-hover)">
              {t(`templates.${key}`)}
            </button>
          ))}
        </div>
      </div>
      <hr className="border-line" />
      {/* Sleep · Tidy · Rhythm */}
      <div className="grid gap-4 md:grid-cols-3">
        {QUICK_FIELDS.map(({ key, field, options }) => {
          const value = (living[field] as string | undefined) ?? null;
          return (
            <div key={key} className="min-w-0">
              <span className={LABEL}>{t(`fields.${key}`)}</span>
              <SegmentedControl
                label={t(`fields.${key}`)}
                value={options.includes(value as never) ? value : null}
                options={options.map((o) => ({ value: o as string | null, label: t(`options.${key}.${o}` as Parameters<typeof t>[0]) }))}
                onChange={(v) => saveLiving({ ...living, [field]: v === value ? undefined : (v ?? undefined) })}
              />
            </div>
          );
        })}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <span className={LABEL}>{t("fields.work")}</span>
          <SegmentedControl
            label={t("fields.work")}
            value={living.work ?? null}
            options={WORK_SHORT.map((o) => ({ value: o as string | null, label: t(`options.work.${o}`) }))}
            onChange={(v) => saveLiving({ ...living, work: (v === living.work ? undefined : (v ?? undefined)) as Living["work"] })}
          />
        </div>
        <div className="min-w-0">
          <span className={LABEL}>{t("fields.speaks")}</span>
          <SpeaksPicker languages={me.languages} onChange={(languages) => save({ languages })} />
        </div>
      </div>
      <label className="block">
        <span className={LABEL}>{t("fields.lookingFor")}</span>
        <Input value={looking} onChange={(e) => setLooking(e.target.value)} onBlur={flushLooking} maxLength={80} placeholder={t("lookingPlaceholder")} />
      </label>
    </div>
  );
}

/** Speaks: only the chosen languages as chips with ×; "+ Add" opens a small list with a search. */
function SpeaksPicker({ languages, onChange }: { languages: string[]; onChange: (l: string[]) => void }) {
  const t = useTranslations("profile.inline");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const q = query.trim().toLowerCase();
  const offered = LANGUAGES.map((l) => l.name).filter((n) => !languages.includes(n) && (!q || n.toLowerCase().includes(q))).slice(0, 8);
  const add = (name: string) => {
    onChange([...languages, name]);
    setQuery("");
    setOpen(false);
  };
  return (
    <div ref={box} className="relative flex flex-wrap items-center gap-2" data-speaks>
      {languages.map((l) => (
        <span key={l} className="inline-flex h-9 items-center gap-1 rounded-full bg-(--chip-bg) pl-3.5 pr-1 text-small text-ink">
          {l}
          <button type="button" onClick={() => onChange(languages.filter((x) => x !== l))} aria-label={t("removeLanguage", { language: l })} className="grid size-7 place-items-center rounded-full text-muted hover:bg-ink/8 hover:text-ink">
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ))}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-small font-semibold text-ink hover:bg-ink/5">
        <Plus aria-hidden className="size-4" />
        {t("addShort")}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-64 rounded-2xl border border-line bg-(--stage-bg) p-2 text-ink shadow-(--shadow-md)" data-speaks-menu>
          <label className="flex h-9 items-center gap-2 rounded-full bg-ink/8 px-3">
            <Search aria-hidden className="size-4 opacity-60" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (offered[0] ?? query.trim())) add(offered[0] ?? query.trim().charAt(0).toUpperCase() + query.trim().slice(1));
              }}
              placeholder={t("languagePlaceholder")}
              aria-label={t("addLanguage")}
              className="min-w-0 flex-1 bg-transparent text-small outline-none placeholder:text-muted"
            />
          </label>
          <ul className="mt-1 max-h-56 overflow-y-auto">
            {offered.map((n) => (
              <li key={n}>
                <button type="button" onClick={() => add(n)} className="w-full rounded-xl px-3 py-2 text-left text-small hover:bg-ink/8">
                  {n}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
