"use client";

// The one-time "What are you into?" (CLAUDE.md "Interessen, Skills, Crew-Art"): tapping instead of typing, skippable. Shown once – after
// "Save" or "Skip" never again (UserSettings.seenHints), and never to someone who has interests already.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { IntoChips } from "@/components/profile/IntoSkills";
import { Button } from "@/components/ui/ActionButton";
import { Sheet } from "@/components/ui/Sheet";
import type { IntoKey } from "@/lib/crewProfile";
import { closeIntoPrompt, INTO_PROMPT_HINT, useIntoPromptAsked } from "@/lib/intoPrompt";
import { getCurrentUser, useStore } from "@/lib/store";

export function IntoPrompt() {
  const t = useTranslations("crewProfile.prompt");
  const asked = useIntoPromptAsked();
  const store = useStore();
  const me = getCurrentUser(store);
  const [into, setInto] = useState<IntoKey[]>([]);
  const due = Boolean(me && (me.into?.length ?? 0) === 0 && !(me.settings?.seenHints ?? []).includes(INTO_PROMPT_HINT));
  const done = (save: boolean) => {
    if (save && into.length > 0) store.updateCurrentUser({ into });
    store.markHintSeen(INTO_PROMPT_HINT);
    setInto([]);
    closeIntoPrompt();
  };
  return (
    <Sheet open={asked && due} onClose={() => done(false)} title={t("title")}>
      <p className="text-body text-muted">{t("text")}</p>
      <IntoChips value={into} onChange={setInto} className="mt-5" />
      <div className="mt-6 flex items-center justify-between gap-3">
        <Button variant="tertiary" onClick={() => done(false)}>
          {t("skip")}
        </Button>
        <Button variant="primary" disabled={into.length === 0} onClick={() => done(true)}>
          {t("save")}
        </Button>
      </div>
    </Sheet>
  );
}
