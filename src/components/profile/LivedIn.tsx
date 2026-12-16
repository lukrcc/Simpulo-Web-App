"use client";

// The profile's "Lived in" (CLAUDE.md "Profil – Lived in als Hauskarten"): right under the head, "Lived in" and grey "{n} Houses · {m} people"
// (m = different housemates). The same card as on Houses (the notch with the host), about 70 % of its size, in a row that scrolls sideways
// (ui/Shelf, the arrows on the photo's middle, the first card on --page-gutter): photo, title, "Nov '26", the crew's faces. Own profile: a
// small "Do it again" (Open a House from it, the crew proposed); someone else's: "You were there too" when you were in it. A card opens the
// House page as its archive (?archive=1).
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { againHref } from "@/components/create/model";
import { CardStatusAction, CardStatusChip, HouseCard } from "@/components/HouseCard";
import { Shelf } from "@/components/ui/Shelf";
import { withEntry } from "@/config/open-house-entries";
import { useFormatLocale } from "@/i18n/formatLocale";
import { findUser, getCrew, isCrewMember, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The past Houses a person hosted or lived in, the newest first (no examples). */
export function livedInOf(store: ReturnType<typeof useStore>, userId: string, today: string): Stay[] {
  return store.stays
    .filter((s) => !s.isExample && (s.status === "completed" || s.endDate < today) && (s.hostId === userId || isCrewMember(store, s, userId)))
    .toSorted((a, b) => b.startDate.localeCompare(a.startDate));
}

export function LivedInRow({ userId, today, isMe, title, hideHead = false }: { userId: string; today: string; isMe: boolean; /** Another heading (the Network page: "Do it again") */ title?: string; /** Under a tab that already names it (You › Your people › Do it again) */ hideHead?: boolean }) {
  const t = useTranslations("profile.livedIn");
  const store = useStore();
  const router = useRouter();
  const locale = useFormatLocale();
  const me = store.currentUserId;
  const lived = livedInOf(store, userId, today);
  if (lived.length === 0) return null;
  // Different housemates: everyone else who hosted or lived in one of them.
  const mates = new Set(lived.flatMap((s) => [s.hostId, ...getCrew(store, s).map((u) => u.id)]).filter((id) => id !== userId));
  // "Nov '26": the month short and the year's last two digits.
  const monthOf = (stay: Stay) => {
    const d = new Date(`${stay.startDate.slice(0, 7)}-01T00:00:00Z`);
    return `${new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(d)} '${String(d.getUTCFullYear()).slice(2)}`;
  };
  const together = (stay: Stay) => Boolean(me) && me !== userId && (stay.hostId === me || isCrewMember(store, stay, me!));
  return (
    <section data-lived-in aria-labelledby={hideHead ? undefined : "lived-in-title"}>
      <div className={cn("flex flex-wrap items-baseline gap-x-3", hideHead && "sr-only")}>
        <h2 id="lived-in-title" className="text-row text-ink">
          {title ?? t("title")}
        </h2>
        <p className="text-body text-muted">{t("summary", { houses: lived.length, people: mates.size })}</p>
      </div>
      <Shelf variant="flat" top={hideHead ? "mt-0" : "mt-4"}>
        {lived.map((stay) => (
          <div key={stay.id} className="lived-slide shrink-0">
            <HouseCard
              variant="shelf"
              footer="memory"
              stay={stay}
              host={findUser(store, stay.hostId)}
              crew={getCrew(store, stay)}
              href={`/house/${stay.slug}?archive=1`}
              live={stay.hostId === userId ? t("hosted", { month: monthOf(stay) }) : monthOf(stay)}
              status={
                isMe ? (
                  <CardStatusAction dot={false} onClick={() => router.push(withEntry(againHref(stay.id), "doItAgain"))}>
                    {t("doItAgain")}
                  </CardStatusAction>
                ) : together(stay) ? (
                  <CardStatusChip>{t("thereToo")}</CardStatusChip>
                ) : undefined
              }
            />
          </div>
        ))}
      </Shelf>
    </section>
  );
}
