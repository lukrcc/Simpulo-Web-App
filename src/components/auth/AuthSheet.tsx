"use client";

import { notifyByEmail } from "@/lib/notify";
import { ArrowLeft, MailCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FcGoogle } from "react-icons/fc";
import { SiApple } from "react-icons/si";
import { CompleteProfileForm } from "@/components/onboarding/CompleteProfileForm";
import { Button } from "@/components/ui/ActionButton";
import { Avatar } from "@/components/ui/Avatar";
import { ListRow } from "@/components/ui/ListRow";
import { Sheet } from "@/components/ui/Sheet";
import { TermsAgreement, useTermsTitle } from "@/components/consent/Agreements";
import { consentState, useConsentVersions } from "@/lib/consent";
import { isProfileComplete, useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import type { AuthReason } from "@/config/auth-copy";

type Provider = "Apple" | "Google";

/** Mock magic link: how long the "Check your inbox" state shows before the mock user is logged in. */
const MOCK_LINK_DELAY_MS = 1500;

interface AuthSheetProps {
  open: boolean;
  /** What made it open – picks the heading and line (config/auth-copy.ts) */
  reason: AuthReason;
  /** The host's first name, for "join" and "message" */
  hostName?: string;
  onClose: () => void;
  /** `registered`: a new account that just filled in its profile – AuthProvider then starts the onboarding (when nothing else waits) */
  onSuccess: (userId: string, info?: { registered?: boolean }) => void;
}

/**
 * Log in / sign up – bottom sheet on mobile, centred glass modal on desktop (see Sheet). The head: the app icon (40px), the heading in the
 * display face with the logo's orange dot, a muted line – both by `reason`. Then Apple, Google, "or", email + Continue, the legal line.
 */
export function AuthSheet({ open, reason, hostName, onClose, onSuccess }: AuthSheetProps) {
  const tOnboarding = useTranslations("onboarding");
  /** Logged in, but the profile still needs filling in – the sheet then titles that step instead. */
  const [completing, setCompleting] = useState(false);
  // Every open starts at the provider buttons again.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setCompleting(false);
  }

  const tReason = useTranslations("auth.reasons");
  const host = hostName || tReason("theHost");
  const copy = { title: tReason(`${reason}.title`, { hostName: host }), subline: tReason(`${reason}.subline`, { hostName: host }) };
  // One sheet for both steps – switching between two trees remounted AuthOptions and lost the "Complete your profile" step.
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={completing ? tOnboarding("title") : copy.title}
      subtitle={completing ? undefined : copy.subline}
      large
      focusOverlay
      plainBackdrop
    >
      {/* Remounted on every open, so it always starts at the provider buttons. */}
      {open && <AuthOptions onSuccess={onSuccess} onCompleting={() => setCompleting(true)} minimal={reason === "listPlace"} />}
    </Sheet>
  );
}

interface AuthOptionsProps {
  /** Runs after login – for incomplete profiles only once "Complete your profile" was saved (then with `registered`). */
  onSuccess: (userId: string, info?: { registered?: boolean }) => void;
  /**
   * The login went through and the "Complete your profile" step is showing. When set, the parent titles that
   * step (e.g. the sheet header); otherwise the step brings its own heading.
   */
  onCompleting?: () => void;
  /** Owners through /list-your-place (CLAUDE.md "Einstieg für Besitzer"): only photo + name (and the legal 18+ tick) – the rest later. */
  minimal?: boolean;
}

/**
 * Apple / Google / email – three identical buttons with the icon in a fixed 24px slot, so the labels share one
 * axis. Used by the AuthSheet and inline in multi-step sheets. First login with an incomplete profile (no face
 * photo, name, age or country): the "Complete your profile" form replaces the options in place, and `onSuccess`
 * only runs after it was saved – so pending actions (send a request, publish a House) continue afterwards.
 */
export function AuthOptions({ onSuccess, onCompleting, minimal = false }: AuthOptionsProps) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const { users, login } = useStore();
  const [provider, setProvider] = useState<Provider | null>(null);
  /** Logged in as this user, who still has to complete their profile. */
  const [completingId, setCompletingId] = useState<string | null>(null);
  /** Logged in as this user, who still has to agree to the Terms (first time or a new version) – before handing back. */
  const [termsId, setTermsId] = useState<string | null>(null);
  const versions = useConsentVersions();

  // Decide by the id just logged in – `currentUserId` from useStore() may still be the old value this render.
  function loggedIn(userId: string) {
    const user = users.find((u) => u.id === userId);
    if (user && (minimal ? !(user.photos[0] && user.name.trim()) || consentState(user, "age", versions) !== "ok" : !isProfileComplete(user))) {
      setCompletingId(userId);
      onCompleting?.();
    } else if (user && consentState(user, "terms", versions) !== "ok") {
      setTermsId(userId);
    } else {
      onSuccess(userId);
    }
  }

  const termsUser = termsId ? users.find((u) => u.id === termsId) : undefined;
  if (termsUser) return <TermsStep user={termsUser} onDone={() => onSuccess(termsUser.id)} />;

  const completingUser = completingId ? users.find((u) => u.id === completingId) : undefined;
  if (completingUser) {
    return <CompleteProfileForm user={completingUser} onDone={(id) => onSuccess(id, { registered: true })} heading={!onCompleting} minimal={minimal} />;
  }

  // No real auth yet: either provider opens a picker of mock users.
  if (provider) {
    return (
      <div>
        <Button variant="tertiary" onClick={() => setProvider(null)} className="mb-3">
          <ArrowLeft />
          {tc("back")}
        </Button>
        <p className="mb-2 text-eyebrow uppercase text-ink/55">
          {t("mockProviderLogin", { provider })}
        </p>
        <ul className="scroll-pane max-h-[50vh] rounded-xl shadow-(--shadow-sm) ">
          {users.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => {
                  login(user.id);
                  loggedIn(user.id);
                }}
                className="block w-full px-4 text-left hover:bg-bg"
              >
                <ListRow lead={<Avatar user={user} size="md" />} title={user.name} aside={<span className="shrink-0 text-small text-muted">{user.country}</span>} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-3">
        <AuthButton icon={<SiApple />} label={t("continueWithApple")} onClick={() => setProvider("Apple")} />
        <AuthButton icon={<FcGoogle />} label={t("continueWithGoogle")} onClick={() => setProvider("Google")} />
      </div>
      {/* "or" between two hairlines, 20px of air around it. */}
      <div className="my-5 flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-ink/10" />
        <span className="text-eyebrow font-medium text-muted">{t("or")}</span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <EmailForm onSuccess={loggedIn} />
      <p className="mt-6 text-center text-small text-muted">
        {t.rich("legal", {
          terms: (chunks) => (
            <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}

/** The Terms inside the sign-in sheet: its own heading, then the step (components/consent/Agreements.tsx). */
function TermsStep({ user, onDone }: { user: User; onDone: () => void }) {
  const versions = useConsentVersions();
  const title = useTermsTitle(consentState(user, "terms", versions) === "outdated" ? "outdated" : "none");
  return (
    <div>
      <h2 className="mb-3 text-h3 text-ink">{title}</h2>
      <TermsAgreement user={user} onDone={onDone} />
    </div>
  );
}

/**
 * One provider button: secondary, full width, the brand icon in a fixed 24px slot (size-5) so the labels share one
 * axis. All three look alike – the sheet's only primary is "Send link".
 */
function AuthButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <Button variant="secondary" size="md" onClick={onClick} className="w-full">
      <span className="flex w-6 shrink-0 justify-center [&_svg]:size-5!" aria-hidden>
        {icon}
      </span>
      <span className="flex-1 text-center">{label}</span>
      {/* Balances the icon slot, so the label is centred on the button. */}
      <span className="w-6 shrink-0" aria-hidden />
    </Button>
  );
}

/** Magic-link form that replaces the email button in place. */
export function EmailForm({ onSuccess }: { onSuccess: (userId: string) => void }) {
  const t = useTranslations("auth");
  const { users, login } = useStore();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  // Mock mode: "Send link" logs in this dev user instead of sending an email.
  const [mockUserId, setMockUserId] = useState(users[0]?.id ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function sendLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    const address = email.trim();
    setSentTo(address);
    // The sign-in link by email (catalogue "signIn" – mock: the Dev menu's log); a real backend sends it with a signed token. The mock then
    // "clicks" it after a moment.
    notifyByEmail(address, "signIn", { url: "/" });
    timer.current = setTimeout(() => {
      login(mockUserId);
      onSuccess(mockUserId);
    }, MOCK_LINK_DELAY_MS);
  }

  if (sentTo) {
    return (
      <p role="status" className="flex min-h-11 items-center gap-3 rounded-xl bg-bg px-4 py-3 text-body text-ink">
        <MailCheck className="size-5 shrink-0 text-ink" />
        <span>
          {t.rich("checkInbox", { email: sentTo, strong: (chunks) => <span className="font-medium">{chunks}</span> })}
        </span>
      </p>
    );
  }

  return (
    <form onSubmit={sendLink} noValidate className="space-y-3">
      <input
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t("emailPlaceholder")}
        aria-label={t("emailLabel")}
        className="h-11 w-full rounded-full bg-ink/5 px-5 text-body text-ink outline-none transition-shadow placeholder:text-muted focus:ring-2 focus:ring-(--focus-ring)"
      />
      <Button type="submit" variant="primary" size="md" disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} className="w-full min-w-0">
        {t("continue")}
      </Button>
      <label className="flex items-center justify-center gap-1.5 text-small text-muted">
        {t("mockLoginAs")}
        <select
          value={mockUserId}
          onChange={(e) => setMockUserId(e.target.value)}
          className="cursor-pointer bg-transparent font-medium text-ink outline-none"
        >
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
