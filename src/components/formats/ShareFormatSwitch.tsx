"use client";

// "Share as an idea" (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): the host shares a House – or a whole series – as an idea, off
// by default. Switching it on needs the OK: a short note and the required tick (consent stored with its time and text version,
// config/ideas.ts). A shared idea waits for Simpulo's review (pending) before it's public; switching off withdraws it – hidden everywhere at once.
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/ActionButton";
import { ModalFooter, Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { ideaStatusOf } from "@/lib/formats";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";

/** The note and the required tick – the same in Start a House's last step and in the sheet. */
export function IdeaConsent({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const t = useTranslations("ideaShare");
  return (
    <div data-idea-consent className="flex flex-col gap-3">
      <p className="text-small text-muted">{t("note")}</p>
      <label className="flex cursor-pointer items-start gap-3 text-small text-ink">
        <input type="checkbox" required checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-(--text)" />
        <span>{t("consent")}</span>
      </label>
    </div>
  );
}

/** The OK as its own sheet (the House page's ⋯, the switch below): no tick, no sharing. */
export function ShareIdeaSheet({ stay, open, onClose }: { stay: Stay; open: boolean; onClose: () => void }) {
  const t = useTranslations("ideaShare");
  const store = useStore();
  const toast = useToast();
  const [checked, setChecked] = useState(false);
  const close = () => {
    setChecked(false);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={t("share")}>
      <IdeaConsent checked={checked} onChange={setChecked} />
      <ModalFooter onCancel={close} cancelLabel={t("cancel")} className="mt-6">
        <Button
          variant="primary"
          size="md"
          disabled={!checked}
          onClick={() => {
            store.shareIdea(stay.id);
            toast(t("shared"));
            close();
          }}
        >
          {t("confirm")}
        </Button>
      </ModalFooter>
    </Sheet>
  );
}

/** The ⋯ entry of the House page (the host): "Share as an idea" or, once shared, "Withdraw idea". */
export function useIdeaShareMenu(stay: Stay): { item: { label: string; onSelect: () => void } | null; sheet: ReactNode } {
  const t = useTranslations("ideaShare");
  const store = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  if (stay.hostId !== store.currentUserId || stay.isExample) return { item: null, sheet: null };
  const status = ideaStatusOf(store.stays, stay);
  const shared = status === "pending" || status === "approved";
  return {
    item: shared
      ? { label: t("withdraw"), onSelect: () => (store.withdrawIdea(stay.id), toast(t("withdrawnToast"))) }
      : { label: t("share"), onSelect: () => setOpen(true) },
    sheet: <ShareIdeaSheet stay={stay} open={open} onClose={() => setOpen(false)} />,
  };
}

/** The switch (House settings, Your series): on = shared (in review or live), off = never shared or withdrawn. */
export function ShareFormatSwitch({ stay }: { stay: Stay }) {
  const t = useTranslations("ideaShare");
  const store = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  if (stay.hostId !== store.currentUserId) return null;
  const status = ideaStatusOf(store.stays, stay);
  const on = status === "pending" || status === "approved";
  return (
    <div data-share-format className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-small font-semibold text-ink">{t("share")}</p>
        <p className="text-small text-muted">{status ? t(status) : t("note")}</p>
      </div>
      <Switch
        on={on}
        label={t("share")}
        onChange={(v) => {
          if (v) setOpen(true);
          else {
            store.withdrawIdea(stay.id);
            toast(t("withdrawnToast"));
          }
        }}
        noTooltip
      />
      <ShareIdeaSheet stay={stay} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/** Start a House's last step: the switch, and once on the note with the required tick. Off by default; without the tick nothing is shared. */
export function ShareIdeaToggle({ on, consented, onToggle, onConsent }: { on: boolean; consented: boolean; onToggle: (on: boolean) => void; onConsent: (ok: boolean) => void }) {
  const t = useTranslations("ideaShare");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <p className="text-body font-semibold text-ink">{t("share")}</p>
        <Switch on={on} label={t("share")} onChange={onToggle} noTooltip />
      </div>
      {on && <IdeaConsent checked={consented} onChange={onConsent} />}
      {on && !consented && <p data-idea-consent-missing className="text-small text-muted">{t("needsConsent")}</p>}
    </div>
  );
}
