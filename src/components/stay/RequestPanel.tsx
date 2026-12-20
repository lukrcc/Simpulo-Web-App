"use client";

// The request as a centred pop-up (CLAUDE.md "House-Detail", "Gemeinsam beitreten = Gruppen-Anfrage"): the profile pop-up's style – darkened,
// softly blurred page behind (ModalOverlay), "Request to join {House}", ✕ top right, Escape and a click outside close it; phones a bottom sheet.
// "Who's coming?": Me fixed, Network people as chips, a search over everyone on Simpulo (name or @handle), "Invite by link" (Copy · WhatsApp ·
// QR) – never more than the free spots, a conflict line for whoever is already in another House then. Every traveller confirms with their
// own account and pays their own share. `manage`: the sent group – status per person, share the link again, remove someone, withdraw,
// "{name} didn't confirm" with Continue alone.
import { askIntoOnce } from "@/lib/intoPrompt";
import { Check, Link2, Plus, QrCode, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { SimpuloQR } from "@/components/SimpuloQR";
import { buttonStyles } from "@/components/ui/ActionButton";
import { Textarea } from "@/components/ui/Input";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/lib/useNow";
import { copyText } from "@/lib/clipboard";
import { joinHref, makeInviteToken, membersOf, missed } from "@/lib/groupRequest";
import { overlaps } from "@/lib/overlap";
import { findUser, useStore } from "@/lib/store";
import type { JoinRequest, Stay, User } from "@/lib/types";
import { useYourPeople } from "@/lib/useYourPeople";
import { cn, firstName } from "@/lib/utils";

/** What the pop-up sends: the note, the people asked along (ids) and the link invites' tokens; `done` once it went out. */
export type RequestPanelSend = (input: { message: string; friends: string[]; links: string[] }, done: () => void) => void;

const NOTE_MAX = 300;
/** How long the confirmation stays before the pop-up closes. */
const CONFIRM_MS = 2200;
const SEARCH_MAX = 5;
const chip = "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-small transition-colors duration-150";

const absolute = (path: string) => (typeof window === "undefined" ? path : `${window.location.origin}${path}`);

/** The House someone is already in (host or accepted) on these dates – the per-person conflict line. */
function useBusyIn(stay: Stay) {
  const store = useStore();
  return (userId: string): Stay | undefined =>
    store.stays.find(
      (s) =>
        s.id !== stay.id &&
        !s.cancelledAt &&
        overlaps(s, stay) &&
        (s.hostId === userId || store.joinRequests.some((r) => r.stayId === s.id && r.userId === userId && r.status === "accepted")),
    );
}

/** The link's three ways out: Copy (with "Copied ✓"), WhatsApp (wa.me with the text), QR code. */
function LinkShare({ stay, token }: { stay: Stay; token: string }) {
  const t = useTranslations("house.page.requestPanel");
  const showToast = useToast();
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const url = absolute(joinHref(token));
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await copyText(url);
      setCopied(true);
    } catch {
      showToast(t("linkFailed"));
    }
  };
  const ghost = cn(chip, "bg-(--fill) text-ink hover:bg-ink/10");
  return (
    <div data-group-link className="mt-3 rounded-2xl bg-(--fill)/60 p-3">
      <p className="text-small text-muted">{t("linkTitle")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={cn(chip, copied ? "bg-ink font-semibold text-inverse" : "bg-(--surface) text-ink hover:bg-ink/10")}>
          {copied ? <Check aria-hidden className="size-4" /> : <Link2 aria-hidden className="size-4" />}
          {copied ? t("copied") : t("copyLink")}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(t("whatsappText", { title: stay.title, url }))}`} target="_blank" rel="noreferrer" className={ghost}>
          {t("whatsapp")}
        </a>
        <button type="button" aria-pressed={qr} onClick={() => setQr((v) => !v)} className={ghost}>
          <QrCode aria-hidden className="size-4" />
          {t("qr")}
        </button>
      </div>
      {qr && (
        <div className="mt-3 flex justify-center">
          <SimpuloQR url={url} size={168} />
        </div>
      )}
    </div>
  );
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("house.page.requestPanel");
  return (
    <ModalOverlay open onClose={onClose} labelledBy="request-dialog-title" panelClassName="flex max-h-[90svh] w-full flex-col overflow-hidden rounded-t-3xl bg-(--surface) text-ink shadow-(--panel-solid-shadow) md:w-[min(520px,calc(100vw-48px))] md:rounded-3xl">
      <div data-request-panel className="flex items-start gap-3 px-6 pb-2 pt-5">
        <h2 id="request-dialog-title" className="min-w-0 flex-1 text-h3 text-ink">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid size-9 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/10">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-2">{children}</div>
    </ModalOverlay>
  );
}

export function RequestDialog({ stay, left, onSend, onClose }: { stay: Stay; left: number; onSend: RequestPanelSend; onClose: () => void }) {
  const t = useTranslations("house.page.requestPanel");
  const store = useStore();
  const host = findUser(store, stay.hostId);
  const hostName = host ? firstName(host) : "";
  const me = store.currentUserId;
  const busyIn = useBusyIn(stay);
  const people = useYourPeople().filter((p) => p.user.id !== stay.hostId);
  const [friends, setFriends] = useState<string[]>([]);
  const [links, setLinks] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  // A Content house (CLAUDE.md "Content house"): joining needs the OK to be filmed in shared spaces.
  const [filmOk, setFilmOk] = useState(false);
  const needsFilmOk = Boolean(stay.contentHouse) && !filmOk;
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => latestClose.current(), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  const room = Math.max(0, left - 1);
  const used = friends.length + links.length;
  const full = used >= room;
  const toggle = (id: string) => setFriends((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.length + links.length < room ? [...f, id] : f));
  const addLink = () => !full && setLinks((l) => [...l, makeInviteToken()]);
  const spots = 1 + used;

  // Everyone on Simpulo (mock list): name or @handle; not me, not the host, not already a chip.
  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    if (!q) return [];
    const shown = new Set([me, stay.hostId, ...people.map((p) => p.user.id)]);
    return store.users
      .filter((u) => !shown.has(u.id) && !u.suspendedAt)
      .filter((u) => u.name.toLowerCase().includes(q) || (u.socials ?? []).some((s) => s.value.toLowerCase().replace(/^@/, "").includes(q)))
      .slice(0, SEARCH_MAX);
  }, [query, store.users, me, stay.hostId, people]);
  const picked = friends.map((id) => findUser(store, id)).filter((u): u is User => Boolean(u)).filter((u) => !people.some((p) => p.user.id === u.id));

  const personChip = (user: User) => {
    const on = friends.includes(user.id);
    const disabled = !on && full;
    const busy = busyIn(user.id);
    return (
      <span key={user.id} className="inline-flex flex-col">
        <button type="button" aria-pressed={on} disabled={disabled} onClick={() => toggle(user.id)} className={cn(chip, "pl-1", on ? "bg-ink font-semibold text-inverse" : "bg-(--fill) text-ink hover:bg-ink/10", disabled && "opacity-40")}>
          <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={28} className="size-7" />
          {on ? <Check aria-hidden className="size-3.5" /> : <Plus aria-hidden className="size-3.5" />}
          {firstName(user)}
        </button>
        {busy && <span className="mt-1 max-w-[200px] pl-2 text-small text-(--warn-text)">{t("conflict", { house: busy.shortName ?? busy.title })}</span>}
      </span>
    );
  };

  const templates = [t("templates.excited", { host: hostName }), t("templates.question", { host: hostName })];

  return (
    <Shell title={t("titleHouse", { title: stay.title })} onClose={onClose}>
      {sent ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
          <span className="grid size-11 place-items-center rounded-full bg-ink text-inverse">
            <Check aria-hidden className="size-5" strokeWidth={2.5} />
          </span>
          <p className="text-h3 text-ink">{t("sentTitle")}</p>
          <p className="text-small text-muted">{t("sentText", { host: hostName })}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <section>
            <h3 className="mb-2 text-small font-semibold text-ink">{t("who")}</h3>
            <div className="flex flex-wrap items-start gap-2">
              <span className={cn(chip, "bg-ink font-semibold text-inverse")}>
                <Check aria-hidden className="size-3.5" />
                {t("me")}
              </span>
              {people.map(({ user }) => personChip(user))}
              {picked.map(personChip)}
              {links.map((token) => (
                <span key={token} className={cn(chip, "bg-ink font-semibold text-inverse")}>
                  <Link2 aria-hidden className="size-3.5" />
                  {t("linkInvite")}
                  <button type="button" aria-label={t("remove", { name: t("linkInvite") })} onClick={() => setLinks((l) => l.filter((x) => x !== token))} className="-mr-1 grid size-5 place-items-center rounded-full hover:bg-white/20">
                    <X aria-hidden className="size-3" />
                  </button>
                </span>
              ))}
              <button type="button" disabled={full} onClick={addLink} className={cn(chip, "border border-dashed border-ink/25 text-muted hover:text-ink", full && "opacity-40")}>
                <Link2 aria-hidden className="size-4" />
                {t("inviteLink")}
              </button>
            </div>
            {full && <p className="mt-2 text-small text-muted">{t("onlyLeft", { count: left })}</p>}
            {links.length > 0 && <LinkShare stay={stay} token={links[links.length - 1]} />}
            <label className="mt-3 flex h-10 items-center gap-2 rounded-full bg-(--fill) px-4 text-small">
              <Search aria-hidden className="size-4 shrink-0 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted" />
            </label>
            {query.trim() && (
              <ul className="mt-2 flex flex-col">
                {results.length === 0 && <li className="px-2 py-2 text-small text-muted">{t("noMatch")}</li>}
                {results.map((user) => {
                  const on = friends.includes(user.id);
                  const busy = busyIn(user.id);
                  const handle = user.socials?.[0]?.value;
                  return (
                    <li key={user.id}>
                      <button type="button" disabled={!on && full} onClick={() => toggle(user.id)} aria-label={t("add", { name: firstName(user) })} className={cn("flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-ink/5", !on && full && "opacity-40")}>
                        <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={36} className="size-9" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body text-ink">{firstName(user)}</span>
                          <span className="block truncate text-small text-muted">{busy ? t("conflict", { house: busy.shortName ?? busy.title }) : handle && !handle.startsWith("http") ? `@${handle.replace(/^@/, "")}` : user.country}</span>
                        </span>
                        {on ? <Check aria-hidden className="size-4 text-ink" /> : <Plus aria-hidden className="size-4 text-muted" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-small font-semibold text-ink">{t("note", { host: hostName })}</h3>
            <div className="mb-2 flex flex-wrap gap-2">
              {templates.map((line) => (
                <button key={line} type="button" onClick={() => setNote(line.slice(0, NOTE_MAX))} className={cn(chip, "h-8 bg-(--fill) text-ink hover:bg-ink/10")}>
                  {line}
                </button>
              ))}
            </div>
            <Textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))} rows={3} maxLength={NOTE_MAX} placeholder={t("notePlaceholder", { host: hostName })} aria-label={t("note", { host: hostName })} className="min-h-0 resize-none" />
            <p className="mt-1 text-right text-small text-muted tabular-nums">{note.length} / {NOTE_MAX}</p>
          </section>
          <p className="text-small text-muted">{t("moneyGroup", { spots, host: hostName })}</p>
          {stay.contentHouse && (
            <label data-film-consent className="flex cursor-pointer items-start gap-3 text-body text-ink">
              <input type="checkbox" checked={filmOk} onChange={(e) => setFilmOk(e.target.checked)} className="mt-1 size-4 shrink-0 accent-(--text)" />
              <span>
                {t("filmConsent")}
                <span className="block text-small text-muted">{t("filmConsentNote")}</span>
              </span>
            </label>
          )}
          <button type="button" disabled={needsFilmOk} onClick={() => onSend({ message: note, friends, links }, () => {
                setSent(true);
                // The first request to join: "What are you into?" once (CLAUDE.md "Interessen, Skills, Crew-Art") – after the confirmation.
                window.setTimeout(askIntoOnce, 1800);
              })} className={cn(buttonStyles("brand", "md"), "w-full", needsFilmOk && "pointer-events-none opacity-40")} data-preview-action>
            {t("send")} →
          </button>
        </div>
      )}
    </Shell>
  );
}

/** The requester's sent group: status per person, share again, remove, add a spot by link, Continue alone, Withdraw. */
export function ManageRequestDialog({ stay, request, onClose }: { stay: Stay; request: JoinRequest; onClose: () => void }) {
  const t = useTranslations("house.page.requestPanel");
  const store = useStore();
  const showToast = useToast();
  const now = useNow();
  const time = now ?? 0;
  const members = membersOf(request);
  const out = now !== null ? members.filter((m, i) => i > 0 && missed(m, request, time)) : [];
  const [share, setShare] = useState<string | null>(null);
  const pending = request.status === "pending";
  const canAdd = pending && members.length < Math.max(0, stay.spotsTotal - stay.spotsFilled - (stay.spotsReserved ?? 0) - (stay.spotsInvited ?? 0) - (stay.spotsOffered ?? 0));
  const nameOf = (m: (typeof members)[number]) => {
    const user = m.userId ? findUser(store, m.userId) : undefined;
    return user ? firstName(user) : t("linkInvite");
  };
  const withdraw = () => {
    store.withdrawRequest(stay.id);
    showToast(t("withdrawn"));
    onClose();
  };
  return (
    <Shell title={t("manageTitle", { title: stay.title })} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <ul className="flex flex-col gap-1">
          {members.map((m, i) => {
            const user = m.userId ? findUser(store, m.userId) : undefined;
            const status = i > 0 && now !== null && missed(m, request, time) ? (m.status === "declined" ? "declined" : "missed") : m.status;
            return (
              <li key={m.userId ?? m.inviteToken ?? i} className="flex items-center gap-3 rounded-2xl px-2 py-2">
                {user ? (
                  <ProfileTrigger userId={user.id} className="shrink-0 rounded-full">
                    <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={36} className="size-9" />
                  </ProfileTrigger>
                ) : (
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--fill)">
                    <Link2 aria-hidden className="size-4 text-muted" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body text-ink">{i === 0 ? t("you") : nameOf(m)}</span>
                  <span className={cn("block text-small", status === "confirmed" ? "text-ink" : status === "pending" ? "text-muted" : "text-(--warn-text)")}>{t(`status.${status}`)}</span>
                </span>
                {m.inviteToken && m.status === "pending" && (
                  <button type="button" onClick={() => setShare(share === m.inviteToken ? null : m.inviteToken!)} className={cn(chip, "h-8 bg-(--fill) text-ink hover:bg-ink/10")}>
                    {t("shareAgain")}
                  </button>
                )}
                {i > 0 && pending && (
                  <button type="button" onClick={() => store.removeGroupMember(request.id, i)} aria-label={t("remove", { name: nameOf(m) })} className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
                    <X aria-hidden className="size-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {share && <LinkShare stay={stay} token={share} />}
        {canAdd && (
          <button type="button" onClick={() => setShare(store.addGroupLink(request.id))} className={cn(chip, "w-fit border border-dashed border-ink/25 text-muted hover:text-ink")}>
            <Link2 aria-hidden className="size-4" />
            {t("addLink")}
          </button>
        )}
        {out.length > 0 && (
          <div data-group-missed className="rounded-2xl bg-(--fill) p-4">
            <p className="text-body font-semibold text-ink">{out.map((m) => t("didntConfirm", { name: nameOf(m) })).join(" · ")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => store.continueGroupAlone(request.id)} className={cn(buttonStyles("brand", "sm"))}>
                {t("continueAlone")}
              </button>
              <button type="button" onClick={withdraw} className={cn(buttonStyles("secondary", "sm"))}>
                {t("withdraw")}
              </button>
            </div>
          </div>
        )}
        <p className="text-small text-muted">{t("moneyGroup", { spots: members.length - out.length, host: firstName(findUser(store, stay.hostId) ?? { name: "" }) })}</p>
        {out.length === 0 && pending && (
          <button type="button" onClick={withdraw} className={cn(buttonStyles("secondary", "md"), "w-full")}>
            {t("withdraw")}
          </button>
        )}
      </div>
    </Shell>
  );
}
