"use client";

import { CheckCircle2, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { use, useState } from "react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { contactByToken, saveQuickForm, useAdminData } from "@/lib/admin/store";
import { clockNow } from "@/lib/clock";

/**
 * /quick/[token] – the Quick House form (Admin › Launch › Onboarding, path C, the fallback): five questions – theme, place, when, how many
 * people, photos or an Instagram link. The answers land at the contact in Akquise; we build the House and send a claim link. TODO(backend):
 * the token checked and the photos stored on the server – the mock keeps only how many were chosen.
 */
export function QuickHouseForm({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const t = useTranslations("growth.quickForm");
  useAdminData();
  const contact = contactByToken("quick", token);
  const [theme, setTheme] = useState("");
  const [place, setPlace] = useState("");
  const [when, setWhen] = useState("");
  const [people, setPeople] = useState("4");
  const [photos, setPhotos] = useState(0);
  const [instagram, setInstagram] = useState("");
  const [sent, setSent] = useState(false);
  if (!contact) {
    return (
      <Container page width="narrow">
        <EmptyState icon={SearchX} title={t("invalidTitle")} description={t("invalidText")} action={<Button href="/contact">{t("contact")}</Button>} />
      </Container>
    );
  }
  if (sent) {
    return (
      <Container page width="narrow">
        <EmptyState icon={CheckCircle2} title={t("sentTitle")} description={t("sentText")} />
      </Container>
    );
  }
  const valid = theme.trim() !== "" && place.trim() !== "" && Number(people) >= 2;
  const label = "mb-1.5 block text-small font-medium text-ink";
  return (
    <Container page width="narrow">
      <p className="text-eyebrow uppercase text-muted">{t("eyebrow")}</p>
      <h1 className="mt-2 text-h1 text-ink">{t("title")}</h1>
      <p className="mt-3 max-w-xl text-body-lg text-muted">{t("intro")}</p>
      <form
        className="mt-8 flex max-w-xl flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          if (saveQuickForm(token, { theme: theme.trim(), place: place.trim(), when: when.trim(), people: Number(people), photos, instagram: instagram.trim(), at: new Date(clockNow()).toISOString() })) setSent(true);
        }}
      >
        <label>
          <span className={label}>{t("theme")}</span>
          <Input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder={t("themePlaceholder")} required />
        </label>
        <label>
          <span className={label}>{t("place")}</span>
          <Input value={place} onChange={(e) => setPlace(e.target.value)} placeholder={t("placePlaceholder")} required />
        </label>
        <label>
          <span className={label}>{t("when")}</span>
          <Input value={when} onChange={(e) => setWhen(e.target.value)} placeholder={t("whenPlaceholder")} />
        </label>
        <label>
          <span className={label}>{t("people")}</span>
          <Input type="number" inputMode="numeric" min={2} max={30} value={people} onChange={(e) => setPeople(e.target.value)} />
        </label>
        <label>
          <span className={label}>{t("photos")}</span>
          <input type="file" accept="image/*" multiple onChange={(e) => setPhotos(e.target.files?.length ?? 0)} className="block text-body text-ink" />
          <span className="mt-1 block text-small text-muted">{t("photosCount", { count: photos })}</span>
        </label>
        <label>
          <span className={label}>{t("instagram")}</span>
          <Input type="url" inputMode="url" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder={t("instagramPlaceholder")} />
        </label>
        <Button type="submit" disabled={!valid} className="self-start">
          {t("send")}
        </Button>
      </form>
    </Container>
  );
}
