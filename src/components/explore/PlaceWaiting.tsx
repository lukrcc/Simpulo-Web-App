"use client";

// Explore: a search for a place without a House (CLAUDE.md "Explore-Suche ohne Treffer") is a good moment, with three ways on – one card in
// the Explore card style (an area photo from the library, labelled "Area photo"): "{Place} is waiting for its first crew {emoji}", "Open a
// House in {Place}" and "Tell me when one opens"; under it "Close by and open now" (with the rough distance) and "Same vibe elsewhere" – rows
// only with Houses in them. The search is written down once (search_no_results): the place, the searcher's rough country, the way taken.
import { Check } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { createHrefOf } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { formInput } from "@/components/form/FormLayout";
import { AreaPhotoLabel, HouseCard } from "@/components/HouseCard";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import { Checkbox } from "@/components/ui/Checkbox";
import { Img } from "@/components/ui/Img";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Sheet } from "@/components/ui/Sheet";
import { Shelf } from "@/components/ui/Shelf";
import { EXPLORE_SPACING } from "@/config/explore";
import { LIFESTYLE_OF_VIBE } from "@/config/house-model";
import { DRIVE_KMH, DRIVE_MAX_KM, EMPTY_ROWS, placeEmoji, type EmptyWay } from "@/config/search-empty";
import { normalizePlace } from "@/lib/admin/places";
import { CURATED_IMAGE_SLUGS } from "@/lib/data/destination-images.generated";
import { lifestyleOf } from "@/lib/houseModel";
import { librarySuggestions, useImageLibrary } from "@/lib/imageLibrary";
import { notifyByEmail } from "@/lib/notify";
import { distanceKm, housesNearby, isSaved, pointOf, stayInPlace, type SearchDraft } from "@/lib/savedSearches";
import { findUser, getCrew, getCurrentUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { makeId, slugify } from "@/lib/utils";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PlaceWaiting({ draft, stays, onClear }: { draft: SearchDraft; stays: readonly Stay[]; onClear?: () => void }) {
  const t = useTranslations("explore.waiting");
  const store = useStore();
  const library = useImageLibrary();
  const place = draft.place!;
  const name = place.name.split(",")[0].trim();
  const me = getCurrentUser(store);

  // The one line per search: the way taken (the first one), else "none" when leaving.
  const sent = useRef(false);
  const track = store.track;
  const country = me?.country;
  const record = (way: EmptyWay) => {
    if (sent.current) return;
    sent.current = true;
    const cookie = typeof document === "undefined" ? undefined : document.cookie.match(/(?:^|; )viewer_country=([A-Z]{2})/)?.[1];
    track("search_no_results", { query: normalizePlace(name), country: country || cookie || undefined, way });
  };
  const recordRef = useRef(record);
  recordRef.current = record;
  useEffect(() => {
    sent.current = false;
    const shownAt = Date.now();
    const leave = () => recordRef.current("none");
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      // A remount in development comes right away – only a real visit counts.
      if (Date.now() - shownAt > 1500) leave();
    };
  }, [place.id]);

  // The area photo: the library's for this place, else the destination's picture.
  const photo = useMemo(() => librarySuggestions(library, { city: name, region: place.country }, "")[0]?.src ?? (CURATED_IMAGE_SLUGS.includes(slugify(name)) ? `/destinations/${slugify(name)}.jpg` : null), [library, name, place.country]);

  // Close by and open now: within the nearby radius, nearest first, with the rough way there.
  const closeBy = useMemo(
    () =>
      housesNearby(
        stays.filter((s) => !stayInPlace(s, place)),
        { ...draft, month: null, category: null },
        EMPTY_ROWS.closeBy,
      ).map((stay) => {
        const at = pointOf(stay);
        // A drive only within the same country (no sea in between, roughly); else just the distance.
        return { stay, km: at ? Math.round(distanceKm(at, place)) : null, road: stay.location.country === place.country };
      }),
    [stays, draft, place],
  );
  // Same vibe elsewhere: the search's theme, else the searcher's interests, else the lifestyle of the nearest House – not the ones above.
  const sameVibe = useMemo(() => {
    const near = new Set(closeBy.map((c) => c.stay.id));
    const vibes = draft.category ? [draft.category] : (me?.interests ?? []);
    const lifestyle = draft.category ? LIFESTYLE_OF_VIBE[draft.category] : closeBy[0] ? lifestyleOf(closeBy[0].stay) : null;
    return stays
      .filter((s) => s.acceptingRequests && !near.has(s.id) && ((vibes as string[]).includes(s.vibe) || (lifestyle && lifestyleOf(s) === lifestyle)))
      .toSorted((a, b) => Number((vibes as string[]).includes(b.vibe)) - Number((vibes as string[]).includes(a.vibe)) || a.startDate.localeCompare(b.startDate))
      .slice(0, EMPTY_ROWS.sameVibe);
  }, [stays, closeBy, draft.category, me?.interests]);

  return (
    <div data-place-waiting className="flex flex-col">
      <WaitingCard name={name} emoji={placeEmoji(name, place.country)} photo={photo} draft={draft} onWay={record} />
      {onClear && (
        <button type="button" onClick={onClear} className="mx-auto mt-4 text-small font-semibold text-muted underline underline-offset-4 transition-colors duration-150 hover:text-ink">
          {t("clearFilters")}
        </button>
      )}
      {closeBy.length > 0 && (
        <section className={EXPLORE_SPACING.between} data-close-by onClickCapture={(e) => (e.target as HTMLElement).closest("a") && record("close_by")}>
          <SectionHeader variant="explore" title={t("closeBy")} subline={t("closeBySub", { place: name })} />
          <Shelf variant="flat" top={EXPLORE_SPACING.headContent}>
            {closeBy.map(({ stay, km, road }) => (
              <div key={stay.id} className="explore-slide shrink-0">
                <div data-shelf-media>
                  <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
                </div>
                {km !== null && <p className="mt-2 text-small text-muted">{road && km <= DRIVE_MAX_KM ? t("distanceDrive", { km, hours: Math.max(1, Math.round(km / DRIVE_KMH)) }) : t("distance", { km })}</p>}
              </div>
            ))}
          </Shelf>
        </section>
      )}
      {sameVibe.length > 0 && (
        <section className={EXPLORE_SPACING.between} data-same-vibe onClickCapture={(e) => (e.target as HTMLElement).closest("a") && record("same_vibe")}>
          <SectionHeader variant="explore" title={t("sameVibe")} subline={t("sameVibeSub")} />
          <Shelf variant="flat" top={EXPLORE_SPACING.headContent}>
            {sameVibe.map((stay) => (
              <div key={stay.id} className="explore-slide shrink-0">
                <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
              </div>
            ))}
          </Shelf>
        </section>
      )}
    </div>
  );
}

/** The card: the area photo (or the dark ground), the line, the two ways. */
function WaitingCard({ name, emoji, photo, draft, onWay }: { name: string; emoji: string; photo: string | null; draft: SearchDraft; onWay: (way: EmptyWay) => void }) {
  const t = useTranslations("explore.waiting");
  const store = useStore();
  const requireAuth = useRequireAuth();
  const me = store.currentUserId;
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<"idle" | "saved" | "confirm">(isSaved(store.savedSearches, { place: draft.place, month: null, category: null }, me) ? "saved" : "idle");
  const tell = () => {
    onWay("notify");
    if (!me) return setAsking(true);
    store.saveSearch({ place: draft.place, month: null, category: null, userId: me, consent: true });
    setState("saved");
  };
  return (
    <section data-waiting-card className={`relative overflow-hidden rounded-(--card-radius) ${photo ? "" : "ember"}`}>
      <div className={photo ? "relative aspect-[4/5] w-full md:aspect-[21/9]" : "relative min-h-96 w-full"}>
        {photo && <Img src={photo} alt="" fill sizes="(min-width: 744px) 90vw, 100vw" className="object-cover" priority />}
        <span aria-hidden className="absolute inset-0 bg-linear-to-t from-shade/80 via-shade/35 to-transparent" />
        {photo && <AreaPhotoLabel className="absolute left-5 top-5" />}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-6 text-on-image md:p-10">
          <h2 className="max-w-2xl text-h1">{t("title", { place: name, emoji })}</h2>
          <p className="max-w-xl text-body-lg text-on-image/85">{t("line")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Link href={withEntry(createHrefOf(draft), "emptySearch")} data-preview-action onClick={() => onWay("open")} className={buttonStyles("brand")}>
              {t("open", { place: name })}
            </Link>
            {state === "idle" ? (
              <Button variant="onImage" onClick={tell}>
                {t("tellMe")}
              </Button>
            ) : (
              <p role="status" className="flex items-center gap-1.5 text-body text-on-image">
                <Check aria-hidden strokeWidth={3} className="size-4" />
                {state === "saved" ? t("told", { place: name }) : t("checkInbox")}
              </p>
            )}
          </div>
        </div>
      </div>
      {asking && (
        <TellMeSheet
          draft={draft}
          name={name}
          onClose={() => setAsking(false)}
          onDone={() => setState("confirm")}
          onLogin={() => {
            setAsking(false);
            requireAuth((userId) => {
              store.saveSearch({ place: draft.place, month: null, category: null, userId, consent: true });
              setState("saved");
            }, { reason: "save" });
          }}
        />
      )}
    </section>
  );
}

/** Logged out: an email and the consent – double opt-in (a mail with a link; only then it counts). Or log in. */
function TellMeSheet({ draft, name, onClose, onDone, onLogin }: { draft: SearchDraft; name: string; onClose: () => void; onDone: () => void; onLogin: () => void }) {
  const t = useTranslations("explore.waiting");
  const store = useStore();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const ok = EMAIL.test(email.trim());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok || !consent) return;
    const token = makeId("sc");
    const to = email.trim().toLowerCase();
    store.saveSearch({ place: draft.place, month: null, category: null, email: to, consent: true, confirmedAt: null, confirmToken: token });
    notifyByEmail(to, "searchConfirm", { url: `/search/confirm?token=${token}`, text: t("confirmMail", { place: name }) });
    onDone();
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={t("sheetTitle", { place: name })} subtitle={t("sheetText")}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <input type="email" autoComplete="email" aria-label={t("email")} placeholder={t("email")} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={tried && !ok ? true : undefined} className={formInput} />
        {tried && !ok && <p className="text-small text-danger">{t("emailError")}</p>}
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span className="text-body text-ink">{t("consent", { place: name })}</span>
          <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        </label>
        <Link href="/privacy" className="inline-block text-small text-muted underline underline-offset-4 hover:text-ink">
          {t("privacy")}
        </Link>
        {tried && !consent && <p className="text-small text-danger">{t("consentError")}</p>}
        <div className="flex items-center justify-between gap-4">
          <Button variant="tertiary" onClick={onLogin}>
            {t("login")}
          </Button>
          <Button type="submit">{t("submit")}</Button>
        </div>
      </form>
    </Sheet>
  );
}
