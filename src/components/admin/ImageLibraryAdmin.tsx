"use client";

// Admin › Houses › Bildbibliothek (CLAUDE.md "Bildquellen für Houses"): the area photos Open a House suggests – upload with place, lifestyles,
// licence/source and photographer; the list with filters; a counter per place, in the page's colour when a place with Houses has fewer than
// six. Never AI-generated images. Demo images of the mock data are marked and can't be removed.
import { AlertTriangle, ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { LIFESTYLES, type Lifestyle } from "@/config/house-model";
import { LIBRARY_LICENSES, LIBRARY_MIN_PER_PLACE, LIBRARY_PLACES, type LibraryLicense } from "@/config/image-library";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { inPlace, useImageLibrary } from "@/lib/imageLibrary";
import { num } from "@/lib/i18n/adminFormat";
import { inputStyles } from "@/components/ui/Input";
import { Img } from "@/components/ui/Img";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { useTranslations } from "next-intl";

/** An upload as a JPEG data URL, at most 1600px wide (kept in the admin's data until the backend stores files). */
async function toDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function ImageLibraryAdmin() {
  const t = useTranslations("admin.houses.library");
  const tm = useTranslations("house.model");
  const actions = useAdminActions();
  const library = useImageLibrary();
  const { stays, today } = useAdminInputs();
  const fileRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [place, setPlace] = useState<string>(LIBRARY_PLACES[0]);
  const [lifestyles, setLifestyles] = useState<Lifestyle[]>([]);
  const [license, setLicense] = useState<LibraryLicense>("own");
  const [photographer, setPhotographer] = useState("");
  const [filterPlace, setFilterPlace] = useState<string>("");
  const [filterLife, setFilterLife] = useState<Lifestyle | "">("");
  const live = stays.filter((s) => !s.isExample && (s.status === "published" || s.status === "booked") && s.endDate >= today);
  const places = [...new Set([...LIBRARY_PLACES, ...library.map((x) => x.place)])];
  const counts = places.map((p) => ({ place: p, images: library.filter((x) => x.place === p).length, houses: live.filter((s) => inPlace(p, s.city, s.location?.area, s.region)).length }));
  const shown = library.filter((x) => (!filterPlace || x.place === filterPlace) && (!filterLife || x.lifestyles.includes(filterLife)));
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const add = () => {
    if (!src || !place.trim() || !photographer.trim()) return;
    actions.addLibraryImage({ src, place: place.trim(), lifestyles, license, photographer: photographer.trim(), addedAt: today });
    setSrc(null);
    setPhotographer("");
    setLifestyles([]);
  };
  return (
    <div data-image-library className="flex flex-col gap-(--adm-section)">
      <p className="text-body text-muted">{t("noAi")}</p>
      <section className="flex flex-col gap-2">
        <h2 className="text-small font-semibold text-(--adm-label)">{t("perPlace")}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {counts.map((c) => {
            const low = c.houses > 0 && c.images < LIBRARY_MIN_PER_PLACE;
            return (
              <li key={c.place} className={cn("flex items-center gap-1.5 text-body", low ? "font-semibold text-(--adm-page-color)" : "text-ink")}>
                {low && <AlertTriangle aria-hidden className="size-4" />}
                {c.place} <span className="tabular-nums">{num(c.images)}</span>
                <span className={cn("text-small", low ? "" : "text-muted")}>· {t("houses", { count: c.houses })}</span>
                {low && <span className="sr-only">{t("tooFew", { min: LIBRARY_MIN_PER_PLACE })}</span>}
              </li>
            );
          })}
        </ul>
        <p className="text-small text-muted">{t("tooFew", { min: LIBRARY_MIN_PER_PLACE })}</p>
      </section>
      <section className="grid gap-4 rounded-xl bg-(--adm-block) p-5 split:grid-cols-[14rem_minmax(0,1fr)]">
        <button type="button" onClick={() => fileRef.current?.click()} className="adm-press relative flex aspect-4/3 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg bg-ink/6 text-small text-muted hover:bg-ink/10">
          {src ? <Img src={src} alt="" fill sizes="224px" className="object-cover" /> : <ImagePlus aria-hidden className="size-6" />}
          {!src && t("pick")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) setSrc(await toDataUrl(file).catch(() => null));
          }}
        />
        <div className="grid gap-3 md:grid-cols-2">
          <label>
            <span className={label}>{t("place")}</span>
            <input list="library-places" value={place} onChange={(e) => setPlace(e.target.value)} className={inputStyles} />
            <datalist id="library-places">
              {places.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
          <label>
            <span className={label}>{t("photographer")}</span>
            <input value={photographer} onChange={(e) => setPhotographer(e.target.value)} className={inputStyles} />
          </label>
          <div>
            <span className={label}>{t("lifestyles")}</span>
            <div className="flex flex-wrap gap-1.5">
              {LIFESTYLES.map((l) => {
                const on = lifestyles.includes(l);
                return (
                  <button key={l} type="button" aria-pressed={on} data-on={on ? "" : undefined} onClick={() => setLifestyles(on ? lifestyles.filter((x) => x !== l) : [...lifestyles, l])} className="adm-cap adm-press">
                    {tm(`lifestyles.${l}.name`)}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <span className={label}>{t("license")}</span>
            <div className="flex flex-wrap gap-1.5">
              {LIBRARY_LICENSES.map((l) => (
                <button key={l} type="button" aria-pressed={license === l} data-on={license === l ? "" : undefined} onClick={() => setLicense(l)} className="adm-cap adm-press">
                  {t(`licenses.${l}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="md:col-span-2">
            <AdminButton variant="primary" disabled={!src || !place.trim() || !photographer.trim()} onClick={add}>
              {t("add")}
            </AdminButton>
          </div>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-2 text-small font-semibold text-(--adm-label)">{t("list", { count: shown.length })}</span>
          {["", ...places].map((p) => (
            <button key={p || "all"} type="button" aria-pressed={filterPlace === p} data-on={filterPlace === p ? "" : undefined} onClick={() => setFilterPlace(p)} className="adm-cap adm-press">
              {p || t("allPlaces")}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["", ...LIFESTYLES] as const).map((l) => (
            <button key={l || "all"} type="button" aria-pressed={filterLife === l} data-on={filterLife === l ? "" : undefined} onClick={() => setFilterLife(l)} className="adm-cap adm-press">
              {l ? tm(`lifestyles.${l}.name`) : t("allLifestyles")}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-(--adm-grid-gap) md:grid-cols-3 split:grid-cols-5">
          {shown.map((x) => (
            <li key={x.id} className="flex flex-col gap-1.5">
              <span className="relative block aspect-4/3 overflow-hidden rounded-lg bg-ink/6">
                <Img src={x.src} alt="" fill sizes="240px" className="object-cover" />
              </span>
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink">{x.place}</span>
                  <span className="block truncate text-small text-muted">
                    {x.lifestyles.map((l) => tm(`lifestyles.${l}.name`)).join(", ") || "–"} · {x.demo ? t("demo") : `${t(`licenses.${x.license}`)} · ${x.photographer}`}
                  </span>
                </span>
                {!x.demo && (
                  <button type="button" aria-label={t("remove")} onClick={() => actions.removeLibraryImage(x)} className="adm-press inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ink/6 hover:text-ink">
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
