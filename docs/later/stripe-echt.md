Echte Stripe-Anbindung – erst NACH Firebase ausführen.

1. Server (Firebase Functions): PaymentIntent, SetupIntent, Refund,
   Konten anlegen, AccountSession, Auszahlung an Host-Bank;
   Idempotenz-Schlüssel.
2. Connect: Konten ohne Stripe-Dashboard; Zahlungen ins Host-Konto,
   Simpulo-Gebühr als application fee; Auszahlungen manuell
   gesteuert (release_to_host).
3. Eingebettete Bausteine in die Slots: Account onboarding, Account
   management, Notification banner, Identity. Aussehen an Simpulo.
4. Payment Element, Apple Pay/Google Pay, 3D Secure.
5. Webhooks → Ledger, Signatur prüfen.
6. Radar aktiv. Testkarten zum Prüfen.

Vor Launch zusätzlich: Admin › Zahlungen (Rückbuchungen, Rücklage,
fehlende Steuerdaten).
