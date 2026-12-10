"use client";

// Admin › Owner › Gefundene Orte (CLAUDE.md "Find your own place"): every link a crew pasted under "Find your own place" – a list of
// contacts for a later word with the owners. Only what the people typed (title, rooms, price), never the other site's content. A row
// becomes an owner contact ("Als Kontakt anlegen", stage Gefunden, written to by hand through the listing) – never an automatic cold email.
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { crewMissingOf, perPersonOf } from "@/lib/findOwnPlace";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { mockOwnerLeads } from "@/lib/data/ownerLeads";
import { day, eur, num } from "@/lib/i18n/adminFormat";
import { findUser, useStore } from "@/lib/store";
import { AdminButton } from "./AdminButton";

export function FoundPlaces() {
  const t = useTranslations("admin.ownerLeads.found");
  const store = useStore();
  const actions = useAdminActions();
  const leads = useAdminData().ownerLeads ?? mockOwnerLeads();
  const known = new Set(leads.map((l) => l.link).filter(Boolean));
  const list = store.foundPlaces.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (list.length === 0) return <p className="text-body text-muted">{t("empty")}</p>;
  return (
    <div className="overflow-x-auto">
      <p className="mb-4 text-small text-muted">{t("intro", { count: list.length })}</p>
      <table className="w-full min-w-[880px] text-left text-body">
        <thead className="text-small text-muted">
          <tr className="border-b border-ink/8">
            <th className="py-2 pr-4 font-medium">{t("place")}</th>
            <th className="py-2 pr-4 font-medium">{t("where")}</th>
            <th className="py-2 pr-4 font-medium">{t("rooms")}</th>
            <th className="py-2 pr-4 font-medium">{t("price")}</th>
            <th className="py-2 pr-4 font-medium">{t("check")}</th>
            <th className="py-2 pr-4 font-medium">{t("house")}</th>
            <th className="py-2 pr-4 font-medium">{t("added")}</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {list.map((p) => {
            const stay = p.stayId ? store.stays.find((s) => s.id === p.stayId) : undefined;
            const by = findUser(store, p.addedBy);
            const missing = crewMissingOf(p).length;
            const domain = (() => {
              try {
                return new URL(p.url).hostname.replace(/^www\./, "");
              } catch {
                return p.url;
              }
            })();
            return (
              <tr key={p.id} className="border-b border-ink/8 align-top">
                <td className="py-3 pr-4">
                  <span className="block font-medium text-ink">{p.title}</span>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-small text-muted hover:text-ink hover:underline">
                    {domain}
                    <ArrowUpRight aria-hidden className="size-3.5" />
                  </a>
                </td>
                <td className="py-3 pr-4 text-ink">{[p.city, p.month].filter(Boolean).join(" · ") || "–"}</td>
                <td className="py-3 pr-4 tabular-nums text-ink">{t("roomsValue", { bedrooms: num(p.bedrooms), bathrooms: num(p.bathrooms), people: num(p.people) })}</td>
                <td className="py-3 pr-4 tabular-nums text-ink">
                  {p.priceTotal > 0 ? (p.currency === "EUR" ? eur(p.priceTotal) : `${num(p.priceTotal)} ${p.currency}`) : "–"}
                  {p.priceTotal > 0 && <span className="block text-small text-muted">{t("pp", { price: p.currency === "EUR" ? eur(perPersonOf(p)) : `${num(perPersonOf(p))} ${p.currency}` })}</span>}
                </td>
                <td className="py-3 pr-4 text-ink">{missing === 0 ? t("ready") : t("open", { count: missing })}</td>
                <td className="py-3 pr-4 text-ink">
                  {stay?.title ?? t("draft")}
                  {p.chosen && <span className="block text-small text-muted">{t("chosen")}</span>}
                </td>
                <td className="py-3 pr-4 text-ink">
                  {day(p.createdAt)}
                  {by && <span className="block text-small text-muted">{by.name.split(" ")[0]}</span>}
                </td>
                <td className="py-3 text-right">
                  {known.has(p.url) ? (
                    <span className="text-small text-muted">{t("isContact")}</span>
                  ) : (
                    <AdminButton onClick={() => actions.addFoundOwnerLead({ name: p.title, city: p.city, country: "", bedrooms: p.bedrooms, link: p.url, message: t("leadNote", { house: stay?.title ?? "–" }) })}>
                      {t("toContact")}
                    </AdminButton>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
