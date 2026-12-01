"use client";

// Admin › Marketing › Suche (CLAUDE.md "Gefunden werden"): every public page with its status – indexierbar ja/nein and why not (zu wenig
// Inhalt, nicht gelistet, Host will nicht gefunden werden, Canonical) –, the crawlers robots.txt lets in (config/crawlers.ts), and links to
// Google Search Console and Bing Webmaster Tools (only links, no keys). The list is the sitemap's (lib/publicPages.ts).
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { CRAWLERS } from "@/config/crawlers";
import { toolUrl } from "@/config/tools";
import { num } from "@/lib/i18n/adminFormat";
import { publicPagesOf, type PublicPageKind } from "@/lib/publicPages";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AdminSort } from "./AdminLayout";
import { adminButtonStyles } from "./AdminButton";

const KINDS: readonly PublicPageKind[] = ["static", "house", "city", "theme", "collection", "guide", "answer", "host"];

export function MarketingSearch() {
  const t = useTranslations("admin.marketing.search");
  const store = useStore();
  const pages = useMemo(() => publicPagesOf(store.stays, store.users), [store.stays, store.users]);
  const [kind, setKind] = useState<PublicPageKind | "all">("all");
  const [state, setState] = useState<"all" | "yes" | "no">("all");
  const shown = pages.filter((p) => (kind === "all" || p.kind === kind) && (state === "all" || (state === "yes") === p.indexable));
  const indexable = pages.filter((p) => p.indexable).length;
  const links = (["searchConsole", "bingWebmaster"] as const).flatMap((id) => {
    const url = toolUrl(id);
    return url ? [{ id, url }] : [];
  });
  return (
    <div data-marketing-search className="flex flex-col gap-(--adm-grid-gap)">
      <section className="adm-tile flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <p className="adm-page-title text-body font-semibold">{t("title")}</p>
          <p className="text-small text-muted">{t("summary", { indexable: num(indexable), all: num(pages.length) })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className={adminButtonStyles("secondary")}>
              {t(`links.${l.id}`)} ↗
            </a>
          ))}
          <a href="/sitemap.xml" target="_blank" rel="noreferrer" className={adminButtonStyles("secondary")}>
            sitemap.xml ↗
          </a>
          <a href="/robots.txt" target="_blank" rel="noreferrer" className={adminButtonStyles("secondary")}>
            robots.txt ↗
          </a>
        </div>
      </section>
      <section className="adm-tile flex flex-col gap-3 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="adm-page-title text-body font-semibold">{t("pages")}</p>
          <div className="flex flex-wrap gap-2">
            <AdminSort<PublicPageKind | "all"> label={t("kind")} value={kind} onChange={setKind} options={[{ value: "all", label: t("all") }, ...KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))]} />
            <AdminSort<"all" | "yes" | "no"> label={t("state")} value={state} onChange={setState} options={(["all", "yes", "no"] as const).map((v) => ({ value: v, label: t(`states.${v}`) }))} />
          </div>
        </div>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-body">
            <thead className="text-small text-(--adm-label)">
              <tr className="h-8">
                <th className="font-normal">{t("page")}</th>
                <th className="font-normal">{t("kind")}</th>
                <th className="text-right font-normal">{t("houses")}</th>
                <th className="pl-4 font-normal">{t("indexable")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 200).map((p) => (
                <tr key={p.path} className="border-t border-ink/6">
                  <td className="max-w-[420px] py-1.5 pr-3">
                    <a href={p.path} target="_blank" rel="noreferrer" className="block truncate text-ink hover:underline">
                      {p.label}
                    </a>
                    <span className="block truncate text-small text-muted">{p.path}</span>
                  </td>
                  <td className="py-1.5 pr-3 text-muted">{t(`kinds.${p.kind}`)}</td>
                  <td className="py-1.5 text-right tabular-nums text-muted">{p.count === undefined ? "–" : num(p.count)}</td>
                  <td className="py-1.5 pl-4">
                    <span className="inline-flex items-center gap-1.5 text-small text-ink">
                      <span aria-hidden className={cn("size-1.5 rounded-full", p.indexable ? "bg-adm-good" : "bg-ink/30")} />
                      {p.indexable ? t("yes") : t(`reasons.${p.reason ?? "thin"}`)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length > 200 && <p className="text-small text-muted">{t("more", { count: shown.length - 200 })}</p>}
      </section>
      <section className="adm-tile flex flex-col gap-3 rounded-2xl p-5">
        <p className="adm-page-title text-body font-semibold">{t("crawlers")}</p>
        <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {CRAWLERS.map((c) => (
            <li key={c.userAgent} className="flex items-center justify-between gap-3 text-body">
              <span className="min-w-0 truncate text-ink">
                {c.userAgent} <span className="text-small text-muted">· {c.owner}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-small text-ink">
                <span aria-hidden className={cn("size-1.5 rounded-full", c.allowed ? "bg-adm-good" : "bg-ink/30")} />
                {t(c.kind === "ai" ? "ai" : "searchEngine")} · {c.allowed ? t("allowed") : t("blocked")}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-small text-muted">{t("crawlersNote")}</p>
      </section>
    </div>
  );
}
