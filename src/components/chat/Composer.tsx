"use client";

import { useFormatLocale } from "@/i18n/formatLocale";
import { DIRECT_MESSAGE_POLICY } from "@/config/policies";
import { Receipt, ArrowUp, ShieldCheck, ClipboardList, CreditCard, FileText, Home, HousePlus, Paperclip, Plus, Reply, Smile, Vote, X, type LucideIcon, Sparkles, Shuffle, BedDouble } from "lucide-react";
import { ChatCardSheet, type ChatCardKind } from "./ChatCardSheet";

const CARD_ICONS: Record<ChatCardKind, LucideIcon> = { place: Home, poll: Vote, payment: CreditCard, cost: Receipt, checkin: ClipboardList, deposit: ShieldCheck, plan: HousePlus, notice: Sparkles, joinRequest: Home, task: ClipboardList, lottery: Shuffle, roomPrices: BedDouble };
import { useTranslations } from "next-intl";
import { contactsUnlocked, hasContacts } from "@/lib/contactFilter";
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { LinkPreview } from "@/components/ui/PlacePreview";
import { IconButton } from "@/components/ui/IconButton";
import { useStore } from "@/lib/store";
import type { Attachment } from "@/lib/types";
import { cn, findUrls } from "@/lib/utils";
import { formatSize, PICKER_EMOJIS } from "./chatUtils";
import { MEDIA } from "@/config/breakpoints";

/** Up to five lines (16px type, 22px lines) and the field's inner padding – four on phones (< 744px), the keyboard takes the rest. */
const MAX_HEIGHT = 5 * 22 + 16;
/** The capsule (CLAUDE.md "Messages – Eingabe-Kapsel wächst"): up to 6 lines, then the text scrolls inside. */
const MAX_HEIGHT_CAPSULE = 6 * 22 + 12;
const MAX_HEIGHT_PHONE = 4 * 22 + 16;

interface PendingFile {
  file: File;
  /** Object URL – the preview now, the attachment's url once sent */
  url: string;
}

export interface ReplyDraft {
  id: string;
  name: string;
  text: string;
}

interface ComposerProps {
  threadId: string;
  placeholder: string;
  replyTo: ReplyDraft | null;
  onCancelReply: () => void;
  /** Instead of the store's sendMessage (Simpulo Support: a follow-up to the ticket); text only */
  onSend?: (text: string) => void;
  /** From 744px (CLAUDE.md "Messages – Eingabe-Kapsel wie Tab-Bar"): one capsule – "+" and send as 36px circles inside it */
  capsule?: boolean;
}

/**
 * Paperclip (photos, PDFs), emoji, auto-growing textarea, send. Enter sends, Shift+Enter adds a line.
 * A link in the text previews above the textarea before sending; "×" removes the preview (the link goes as text).
 */
export function Composer({ threadId, placeholder, replyTo, onCancelReply, onSend, capsule = false }: ComposerProps) {
  const t = useTranslations("messages.thread");
  const locale = useFormatLocale();
  const store = useStore();
  const { sendMessage } = store;
  // "+" (CLAUDE.md "Chat-Karten"): Photo · Place · Poll · Split a cost (anyone in the House); the host also Check-in info. Direct chats: Photo ·
  // Poll. The rent comes from Simpulo by itself (no "Payment request" any more – CLAUDE.md "Payment-Karte als Status-Karte").
  const thread = store.threads.find((x) => x.id === threadId);
  const stay = thread && store.stays.find((s) => s.id === thread.houseId);
  const isHost = Boolean(stay && stay.hostId === store.currentUserId);
  // Direct chats (CLAUDE.md "Direktnachrichten"): text, links (with their preview), Simpulo cards – "Plan a House together", a poll; no photos
  // or videos ("Photos are shared in House chats"). House chats: photos, scaled down to DIRECT_MESSAGE_POLICY.photoMaxEdge.
  const direct = thread?.type === "direct";
  const cardKinds: ChatCardKind[] = thread?.type === "house" ? ["place", "poll", "cost", ...(isHost ? (["checkin"] as const) : [])] : direct ? ["plan", "poll"] : [];
  const [cardForm, setCardForm] = useState<ChatCardKind | null>(null);
  const [text, setText] = useState("");
  // Contact details while still locked (CLAUDE.md "Kontaktdaten in Messages erst nach Zahlung"): a small inline hint, no popup.
  const contactHint = hasContacts(text) && !contactsUnlocked(store, thread, store.currentUserId);
  const [files, setFiles] = useState<PendingFile[]>([]);
  // The link whose preview the sender removed ("×") – it goes as text only.
  const [removedUrl, setRemovedUrl] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, capsule ? MAX_HEIGHT_CAPSULE : window.matchMedia(MEDIA.phone).matches ? MAX_HEIGHT_PHONE : MAX_HEIGHT)}px`;
  }, [text, capsule]);

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  // "Plan a House together" from a profile (CLAUDE.md "Direktnachrichten"): the card's form opens once.
  useEffect(() => {
    const key = `simpulo:plan:${threadId}`;
    let ask = false;
    try {
      ask = sessionStorage.getItem(key) === "1";
      if (ask) sessionStorage.removeItem(key);
    } catch {
      // nothing asked
    }
    if (ask) queueMicrotask(() => setCardForm("plan"));
  }, [threadId]);

  // A draft left for this chat (the Crew page's "Say hi": "Hi, I'm Lukas – "): taken once, the field focused at its end.
  useEffect(() => {
    const key = `simpulo:draft:${threadId}`;
    let draft: string | null = null;
    try {
      draft = sessionStorage.getItem(key);
      if (draft) sessionStorage.removeItem(key);
    } catch {
      // no draft
    }
    if (!draft) return;
    const value = draft;
    queueMicrotask(() => {
      setText(value);
      const el = textareaRef.current;
      if (el) {
        el.focus();
        requestAnimationFrame(() => el.setSelectionRange(value.length, value.length));
      }
    });
  }, [threadId]);

  const canSend = text.trim() !== "" || files.length > 0;
  // The preview of the first link in the text, typed or pasted (CLAUDE.md "Link-Vorschauen in beide Richtungen") – unless removed.
  const firstUrl = findUrls(text)[0] ?? null;
  const preview = firstUrl && firstUrl !== removedUrl ? firstUrl : null;

  function send() {
    if (!canSend) return;
    const attachments: Attachment[] = files.map(({ file, url }) => ({
      kind: file.type.startsWith("image/") ? "image" : "file",
      url,
      name: file.name,
      size: file.size,
    }));
    if (onSend) {
      if (text.trim()) onSend(text.trim());
    } else sendMessage(threadId, text, { ...(attachments.length > 0 && { attachments }), ...(replyTo && { replyToId: replyTo.id }), ...(firstUrl && firstUrl === removedUrl && { noPreview: true }) });
    setText("");
    setFiles([]);
    setRemovedUrl(null);
    if (replyTo) onCancelReply();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Not while an IME is composing (e.g. Japanese input confirms with Enter).
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
    if (e.key === "Escape" && replyTo) onCancelReply();
  }

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(e.target.files ?? []);
    // Same file again → change fires again.
    e.target.value = "";
    // Photos are scaled down (longest edge DIRECT_MESSAGE_POLICY.photoMaxEdge) before they go – other files as they are.
    const picked = await Promise.all(chosen.map(async (file) => {
      const small = file.type.startsWith("image/") ? await scaleImage(file, DIRECT_MESSAGE_POLICY.photoMaxEdge) : file;
      return { file: small, url: URL.createObjectURL(small) };
    }));
    setFiles((current) => [...current, ...picked]);
  }

  function removeFile(url: string) {
    URL.revokeObjectURL(url);
    setFiles((current) => current.filter((f) => f.url !== url));
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + emoji + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  return (
    <div>
      {contactHint && (
        <p data-contact-hint role="status" className="mb-2 px-3 text-small text-muted">
          {t("contactsHint")}
        </p>
      )}
      {replyTo && (
        <div className="mb-2 flex items-center gap-2 rounded-2xl bg-ink/5 py-1.5 pl-3 pr-1.5">
          <Reply className="size-4 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0 flex-1 border-l-2 border-ink/20 pl-2 text-small">
            <p className="font-semibold text-ink">{t("replyingTo", { name: replyTo.name })}</p>
            <p className="truncate text-muted">{replyTo.text}</p>
          </div>
          <IconButton size="xs" onClick={onCancelReply} aria-label={t("cancelReply")}>
            <X className="size-4" />
          </IconButton>
        </div>
      )}

      {preview && (
        <div className="relative mb-2 w-[min(360px,60%)] max-md:w-[80%]">
          <LinkPreview url={preview} />
          <button
            type="button"
            onClick={() => setRemovedUrl(preview)}
            aria-label={t("removePreview")}
            className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-surface shadow-(--shadow-sm) text-ink hover:bg-bg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {files.length > 0 && (
        <ul className="mb-2 flex gap-2 overflow-x-auto pb-1 pt-2">
          {files.map(({ file, url }) => (
            <li key={url} className="relative shrink-0">
              {file.type.startsWith("image/") ? (
                // Local blob: URL – nothing for next/image to optimize.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={file.name} className="size-16 rounded-xl object-cover" />
              ) : (
                <div className="flex h-16 w-48 items-center gap-2 rounded-xl bg-surface shadow-(--shadow-sm) px-3">
                  <FileText className="size-5 shrink-0 text-muted" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-small font-medium">{file.name}</p>
                    <p className="text-small text-muted">{formatSize(file.size, locale)}</p>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeFile(url)}
                aria-label={t("removeAttachment", { name: file.name })}
                className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-surface shadow-(--shadow-sm) text-ink hover:bg-bg"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {capsule ? (
        // ONE capsule (CLAUDE.md "Messages – Eingabe-Kapsel wie Tab-Bar"): "+" left and send right as 36px circles inside it, the field between;
        // it grows upwards up to 5 lines (the tab bar under it stays as it is).
        <div className="flex min-h-11 items-end gap-1.5 p-1">
          <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={onFiles} />
          <PlusMenu small onFiles={direct ? undefined : () => fileRef.current?.click()} onEmoji={insertEmoji} cards={cardKinds} onCard={setCardForm} />
          {cardForm && <ChatCardSheet kind={cardForm} threadId={threadId} open onClose={() => setCardForm(null)} />}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex min-w-0 flex-1 items-end"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder}
              aria-label={t("messageLabel")}
              className="min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 text-input text-ink outline-none placeholder:text-ink/50"
            />
          </form>
          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            aria-label={t("send")}
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full transition-[background-color,scale] duration-150 active:scale-95 disabled:pointer-events-none",
              canSend ? "bg-ink text-inverse" : "bg-ink/8 text-ink/35",
            )}
          >
            <ArrowUp className="size-[18px]" strokeWidth={2.25} />
          </button>
        </div>
      ) : (
        <>
      {/* CLAUDE.md "Messages: Chat-Leiste oben": a round "+" left outside the field (a small menu: photo or file · emoji), the field a white
          capsule (no edge, a fine graphite ring on focus), send a round button right outside it – both circles as high as the field. */}
      <div className="flex items-end gap-(--card-gap)">
        <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={onFiles} />
        <PlusMenu onFiles={direct ? undefined : () => fileRef.current?.click()} onEmoji={insertEmoji} cards={cardKinds} onCard={setCardForm} />
        {cardForm && <ChatCardSheet kind={cardForm} threadId={threadId} open onClose={() => setCardForm(null)} />}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="composer-field flex min-h-12 bg-(--composer-fill) min-w-0 flex-1 items-end rounded-[24px] py-1 pl-4 pr-3 transition-shadow focus-within:shadow-[0_0_0_1.5px_var(--text)]"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-label={t("messageLabel")}
            className="min-h-10 min-w-0 flex-1 resize-none bg-transparent px-1 py-2 text-input text-ink outline-none placeholder:text-ink/45"
          />
        </form>
        {/* Send – a circle right outside the field, as high as it (CLAUDE.md "Messages: Chat-Leiste oben"): grey and disabled while empty,
            in the chat's colour with a white arrow once there is something to send. Enter sends, Shift+Enter a new line. */}
        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          aria-label={t("send")}
          className="composer-btn flex size-12 shrink-0 items-center justify-center rounded-full transition-transform duration-200 hover:opacity-90 active:scale-95 disabled:pointer-events-none"
        >
          <ArrowUp className="size-5" strokeWidth={2.25} />
        </button>
      </div>
        </>
      )}
    </div>
  );
}

/** The round "+" left of the field: a small menu above it – Photo or file (the file picker) · Emoji (the emoji grid in the same menu). */
function PlusMenu({ onFiles, onEmoji, cards = [], onCard, small = false }: { /** Inside the capsule: a light 36px circle with a fine dark edge and a black plus */ small?: boolean; /** Unset: no photos here (a direct chat) – the hint instead */ onFiles?: () => void; onEmoji: (emoji: string) => void; /** The action cards this chat offers */ cards?: ChatCardKind[]; onCard?: (kind: ChatCardKind) => void }) {
  const tCards = useTranslations("messages.thread.cards");
  const t = useTranslations("messages.thread");
  const [open, setOpen] = useState<null | "menu" | "emoji">(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const row = "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-body text-ink hover:bg-ink/5";
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => (o ? null : "menu"))}
        aria-label={t("addMore")}
        aria-expanded={open !== null}
        className={cn(
          small ? "flex size-9 items-center justify-center rounded-full border border-ink/20 bg-(--surface) text-ink transition-transform active:scale-95" : "composer-btn flex size-12 items-center justify-center rounded-full transition-transform hover:opacity-80 active:scale-95",
          open && "opacity-80",
        )}
      >
        <Plus className={cn("size-5 transition-transform duration-150", open && "rotate-45")} aria-hidden />
      </button>
      {open === "menu" && (
        <div role="menu" aria-label={t("addMore")} className="glass-panel absolute bottom-full left-0 z-40 mb-2 w-56 rounded-[20px]! p-1.5">
          {onFiles ? (
            <button type="button" role="menuitem" onClick={() => (setOpen(null), onFiles())} className={row}>
              <Paperclip className="size-[18px] text-muted" aria-hidden />
              {t("attach")}
            </button>
          ) : (
            <p data-no-photos className="px-3 pb-1 pt-2 text-small text-muted">
              {t("noPhotosDirect")}
            </p>
          )}
          {cards.map((kind) => {
            const Icon = CARD_ICONS[kind];
            return (
              <button key={kind} type="button" role="menuitem" onClick={() => (setOpen(null), onCard?.(kind))} className={row}>
                <Icon className="size-[18px] text-muted" aria-hidden />
                {tCards(`menu.${kind}`)}
              </button>
            );
          })}
          <button type="button" role="menuitem" onClick={() => setOpen("emoji")} className={row}>
            <Smile className="size-[18px] text-muted" aria-hidden />
            {t("emoji")}
          </button>
        </div>
      )}
      {open === "emoji" && (
        <div role="dialog" aria-label={t("emoji")} className="glass-panel absolute bottom-full left-0 z-40 mb-2 grid w-[288px] grid-cols-8 gap-0.5 rounded-[20px]! p-2">
          {PICKER_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              // Keep the textarea's focus and selection, so the emoji lands at the cursor.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onEmoji(emoji)}
              className="flex size-8 items-center justify-center rounded-lg text-h3 hover:bg-bg"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A photo scaled down to `maxEdge` on its longest side (a JPEG); smaller ones and anything that can't be read stay as they are. */
async function scaleImage(file: File, maxEdge: number): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    if (scale >= 1) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
