"use client";

// "Plan a House together" – the one person action (CLAUDE.md "Personen-Aktion Plan a House together"). No open House of yours with room:
// straight into Open a House with the person picked. Otherwise a small panel under the button (the Explore filter's glass, no modal): on top
// "+ Open a new House with {name}" (the main action), under it "Or invite to" and your open Houses (picture, name, dates) – a tap sends the
// invite, a short confirmation.
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { inviteHref } from "@/components/create/model";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { Anchored } from "@/components/ui/Anchored";
import { Img } from "@/components/ui/Img";
import { useToast } from "@/components/ui/Toast";
import { withEntry } from "@/config/open-house-entries";
import { useFormat } from "@/i18n/format";
import { canInvite } from "@/lib/invites";
import { shortNameOf } from "@/lib/shortName";
import { findUser, isCrewMember, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, firstName, housePhotos } from "@/lib/utils";

/** Your open Houses with room the person isn't in and hasn't asked for. */
function useInvitableHouses(user: User | null, today: string | null): Stay[] {
  const store = useStore();
  const me = store.currentUserId;
  return user && me && today
    ? store.stays
        .filter((s) => canInvite(store, s, me, today) && !isCrewMember(store, s, user.id) && !store.joinRequests.some((r) => r.stayId === s.id && r.userId === user.id && r.status !== "declined"))
        .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
    : [];
}

/** "Plan a House together": `start` (no open House – straight to Open a House; else the panel toggles) and the panel to render. */
export function usePlanTogether(user: User | null, today: string | null, anchor: RefObject<HTMLElement | null>, align: "start" | "end" = "start", /** Over a pop-up (the profile card, z 75): a higher layer */ layer?: string): { start: () => void; panel: ReactNode; open: boolean } {
  const router = useRouter();
  const houses = useInvitableHouses(user, today);
  const [open, setOpen] = useState(false);
  const { currentUserId } = useStore();
  const requireAuth = useRequireAuth();
  const start = () => {
    if (!user) return;
    // Logged out: the sign-in panel first, then Open a House with the person (CLAUDE.md "Nicht eingeloggte Besucher").
    if (!currentUserId) return requireAuth(() => router.push(withEntry(inviteHref(user.id), "planWith")), { reason: "open" });
    if (houses.length === 0) return router.push(withEntry(inviteHref(user.id), "planWith"));
    setOpen((o) => !o);
  };
  const panel = open && user && today ? <InviteToHousePanel user={user} today={today} anchor={anchor} align={align} layer={layer} onClose={() => setOpen(false)} /> : null;
  return { start, panel, open };
}

export function InviteToHousePanel({ user, today, anchor, align = "start", layer = "z-50", onClose, fits }: { user: User; today: string; anchor: RefObject<HTMLElement | null>; align?: "start" | "end"; layer?: string; onClose: () => void; /** Only these Houses, each with its reason – no "Open a new House with …" (the profile card, CLAUDE.md "Profil-Popup: Aktionen nach Kontext") */ fits?: readonly { stay: Stay; reason: string }[] }) {
  const t = useTranslations("people.suggest");
  const tc = useTranslations("profile.card");
  const store = useStore();
  const router = useRouter();
  const f = useFormat();
  const showToast = useToast();
  const panel = useRef<HTMLDivElement>(null);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panel.current?.contains(target) || anchor.current?.contains(target)) return;
      latestClose.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latestClose.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [anchor]);
  const all = useInvitableHouses(user, today);
  const houses = fits ? fits.map((f) => f.stay) : all;
  const reasonOf = (stay: Stay) => fits?.find((f) => f.stay.id === stay.id)?.reason;
  const invite = (stay: Stay) => {
    const result = store.inviteToStay(stay.id, user.id);
    showToast(t(`result.${result}`, { name: firstName(user) }));
    onClose();
  };
  const row = "flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors duration-150 hover:bg-ink/5";
  return (
    <Anchored anchor={anchor} ref={panel} align={align} width={320} className={layer}>
      <div data-invite-panel role="dialog" aria-label={t("inviteTitle", { name: firstName(user) })} className="w-80 rounded-3xl border border-line bg-(--panel-solid) p-2 text-ink shadow-(--panel-solid-shadow) backdrop-blur-[8px]">
        {!fits && (
          <button type="button" onClick={() => router.push(withEntry(inviteHref(user.id), "planWith"))} className={row}>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-inverse">
              <Plus aria-hidden className="size-5" />
            </span>
            <span className="text-body font-semibold text-ink">{t("newHouseWith", { name: firstName(user) })}</span>
          </button>
        )}
        {houses.length > 0 && (
          <>
            <p className={cn("px-2 pb-1 text-small text-muted", fits ? "pt-1" : "pt-3")}>{fits ? tc("inviteTitle", { name: firstName(user) }) : t("orInviteTo")}</p>
            <ul className="flex flex-col">
              {houses.map((stay) => {
                const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
                return (
                  <li key={stay.id}>
                    <button type="button" onClick={() => invite(stay)} className={row}>
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-line">{cover && <Img src={cover} alt="" fill sizes="44px" className="object-cover" />}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-body font-semibold text-ink">{shortNameOf(stay)}</span>
                        <span className="block truncate text-small text-muted">{reasonOf(stay) ?? f.stayDates(stay)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </Anchored>
  );
}
