"use client";

// After a House from a Suggested House went live (CLAUDE.md "Suggested Houses haben keine eigene Seite"): "Your House is live 🎉" with
// Copy link · Invite people · View House. The template's review is Start a House's own Review now (CLAUDE.md "Start a House – Templates").
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/ActionButton";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { publicHouseLink } from "@/lib/links";
import type { Stay, User } from "@/lib/types";
import { SharePrompt } from "@/components/share/SharePrompt";
import { useShareCards } from "@/components/share/shareCards";

/** After publishing: "Your House is live 🎉" with Copy link · Invite people · View House. */
export function TemplatePublished({ stay, me }: { stay: Stay; me: User | undefined }) {
  const t = useTranslations("startHouse");
  const router = useRouter();
  const showToast = useToast();
  const shareCards = useShareCards();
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
      <SharePrompt kind="house" id={stay.id} spec={shareCards.house(stay)} className="w-full text-left" />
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
