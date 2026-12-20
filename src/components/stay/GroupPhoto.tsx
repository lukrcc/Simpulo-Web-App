"use client";

// The memory group photo (CLAUDE.md "Andenken-Gruppenfoto"): on the last evening a Simpulo card in the House chat – "Group photo time".
// Anyone of the crew takes it in the app (the camera input works in the PWA too) or uploads one; the people in it are tagged; each tagged
// person confirms. Then it's a "Memory" in the House and on every member's profile – photo, place, dates, crew – private by default (only the
// crew sees it); sharing is a choice (the memory card), and only once everyone tagged has confirmed.
import { Camera, Check, ImagePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useFormat } from "@/i18n/format";
import { cleanPhoto } from "@/lib/memoryMedia";
import { getCrew, isCrewMember, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Take or upload the photo, tag who's in it – or, with a photo, confirm yourself (tagged) / remove it (who took it). */
export function GroupPhotoForm({ stay, compact = false }: { stay: Stay; compact?: boolean }) {
  const t = useTranslations("groupPhoto");
  const store = useStore();
  const me = store.currentUserId;
  const crew = getCrew(store, stay);
  const camera = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [tagged, setTagged] = useState<string[]>(() => crew.map((u) => u.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!me || !isCrewMember(store, stay, me)) return null;
  const photo = stay.groupPhoto;

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(false);
    try {
      setDraft(await toDataUrl(await cleanPhoto(file)));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (photo && !draft) {
    const mine = photo.tagged.includes(me);
    const answered = photo.confirmed.includes(me) || photo.declined.includes(me);
    return (
      <div data-group-photo-answer className="flex flex-col gap-2">
        {mine && !answered && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body text-ink">{t("areYouIn")}</span>
            <Button size="sm" onClick={() => store.answerGroupPhoto(stay.id, true)}>
              <Check aria-hidden />
              {t("confirm")}
            </Button>
            <Button size="sm" variant="tertiary" onClick={() => store.answerGroupPhoto(stay.id, false)}>
              {t("notMe")}
            </Button>
          </div>
        )}
        {photo.by === me && (
          <Button size="sm" variant="tertiary" className="self-start" onClick={() => store.setGroupPhoto(stay.id, null, [])}>
            {t("remove")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div data-group-photo-form className={cn("flex flex-col gap-3", compact && "text-left")}>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      {draft ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL of the photo just taken */}
          <img src={draft} alt="" className="aspect-[4/3] w-full rounded-(--card-radius) object-cover" />
          <p className="text-small text-muted">{t("whoIsIn")}</p>
          <ul className="flex flex-wrap gap-2">
            {crew.map((u) => {
              const on = tagged.includes(u.id);
              return (
                <li key={u.id}>
                  <button type="button" aria-pressed={on} onClick={() => setTagged((list) => (on ? list.filter((x) => x !== u.id) : [...list, u.id]))} className="panel-cap gap-2" data-on={on || undefined}>
                    <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={24} className="size-6" />
                    {firstName(u)}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={tagged.length === 0} onClick={() => (store.setGroupPhoto(stay.id, draft, tagged), setDraft(null))}>
              {t("save")}
            </Button>
            <Button size="sm" variant="tertiary" onClick={() => setDraft(null)}>
              <X aria-hidden />
              {t("retake")}
            </Button>
          </div>
          <p className="text-small text-muted">{t("privateNote")}</p>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => camera.current?.click()}>
            <Camera aria-hidden />
            {t("take")}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => upload.current?.click()}>
            <ImagePlus aria-hidden />
            {t("upload")}
          </Button>
        </div>
      )}
      {error && <p className="text-small text-(--danger)">{t("failed")}</p>}
    </div>
  );
}

/** The memory itself: photo, place, dates, the crew who confirmed – only for the crew (private by default). */
export function MemoryCard({ stay, className }: { stay: Stay; className?: string }) {
  const t = useTranslations("groupPhoto");
  const f = useFormat();
  const store = useStore();
  const photo = stay.groupPhoto;
  if (!photo || !isCrewMember(store, stay, store.currentUserId)) return null;
  const people = getCrew(store, stay).filter((u) => photo.confirmed.includes(u.id));
  const waiting = photo.tagged.filter((id) => !photo.confirmed.includes(id) && !photo.declined.includes(id)).length;
  return (
    <figure data-memory={stay.id} className={cn("overflow-hidden rounded-(--card-radius) bg-(--group-bg)", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the crew's own photo (a data URL in the mock) */}
      <img src={photo.src} alt={t("alt", { place: stay.location?.city || stay.city })} className="aspect-[4/3] w-full object-cover" />
      <figcaption className="flex flex-col gap-1 p-4">
        <span className="text-nav font-semibold text-muted">{t("memory")}</span>
        <span className="text-body font-semibold text-ink">{[stay.location?.city || stay.city, f.stayDates(stay)].join(" · ")}</span>
        <span className="flex items-center gap-2">
          <span className="flex -space-x-2">
            {people.slice(0, 6).map((u) => (
              <PersonPhoto key={u.id} src={u.photos[0]} alt={firstName(u)} name={u.name} size={28} className="size-7 ring-2 ring-(--group-bg)" />
            ))}
          </span>
          <span className="text-small text-muted">{people.map(firstName).join(" · ")}</span>
        </span>
        <span className="text-small text-muted">{waiting > 0 ? t("waiting", { count: waiting }) : t("private")}</span>
      </figcaption>
    </figure>
  );
}
