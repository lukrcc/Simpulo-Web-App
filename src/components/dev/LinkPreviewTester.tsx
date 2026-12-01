"use client";

// The link preview tester (CLAUDE.md "Link-Vorschauen in beide Richtungen"), dev only: a URL in → the card in Simpulo (the one LinkPreview)
// and the preview a chat app shows outside. Simpulo pages are read from the same words as their metadata (lib/shareMeta.ts) and their own
// share images (the opengraph-image routes); any other site goes through the link-preview function (mock: simulated).
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Img } from "@/components/ui/Img";
import { LinkPreview } from "@/components/ui/PlacePreview";
import { tEn } from "@/lib/i18n/translate";
import { publicName } from "@/config/privacy";
import { publicProfileMeta, userByProfileId } from "@/lib/privacy";
import { houseShareDescription, houseShareTitle, profileShareTitle } from "@/lib/shareMeta";
import { useStore } from "@/lib/store";
import { isHttpUrl, useLinkPreview } from "@/lib/useLinkPreview";
import { linkDomain } from "@/lib/links";

interface Shared {
  title: string;
  description: string;
  image: string;
  domain: string;
}

/** What a Simpulo page shares – null for any other site. */
function useSimpuloShare(url: string): Shared | null {
  const store = useStore();
  if (!isHttpUrl(url)) return null;
  const parsed = new URL(url);
  if (parsed.host !== window.location.host && !/(^|\.)simpulo\.app$/.test(parsed.hostname)) return null;
  const origin = window.location.origin;
  const domain = linkDomain(url);
  const brand: Shared = { title: `${tEn("share.meta.homeTitle")} · Simpulo`, description: tEn("share.meta.homeLine"), image: `${origin}/opengraph-image`, domain };
  const [, kind, id] = parsed.pathname.split("/");
  if (kind === "house" && id) {
    const stay = store.stays.find((s) => s.slug === id || s.id === id);
    if (stay) return { title: houseShareTitle(stay), description: houseShareDescription(stay), image: `${origin}/house/${stay.slug}/opengraph-image`, domain };
  }
  if (kind === "u" && id) {
    const user = userByProfileId(store.users, id);
    if (user && publicProfileMeta(user, store.stays).host) {
      const hosted = store.stays.filter((s) => s.hostId === user.id && s.status !== "draft" && s.status !== "draft_unclaimed").length;
      return { title: profileShareTitle(publicName(user, null), user.country, hosted), description: user.bio ?? "", image: `${origin}/u/${id}/opengraph-image`, domain };
    }
  }
  return brand;
}

export function LinkPreviewTester() {
  const t = useTranslations("dev.linkPreview");
  const [url, setUrl] = useState("");
  const clean = url.trim();
  const valid = isHttpUrl(clean);
  const own = useSimpuloShare(clean);
  const read = useLinkPreview(valid && !own ? clean : null);
  const shared: Shared | null = own ?? (read ? { title: read.title, description: read.description ?? "", image: read.imageUrl, domain: read.domain } : null);

  return (
    <div className="page-container max-w-[720px] space-y-8 py-12">
      <div className="space-y-2">
        <h1 className="text-h1 text-ink">{t("title")}</h1>
        <p className="text-body text-muted">{t("intro")}</p>
      </div>
      <Input aria-label={t("label")} placeholder={t("placeholder")} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" />
      {valid && shared && (
        <div className="grid gap-8 md:grid-cols-2">
          <section className="space-y-3">
            <h2 className="text-small font-semibold text-muted">{t("inSimpulo")}</h2>
            <LinkPreview url={clean} preview={{ title: shared.title, imageUrl: shared.image, domain: shared.domain }} />
          </section>
          <section className="space-y-3">
            <h2 className="text-small font-semibold text-muted">{t("outside")}</h2>
            {/* A chat app's card: the picture over the full width, the title bold, two lines of text, the domain – then the message. */}
            <div className="overflow-hidden rounded-2xl bg-(--fill)">
              <div className="m-1 overflow-hidden rounded-xl bg-(--surface)">
                {shared.image && (
                  <span className="relative block aspect-[1200/630]">
                    <Img src={shared.image} alt="" fill sizes="360px" className="object-cover" />
                  </span>
                )}
                <div className="space-y-0.5 px-3 py-2">
                  <p className="line-clamp-2 text-body font-semibold text-ink">{shared.title}</p>
                  {shared.description && <p className="line-clamp-2 text-small text-muted">{shared.description}</p>}
                  <p className="truncate text-small text-muted">{shared.domain}</p>
                </div>
              </div>
              <p className="px-3 pb-2 pt-1 text-body text-ink">
                {t("message")} <span className="underline">{clean}</span>
              </p>
            </div>
            {own && <p className="text-small text-muted">{t("notShared")}</p>}
          </section>
        </div>
      )}
    </div>
  );
}
