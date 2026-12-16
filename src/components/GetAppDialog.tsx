"use client";

// "Get the app" (CLAUDE.md "Get the app – PWA-Installation"): ONE window for installing Simpulo as a web app, opened from anywhere with
// openGetApp() (the avatar menu, Find my people's push switch, the You tab's banner). It reads the device: a computer – the QR code to this
// domain's /get ("Scan with your phone") · iPhone/iPad Safari – three steps (Share → "Add to Home Screen" → open Simpulo from the home screen)
// · Android Chrome – "Install" (beforeinstallprompt), else how through Chrome's menu · another browser – open it in Safari / Chrome. Already
// installed (display-mode standalone): it never opens. On top one line why. Mounted once in AppShell.
import { House, Printer, Share, SquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { AndroidInstallButton } from "@/components/InstallHint";
import { SimpuloQR } from "@/components/SimpuloQR";
import { Sheet } from "@/components/ui/Sheet";
import { isStandalone, useBrowser, useInstallPrompt, useIsStandalone } from "@/lib/install";
import Link from "next/link";

let open = false;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  open = next;
  listeners.forEach((l) => l());
};
/** Opens "Get the app" – not in the installed app (there's nothing to install). */
export const openGetApp = () => {
  if (typeof window !== "undefined" && isStandalone()) return;
  set(true);
};

function useOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => false,
  );
}

export function GetAppSheet() {
  const t = useTranslations("install");
  const isOpen = useOpen();
  const standalone = useIsStandalone();
  const browser = useBrowser();
  const prompt = useInstallPrompt();
  const close = () => set(false);
  const step = (n: number, Icon: typeof Share, text: string) => (
    <li key={n} className="flex items-center gap-3 text-left text-body text-ink">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/6 text-small font-semibold">{n}</span>
      <Icon aria-hidden className="size-4.5 shrink-0 text-muted" />
      <span>{text}</span>
    </li>
  );
  let body: React.ReactNode = null;
  if (browser === "ios-safari") {
    body = <ol className="mx-auto flex w-fit flex-col gap-3">{[step(1, Share, t("iosShare")), step(2, SquarePlus, t("iosAdd")), step(3, House, t("iosOpen"))]}</ol>;
  } else if (browser === "ios-other") {
    body = <p className="text-body text-muted">{t("getOpenSafari")}</p>;
  } else if (browser === "android-chrome") {
    body = prompt ? <AndroidInstallButton label={t("androidInstall")} onDone={close} /> : <p className="text-body text-muted">{t("androidMenu")}</p>;
  } else if (browser === "android-other") {
    body = <p className="text-body text-muted">{t("getOpenChrome")}</p>;
  } else if (browser === "desktop" && isOpen) {
    body = (
      <div className="flex flex-col items-center gap-3">
        {/* The QR code to this domain's install page (installs from it are counted: src=qr). */}
        <SimpuloQR url={`${window.location.origin}/get?src=qr`} size={200} />
        <p className="text-body text-muted">{t("getScan")}</p>
        <Link href="/get/card" onClick={close} className="mt-1 inline-flex items-center gap-1.5 text-small font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
          <Printer aria-hidden className="size-4" />
          {t("printCards")}
        </Link>
      </div>
    );
  }
  return (
    <Sheet open={isOpen && !standalone} onClose={close} title={t("sheetTitle")} focusOverlay>
      <div data-get-app className="flex flex-col items-center gap-5 text-center">
        <p className="text-body-lg text-ink">{t("sheetLead")}</p>
        {body}
      </div>
    </Sheet>
  );
}

/** The old name (AppShell). */
export const GetAppDialog = GetAppSheet;
