# Finanz-PWA – Anforderungen (Zusammenfassung)

Stand: 01.12.2026 · Status: Entwurf, die meisten Fragen sind entschieden (Abschnitt 7)

## 1. Idee in einem Satz

Eine schlichte, selbst gehostete Budget-App, die auf dem eigenen Raspberry Pi läuft und – wie ein Portemonnaie mit Bargeld – jederzeit **sichtbar macht, wie viel Geld in jedem Budget noch übrig ist**.

## 2. Motivation

- Überblick über die eigenen Finanzen entwickeln.
- Bestehende Apps verstecken Grundfunktionen hinter Bezahlschranken, obwohl die Kernfunktion simpel ist.
- Eigene App = volle Kontrolle über Daten, keine Abos, persönlich zugeschnitten.

## 3. Kern-USP: „Bargeld-Gefühl“

Beim Bargeld sieht man immer, was noch da ist. Beim digitalen Bezahlen geht das verloren. Die App simuliert dieses Gefühl:

- Jedes Budget wird als **visueller Geldbestand** dargestellt (z. B. Scheine und Münzen im Portemonnaie, die mit jeder Ausgabe weniger werden).
- Auf einen Blick erkennbar: Restbetrag, verbrauchter Anteil, und ob man „im Plan“ liegt.
- Beispiel: Haushalt 300 €/Monat, 112,60 € ausgegeben → es liegen sichtbar noch 187,40 € „im Portemonnaie“ (100 € + 50 € + 20 € + 10 € + 5 € + 2 € + 0,40 €).

## 4. Funktionsumfang (MVP)

| # | Anforderung | Priorität |
|---|---|---|
| F1 | Monatliche Budgets (Kategorien), z. B. **Haushalt** und **Vergnügen**, mit festem Betrag pro Monat | Muss |
| F2 | Jährliche Budgets, z. B. **Urlaub** und **Klamotten**, mit festem Betrag pro Jahr | Muss |
| F3 | Ausgabe erfassen: Betrag, Budget, **Notwendigkeit**, Datum (Standard: heute), optional Notiz | Muss |
| F4 | Startseite mit der Bargeld-Visualisierung aller Budgets der aktuellen Periode | Muss |
| F5 | Ausgaben einer Periode ansehen, bearbeiten und löschen | Muss |
| F6 | **Kategorien selbst verwalten**: neue Kategorie anlegen (monatlich oder jährlich), Name/Betrag/Farbe/Symbol ändern, Kategorie entfernen. Entfernte Kategorien verschwinden aus der Übersicht, bleiben aber in der Historie sichtbar. Betragsänderungen gelten ab dem aktuellen Monat, die Vergangenheit bleibt korrekt. | Muss |
| F7 | Installierbar als PWA auf dem Handy (Homescreen-Icon, Vollbild), erreichbar über Tailscale. Funktioniert nur online. | Muss |
| F8 | Automatischer Neustart jedes Budgets zu Beginn der Periode (Monat bzw. Jahr) | Muss |
| F9 | **Historie**: wie gut wurde das Budget in vergangenen Monaten/Jahren eingehalten (pro Budget: geplant, ausgegeben, Differenz, eingehalten ja/nein, Verlauf als einfache Grafik) | Muss |
| F12 | **Durchschnitt**: tatsächliche durchschnittliche Ausgaben pro Budget (z. B. über die letzten 3, 6 oder 12 Monate) im Vergleich zum geplanten Betrag | Muss |
| F13 | **Notwendigkeits-Bewertung**: Jede Ausgabe wird beim Erfassen bewertet: *überhaupt nicht notwendig*, *okay* oder *sehr notwendig*. Das soll schon beim Eintragen zum Nachdenken anregen. | Muss |
| F14 | **Monatsanalyse**: Am Monatsende eine Auswertung, wie die Ausgaben waren: Budgets eingehalten?, Anteil der Ausgaben je Notwendigkeitsstufe, größte „nicht notwendige“ Posten, Vergleich zum Vormonat, kurzes Fazit in Textform | Muss |
| F10 | Datenexport als CSV/JSON (auch als einfache manuelle Sicherung) | Soll |
| F11 | **Entwicklungsnotizen**: In der App gibt es ein Notizfeld für Änderungswünsche und Ideen zur App selbst. Die Notizen werden nur gespeichert, die App ändert sich dadurch nicht. Zu Beginn jeder neuen Claude-Code-Session werden alle offenen Notizen als Kontext eingelesen. | Muss |

## 5. Nicht-Ziele (bewusst weggelassen)

- Keine Bezahlschranken, keine Werbung, keine Cloud-Konten.
- Keine Anlage-, Kredit- oder Vermögensverwaltung.
- Keine komplexe Kategorien-Hierarchie, keine Prognosen. Die Monatsanalyse bleibt ein nüchterner Rückblick, kein Coaching-Programm.
- **Keine native App, kein App-Store, kein dynamisches App-Icon.** Es bleibt eine reine PWA ohne Zusatzaufwand (entschieden 01.12.2026).
- Kein Mehrwährungsbetrieb (nur EUR).

## 6. Nicht-funktionale Anforderungen

- **Einfach:** Ausgabe erfassen in unter 10 Sekunden, maximal 3 Taps.
- **Leichtgewichtig:** läuft flüssig auf einem Raspberry Pi (ab Pi 3B+/4, ARM64).
- **Datenhoheit:** alle Daten lokal auf dem Pi.
- **Kein Login:** Zugriffsschutz allein über Tailscale.
- **Mobile first:** primär am Smartphone genutzt, Desktop funktioniert auch.
- **Sprache:** Oberfläche auf Deutsch, Beträge im deutschen Format (1.234,56 €).

## 7. Entscheidungen und offene Punkte

| # | Thema | Entscheidung |
|---|---|---|
| O1 | Erfassung | Manuell: Kategorie (Budget) wählen, Betrag eingeben. Kein Bankimport. |
| O2 | Nutzer | Nur Kolja, ein Nutzer. |
| O3 | Anmeldung | Keine PIN, kein Login, keine Nutzerverwaltung. Schutz erfolgt ausschließlich über Tailscale. |
| O4 | Zugriff | Nur über Tailscale (zu Hause und unterwegs). HTTPS über `tailscale serve`. |
| O5 | Offline | Die App funktioniert nur online. Kein Offline-Puffer, keine Synchronisation. |
| O6 | Backups | Vorerst keine Backup-Funktion in der App; kümmert sich Kolja später selbst darum. |
| O7 | Restbetrag am Periodenende | Kein Übertrag. Die Historie muss aber klar zeigen, wann man über und wann unter dem Budget lag (und um wie viel). |
| O8 | Überziehung | Erlaubt, rot als Minusbetrag dargestellt. |
| O9 | Bargeld-Visualisierung | Wie beschrieben (Scheine/Münzen + Soll-Stand), Feinschliff nach dem ersten Prototyp. |
| O10 | Jahreszeitraum | Kalenderjahr. |
| O11 | Budgets | Beliebig viele, frei anlegbar. Vorbelegung siehe unten. |
| O12 | Einnahmen | Werden nicht erfasst. |
| O17 | Fazit der Monatsanalyse | Regelbasiert aus Textbausteinen, keine KI. |
| O19 | Datenbank | SQLite. |
| O20 | Kategorien verwalten | Kolja legt Kategorien (Budgets) in der App selbst an und entfernt sie, jeweils monatlich oder jährlich. Entfernen = archivieren, die Historie bleibt erhalten. Die Periode ist nach dem Anlegen fest. |
| – | App-Form | Reine PWA, keine native Hülle, kein App-Store, kein dynamisches App-Icon. |
| – | Euro | Alle Beträge in Euro, keine anderen Währungen. |

**Vorbelegung (Studenten-Budget, in der App änderbar):** Haushalt 200 €/Monat, Vergnügen 80 €/Monat, Klamotten 360 €/Jahr, Urlaub 600 €/Jahr.

### Noch offen (mit Standard, der bis zur Entscheidung gilt)

| # | Frage | Standard |
|---|---|---|
| O13 | Wie kommen die Entwicklungsnotizen zu Claude Code? | `npm run notes:pull` holt sie per HTTP über Tailscale nach `docs/DEV_NOTES.md` (kein Token nötig, da keine Anmeldung). |
| O14 | Wer markiert Notizen als erledigt? | Kolja in der App; Claude Code nennt nur, was erledigt ist. |
| O15 | Notwendigkeit Pflicht? | Ja, ohne Vorauswahl. |
| O16 | Anzahl Stufen | 3: überhaupt nicht notwendig / okay / sehr notwendig. |
| O18 | Wann erscheint die Monatsanalyse? | Hinweis ab dem 1. des Folgemonats, Zwischenstand jederzeit. |
