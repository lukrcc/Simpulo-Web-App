"use client";

// Admin › Houses › Orte prüfen (CLAUDE.md "Crew-ready-Standard"): the listed places of owners, those waiting for review first. The detail is
// the checklist of the crew-ready points – filled in automatically from the owner's facts (lib/crewReady.ts), every point overridable by the
// admin (a click turns it to yes/no, "Auf automatisch zurück" lifts it). "Freigeben" puts the place live, "Änderungen nötig" back to the owner.
// Every step into the log. Mock – the place lives in the store.
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { AdminButton } from "./AdminButton";
import { AdminListDetail } from "./AdminLayout";
import { Img } from "@/components/ui/Img";
import { appendAdminLog } from "@/lib/admin/store";
import { CREW_CHECKS, crewChecks, crewChecksOf } from "@/lib/crewReady";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import type { CrewCheck, Place, PlaceStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useFormat } from "@/i18n/format";
import { isIdentityVerified } from "@/lib/ownerIdentity";

export function AdminPlaceReview({ onlyInReview = false }: { /** Admin › Anfragen › Places zur Prüfung: only the places waiting for review */ onlyInReview?: boolean } = {}) {
  const t = useTranslations("admin.houses.placeReview");
  const store = useStore();
  const by = getCurrentUser(store)?.id ?? "unknown";
  const listed = store.places.filter((p) => p.listing && (!onlyInReview || p.listing.status === "in_review"));
  const sorted = listed.toSorted((a, b) => Number(b.listing!.status === "in_review") - Number(a.listing!.status === "in_review") || b.createdAt.localeCompare(a.createdAt));
  const [picked, setPicked] = useState<string | null>(null);
  const selected = sorted.find((p) => p.id === picked) ?? sorted[0] ?? null;
  const firstOther = sorted.find((p) => p.listing!.status !== "in_review");
  const rows = sorted.map((p) => {
    const missing = CREW_CHECKS.filter((k) => !crewChecks(p)[k]).length;
    return {
      id: p.id,
      status: p.listing!.status === "in_review" ? ("critical" as const) : null,
      section: p.id === sorted[0]?.id && p.listing!.status === "in_review" ? t("inReview") : p.id === firstOther?.id ? t("others") : undefined,
      media: <span className="relative block size-10 shrink-0 overflow-hidden rounded-lg bg-ink/5">{p.photos[0] && <Img src={p.photos[0]} alt="" fill sizes="40px" className="object-cover" />}</span>,
      title: p.name,
      meta: [t(`status.${p.listing!.status}`), p.listing!.location.city, missing === 0 ? t("ready") : t("notReady", { count: missing })].join(" · "),
    };
  });
  const decide = (place: Place, overrides: Partial<Record<CrewCheck, boolean>>, status?: PlaceStatus, note?: string) => {
    store.reviewPlace(place.id, overrides, status);
    // The note to the owner and the day it went live (the founding-owner fee runs from here) – CLAUDE.md "Eigentümer-Bereich – Grundgerüst".
    if (note !== undefined || (status === "live" && !place.listing?.liveSince)) store.adminUpdateListing(place.id, { ...(note !== undefined && { reviewNote: note }), ...(status === "live" && !place.listing?.liveSince && { liveSince: new Date().toISOString().slice(0, 10) }) });
    appendAdminLog("place_review", `${place.name}${status ? ` · ${t(`status.${status}`)}` : ""}`, by, place.id);
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-muted">{t("intro")}</p>
      <AdminListDetail
        label={t("label")}
        rows={rows}
        selectedId={selected?.id ?? null}
        onSelect={setPicked}
        empty={<p className="text-body text-muted">{t("empty")}</p>}
        detail={selected ? <ReviewDetail place={selected} onDecide={decide} /> : null}
      />
    </div>
  );
}

function ReviewDetail({ place, onDecide }: { place: Place; onDecide: (place: Place, overrides: Partial<Record<CrewCheck, boolean>>, status?: PlaceStatus, note?: string) => void }) {
  const t = useTranslations("admin.houses.placeReview");
  const store = useStore();
  const l = place.listing!;
  const auto = crewChecksOf(l);
  const overrides = l.review?.overrides ?? {};
  const checks = crewChecks(place);
  const missing = CREW_CHECKS.filter((k) => !checks[k]).length;
  const owner = findUser(store, place.ownerId);
  const [note, setNote] = useState(l.reviewNote ?? "");
  const by = getCurrentUser(store)?.id ?? "unknown";
  // The team's checks (CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung"): "Approve" only with at least 2.
  const adminChecks = l.adminChecks ?? {};
  const checkedCount = REVIEW_CHECKS.filter((k) => adminChecks[k]).length;
  const toggleCheck = (k: (typeof REVIEW_CHECKS)[number]) => {
    store.adminUpdateListing(place.id, { adminChecks: { ...adminChecks, [k]: !adminChecks[k] } });
    appendAdminLog("place_review", `${place.name} · ${t(`reviewChecks.${k}`)} ${adminChecks[k] ? "✗" : "✓"}`, by, place.id);
  };
  const [blocking, setBlocking] = useState(false);
  const f = useFormat();
  const toggle = (k: CrewCheck) => onDecide(place, { ...overrides, [k]: !checks[k] });
  const reset = (k: CrewCheck) => {
    const next = { ...overrides };
    delete next[k];
    onDecide(place, next);
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <span className="relative block size-16 shrink-0 overflow-hidden rounded-xl bg-ink/5">{place.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="64px" className="object-cover" />}</span>
        <div className="min-w-0">
          <h2 className="truncate text-h3 text-ink">{place.name}</h2>
          <p className="text-small text-muted">{[t(`status.${l.status}`), [l.location.area, l.location.city, l.location.country].filter(Boolean).join(", "), owner && `${t("owner")}: ${owner.name}`].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {place.photos.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {place.photos.map((src) => (
            <li key={src} className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-ink/5">
              <Img src={src} alt="" fill sizes="96px" className="object-cover" unoptimized={src.startsWith("blob:")} />
            </li>
          ))}
        </ul>
      )}
      <p className="text-body text-ink">{t("facts", { rooms: l.roomKinds.length, baths: l.bathrooms ?? 1, guests: l.maxGuests ?? l.beds, price: f.price(l.price.amount, place.currency), weeks: l.minStayWeeks })}</p>
      <dl className="grid gap-x-6 gap-y-2 text-body sm:grid-cols-2">
        <Fact label={t("owner")}>{owner?.name ?? t("none")}</Fact>
        <Fact label={t("phone")}>{owner?.ownerPhone ? `${owner.ownerPhone.number} · ${t("phoneOk")}` : t("phoneMissing")}</Fact>
        <Fact label={t("identity")}>{isIdentityVerified(owner) ? t("identityOk") : t("identityMissing")}</Fact>
        <Fact label={t("listingLink")}>
          {l.listedUrl ? (
            <a href={l.listedUrl} target="_blank" rel="noreferrer" className="break-all underline-offset-4 hover:underline">
              {l.listedUrl}
            </a>
          ) : (
            t("none")
          )}
        </Fact>
        <Fact label={t("registration")}>{l.registrationNumber ?? t("none")}</Fact>
        <Fact label={t("proof")}>{l.proofFile ?? t("none")}</Fact>
      </dl>
      <section className="flex flex-col gap-2">
        <h3 className="text-eyebrow uppercase text-muted">{t("review")}</h3>
        <ul className="flex flex-col">
          {REVIEW_CHECKS.map((k) => (
            <li key={k}>
              <label className="flex cursor-pointer items-center gap-3 py-1.5 text-body text-ink">
                <input type="checkbox" checked={Boolean(adminChecks[k])} onChange={() => toggleCheck(k)} className="size-4 accent-(--text)" />
                {t(`reviewChecks.${k}`)}
              </label>
            </li>
          ))}
        </ul>
        <p className="text-small text-muted">{t("reviewHint")}</p>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-eyebrow uppercase text-muted">{t("checklist")}</h3>
        <ul className="flex flex-col divide-y divide-ink/8">
          {CREW_CHECKS.map((k) => {
            const set = k in overrides;
            return (
              <li key={k} className="flex items-center justify-between gap-3 py-2.5">
                <button type="button" onClick={() => toggle(k)} className="flex min-w-0 items-center gap-3 text-left">
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", checks[k] ? "bg-adm-good/20 text-adm-good" : "bg-adm-critical/15 text-adm-critical")}>
                    {checks[k] ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
                  </span>
                  <span className="text-body text-ink">{t(`checks.${k}`)}</span>
                  <span className="sr-only">{checks[k] ? t("yes") : t("no")}</span>
                </button>
                <span className="shrink-0 text-small text-muted">
                  {set ? (
                    <button type="button" onClick={() => reset(k)} className="underline-offset-4 hover:text-ink hover:underline">
                      {t("overridden")} · {t("reset")}
                    </button>
                  ) : (
                    `${t("auto")} · ${auto[k] ? t("yes") : t("no")}`
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="text-body font-semibold text-ink">{missing === 0 ? t("ready") : t("notReady", { count: missing })}</p>
      </section>
      {l.createdByAdmin && <AdminListed place={place} />}
      <label className="flex flex-col gap-1.5">
        <span className="text-small text-muted">{t("note")}</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} rows={3} placeholder={t("notePlaceholder")} className="rounded-xl bg-ink/5 px-3 py-2 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <AdminButton variant="primary" onClick={() => onDecide(place, overrides, "live", note.trim())} disabled={l.status === "live" || checkedCount < 2}>
          {t("approve")}
        </AdminButton>
        {/* Decline with a note: the owner sees it and can send the place again (status "Needs changes"). */}
        <AdminButton variant="secondary" onClick={() => onDecide(place, overrides, "needs_changes", note.trim())} disabled={l.status === "needs_changes" || !note.trim()}>
          {t("decline")}
        </AdminButton>
        {!note.trim() && <span className="text-small text-muted">{t("noteNeeded")}</span>}
      </div>
      {/* Block the owner (e.g. after a crew's report): the account suspended, every place paused. */}
      <div className="flex flex-wrap items-center gap-2">
        {l.blockedAt ? (
          <span className="text-small font-semibold text-adm-critical">{t("blocked")}</span>
        ) : blocking ? (
          <>
            <span className="text-small text-ink">{t("blockConfirm")}</span>
            <AdminButton
              variant="primary"
              onClick={() => {
                store.adminBlockOwner(place.ownerId);
                appendAdminLog("place_review", `${owner?.name ?? place.ownerId} · ${t("block")}`, by, place.id);
                setBlocking(false);
              }}
            >
              {t("block")}
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => setBlocking(false)}>
              ✕
            </AdminButton>
          </>
        ) : (
          <AdminButton variant="secondary" onClick={() => setBlocking(true)}>
            {t("block")}
          </AdminButton>
        )}
      </div>
    </div>
  );
}

const REVIEW_CHECKS = ["listingReviews", "videoTour", "imageSearch", "proof"] as const;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="text-body text-ink">{children}</dd>
    </div>
  );
}

/** A place the team listed for its owner (CLAUDE.md "Einstieg für Besitzer"): "Von Simpulo betreut", the owner's WhatsApp and e-mail, and
 *  "Auszahlungs-Link senden" (mock – logged, the time kept; nothing goes out). */
function AdminListed({ place }: { place: Place }) {
  const t = useTranslations("admin.houses.placeReview.listed");
  const store = useStore();
  const by = getCurrentUser(store)?.id ?? "unknown";
  const l = place.listing!;
  const [whatsapp, setWhatsapp] = useState(l.ownerContact?.whatsapp ?? "");
  const [email, setEmail] = useState(l.ownerContact?.email ?? "");
  const saveContact = () => {
    if (whatsapp === (l.ownerContact?.whatsapp ?? "") && email === (l.ownerContact?.email ?? "")) return;
    store.adminUpdateListing(place.id, { ownerContact: { whatsapp: whatsapp.trim() || undefined, email: email.trim() || undefined } });
    appendAdminLog("place_review", `${place.name} · ${t("contactSaved")}`, by, place.id);
  };
  const sendPayoutLink = () => {
    store.adminUpdateListing(place.id, { payoutLinkSentAt: new Date().toISOString() });
    appendAdminLog("place_review", `${place.name} · ${t("payoutSent")}`, by, place.id);
  };
  const sentAt = l.payoutLinkSentAt ? new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(l.payoutLinkSentAt)) : null;
  return (
    <section data-admin-listed className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-4">
      <h3 className="text-eyebrow uppercase text-muted">{t("title")}</h3>
      <div className="flex items-center justify-between gap-3">
        <span className="text-body text-ink">{t("managed")}</span>
        <Switch
          on={Boolean(l.managedBySimpulo)}
          onChange={(on) => {
            store.adminUpdateListing(place.id, { managedBySimpulo: on });
            appendAdminLog("place_review", `${place.name} · ${on ? t("managedOn") : t("managedOff")}`, by, place.id);
          }}
          label={t("managed")}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-small text-muted">{t("whatsapp")}</span>
          <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} onBlur={saveContact} inputMode="tel" placeholder="+66 …" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-small text-muted">{t("email")}</span>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} onBlur={saveContact} type="email" placeholder="name@example.com" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <AdminButton onClick={sendPayoutLink} disabled={!whatsapp.trim() && !email.trim()}>
          {t("sendPayout")}
        </AdminButton>
        <span className="text-small text-muted">{sentAt ? t("sentAt", { date: sentAt }) : t("mock")}</span>
      </div>
    </section>
  );
}
