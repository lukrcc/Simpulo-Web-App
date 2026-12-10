"use client";

// "Find your own place" (CLAUDE.md "Find your own place"), all mock: where, when and how many → the big sites' own searches prefiltered (a
// whole place, a bedroom for everyone, the month), opened in a new tab – only links, nothing loaded from them. "Paste a link you found":
// the URL and what the person types (title, rooms, bathrooms, the whole price) – never the other site's photos or texts. The crew-ready check
// as a checklist, then "Add to shortlist" – the House's shortlist (House chat info), voted on by the crew.
// The NextStepCards' off-white surface. On /places below the list, and in Open a House › "Where will you live?" as a third way.
import { ArrowUpRight, Check, Circle, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useMonthName } from "@/components/explore/SearchFields";
import { Button } from "@/components/ui/ActionButton";
import { Input, inputStyles } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { CREW_CHECKS, crewCheck, crewMissingOf, SEARCH_SITES, searchUrl } from "@/lib/findOwnPlace";
import { getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";
import { CountrySources, WhereToLook } from "./WhereToLook";

interface Props {
  /** Prefilled from the page or the form */
  city?: string;
  month?: string;
  people?: number;
  /** The House the shortlist belongs to; null: the House being opened (Open a House); undefined: pick one of your Houses */
  stayId?: string | null;
  className?: string;
  /** The team's links: "list" grouped by category (Open a House), "countries" as country capsules (/places without a place), "none" (/places
   *  with a place – they stand under its head) */
  sources?: "list" | "countries" | "none";
}

const EMPTY = { url: "", title: "", bedrooms: "", bathrooms: "", price: "", currency: "EUR", commonArea: false, kitchen: false, wifi: "" };

export function FindOwnPlace({ city: city0 = "", month: month0 = "", people: people0 = 4, stayId, className, sources = "list" }: Props) {
  const t = useTranslations("findOwnPlace");
  const store = useStore();
  const me = getCurrentUser(store);
  const requireAuth = useRequireAuth();
  const toast = useToast();
  const monthName = useMonthName();
  const now = useNow();
  const [city, setCity] = useState(city0);
  const [month, setMonth] = useState(month0);
  const [people, setPeople] = useState(Math.max(2, people0));
  const [draft, setDraft] = useState(EMPTY);
  const [target, setTarget] = useState<string>("");

  // The next 12 months (none before the clock is known – the first render matches the server's).
  const months = useMemo(() => {
    if (now === null) return [];
    const d = new Date(now);
    return Array.from({ length: 12 }, (_, i) => {
      const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1));
      return x.toISOString().slice(0, 7);
    });
  }, [now]);

  // Your Houses that can still take a shortlist: hosting or in, not over yet.
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const myHouses = useMemo(() => {
    if (!me || stayId !== undefined) return [];
    const inIds = new Set(store.joinRequests.filter((r) => r.userId === me.id && r.status === "accepted").map((r) => r.stayId));
    return store.stays.filter((s) => (s.hostId === me.id || inIds.has(s.id)) && !s.isExample && (!today || s.endDate >= today));
  }, [me, stayId, store.joinRequests, store.stays, today]);
  const stayTarget = stayId !== undefined ? stayId : target || myHouses[0]?.id || "";

  const num = (v: string) => (v.trim() === "" ? 0 : Math.max(0, Number(v) || 0));
  const input = { bedrooms: num(draft.bedrooms), bathrooms: num(draft.bathrooms), commonArea: draft.commonArea, kitchen: draft.kitchen, wifiMbps: draft.wifi.trim() ? num(draft.wifi) : null, people };
  const checks = crewCheck(input);
  const missing = crewMissingOf(input);
  const urlOk = /^https?:\/\/\S+\.\S+/i.test(draft.url.trim());
  const canAdd = urlOk && draft.title.trim() !== "" && stayTarget !== undefined && (stayId !== undefined || stayTarget !== "");
  const set = (p: Partial<typeof EMPTY>) => setDraft((d) => ({ ...d, ...p }));

  const add = () =>
    requireAuth(
      () => {
        store.addFoundPlace({
          url: draft.url,
          title: draft.title.trim(),
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          priceTotal: num(draft.price),
          currency: draft.currency.trim().toUpperCase() || "EUR",
          commonArea: draft.commonArea,
          kitchen: draft.kitchen,
          wifiMbps: input.wifiMbps,
          city: city.trim(),
          month,
          people,
          stayId: stayId === null ? null : stayTarget,
        });
        setDraft(EMPTY);
        toast(t("added"));
      },
      { reason: "save" },
    );

  const label = "text-small font-semibold text-ink";
  return (
    <section data-find-own-place className={cn("rounded-(--card-radius) bg-(--next-step-bg) p-6 md:p-8", className)}>
      <h2 className="text-h3 text-ink">{t("title")}</h2>
      <p className="mt-1 max-w-[60ch] text-body text-muted">{t("sub")}</p>

      {/* Where · when · how many → the sites' searches */}
      <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,200px)_auto]">
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("where")}</span>
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder={t("wherePlaceholder")} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("when")}</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)} className={inputStyles}>
            <option value="">{t("anyMonth")}</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthName(m, true)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={label}>{t("people")}</span>
          <div className="flex h-12 items-center gap-3">
            <button type="button" aria-label={t("fewer")} onClick={() => setPeople((n) => Math.max(2, n - 1))} className="grid size-9 place-items-center rounded-full bg-(--fill) text-ink">
              <Minus aria-hidden className="size-4" />
            </button>
            <span className="w-6 text-center text-body font-semibold tabular-nums text-ink">{people}</span>
            <button type="button" aria-label={t("more")} onClick={() => setPeople((n) => Math.min(30, n + 1))} className="grid size-9 place-items-center rounded-full bg-(--fill) text-ink">
              <Plus aria-hidden className="size-4" />
            </button>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {SEARCH_SITES.map((site) => (
          <a key={site} href={searchUrl(site, { city, month, people })} target="_blank" rel="noopener noreferrer" className="panel-cap inline-flex items-center gap-1.5">
            {t(`sites.${site}`)}
            <ArrowUpRight aria-hidden className="size-4" />
          </a>
        ))}
      </div>
      <p className="mt-2 text-small text-muted">{t("sitesNote", { people })}</p>
      {/* The team's links for this place (CLAUDE.md "Where to look") – city, else country. */}
      {sources === "list" && <WhereToLook className="mt-6" city={city} month={month} people={people} />}
      {sources === "countries" && <CountrySources className="mt-6" q={{ month, people }} />}

      {/* Paste a link you found – only what the person types */}
      <div className="mt-8 grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 md:col-span-2">
          <span className={label}>{t("paste")}</span>
          <Input type="url" inputMode="url" value={draft.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://" aria-invalid={draft.url.trim() !== "" && !urlOk} />
        </label>
        <label className="flex flex-col gap-1.5 md:col-span-2">
          <span className={label}>{t("titleLabel")}</span>
          <Input value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder={t("titlePlaceholder")} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("bedrooms")}</span>
          <Input type="number" inputMode="numeric" min={0} value={draft.bedrooms} onChange={(e) => set({ bedrooms: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("bathrooms")}</span>
          <Input type="number" inputMode="numeric" min={0} value={draft.bathrooms} onChange={(e) => set({ bathrooms: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("price")}</span>
          <div className="flex gap-2">
            <Input type="number" inputMode="numeric" min={0} value={draft.price} onChange={(e) => set({ price: e.target.value })} className="min-w-0 flex-1" />
            <Input value={draft.currency} onChange={(e) => set({ currency: e.target.value })} maxLength={3} aria-label={t("currency")} className="w-20" />
          </div>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("wifi")}</span>
          <Input type="number" inputMode="numeric" min={0} value={draft.wifi} onChange={(e) => set({ wifi: e.target.value })} placeholder="Mbit/s" />
        </label>
        <div className="flex flex-wrap gap-x-6 gap-y-2 md:col-span-2">
          <label className="inline-flex items-center gap-2 text-body text-ink">
            <input type="checkbox" checked={draft.commonArea} onChange={(e) => set({ commonArea: e.target.checked })} className="size-4 accent-(--text)" />
            {t("commonArea")}
          </label>
          <label className="inline-flex items-center gap-2 text-body text-ink">
            <input type="checkbox" checked={draft.kitchen} onChange={(e) => set({ kitchen: e.target.checked })} className="size-4 accent-(--text)" />
            {t("kitchen")}
          </label>
        </div>
      </div>

      {/* The crew-ready check, live */}
      <ul className="mt-5 flex flex-col gap-1.5">
        {CREW_CHECKS.map((k) => (
          <li key={k} className={cn("flex items-center gap-2 text-body", checks[k] ? "text-ink" : "text-muted")}>
            {checks[k] ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <Circle aria-hidden className="size-4" />}
            {t(`check.${k}`, { people })}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-body font-semibold text-ink">{missing.length === 0 ? t("crewReady") : t("checkLine", { points: missing.map((k) => t(`short.${k}`)).join(" · ") })}</p>

      {/* Onto a shortlist */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {stayId === undefined && myHouses.length > 1 && (
          <select value={stayTarget ?? ""} onChange={(e) => setTarget(e.target.value)} aria-label={t("toHouse")} className={cn(inputStyles, "w-auto max-w-full")}>
            {myHouses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        )}
        {stayId === undefined && me && myHouses.length === 0 ? (
          <p className="text-small text-muted">
            {t("noHouse")}{" "}
            <Link href="/create" className="font-semibold text-ink underline-offset-4 hover:underline">
              {t("openHouse")}
            </Link>
          </p>
        ) : (
          <Button variant="primary" size="sm" disabled={!canAdd} onClick={add}>
            {t("addToShortlist")}
          </Button>
        )}
        {stayId === undefined && myHouses.length === 1 && <span className="text-small text-muted">{t("toOne", { house: myHouses[0].title })}</span>}
        {stayId === null && <span className="text-small text-muted">{t("toThisHouse")}</span>}
      </div>
    </section>
  );
}
