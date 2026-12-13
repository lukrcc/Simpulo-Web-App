"use client";

// The flowing House on its page (CLAUDE.md "Fließendes House"): a calm timeline – one row per room, its stays as bars with a small face, the
// free windows light with "Free". A free window (long enough for the minimum stay) starts the request with its dates filled in.
import { useTranslations } from "next-intl";
import { HOUSE_RULES } from "@/config/houses";
import { useFormat } from "@/i18n/format";
import { daysBetween, freeRoomWindows, type FreeWindow } from "@/lib/houses/rules";
import { useRooms } from "@/lib/houses/useRooms";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { cn } from "@/lib/utils";
import { useTodayIso } from "@/lib/birthDate";

export function RoomTimeline({ stay, onPick }: { stay: Stay; /** A free window was chosen (visitors who can request) */ onPick?: (window: FreeWindow) => void }) {
  const t = useTranslations("house.rooms");
  const f = useFormat();
  const store = useStore();
  const rooms = useRooms(stay);
  // Past free days stay light, but only what's still ahead can be asked for. A hook: before the early return.
  const today = useTodayIso() ?? undefined;
  const total = daysBetween(stay.startDate, stay.endDate);
  if (total <= 0) return null;
  const free = freeRoomWindows(stay, rooms);
  const ahead = freeRoomWindows(stay, rooms, today);
  const pos = (from: string, to: string) => ({ left: `${(daysBetween(stay.startDate, from) / total) * 100}%`, width: `${(daysBetween(from, to) / total) * 100}%` });
  const loggedIn = store.currentUserId !== null;
  return (
    <section aria-labelledby="house-rooms" data-room-timeline>
      <h2 id="house-rooms" className="text-subhead text-ink">
        {t("title")}
      </h2>
      <p className="mt-1 text-body text-muted">{t("intro", { days: HOUSE_RULES.minStayDays })}</p>
      <div className="mt-4 flex justify-between pl-24 text-small text-muted">
        <span>{f.day(stay.startDate)}</span>
        <span>{f.day(stay.endDate)}</span>
      </div>
      <ul className="mt-1 flex flex-col gap-2">
        {rooms.map((room) => (
          <li key={room.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2">
            <span className="truncate text-small text-ink">{room.label}</span>
            <span className="relative block h-9 rounded-lg bg-ink/4">
              {room.stays.map((s, i) => {
                const person = s.personId ? findUser(store, s.personId) : undefined;
                return (
                  <span
                    key={`${s.personId}-${i}`}
                    className={cn("absolute inset-y-1 flex min-w-0 items-center gap-1.5 overflow-hidden rounded-md px-1.5", s.status !== "requested" ? "bg-(--fill)" : "border border-dashed border-ink/25")}
                    style={pos(s.from, s.to)}
                    data-tooltip-info={`${person && loggedIn ? person.name.split(" ")[0] : t("someone")} · ${f.day(s.from)} – ${f.day(s.to)}${s.status === "requested" ? ` · ${t("requested")}` : ""}`}
                  >
                    {person && loggedIn ? <PersonPhoto src={person.photos[0]} alt="" name={person.name} size={20} className="size-5 shrink-0" /> : <span aria-hidden className="size-5 shrink-0 rounded-full bg-ink/15" />}
                    <span className="truncate text-small text-ink">{person && loggedIn ? person.name.split(" ")[0] : ""}</span>
                  </span>
                );
              })}
              {free
                .filter((w) => w.roomId === room.id)
                .map((w0) => {
                  // The part of the window still ahead (from today) – what a request can take.
                  const w = ahead.find((a) => a.roomId === w0.roomId && a.to === w0.to) ?? { ...w0, to: w0.from };
                  const long = daysBetween(w.from, w.to) >= HOUSE_RULES.minStayDays;
                  const label = `${t("free")} · ${f.day(w.from)} – ${f.day(w.to)}`;
                  return onPick && long ? (
                    <button key={w0.from} type="button" onClick={() => onPick(w)} aria-label={t("pick", { from: f.day(w.from), to: f.day(w.to) })} data-tooltip={label} className="absolute inset-y-1 flex items-center justify-center overflow-hidden rounded-md border border-ink/15 text-small text-ink transition-colors hover:bg-ink/5" style={pos(w.from, w.to)}>
                      {t("free")}
                    </button>
                  ) : (
                    <span key={w0.from} data-tooltip-info={`${t("free")} · ${f.day(w0.from)} – ${f.day(w0.to)}`} className="absolute inset-y-1 flex items-center justify-center overflow-hidden rounded-md text-small text-muted" style={pos(w0.from, w0.to)}>
                      {long ? t("free") : ""}
                    </span>
                  );
                })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
