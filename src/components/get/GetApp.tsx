"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Share } from "lucide-react";
import { AndroidInstallButton, IosInstallSteps } from "@/components/InstallHint";
import { Wordmark } from "@/components/layout/Logo";
import { SimpuloQR } from "@/components/SimpuloQR";
import { buttonStyles } from "@/components/ui/ActionButton";
import { APP_LINKS, NATIVE_APP_URLS } from "@/config/app-links";
import { useBrowser, useInstallPrompt, useIsStandalone } from "@/lib/install";
import { appLink } from "@/lib/links";

/** The device's part of /get. Nothing device-specific before hydration ("unknown"), so server and first client render agree. */
export function GetApp() {
  const t = useTranslations("install");
  const browser = useBrowser();
  const standalone = useIsStandalone();
  const prompt = useInstallPrompt();
  const router = useRouter();
  // A native app set (NATIVE_APP_URLS): its store; already installed: back into the app. Both only after the mount (the device is known).
  const store = browser.startsWith("ios") ? NATIVE_APP_URLS.ios : browser.startsWith("android") ? NATIVE_APP_URLS.android : "";
  useEffect(() => {
    if (store.startsWith("https://")) window.location.replace(store);
    else if (standalone) router.replace("/");
  }, [store, standalone, router]);

  let body: React.ReactNode = null;
  if (standalone) {
    body = (
      <Link href="/" className={buttonStyles("primary", "md")}>
        {t("getOpenExplore")}
      </Link>
    );
  } else if (browser === "android-chrome" && prompt) {
    body = <AndroidInstallButton label={t("getInstall")} />;
  } else if (browser === "android-chrome") {
    body = <p className="text-body text-muted">{t("getChromeMenu")}</p>;
  } else if (browser === "android-other") {
    body = <p className="text-body text-muted">{t("getOpenChrome")}</p>;
  } else if (browser === "ios-safari") {
    body = (
      <div className="flex flex-col items-center gap-6">
        <IosInstallVideo />
        <IosInstallSteps className="mx-auto w-fit text-left" />
      </div>
    );
  } else if (browser === "ios-other") {
    body = <p className="text-body text-muted">{t("getOpenSafari")}</p>;
  } else if (browser === "desktop") {
    body = (
      <div className="flex flex-col items-center gap-4">
        <SimpuloQR url={appLink()} refParam="get" size={200} />
        <p className="text-body text-muted">{t("getScan")}</p>
      </div>
    );
  }

  return (
    <div className="page-container flex min-h-[calc(100svh-160px)] flex-col items-center pb-24 pt-6 md:justify-center md:pb-16 md:pt-10">
      <div className="flex w-full max-w-[480px] flex-col items-center text-center">
        <Wordmark size="lg" />
        <h1 className="mt-6 text-h1 text-ink">{standalone ? t("getInstalled") : t("getTitle")}</h1>
        {!standalone && <p className="mt-3 text-body-lg text-muted">{t("getLead")}</p>}
        <div className="mt-10 flex min-h-11 w-full justify-center">{body}</div>
      </div>
    </div>
  );
}

/**
 * The short loop showing the three taps (muted, inline, looping – APP_LINKS.iosInstallVideo). Until it's recorded a quiet phone-shaped
 * frame with Safari's Share symbol in place of the video.
 */
function IosInstallVideo() {
  // Only our own file (public/) plays by itself – anything from elsewhere would go through VideoEmbed (CLAUDE.md "Speicherung und Tracker").
  const src = APP_LINKS.iosInstallVideo.startsWith("/") ? APP_LINKS.iosInstallVideo : "";
  const frame = "aspect-[9/16] w-[104px] overflow-hidden rounded-[20px] bg-surface-2";
  if (src) return <video src={src} className={frame} autoPlay loop muted playsInline aria-hidden />;
  return (
    <div aria-hidden data-video-placeholder className={`${frame} flex items-end justify-center pb-3`}>
      <span className="flex size-10 items-center justify-center rounded-full bg-ink/6 text-ink motion-safe:animate-pulse">
        <Share className="size-5" />
      </span>
    </div>
  );
}
