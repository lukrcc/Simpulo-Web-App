"use client";

// The share cards (CLAUDE.md "Teilen aus der App"): what each one shows and where its link goes. a) house – the invite (host, members) ·
// b) going – "Suche teilen" after a saved search ("<place> · <month> – who's in?", the link opens Find people with the search) · c) memory –
// the group photo after the stay (only when everyone tagged confirmed) · d) friend – the personal link, credit for both after the first stay.
// No separate "Meet my crew" card. Every link carries ?ref={you}&src={channel}&card={kind}.
import { useTranslations } from "next-intl";
import { REFERRAL_CAP } from "@/config/referral";
import { photoPublic } from "@/config/privacy";
import { useFormat } from "@/i18n/format";
import { findUser, getCrew, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { housePhotos, openSpots } from "@/lib/utils";
import type { CardContent } from "./cardImage";

export const SHARE_CARD_KINDS = ["house", "going", "memory", "friend"] as const;

/** The memory may leave the House only when everyone tagged said yes (and nobody declined). */
export const memoryShareable = (stay: Stay) => Boolean(stay.groupPhoto && stay.groupPhoto.declined.length === 0 && stay.groupPhoto.tagged.every((id) => stay.groupPhoto!.confirmed.includes(id)));
export type ShareCardKind = (typeof SHARE_CARD_KINDS)[number];

export interface ShareCardSpec {
  kind: ShareCardKind;
  /** The page the link opens (before ?ref&src&card) */
  path: string;
  /** The sheet's title */
  sheetTitle: string;
  /** The message text with the link (WhatsApp, Messages) */
  text: (url: string) => string;
  /** The picture */
  content: CardContent;
  /** The House it's about (tracking) */
  houseId?: string;
  /** A file name part */
  slug: string;
}

const monthLabel = (month: string, locale: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale, { month: "long", timeZone: "UTC" });
const face = (u: User | undefined) => u?.photos[0];

export function useShareCards() {
  const t = useTranslations("shareCards");
  const f = useFormat();
  const store = useStore();
  const me = findUser(store, store.currentUserId ?? "");
  const place = (s: Stay) => s.location?.city || s.city;
  const month = (s: Stay) => monthLabel(s.startDate.slice(0, 7), "en");

  /** a) The invite: cover, title, "N spots left · place · month", the crew's faces as their privacy allows (public photos only – shared outside). */
  const house = (stay: Stay): ShareCardSpec => {
    const crew = getCrew(store, stay).filter((u) => photoPublic(u));
    const spots = openSpots(stay);
    return {
      kind: "house",
      path: `/house/${stay.slug}`,
      sheetTitle: t("house.sheet"),
      text: (url) => t("house.text", { title: stay.title, place: place(stay), url }),
      content: { photoUrl: housePhotos(stay, findUser(store, stay.hostId))[0], avatars: crew.flatMap((u) => face(u) ?? []), kicker: t("house.kicker"), title: stay.title, lines: [[spots > 0 ? t("house.spots", { count: spots }) : t("house.full"), place(stay), month(stay)].join(" · ")] },
      houseId: stay.id,
      slug: stay.slug,
    };
  };

  /** b) "I'm going": after a saved search – the link opens Find people with the same search. */
  const going = (search: { placeId?: string; place: string; month?: string }): ShareCardSpec => {
    const label = [search.place, search.month ? monthLabel(search.month, "en") : null].filter(Boolean).join(" · ");
    const params = new URLSearchParams();
    if (search.placeId) params.set("place", search.placeId);
    if (search.month) params.set("month", search.month);
    return {
      kind: "going",
      path: `/go${params.size > 0 ? `?${params}` : ""}`,
      sheetTitle: t("going.sheet"),
      text: (url) => t("going.text", { label, url }),
      content: { avatars: face(me) ? [face(me)!] : [], kicker: t("going.kicker"), title: t("going.title", { label }) },
      slug: "going",
    };
  };

  /** c) The memory after the stay (CLAUDE.md "Andenken-Gruppenfoto"): the group photo, place, dates, the crew who confirmed. Shared only when
   * everyone tagged has confirmed – private until then (memoryShareable). */
  const memory = (stay: Stay): ShareCardSpec => {
    const photo = stay.groupPhoto;
    const crew = (photo?.confirmed ?? []).flatMap((id) => findUser(store, id) ?? []);
    return {
      kind: "memory",
      path: `/house/${stay.slug}`,
      sheetTitle: t("memory.sheet"),
      text: (url) => t("memory.text", { place: place(stay), url }),
      content: { photoUrl: photo?.src, kicker: t("memory.kicker"), title: place(stay), lines: [f.stayDates(stay), crew.map((u) => u.name.split(" ")[0]).join(" · ")].filter(Boolean) },
      houseId: stay.id,
      slug: `${stay.slug}-memory`,
    };
  };

  /** d) Invite a friend: the personal link (?ref={you}&src=friend) – both get credit after the friend's first stay (lib/referral.ts). */
  const friend = (): ShareCardSpec => ({
    kind: "friend",
    path: "/",
    sheetTitle: t("friend.sheet"),
    text: (url) => t("friend.text", { cap: f.price(REFERRAL_CAP, "EUR"), url }),
    content: { avatars: face(me) ? [face(me)!] : [], kicker: t("friend.kicker", { name: me?.name.split(" ")[0] ?? "" }), title: t("friend.title"), lines: [t("friend.line", { cap: f.price(REFERRAL_CAP, "EUR") })] },
    slug: "invite",
  });

  return { house, going, memory, friend };
}
