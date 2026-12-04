"use client";

// "Quick intro · 30 sec" (CLAUDE.md "Profil final", 7): before the first "Request to join" or "Open a House" without the minimum profile
// (lib/quickIntro.ts) – a photo, the name, languages and three chips (Sleep, Tidy, Rhythm). Saved at once; "Continue" once it's complete runs
// the action that asked. Once, in AppShell.
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AvatarPicker, ChoiceChips, LanguageChips, QUICK_FIELDS, useSaveLiving, useSaveProfile } from "@/components/profile/ProfileEditor";
import { Button } from "@/components/ui/ActionButton";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { livingOf } from "@/config/living";
import { closeQuickIntro, hasMinimumProfile, onQuickIntro } from "@/lib/quickIntro";
import { getCurrentUser, useStore } from "@/lib/store";
import type { User } from "@/lib/types";

export function QuickIntroSheet() {
  const t = useTranslations("profile.quickIntro");
  const me = getCurrentUser(useStore());
  const [pending, setPending] = useState<{ then?: () => void } | null>(null);
  useEffect(() => onQuickIntro(setPending), []);
  const done = () => {
    const then = pending?.then;
    closeQuickIntro();
    then?.();
  };
  return (
    <Sheet open={pending !== null && Boolean(me)} onClose={closeQuickIntro} title={t("title")} narrow>
      {pending && me && <QuickIntroForm key={me.id} me={me} onDone={done} />}
    </Sheet>
  );
}

function QuickIntroForm({ me, onDone }: { me: User; onDone: () => void }) {
  const t = useTranslations("profile.quickIntro");
  const ti = useTranslations("profile.inline");
  const save = useSaveProfile();
  const saveLiving = useSaveLiving(me);
  const living = livingOf(me);
  const [name, setName] = useState(me.name);
  const ready = hasMinimumProfile({ ...me, name });
  return (
    <div className="flex flex-col gap-5" data-quick-intro>
      <p className="text-body text-muted">{t("text")}</p>
      <div className="flex items-center gap-4">
        <AvatarPicker size={88} src={me.photos[0]} onPick={(url) => save({ photos: [url, ...me.photos.slice(1)] })} />
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && save({ name: name.trim() })} placeholder={ti("name")} aria-label={ti("name")} autoComplete="given-name" />
      </div>
      <LanguageChips label={ti("fields.speaks")} languages={me.languages} onChange={(languages) => save({ languages })} />
      {QUICK_FIELDS.map(({ key, field, options }) => (
        <ChoiceChips
          key={key}
          label={ti(`fields.${key}`)}
          options={options}
          value={living[field] as (typeof options)[number] | undefined}
          word={(o) => ti(`options.${key}.${o}` as Parameters<typeof ti>[0])}
          onPick={(o) => saveLiving({ ...living, [field]: o })}
        />
      ))}
      <Button
        onClick={() => {
          if (name.trim() && name.trim() !== me.name) save({ name: name.trim() });
          onDone();
        }}
        disabled={!ready}
      >
        {t("continue")}
      </Button>
      <p className="text-center text-small text-muted">{t("rest")}</p>
    </div>
  );
}
