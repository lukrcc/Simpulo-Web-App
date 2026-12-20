"use client";

// The ONE share button (CLAUDE.md "Teilen aus der App – ein Share-Knopf"): on a phone (web and PWA) it opens the system share menu with the
// picture, the link and a text (Web Share API with a file; where files can't be shared: link + text only). On a desktop it opens a small
// sheet: the picture, "Copy link" and "Download image" (the story 1080×1920 and the link preview 1200×630). Every link carries
// ?ref={you}&src={channel}&card={kind} – Admin › Marketing › Teilen counts by it. Use `useShare(spec)`; render its `sheet` once.
import { Download, Link2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { shareUrl, type ShareChannel } from "@/lib/growth";
import { useStore } from "@/lib/store";
import { renderShareCard } from "./cardImage";
import type { ShareCardSpec } from "./shareCards";
import { downloadBlob } from "./storyImage";

/** A phone or tablet with the system share menu – the share button shares directly there. */
function phoneShare(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/** The link a card's share carries – the friend card always says src=friend (that's what connects both and books the credit). */
export function cardLink(spec: ShareCardSpec, refUserId: string | null | undefined, channel: ShareChannel): string {
  return shareUrl(spec.path, { refUserId: refUserId ?? null, channel: spec.kind === "friend" ? "friend" : channel, card: spec.kind });
}

/** The one share action: `share()` – system menu on a phone, else the desktop sheet. */
export function useShare(spec: ShareCardSpec | null) {
  const t = useTranslations("growth.share");
  const store = useStore();
  const [open, setOpen] = useState(false);
  // The story picture, drawn ahead on phones: the share call must follow the tap without a long wait (the browser's user gesture).
  const story = useRef<{ key: string; blob: Blob } | null>(null);
  const key = spec ? `${spec.kind}:${spec.slug}` : "";
  useEffect(() => {
    if (!spec || !phoneShare() || story.current?.key === key) return;
    let alive = true;
    renderShareCard(spec.content, "story")
      .then((blob) => {
        if (alive) story.current = { key, blob };
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- drawn once per card
  const showToast = useToast();

  async function share() {
    if (!spec) return;
    if (!phoneShare()) return setOpen(true);
    const url = cardLink(spec, store.currentUserId, "native");
    const text = spec.text(url);
    try {
      const blob = story.current?.key === key ? story.current.blob : await renderShareCard(spec.content, "story");
      const file = new File([blob], `simpulo-${spec.slug}.png`, { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: spec.sheetTitle, text, url });
      else await navigator.share({ title: spec.sheetTitle, text, url });
      store.track("link_shared", { channel: "native", card: spec.kind, ...(spec.houseId && { houseId: spec.houseId }) });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      // The picture failed (or the gesture ran out): link + text only.
      try {
        await navigator.share({ title: spec.sheetTitle, text, url });
        store.track("link_shared", { channel: "native", card: spec.kind, ...(spec.houseId && { houseId: spec.houseId }) });
      } catch {
        showToast(t("storyFailed"));
      }
    }
  }
  return { share: () => void share(), sheet: <ShareCardSheet spec={open ? spec : null} open={open} onClose={() => setOpen(false)} /> };
}

/** The desktop sheet: the picture, Copy link, Download image. */
export function ShareCardSheet({ spec, open, onClose }: { spec: ShareCardSpec | null; open: boolean; onClose: () => void }) {
  const t = useTranslations("growth.share");
  const tCards = useTranslations("shareCards");
  const tCommon = useTranslations("common");
  const store = useStore();
  const showToast = useToast();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const key = spec ? `${spec.kind}:${spec.slug}` : "";
  useEffect(() => {
    if (!spec || !open) return;
    let url: string | null = null;
    let alive = true;
    renderShareCard(spec.content, "preview")
      .then((blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
      setPreview(null);
    };
  }, [key, open]); // eslint-disable-line react-hooks/exhaustive-deps -- one picture per card
  if (!spec) return null;
  const done = (channel: ShareChannel) => store.track("link_shared", { channel, card: spec.kind, ...(spec.houseId && { houseId: spec.houseId }) });

  async function copy() {
    try {
      await copyText(cardLink(spec!, store.currentUserId, "copy"));
      showToast(t("linkCopied"));
      done("copy");
    } catch {
      showToast(tCommon("linkCopyFailed"));
    }
  }
  async function download() {
    setBusy(true);
    try {
      const [storyBlob, previewBlob] = await Promise.all([renderShareCard(spec!.content, "story"), renderShareCard(spec!.content, "preview")]);
      downloadBlob(storyBlob, `simpulo-${spec!.slug}-story.png`);
      downloadBlob(previewBlob, `simpulo-${spec!.slug}-preview.png`);
      showToast(t("storyDone"));
      done("story");
    } catch {
      showToast(t("storyFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={spec.sheetTitle} subtitle={tCards("subtitle")}>
      <div data-share-card={spec.kind} className="flex flex-col gap-5">
        <div className="aspect-[1200/630] w-full overflow-hidden rounded-(--card-radius) bg-(--fill)">
          {/* eslint-disable-next-line @next/next/no-img-element -- a blob URL drawn on the spot */}
          {preview && <img src={preview} alt="" className="size-full object-cover" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void copy()}>
            <Link2 aria-hidden />
            {tCards("copyLink")}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void download()}>
            {busy ? <Loader2 aria-hidden className="animate-spin" /> : <Download aria-hidden />}
            {tCards("downloadImage")}
          </Button>
        </div>
        <p className="text-small text-muted">{tCards("downloadHint")}</p>
      </div>
    </Sheet>
  );
}
