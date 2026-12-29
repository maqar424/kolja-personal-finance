# Finanz-PWA – Anforderungen (Zusammenfassung)

Stand: 29.12.2026 · Status: umgesetzt, Umbau auf Kategorien (Abschnitt 7, O21–O23)

## 1. Idee in einem Satz

Eine schlichte, selbst gehostete Finanz-App, die auf dem eigenen Raspberry Pi läuft und **pro Kategorie zeigt, wie viel ausgegeben wurde** und, wo ein Budget gesetzt ist, wie viel davon noch übrig ist.

## 2. Motivation

- Überblick über die eigenen Finanzen entwickeln.
- Bestehende Apps verstecken Grundfunktionen hinter Bezahlschranken, obwohl die Kernfunktion simpel ist.
- Eigene App = volle Kontrolle über Daten, keine Abos, persönlich zugeschnitten.

## 3. Kern: Kategorien, mit oder ohne Budget

- Ausgaben werden in wenigen, eher breiten **Kategorien** erfasst (z. B. Haushalt, Anschaffungen, Urlaub), optional feiner in **Unterkategorien** (z. B. Drogerie, Lebensmittel).
- Pro Kategorie entscheidet Kolja, ob es ein **Budget** gibt. Mit Budget zeigt die App, was übrig ist und ob man im Plan liegt; ohne Budget nur, wie viel ausgegeben wurde.
- Erfassen geht direkt von der Übersicht: Jede Kategorie hat ihr eigenes „+“.
- Beispiel: Haushalt 300 €/Monat, 112,60 € ausgegeben → die Karte zeigt „187,40 € übrig von 300,00 €“ mit Füllstandsbalken. Anschaffungen ohne Budget → „309,70 € 2026 ausgegeben“.
- Die frühere Bargeld-Darstellung (Scheine und Münzen) wurde am 29.12.2026 entfernt.

## 4. Funktionsumfang

| # | Anforderung | Priorität |
|---|---|---|
| F1 | Monatliche Kategorien, z. B. **Haushalt**, mit oder ohne festes Budget pro Monat | Muss |
| F2 | Jährliche Kategorien, z. B. **Urlaub** und **Anschaffungen**, mit oder ohne festes Budget pro Jahr | Muss |
| F3 | Ausgabe erfassen: über das „+“ der Kategorie, Betrag, optional **Unterkategorie**, **Notwendigkeit**, Datum (Standard: heute), optional Notiz | Muss |
| F4 | Startseite mit allen Kategorien der aktuellen Periode: Restbetrag und Füllstandsbalken (mit Budget) bzw. Ausgaben (ohne Budget), je Kategorie ein „+“ | Muss |
| F5 | Ausgaben einer Periode ansehen, bearbeiten und löschen; Summen je Unterkategorie | Muss |
| F6 | **Kategorien selbst verwalten**: anlegen (monatlich oder jährlich), Name/Budget/Unterkategorien/Farbe/Symbol ändern, Budget ergänzen oder entfernen, Kategorie entfernen. Entfernte Kategorien verschwinden aus der Übersicht, bleiben aber in der Historie sichtbar. Budget-Änderungen gelten ab der aktuellen Periode, die Vergangenheit bleibt korrekt. | Muss |
| F7 | Installierbar als PWA auf dem Handy (Homescreen-Icon, Vollbild), erreichbar über Tailscale. Funktioniert nur online. | Muss |
| F8 | Automatischer Neustart jeder Periode (Monat bzw. Jahr) | Muss |
| F9 | **Historie**: Ausgaben je Kategorie in vergangenen Monaten/Jahren; mit Budget zusätzlich Budget, Differenz, eingehalten ja/nein; Verlauf als einfache Grafik | Muss |
| F12 | **Durchschnitt**: tatsächliche durchschnittliche Ausgaben pro Kategorie (z. B. über die letzten 3, 6 oder 12 Monate), im Vergleich zum Budget, falls vorhanden | Muss |
| F13 | **Notwendigkeits-Bewertung**: Jede Ausgabe wird beim Erfassen bewertet: *Verzichtbar*, *Angemessen* oder *Notwendig*. Das soll schon beim Eintragen zum Nachdenken anregen. | Muss |
| F14 | **Monatsanalyse**: Am Monatsende eine Auswertung, wie die Ausgaben waren: Budgets eingehalten?, Ausgaben je Kategorie, Anteil der Ausgaben je Notwendigkeitsstufe, größte verzichtbare Posten, Vergleich zum Vormonat, kurzes Fazit in Textform | Muss |
| F15 | **Unterkategorien**: eine Ebene unter jeder Kategorie, optional; beim Erfassen schnell auswählbar und direkt neu anlegbar | Muss |
| F10 | Datenexport als CSV/JSON (auch als einfache manuelle Sicherung) | Soll |
| F11 | **Entwicklungsnotizen**: In der App gibt es ein Notizfeld für Änderungswünsche und Ideen zur App selbst. Die Notizen werden nur gespeichert, die App ändert sich dadurch nicht. Zu Beginn jeder neuen Claude-Code-Session werden alle offenen Notizen als Kontext eingelesen. | Muss |

## 5. Nicht-Ziele (bewusst weggelassen)

- Keine Bezahlschranken, keine Werbung, keine Cloud-Konten.
- Keine Anlage-, Kredit- oder Vermögensverwaltung.
- Keine tiefere Kategorien-Hierarchie (nur eine Ebene Unterkategorien), keine Prognosen. Die Monatsanalyse bleibt ein nüchterner Rückblick, kein Coaching-Programm.
- **Keine native App, kein App-Store, kein dynamisches App-Icon.** Es bleibt eine reine PWA ohne Zusatzaufwand (entschieden 01.12.2026).
- Kein Mehrwährungsbetrieb (nur EUR).

## 6. Nicht-funktionale Anforderungen

- **Einfach:** Ausgabe erfassen in unter 10 Sekunden: „+“ der Kategorie, Betrag, Notwendigkeit, Speichern.
- **Leichtgewichtig:** läuft flüssig auf einem Raspberry Pi (ab Pi 3B+/4, ARM64).
- **Datenhoheit:** alle Daten lokal auf dem Pi.
- **Kein Login:** Zugriffsschutz allein über Tailscale.
- **Mobile first:** primär am Smartphone genutzt, Desktop funktioniert auch.
- **Sprache:** Oberfläche auf Deutsch, Beträge im deutschen Format (1.234,56 €).

## 7. Entscheidungen und offene Punkte

| # | Thema | Entscheidung |
|---|---|---|
| O1 | Erfassung | Manuell: über das „+“ einer Kategorie, Betrag eingeben. Kein Bankimport. |
| O2 | Nutzer | Nur Kolja, ein Nutzer. |
| O3 | Anmeldung | Keine PIN, kein Login, keine Nutzerverwaltung. Schutz erfolgt ausschließlich über Tailscale. |
| O4 | Zugriff | Nur über Tailscale (zu Hause und unterwegs). HTTPS über `tailscale serve`. |
| O5 | Offline | Die App funktioniert nur online. Kein Offline-Puffer, keine Synchronisation. |
| O6 | Backups | Vorerst keine Backup-Funktion in der App; kümmert sich Kolja später selbst darum. |
| O7 | Restbetrag am Periodenende | Kein Übertrag. Die Historie muss aber klar zeigen, wann man über und wann unter dem Budget lag (und um wie viel). |
| O8 | Überziehung | Erlaubt, rot als Minusbetrag dargestellt. |
| O9 | Bargeld-Visualisierung | Entfernt (29.12.2026). Die Übersicht zeigt Zahlen und bei Kategorien mit Budget einen Füllstandsbalken mit Soll-Stand. |
| O10 | Jahreszeitraum | Kalenderjahr. |
| O11 | Kategorien und Budgets | Beliebig viele Kategorien, frei anlegbar. Das Budget ist je Kategorie optional; ohne Budget ist die Kategorie reines Tracking. Vorbelegung siehe unten. |
| O12 | Einnahmen | Werden nicht erfasst. |
| O17 | Fazit der Monatsanalyse | Regelbasiert aus Textbausteinen, keine KI. |
| O19 | Datenbank | SQLite. |
| O20 | Kategorien verwalten | Kolja legt Kategorien in der App selbst an und entfernt sie, jeweils monatlich oder jährlich (auch ohne Budget). Entfernen = archivieren, die Historie bleibt erhalten. Die Periode ist nach dem Anlegen fest. |
| O21 | Unterkategorien | Eine Ebene, optional pro Kategorie und pro Ausgabe. Anlegen in der Kategorie-Verwaltung oder direkt beim Erfassen („+ neu“). Detailansicht zeigt Summen je Unterkategorie. |
| O22 | Erfassen | Je Kategorie ein „+“ auf der Übersicht, kein globaler „+“-Button. Die Kategorie steht im Formular fest, „ändern“ öffnet die Auswahl. |
| O23 | Umbau Dezember 2026 | Datenbank neu aufgesetzt (Kategorien statt Budgets), bisherige Daten werden nicht übernommen. |
| – | App-Form | Reine PWA, keine native Hülle, kein App-Store, kein dynamisches App-Icon. |
| – | Euro | Alle Beträge in Euro, keine anderen Währungen. |

**Vorbelegung (in der App änderbar):** Haushalt (monatlich, 200 €; Lebensmittel, Drogerie), Anschaffungen (jährlich, ohne Budget; Klamotten, Technik), Urlaub (jährlich, 600 €).

### Noch offen (mit Standard, der bis zur Entscheidung gilt)

| # | Frage | Standard |
|---|---|---|
| O13 | Wie kommen die Entwicklungsnotizen zu Claude Code? | `npm run notes:pull` holt sie per HTTP über Tailscale nach `docs/DEV_NOTES.md` (kein Token nötig, da keine Anmeldung). |
| O14 | Wer markiert Notizen als erledigt? | Kolja in der App; Claude Code nennt nur, was erledigt ist. |
| O15 | Notwendigkeit Pflicht? | Ja, ohne Vorauswahl. |
| O16 | Anzahl Stufen | 3: Verzichtbar / Angemessen / Notwendig (bis 29.12.2026: „überhaupt nicht notwendig / okay / sehr notwendig“). |
| O18 | Wann erscheint die Monatsanalyse? | Hinweis ab dem 1. des Folgemonats, Zwischenstand jederzeit. |
