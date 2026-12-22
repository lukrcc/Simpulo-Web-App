"use client";

// An open spot's sheet (CLAUDE.md "Open spot – einladen"): the host or someone in the crew invites into THIS spot – a link to share, a search
// by Simpulo name and, while nothing is typed, 3–5 people from Find people who fit the House. One compact pop-up (~480px, no scrolling); an
// invite holds the spot INVITE_HOLD_H hours (lib/invites/spots.ts), then it's free again by itself.
import { Link2, Search, Share, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useFriendLink } from "@/components/InviteSheet";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useToast } from "@/components/ui/Toast";
import { INVITE_HOLD_H, INVITE_POLICY } from "@/config/policies";
import { useTodayIso } from "@/lib/birthDate";
import { goodFits, searchInvitees } from "@/lib/invites";
import { findUser, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { firstName } from "@/lib/utils";

const FITS_MAX = 4;
const SEARCH_MAX = 4;

export function OpenSpotSheet({ stay, onClose }: { stay: Stay; onClose: () => void }) {
  const t = useTranslations("house.page.detail.openSpotSheet");
  const store = useStore();
  const showToast = useToast();
  const today = useTodayIso();
  const me = store.currentUserId;
  const host = findUser(store, stay.hostId);
  const link = useFriendLink(stay);
  const [query, setQuery] = useState("");

  const fits = useMemo(() => (me && today ? goodFits(store, me, stay, today, FITS_MAX) : []), [store, me, stay, today]);
  const results = useMemo(() => (me ? searchInvitees(store, me, stay, query, SEARCH_MAX) : []), [store, me, stay, query]);
  const typing = query.trim().length >= 2;
  const list = typing ? results : fits;

  const invite = (user: User) => {
    const result = store.inviteToStay(stay.id, user.id);
    if (result === "sent") {
      showToast(t("invited", { hours: INVITE_HOLD_H }));
      onClose();
    } else if (result === "limit") showToast(t("limit", { count: INVITE_POLICY.inviteNonConnectionsPerDay }));
    else if (result === "optedOut") showToast(t("optedOut"));
    else showToast(t("failed"));
  };

  const capsule = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-small font-semibold transition-colors";
  return (
    <ModalOverlay open onClose={onClose} labelledBy="open-spot-title" panelClassName="flex max-h-[90svh] w-full flex-col overflow-hidden rounded-t-3xl bg-(--surface) text-ink shadow-(--panel-solid-shadow) md:w-[min(480px,calc(100vw-48px))] md:rounded-3xl">
      <div data-open-spot-sheet className="flex items-start gap-3 px-6 pb-1 pt-5">
        <div className="min-w-0 flex-1">
          <h2 id="open-spot-title" className="text-h3 text-ink">
            {t("title")}
          </h2>
          <p className="mt-1 text-small text-muted">
            {t("hold", { hours: INVITE_HOLD_H })} {me === stay.hostId ? t("hostNote") : t("memberNote", { host: host ? firstName(host) : "" })}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid size-9 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/10">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-6 pt-3">
        {/* 1 · A link with an invite token – copy it or hand it to the system's share sheet. */}
        <section>
          <h3 className="mb-2 text-small font-semibold text-ink">{t("shareTitle")}</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void link.copy()} className={`${capsule} bg-ink text-inverse hover:bg-ink/85`}>
              <Link2 aria-hidden className="size-4" />
              {t("copy")}
            </button>
            {link.canShare && (
              <button type="button" onClick={() => void link.share()} className={`${capsule} bg-(--fill) text-ink hover:bg-ink/10`}>
                <Share aria-hidden className="size-4" />
                {t("share")}
              </button>
            )}
          </div>
        </section>

        {/* 2 · Search by Simpulo name; 3 · while nothing is typed, who fits (host and crew only – this sheet is theirs). */}
        <section>
          <h3 className="mb-2 text-small font-semibold text-ink">{t("searchTitle")}</h3>
          <label className="flex h-10 items-center gap-2 rounded-full bg-(--fill) px-4">
            <Search aria-hidden className="size-4 shrink-0 text-muted" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchTitle")} className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted" />
          </label>
        </section>

        <section aria-live="polite">
          {!typing && fits.length > 0 && (
            <h3 className="mb-1 text-small font-semibold text-ink">
              {t("fitsTitle")} <span className="font-normal text-muted">· {t("fitsNote")}</span>
            </h3>
          )}
          {typing && results.length === 0 && <p className="text-small text-muted">{t("noResults")}</p>}
          <ul className="flex flex-col">
            {list.map((user) => (
              <li key={user.id} className="flex items-center gap-3 py-1.5">
                <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={36} className="size-9 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold text-ink">{firstName(user)}</span>
                  {user.country && <span className="block truncate text-caption text-muted">{user.country}</span>}
                </span>
                <button type="button" onClick={() => invite(user)} className={`${capsule} h-9 bg-(--fill) text-ink hover:bg-ink/10`}>
                  <UserPlus aria-hidden className="size-4" />
                  {t("invite")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ModalOverlay>
  );
}
