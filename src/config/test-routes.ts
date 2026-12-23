// The width test's pages (npm run test:breiten, scripts/breiten-test.mjs) – EVERY page of src/app is listed here (Regel: jede neue oder geänderte
// Seite hier eintragen). The production build checks this list against the routes that exist (scripts/check-test-routes.ts, called from
// next.config.ts): a page missing here fails the build with "Neue Seite /xyz nicht im Breiten-Test", an entry whose page is gone too.
//
// A plain module without imports – next.config.ts reads it.
//   route    the route as in src/app ("/house/[slug]"), without route groups
//   key      file name of the screenshot (test-results/breiten/<breite>/<key>.png)
//   example  the address the test opens – required for dynamic routes (a demo example from the mock data); "{profile:u2}" becomes that
//            user's profile id (lib/privacy.ts profileIdOf)
//   action   a step after loading: "request" opens the request dialog ("Request to join")
//   skip     not opened by the test, with the reason (redirects, dev-only pages, switched-off features) – still listed, so nothing is forgotten
//   core     one of the main pages (the short run: KERN=1)

export interface TestRoute {
  route: string;
  key: string;
  label: string;
  example?: string;
  action?: "request";
  skip?: string;
  core?: boolean;
}

export const TEST_ROUTES: readonly TestRoute[] = [
  // Explore and public pages
  { route: "/", key: "start", label: "Start", skip: "dieselbe Seite wie /houses" },
  { route: "/houses", key: "explore", label: "Houses", core: true },
  { route: "/co-living/[city]", key: "stadt", label: "Stadtseite", example: "/co-living/lisbon" },
  { route: "/collections/[slug]", key: "sammlung", label: "Sammlung", example: "/collections/last-spot" },
  { route: "/places", key: "orte", label: "Places" },
  { route: "/house/[slug]", key: "house", label: "House-Seite", example: "/house/surf-coach-house-ericeira", core: true },
  { route: "/house/[slug]", key: "anfrage", label: "Anfrage-Fenster", example: "/house/surf-coach-house-ericeira", action: "request", core: true },
  { route: "/h/[id]", key: "house-kurzlink", label: "House-Kurzlink", skip: "leitet Mitglieder und Host auf /houses/[id], sonst die öffentliche House-Seite" },
  { route: "/h/[id]/manage", key: "house-verwalten", label: "House verwalten", skip: "leitet auf /houses/[id]?tab=manage" },
  { route: "/houses/[id]", key: "house-manage", label: "House-Bereich › Manage", example: "/houses/s1?tab=manage" },
  { route: "/houses/[id]", key: "house-mitglied", label: "House-Bereich (Mitglied)", example: "/houses/s22?tab=chat" },
  { route: "/houses/[id]", key: "house-plan", label: "House-Bereich › Plan (Your stay)", example: "/houses/s22?tab=plan" },
  { route: "/house/[slug]/pay", key: "house-pay", label: "Bezahlen (Mock)", example: "/house/surf-coach-house-ericeira/pay" },
  { route: "/house/[slug]/pay/done", key: "house-pay-done", label: "Bezahlt (Mock)", example: "/house/surf-coach-house-ericeira/pay/done" },
  { route: "/checkout/[stayId]", key: "checkout", label: "Checkout-Weiterleitung", skip: "leitet auf den House-Bereich mit dem Move-in-Blatt (?movein=)" },
  { route: "/list-your-place", key: "ort-anbieten-info", label: "List your place (öffentlich)" },
  { route: "/owners", key: "owner-bewerbung", label: "Owner-Bewerbung (öffentlich)" },
  { route: "/admin/owners", key: "admin-owners", label: "Admin Owner" },
  { route: "/how-it-works", key: "so-gehts", label: "How it works (frühere Startseiten-Abschnitte)" },
  { route: "/[place]", key: "ort-seite", label: "Houses in <Ort> (Footer-Ortsseite)", example: "/bali" },
  { route: "/places/new", key: "ort-anbieten", label: "Ort anbieten (List your place)" },
  { route: "/owner", key: "besitzer", label: "Besitzer-Ansicht", skip: "leitet auf /owner/today" },
  { route: "/owner/today", key: "besitzer-heute", label: "Besitzer-Ansicht › Today" },
  { route: "/owner/places", key: "besitzer-orte", label: "Besitzer-Ansicht › Places" },
  { route: "/owner/calendar", key: "besitzer-kalender", label: "Besitzer-Ansicht › Calendar" },
  { route: "/owner/requests", key: "besitzer-anfragen", label: "Besitzer-Ansicht › Requests" },
  { route: "/owner/earnings", key: "besitzer-einnahmen", label: "Besitzer-Ansicht › Earnings", skip: "leitet auf /owner/payouts" },
  { route: "/owner/payouts", key: "besitzer-auszahlungen", label: "Besitzer-Ansicht › Payouts" },
  { route: "/owner/messages", key: "besitzer-nachrichten", label: "Besitzer-Ansicht › Messages" },
  { route: "/owner/messages/[threadId]", key: "besitzer-chat", label: "Besitzer-Ansicht › Chat", example: "/owner/messages/owner-pr-1" },
  { route: "/places/[id]", key: "ort-eigen", label: "Eigener Ort (Host)", example: "/places/pl-u1-barceloneta" },
  { route: "/u/[userId]", key: "profil-fremd", label: "Profilkarte (nur für Links von außen; in der App das Pop-up useProfileModal)", example: "/u/{profile:u2}" },
  { route: "/invite/[token]", key: "einladung", label: "Einladung", example: "/invite/sample-invite" },
  { route: "/join/[token]", key: "gruppen-anfrage", label: "Gruppen-Anfrage bestätigen", example: "/join/demo-group" },
  { route: "/claim/[token]", key: "claim", label: "House übernehmen", example: "/claim/demo-run-club" },
  { route: "/founding/[token]", key: "founding", label: "Founding-Link", example: "/founding/demo-founding" },
  { route: "/quick/[token]", key: "quick", label: "Quick House form", example: "/quick/demo-quick" },
  { route: "/help", key: "hilfe", label: "Hilfe-Center" },
  { route: "/guides", key: "ratgeber", label: "Ratgeber" },
  { route: "/guides/[slug]", key: "ratgeber-artikel", label: "Ratgeber-Artikel", example: "/guides/share-a-villa-solo" },
  { route: "/answers", key: "antworten", label: "Antworten" },
  { route: "/answers/[slug]", key: "antwort", label: "Antwort-Seite", example: "/answers/what-is-coliving" },
  { route: "/apply", key: "bewerbung", label: "Host-Bewerbung" },
  { route: "/host", key: "host", label: "Host-Werbeseite" },
  { route: "/waitlist", key: "warteliste", label: "Warteliste" },
  { route: "/unsubscribe", key: "email-abmelden", label: "E-Mail abmelden", example: "/unsubscribe?kind=news" },
  { route: "/search/confirm", key: "suche-bestaetigen", label: "Suche bestätigen (Double-Opt-in)", example: "/search/confirm?token=unknown" },
  { route: "/waitlist/confirm", key: "warteliste-bestaetigen", label: "Warteliste bestätigen", example: "/waitlist/confirm?token=wlt-1-0" },
  { route: "/waitlist/unsubscribe", key: "warteliste-abmelden", label: "Warteliste abmelden", example: "/waitlist/unsubscribe?token=wlt-2-7919" },
  { route: "/about", key: "about", label: "About" },
  { route: "/contact", key: "kontakt", label: "Kontakt" },
  { route: "/safety", key: "safety", label: "Safety" },
  { route: "/cancellation", key: "storno", label: "Stornoregeln" },
  { route: "/impressum", key: "impressum", label: "Impressum" },
  { route: "/privacy", key: "privacy", label: "Privacy" },
  { route: "/terms", key: "terms", label: "Terms" },
  { route: "/cookies", key: "cookies", label: "Cookies" },
  { route: "/community-guidelines", key: "guidelines", label: "Verhaltenskodex" },
  { route: "/report-content", key: "reportContent", label: "Inhalte melden" },
  { route: "/notices", key: "notices", label: "Begründungen und Widerspruch" },
  { route: "/ideas", key: "ideen", label: "Ideen", skip: "aus (config/platform.ts ideasBoard: false) – 404" },
  { route: "/app", key: "app", label: "App auf dem Telefon" },
  { route: "/get/card", key: "app-karten", label: "QR-Karten (Druck)" },
  { route: "/preview", key: "passwort", label: "Passwortseite" },
  { route: "/welcome", key: "willkommen", label: "Willkommen" },
  { route: "/welcome/done", key: "welcomeDone", label: "Onboarding fertig (3 Houses)" },
  { route: "/welcome/host", key: "welcomeHost", label: "Host-Onboarding" },

  // Signed in
  { route: "/messages", key: "messages-liste", label: "Messages (Liste)", core: true },
  { route: "/messages/[threadId]", key: "messages-chat", label: "Messages (Chat)", example: "/messages/t-s1", core: true },
  { route: "/you", key: "your-houses", label: "Houses (You-Tab)", core: true },
  { route: "/manage/[id]", key: "your-houses-house", label: "Manage › House", skip: "leitet auf /h/[id] bzw. /h/[id]?tab=manage" },
  { route: "/manage/[id]/edit", key: "house-bearbeiten", label: "House bearbeiten", example: "/manage/s1/edit" },
  { route: "/manage/all/[group]", key: "your-houses-alle", label: "Manage › See all", example: "/manage/all/hosting" },
  { route: "/money", key: "money", label: "Money" },
  { route: "/houses/costs", key: "houses-costs", label: "Houses Costs" },
  { route: "/houses/people", key: "houses-people", label: "Houses People" },
  { route: "/profile", key: "profil", label: "Profil (öffnet das eigene Pop-up über Explore)", core: true },
  { route: "/saved", key: "saved", label: "Saved" },
  { route: "/explore/ideas", key: "exploreIdeas", label: "Ideas (See all)" },
  { route: "/go", key: "go", label: "Go somewhere (Intent)" },
  { route: "/invite", key: "invite-friends", label: "Invite friends", skip: "leitet auf /profile?invite=1 (das Fenster „Invite friends“)" },
  { route: "/settings", key: "settings", label: "Settings", core: true },
  { route: "/settings/[...path]", key: "settings-bereich", label: "Settings › Bereich", example: "/settings/general" },
  // Only the onboarding (?setup=1) – without it the page leads to the profile's edit mode (/profile?edit=1).
  { route: "/settings/profile", key: "onboarding-profil", label: "Onboarding (Profil)", example: "/settings/profile?setup=1" },
  { route: "/profile", key: "profil-bearbeiten", label: "Profil bearbeiten", example: "/profile?edit=1" },
  { route: "/settings/payouts", key: "settings-payouts", label: "Settings › Payouts" },
  { route: "/settings/delete-account", key: "konto-loeschen", label: "Konto löschen" },
  { route: "/create", key: "open-a-house", label: "Open a House", core: true },

  // Admin
  { route: "/admin", key: "admin-uebersicht", label: "Admin Übersicht", core: true },
  { route: "/admin/overview", key: "admin-overview", label: "Admin (alt)", skip: "leitet auf /admin" },
  { route: "/admin/houses", key: "admin-houses", label: "Admin Houses", core: true },
  { route: "/admin/houses/new", key: "admin-house-neu", label: "Admin House anlegen" },
  { route: "/admin/houses/prepared", key: "admin-vorbereitet", label: "Admin Vorbereitete Houses" },
  { route: "/admin/hosts", key: "admin-hosts", label: "Admin Hosts", core: true },
  { route: "/admin/growth", key: "admin-wachstum", label: "Admin Wachstum" },
  { route: "/admin/traffic", key: "admin-traffic", label: "Admin Traffic" },
  { route: "/admin/topics", key: "admin-analyse", label: "Admin Analyse" },
  { route: "/admin/data", key: "admin-algorithmus", label: "Admin Algorithmus" },
  { route: "/admin/algorithm", key: "admin-algorithm", label: "Admin Algorithmus (alt)", skip: "leitet auf /admin/data" },
  { route: "/admin/labore", key: "admin-labore", label: "Admin Labore" },
  { route: "/admin/vision", key: "admin-vision", label: "Admin Vision" },
  { route: "/admin/funding", key: "admin-finanzierung", label: "Admin Finanzierung" },
  { route: "/admin/market-cap", key: "admin-market-cap", label: "Admin Market Cap", skip: "leitet auf /admin/funding?tab=valuation (Thema Bewertung)" },
  { route: "/admin/aufgaben", key: "admin-aufgaben", label: "Admin Aufgaben", core: true },
  { route: "/admin/anfragen", key: "admin-anfragen", label: "Admin Anfragen (Crews, Hosts, Eigentümer)" },
  { route: "/admin/posteingang", key: "admin-posteingang", label: "Admin Posteingang (alt)", skip: "leitet auf /admin/aufgaben" },
  { route: "/admin/zeitplan", key: "admin-zeitplan", label: "Admin Zeitplan" },
  { route: "/admin/launch", key: "admin-launch", label: "Admin Launch" },
  { route: "/admin/prelaunch", key: "admin-prelaunch", label: "Admin Pre-Launch" },
  { route: "/admin/intents", key: "admin-intents", label: "Admin Intents" },
  { route: "/admin/emails", key: "admin-emails", label: "Admin E-Mails" },
  { route: "/admin/fees", key: "admin-fees", label: "Admin Gebühren" },
  { route: "/admin/money", key: "admin-geld", label: "Admin Geld" },
  { route: "/admin/money/taxes", key: "admin-steuern", label: "Admin Steuern", skip: "leitet auf /admin/money?topic=taxes (Thema Steuern)" },
  { route: "/admin/platform", key: "admin-system", label: "Admin System" },
  { route: "/admin/log", key: "admin-log", label: "Admin Log" },
  { route: "/admin/waitlist", key: "admin-warteliste", label: "Admin Warteliste (alt)", skip: "leitet auf /admin/growth?tab=waitlist" },
  { route: "/admin/applications", key: "admin-bewerbungen", label: "Admin Bewerbungen (alt)", skip: "leitet auf /admin/hosts?tab=applications" },
  { route: "/admin/marketing", key: "admin-marketing", label: "Admin Marketing" },
  { route: "/admin/contacts", key: "admin-contacts", label: "Admin Kontakte" },
  { route: "/admin/market", key: "admin-market", label: "Admin Markt" },
  { route: "/admin/explore", key: "admin-explore", label: "Admin Explore-Kuration" },

  // Dev only (never in demo or production)
  { route: "/dev/emails", key: "dev-emails", label: "Dev E-Mails", skip: "nur im Dev-Modus" },
  { route: "/dev/link-preview", key: "dev-link-preview", label: "Dev Link-Vorschau", skip: "nur im Dev-Modus" },
  { route: "/dev/checkout", key: "dev-checkout", label: "Dev Checkout-Test", skip: "nur im Dev-Modus" },
  { route: "/dev/money", key: "dev-money", label: "Dev Geld-Simulator", skip: "nur im Dev-Modus" },
  { route: "/dev/crash", key: "dev-crash", label: "Dev Fehlerseite", skip: "nur im Dev-Modus – wirft absichtlich einen Fehler" },
  { route: "/dev/identity-check", key: "dev-identity", label: "Dev Identity-Check", skip: "nur im Dev-Modus" },
  { route: "/dev/stripe-onboarding", key: "dev-stripe", label: "Dev Stripe-Onboarding", skip: "nur im Dev-Modus" },
];
