# DECISIONS.md – Produkt- und Geldregeln

Getroffene Entscheidungen. Bei Widerspruch zwischen dieser Datei, CLAUDE.md und dem Code: nachfragen, nicht ändern.

## Geld
- **Gebühr:** Jeder zahlt 10 % Simpulo-Gebühr auf seinen Anteil – auch der Host.
- **Hosted House:** zusätzlich 10 % auf den Verdienst des Hosts (Host-Fee, Extras).
- **Pool-Prinzip:** Alle zahlen in den Pool des House, eine Person bucht die Unterkunft.
- **Geld-Freigabe – VORLÄUFIG:** Pool voll → Auszahlung an den Host → Buchungsnachweis innerhalb von 72 h. Ziel: Stripe Issuing (virtuelle House-Karte, der Host bucht direkt damit). Status: **offen**.

## Gebühren
**Grundregel:** Anbieter zahlen am Anfang nichts. Mitglieder zahlen 10 %, bei langen Aufenthalten weniger (ab Monat 4: 8 %, ab Monat 6: 5 %). Wer verdient, zahlt 10 % auf seinen Verdienst. Preis und Ort spielen keine Rolle.
**Leute finden ist IMMER kostenlos.**
Einzige Quelle im Code: `src/lib/fees.ts` (`SUPPLY_FEES`, `DEMAND_FEE_TIERS`, `DEMAND_FEES`, `OPEN_FEES`, `BILLING`, `feeForMonth`).

**Anbieter** (Werkzeuge für Anbieter kostenlos)
| Wer | jetzt | später |
|---|---|---|
| Founding Owner | 0 % | 0 % für immer |
| Privater Owner | 0 % | 0–3 % |
| Villa-Verwalter | 0 % | 3–5 % |
| Möbliert, Stadt | 0 % | 2–3 % |

**Mitglieder** (pro Person, nach Dauer des eigenen Aufenthalts, unabhängig von Ort und Preis – Werte vorläufig)
| Wer | Monat 1–3 | Monat 4–5 | ab Monat 6 | auf Verdienst |
|---|---|---|---|---|
| Mitglied | 10 % | 8 % | 5 % | – |
| Crew-Host | 10 % | 8 % | 5 % | – |
| Hosted-Host | 10 % | 8 % | 5 % | 10 % |

Beispiele: Luxus 1 Mon. 3.000 € → 300 € · Bali 1 Mon. 960 € → 96 € · Lissabon 5 Mon. à 1.200 € → 552 € · Leipzig 12 Mon. à 600 € → 486 €.

**Abrechnung:** Aufenthalte über einen Monat werden monatlich im Voraus bezahlt (Anteil + Fee des Monats).

**Offen** (Status: offen)
- Fälligkeit der Monatszahlung: Vorschlag 14 Tage vorher.
- Fehlgeschlagene Zahlung: Erinnerung → Frist → Platz ausschreiben.
- Vorzeitiger Auszug: zahlen bis Ende des Zeitraums oder Seat transfer.
- Kaution bei langen Aufenthalten.
- Verdienst der Founding Hosts: evtl. 0 % für 12 Monate.
- Privates House: 10 % · 5 % · fester Betrag.
- Team-House: später.

**Transparenz:** überall der Gesamtpreis inkl. Fee, Aufschlüsselung beim Antippen; die Preisangaben vor dem Launch rechtlich prüfen.

## House
- **Zwei Türen:** Go somewhere (die Suche ist der Intent) und Open a House.
- **Zwei House-Arten:** Crew House (Host verdient nichts) und Hosted House (Host bietet etwas an).
- **Unterkunft:** Die Villa wählt der Host ODER die Crew („Decide with the crew“).
- **Rollen im House:** v1 ohne Geld; bezahlte Rollen später.

## Kommunikation
- Kontaktdaten (Telefon, E-Mail, WhatsApp-/Telegram-Links) sind in Messages erst nach der Zahlung sichtbar.

## Abweichungen zum Code (Stand 11. Dez 2026, zu klären)
- Gebühr des Hosts: `HOST_PAYS_FEE_ON_OWN_ROOM` gilt in Open a House (Crew & rooms); der Bezahlablauf (`lib/fees.ts`, `lib/checkout.ts`, HouseMoney) kennt den Host noch nicht als Zahler.
- Monatliche Abrechnung: im Code noch nicht gebaut – Anzahlung und Rest laufen weiter für den ganzen Aufenthalt; die Fee folgt aber schon der Staffel (über den Aufenthalt gemittelt).
- Geld-Freigabe: Admin › Vision › Herzstück zeigt die vorläufige Regel; der Code gibt weiter nach dem Einzug (24 h danach, `releaseAfterMoveIn`) bzw. bei „Book the place“ mit Nachweis frei; keine 72-h-Frist, keine Sperre, keine Frühwarnung.
- Kontaktdaten: im Code bis „Crew complete“ gefiltert (`lib/contactFilter.ts`), in Direktchats immer – nicht „ab Zahlung“.
