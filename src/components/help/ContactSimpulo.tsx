"use client";

// "Contact Simpulo" (CLAUDE.md "Admin-Postfach für Crews, Hosts und Eigentümer"): a sheet with the topic (by role), the text and an optional
// photo; it makes a request with what it's about (the House or the place) – Admin › Anfragen. The answers come in Messages › Simpulo Support.
// `ContactSimpuloButton`: the one entry, a quiet secondary button – the owner's place page, Owner › Earnings, the host's House, Settings.
import { Check, LifeBuoy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormField } from "@/components/form/FormLayout";
import { ScreenshotField } from "@/components/help/HelpFeedback";
import { Button } from "@/components/ui/ActionButton";
import { Textarea } from "@/components/ui/Input";
import { ModalFooter, Sheet } from "@/components/ui/Sheet";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { usePlatformPhase } from "@/config/platform";
import { addSupportTicket } from "@/lib/admin/store";
import { closeContactSimpulo, openContactSimpulo, useContactSimpulo, type ContactPrefill } from "@/lib/contactSimpulo";
import { getCurrentUser, useStore } from "@/lib/store";
import { SUPPORT_THREAD_ID } from "@/lib/support/conversation";
import { ticketContext } from "@/lib/support/feedback";
import { INQUIRY_TOPICS, type InquiryTopic } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ContactSimpuloButton({ className, ...prefill }: ContactPrefill & { className?: string }) {
  const t = useTranslations("contact");
  return (
    <button type="button" onClick={() => openContactSimpulo(prefill)} className={cn("inline-flex items-center gap-2 text-body font-semibold text-ink underline-offset-4 hover:underline", className)}>
      <LifeBuoy aria-hidden className="size-4" />
      {t("button")}
    </button>
  );
}

/** Once in AppShell. */
export function ContactSimpuloSheet() {
  const open = useContactSimpulo();
  return open ? <ContactForm key={`${open.role}-${open.stayId ?? ""}-${open.placeId ?? ""}`} prefill={open} /> : null;
}

function ContactForm({ prefill }: { prefill: ContactPrefill }) {
  const t = useTranslations("contact");
  const store = useStore();
  const me = getCurrentUser(store);
  const phase = usePlatformPhase();
  const router = useRouter();
  const topics = INQUIRY_TOPICS[prefill.role];
  const [topic, setTopic] = useState<InquiryTopic>(prefill.topic && (topics as readonly string[]).includes(prefill.topic) ? prefill.topic : topics[0]);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [sent, setSent] = useState(false);
  const about = prefill.placeId ? store.places.find((p) => p.id === prefill.placeId)?.name : prefill.stayId ? store.stays.find((s) => s.id === prefill.stayId)?.title : undefined;
  const send = () => {
    if (!me || !message.trim()) return;
    addSupportTicket({
      userId: me.id,
      email: me.email ?? "",
      category: "question",
      message: message.trim(),
      context: ticketContext(phase, prefill.stayId),
      attachments: file ? [file] : [],
      inquiry: { role: prefill.role, topic, stayId: prefill.stayId, placeId: prefill.placeId, notes: [] },
    });
    setSent(true);
  };
  return (
    <Sheet open onClose={closeContactSimpulo} title={t("title")} focusOverlay>
      {sent ? (
        <div className="flex flex-col items-start gap-4 py-4">
          <span className="flex size-12 items-center justify-center rounded-full bg-ink text-inverse">
            <Check aria-hidden className="size-6" strokeWidth={2.5} />
          </span>
          <p className="text-h3 text-ink">{t("sent")}</p>
          <p className="text-body text-muted">{t("sentHint")}</p>
          <ModalFooter onCancel={closeContactSimpulo} className="mt-4 w-full">
            <Button
              onClick={() => {
                closeContactSimpulo();
                router.push(`/messages/${SUPPORT_THREAD_ID}`);
              }}
            >
              {t("openMessages")}
            </Button>
          </ModalFooter>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {about && <p className="text-body text-muted">{t("about", { name: about })}</p>}
          <div>
            <p className="mb-3 text-small text-muted">{t("topic")}</p>
            <div role="radiogroup" aria-label={t("topic")} className="flex flex-wrap gap-2">
              {topics.map((key) => (
                <PanelCapsule key={key} on={topic === key} onClick={() => setTopic(key)}>
                  {t(`topics.${prefill.role}.${key}` as "topics.crew.booking")}
                </PanelCapsule>
              ))}
            </div>
          </div>
          <FormField label={t("message")}>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("placeholder")} className="min-h-36" maxLength={4000} />
          </FormField>
          <ScreenshotField file={file} onChange={setFile} />
          <ModalFooter onCancel={closeContactSimpulo} className="mt-2">
            <Button onClick={send} disabled={!me || !message.trim()}>
              {t("send")}
            </Button>
          </ModalFooter>
        </div>
      )}
    </Sheet>
  );
}
