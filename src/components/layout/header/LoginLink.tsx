"use client";

// "Log in" for visitors without an account (CLAUDE.md "Nicht eingeloggte Besucher"): words without a capsule, a quiet hover – in the header
// right beside "Open a House" (from 1100px), beside the search on phones and tablets. One sign-in panel "Find your people." (Apple, Google,
// e-mail – log in and sign up are one). Signed in: nothing (the tab bar takes over).
import { useTranslations } from "next-intl";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { headerActionStyles } from "@/components/ui/ActionButton";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function LoginLink({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const { currentUserId } = useStore();
  const requireAuth = useRequireAuth();
  if (currentUserId) return null;
  return (
    <button type="button" onClick={() => requireAuth(undefined, { reason: "login" })} className={cn(headerActionStyles, className)}>
      {t("logIn")}
    </button>
  );
}
