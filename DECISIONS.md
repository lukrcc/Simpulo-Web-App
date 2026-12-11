# DECISIONS.md – Produkt- und Geldregeln

Getroffene Entscheidungen. Bei Widerspruch zwischen dieser Datei, CLAUDE.md und dem Code: nachfragen, nicht ändern.

## Geld
- **Gebühr:** Jeder zahlt 10 % Simpulo-Gebühr auf seinen Anteil – auch der Host.
- **Hosted House:** zusätzlich 10 % auf den Verdienst des Hosts (Host-Fee, Extras).
- **Pool-Prinzip:** Alle zahlen in den Pool des House, eine Person bucht die Unterkunft.
- **Geld-Freigabe – VORLÄUFIG:** Pool voll → Auszahlung an den Host → Buchungsnachweis innerhalb von 72 h. Ziel: Stripe Issuing (virtuelle House-Karte, der Host bucht direkt damit). Status: **offen**.

## House
- **Zwei Türen:** Go somewhere (die Suche ist der Intent) und Open a House.
- **Zwei House-Arten:** Crew House (Host verdient nichts) und Hosted House (Host bietet etwas an).
- **Unterkunft:** Die Villa wählt der Host ODER die Crew („Decide with the crew“).
- **Rollen im House:** v1 ohne Geld; bezahlte Rollen später.

## Kommunikation
- Kontaktdaten (Telefon, E-Mail, WhatsApp-/Telegram-Links) sind in Messages erst nach der Zahlung sichtbar.

## Abweichungen zum Code (Stand 11. Dez 2026, zu klären)
- Gebühr des Hosts: `HOST_PAYS_FEE_ON_OWN_ROOM = true` gilt in Open a House (Crew & rooms); der Bezahlablauf (`lib/fees.ts`, `lib/checkout.ts`, HouseMoney) kennt den Host noch nicht als Zahler.
- Geld-Freigabe: Admin › Vision › Herzstück zeigt die vorläufige Regel; der Code gibt weiter nach dem Einzug (24 h danach, `releaseAfterMoveIn`) bzw. bei „Book the place“ mit Nachweis frei; keine 72-h-Frist, keine Sperre, keine Frühwarnung.
- Kontaktdaten: im Code bis „Crew complete“ gefiltert (`lib/contactFilter.ts`), in Direktchats immer – nicht „ab Zahlung“.
