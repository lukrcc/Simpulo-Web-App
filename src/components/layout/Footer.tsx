import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SupportLink } from "@/components/help/HelpFeedback";
import { FOOTER_COLUMNS, FOOTER_LEGAL } from "@/config/footer";
import { Container } from "./Container";
import { CurrencyPicker } from "./CurrencyPicker";
import { FooterThemeToggle } from "./FooterThemeToggle";
import { Logo } from "./Logo";
import { TabBarSpacer, TabBarSpacerFallback } from "./TabBarSpacer";

/*
 * The footer system (config/footer.ts picks one per route): large · slim · none.
 * Large – the header's colour (.footer-dark: --footer-surface = --header-surface, neutral graphite, no warm run), always 64px of the light page
 * before it. Brand (logo, claim, socials, the QR) · Places · Themes (computed – FooterDiscover) · Explore · Host · Simpulo · Help (config/
 * footer.ts), every heading the same; the last line small: © · Impressum · Privacy · Terms · Cookies · currency. Pre-launch: the waitlist on top.
 * Slim – one line on the page's surface with a fine line on top (--footer-slim-line).
 */

/** The copyright line's year – a constant, since prerendered pages can't read the clock. Bump it each January. */
const COPYRIGHT_YEAR = 2026;

const LINK = "inline-flex min-h-11 items-center text-muted transition-colors hover:text-ink md:min-h-8";

/** The legal line – the one list in config/footer.ts (FOOTER_LEGAL). */
async function legalLinks() {
  const t = await getTranslations("footer");
  return FOOTER_LEGAL.flatMap((l) => (l.href && !l.hidden ? [{ href: l.href, label: t(`links.${l.key}` as "links.privacy") }] : []));
}

export async function Footer() {
  const t = await getTranslations("footer");
  const tl = await getTranslations("footer.large");
  // The large footer (CLAUDE.md "Footer unter Explore + SEO"): calm on the page's ground – four columns (Explore · Hosting & owners · Simpulo ·
  // Legal) in small grey words, at the end the logo and © with the year; light ↔ dark and the currency small on the right. Room for the tab bar
  // under it (FooterSpacer).
  return (
    <footer data-footer-large className="border-t border-line text-small">
      <Container className="pb-8 pt-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.id} aria-label={tl(`columns.${column.id}`)} className="flex flex-col gap-1">
              <h2 className="mb-1 text-small font-semibold text-ink">{tl(`columns.${column.id}`)}</h2>
              <ul>
                {column.links.map((l) =>
                  l.hidden || !l.href ? null : (
                    <li key={l.key}>
                      <Link href={l.href} className={LINK}>
                        {tl(`links.${l.key}` as "links.about")}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6 text-muted">
          <span className="flex items-center gap-3">
            <Logo size="sm" />
            <span>{t("copyright", { year: COPYRIGHT_YEAR })}</span>
          </span>
          <span className="flex items-center gap-4">
            <FooterThemeToggle className="text-small" />
            <CurrencyPicker />
          </span>
        </div>
      </Container>
      <FooterSpacer />
    </footer>
  );
}

/** The slim footer: one line on the light ground – Get help · Report content · Impressum · Privacy · Terms · Cookies. */
export async function SlimFooter() {
  const t = await getTranslations("footer");
  const tl = await getTranslations("footer.large");
  const legal = await legalLinks();
  return (
    <footer data-footer-slim className="border-t border-(--footer-slim-line) bg-(--footer-slim-surface)">
      <Container className="flex min-h-(--footer-slim-h) flex-wrap items-center justify-between gap-x-6 gap-y-2 py-(--footer-slim-pad) text-small text-muted">
        <nav aria-label={t("legalLabel")} className="flex flex-wrap items-center gap-x-1.5">
          <SupportLink kind="help" className="min-h-11 md:min-h-0" label={tl("links.getHelp")} />
          {[{ href: "/report-content", label: tl("links.reportContent") }, ...legal].map(({ href, label }) => (
            <span key={href} className="flex items-center gap-1.5">
              <span aria-hidden>·</span>
              <Link href={href} className="inline-flex min-h-11 items-center transition-colors hover:text-ink md:min-h-0">
                {label}
              </Link>
            </span>
          ))}
        </nav>
      </Container>
      <FooterSpacer />
    </footer>
  );
}

/** usePathname suspends on dynamic routes during prerender, so the spacer has its own boundary. */
function FooterSpacer() {
  return (
    <Suspense fallback={<TabBarSpacerFallback />}>
      <TabBarSpacer />
    </Suspense>
  );
}
