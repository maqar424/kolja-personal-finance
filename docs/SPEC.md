# SPEC – Finanz-PWA

Fachliche Spezifikation für die Umsetzung. Die nutzerfreundliche Zusammenfassung steht in `ANFORDERUNGEN.md`.

## 1. Begriffe

- **Budget**: benannter Topf mit festem Betrag pro **Periode**. Periode ist `monthly` oder `yearly`.
- **Periode**: Kalendermonat bzw. Kalenderjahr in `Europe/Berlin`.
- **Ausgabe**: Betrag (Cent, > 0), gehört zu genau einem Budget, hat ein Datum. Das Datum bestimmt die Periode.
- **Restbetrag** = Budgetbetrag der Periode − Summe der Ausgaben in der Periode (kann negativ werden).
- **Soll-Stand heute** = Budgetbetrag × (verbleibende Tage der Periode inkl. heute / Tage der Periode). Zeigt, wie viel bei gleichmäßigem Ausgeben noch da sein sollte.

## 2. Datenmodell

```
budget
  id            INTEGER PK
  name          TEXT NOT NULL            -- "Haushalt"
  period        TEXT NOT NULL            -- 'monthly' | 'yearly'
  amount_cents  INTEGER NOT NULL         -- 30000 = 300,00 €
  color         TEXT                     -- z. B. '#2e7d32'
  icon          TEXT                     -- Emoji oder Icon-Name
  sort_order    INTEGER NOT NULL DEFAULT 0
  archived_at   TEXT NULL
  created_at    TEXT NOT NULL

budget_amount_history                     -- damit Betragsänderungen vergangene Perioden nicht verfälschen
  budget_id     INTEGER FK
  valid_from    TEXT NOT NULL            -- erster Tag der Periode, ab der der Betrag gilt
  amount_cents  INTEGER NOT NULL

expense
  id            INTEGER PK
  budget_id     INTEGER FK NOT NULL
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0)
  date          TEXT NOT NULL            -- 'YYYY-MM-DD'
  necessity     INTEGER NOT NULL CHECK (necessity IN (1,2,3))  -- 1 überhaupt nicht notwendig, 2 okay, 3 sehr notwendig
  note          TEXT
  created_at    TEXT NOT NULL
  updated_at    TEXT NOT NULL

dev_note                                  -- Entwicklungsnotizen (F11)
  id            INTEGER PK
  text          TEXT NOT NULL
  status        TEXT NOT NULL DEFAULT 'open'   -- 'open' | 'done'
  created_at    TEXT NOT NULL
  done_at       TEXT NULL

settings                                  -- Key/Value für Kleinigkeiten (z. B. Standardzeitraum für Durchschnitt)
```

Vorbelegung beim ersten Start (Studenten-Budget): Haushalt (monatlich, 200 €), Vergnügen (monatlich, 80 €), Klamotten (jährlich, 360 €), Urlaub (jährlich, 600 €). In der App änderbar.

Es gibt keinen Rollover: Jede Periode startet mit dem vollen Budgetbetrag, Reste verfallen.

## 3. Bildschirme

### 3.1 Übersicht (Startseite)
- Oben: aktueller Monat, darunter Karten für jedes **Monatsbudget**, dann ein Abschnitt für **Jahresbudgets**.
- Jede Karte: Name, Bargeld-Visualisierung (siehe 4), Restbetrag groß als Zahl, „von 300,00 €“, kleiner Hinweis „Soll heute: 210,00 €“.
- Tap auf Karte → Detailansicht des Budgets.
- Großer schwebender „+“-Button → Ausgabe erfassen.

### 3.2 Ausgabe erfassen
- Ziffernblock-Eingabe für den Betrag (Eingabe in Cent, rechtsbündig wie beim Kartenterminal).
- Budget als große Auswahlknöpfe (zuletzt genutztes vorausgewählt).
- **Notwendigkeit** als drei große Knöpfe: „überhaupt nicht notwendig“, „okay“, „sehr notwendig“ (mit Farbe/Symbol, z. B. 🙈 / 👌 / ✅). Keine Vorauswahl, Pflichtfeld. Bewusst gut sichtbar, damit man kurz innehält.
- Datum (Standard heute), Notiz optional.
- Speichern → zurück zur Übersicht mit kurzer Animation: Scheine/Münzen verschwinden aus dem Portemonnaie.
- Ziel: max. 4 Taps plus Betragseingabe.

### 3.3 Budget-Detail
- Visualisierung groß, Liste der Ausgaben der Periode (neueste oben), Wischen/Tap zum Bearbeiten oder Löschen.
- Umschalten auf vorherige Perioden.

### 3.4 Kategorien (Budgets) verwalten
- **Anlegen**: Name, Betrag, Periode (monatlich oder jährlich), Farbe/Symbol.
- **Bearbeiten**: Name, Betrag, Farbe/Symbol, Reihenfolge. Die **Periode ist nach dem Anlegen fest** (ein Wechsel monatlich ↔ jährlich würde die Historie unvergleichbar machen). Wer wechseln will, entfernt die Kategorie und legt sie neu an; die App weist im Bearbeiten-Dialog darauf hin.
- **Entfernen** = archivieren (`archived_at` setzen), nie physisch löschen. Archivierte Kategorien erscheinen nicht mehr in Übersicht und Erfassung, bleiben aber in Historie, Durchschnitt (für ihre aktiven Perioden) und Monatsanalyse vergangener Monate sichtbar, gekennzeichnet als „archiviert“. Eine archivierte Kategorie kann wiederhergestellt werden.
- Der Name muss unter den aktiven Kategorien eindeutig sein.
- Betragsänderung gilt ab der aktuellen Periode (Eintrag in `budget_amount_history`).

### 3.5 Historie
- Pro Budget eine Zeitleiste der vergangenen Perioden (Monate bzw. Jahre): geplant, ausgegeben, Differenz.
- **Über/unter Budget muss auf einen Blick erkennbar sein:** Differenz mit Vorzeichen und Farbe (grün „+23,50 € übrig“, rot „−41,20 € überzogen“), dazu ein deutliches Symbol. Keine Übertragung in die Folgeperiode.
- Einfaches Balkendiagramm (SVG, keine Chart-Bibliothek): ausgegeben je Monat, Linie für den geplanten Betrag (historisch korrekt aus `budget_amount_history`).
- Kopfzeile: „X von Y Monaten eingehalten“.
- **Durchschnitt** je Budget: Mittelwert der tatsächlichen Ausgaben der letzten 3 / 6 / 12 abgeschlossenen Perioden (umschaltbar, Standard 6), daneben der aktuelle Budgetbetrag. Der laufende Monat zählt nicht mit. Perioden vor Anlage des Budgets zählen nicht.
- Kleiner Hinweis, wenn Durchschnitt und Budget deutlich auseinanderliegen (z. B. > 20 %): „Du gibst im Schnitt 340 € aus, geplant sind 300 €.“ Nur Hinweis, keine automatische Anpassung.

### 3.5a Monatsanalyse
Erreichbar aus der Historie für jeden abgeschlossenen Monat; der laufende Monat als „Zwischenstand“. Ab dem 1. des Folgemonats erscheint auf der Übersicht ein Hinweis „Dein November ist ausgewertet“ (OPEN O18).

Inhalt:
1. **Budgets**: je Monatsbudget eingehalten oder überzogen, mit Betrag.
2. **Notwendigkeit**: Anteil der Ausgaben (nach Betrag und nach Anzahl) je Stufe, als gestapelter Balken in drei Farben.
3. **Größte „überhaupt nicht notwendig“-Posten** (Top 5, mit Datum, Budget, Notiz).
4. **Vergleich zum Vormonat**: Gesamtausgaben und Anteil „nicht notwendig“ (± Prozentpunkte).
5. **Fazit**: 2–3 Sätze, regelbasiert aus festen Textbausteinen, z. B. „Alle Budgets eingehalten. 18 % deiner Ausgaben waren nicht notwendig, 6 Punkte weniger als im Oktober.“ Freundlich und nüchtern, nicht belehrend.
6. Optional eine **Note/Ampel** für den Monat aus: Budgets eingehalten und Anteil „nicht notwendig“ (Grenzen in `shared/analysis.ts` als Konstanten, leicht anpassbar).

Die Berechnung ist eine reine Funktion `analyzeMonth(expenses, budgets, prevMonth)` in `shared/`.

Jahresbudgets (Urlaub) erscheinen in der Monatsanalyse nur mit ihren Ausgaben des Monats, nicht mit „eingehalten“; ihre Einhaltung wird in der Jahreshistorie bewertet.

### 3.6 Entwicklungsnotizen
- Eigener Bereich, erreichbar über das Menü (nicht auf der Übersicht, damit diese aufgeräumt bleibt).
- Großes Textfeld + „Speichern“. Darunter Liste der Notizen, neueste oben, mit Datum.
- Notiz bearbeiten, löschen, als „erledigt“ markieren. Erledigte eingeklappt anzeigen.
- Die Notizen sind reine Notizen: Die App wertet sie nicht aus und ändert sich nicht dadurch.

### 3.7 Einstellungen
- Export CSV/JSON. (Kein Login, keine Backup-Funktion.)

## 4. Bargeld-Visualisierung (Kern-USP)

Ziel: Der Restbetrag soll sich anfühlen wie Bargeld, das man sieht.

Standardumsetzung (Feinschliff nach dem ersten Prototyp mit Kolja):
- Der Restbetrag wird **in Euro-Stückelung** zerlegt (gierig): Scheine 500/200/100/50/20/10/5, Münzen 2/1/0,50/0,20/0,10/0,05/0,02/0,01. Reine Funktion `denominate(cents) -> {value, count}[]` in `shared/`.
- Darstellung als SVG: Scheine als leicht versetzte Stapel, Münzen als kleine Kreise daneben. Eigene, schlichte Grafiken in Euro-Farben (keine Originalbanknoten-Bilder).
- Damit die Grafik bei großen Beträgen (z. B. Urlaub mit 600 € oder mehr) nicht unübersichtlich wird: ab einer Grenze Stapel mit Zahl „×3“ anzeigen statt jeden Schein einzeln.
- Zusätzlich ein **Füllstandsbalken** unter der Grafik: grün → gelb → rot je nach Verhältnis Restbetrag zu Soll-Stand heute. Markierung für den Soll-Stand.
- Überzogen: leeres Portemonnaie plus roter „Schuldschein“ mit dem Minusbetrag.
- Animation beim Erfassen einer Ausgabe: die betroffenen Scheine/Münzen gleiten heraus. `prefers-reduced-motion` respektieren.
- Textalternative mit Restbetrag immer vorhanden.

## 5. API (Vorschlag)

```
GET    /api/overview?date=YYYY-MM-DD                  -> Budgets der Perioden zu diesem Datum mit Restbetrag, Soll-Stand
GET    /api/budgets
POST   /api/budgets
PATCH  /api/budgets/:id
DELETE /api/budgets/:id                               -> archiviert nur
GET    /api/budgets/:id/expenses?period=2026-12|2026
POST   /api/expenses              { budgetId, amountCents, necessity, date, note? }
PATCH  /api/expenses/:id
DELETE /api/expenses/:id
GET    /api/history?budgetId=&from=&to=              -> Perioden mit geplant/ausgegeben/Differenz
GET    /api/averages?months=3|6|12                   -> Durchschnitt je Budget
GET    /api/analysis/:month                          -> Monatsanalyse, z. B. /api/analysis/2026-11
GET    /api/export.csv | /api/export.json
GET    /api/dev-notes                 ?status=open|done|all
POST   /api/dev-notes                 { text }
PATCH  /api/dev-notes/:id             { text?, status? }
DELETE /api/dev-notes/:id
GET    /api/dev-notes.md              -> offene Notizen als Markdown (für Claude Code)
```

## 6. Akzeptanzkriterien MVP

1. Auf dem Handy als App installierbar, startet im Vollbild.
2. Haushalt 300 € anlegen, 112,60 € Ausgabe erfassen → Übersicht zeigt 187,40 € als Scheine/Münzen und Zahl.
3. Am 1. des Folgemonats zeigt Haushalt wieder 300 €; Urlaub (jährlich) läuft weiter.
4. Ausgabe bearbeiten/löschen aktualisiert die Grafik sofort.
5. Neustart des Pi: Daten bleiben erhalten, Dienst startet automatisch.
6. Die App ist über die Tailscale-Adresse per HTTPS erreichbar und ohne Login nutzbar.
7. Notiz in der App erfassen → `npm run notes:pull` auf dem Entwicklungsrechner schreibt sie nach `docs/DEV_NOTES.md`.
8. Budget „Haushalt“ von 300 € auf 350 € ändern → vergangene Monate in der Historie zeigen weiterhin 300 € als geplant.
9. Ausgabe ohne Notwendigkeits-Bewertung lässt sich nicht speichern.
10. Monatsanalyse für einen Testmonat zeigt korrekte Anteile je Notwendigkeitsstufe und Top-Posten (Unit-Test für `analyzeMonth`).
11. Durchschnitt über 6 Monate stimmt mit Handrechnung überein, laufender Monat ausgeschlossen.

## 6a. Entwicklungsnotizen → Claude Code

- `GET /api/dev-notes.md` liefert offene Notizen als Markdown-Liste (`- [#12, 2026-12-03] Text`).
- Kein Token nötig (keine Anmeldung, Zugriff über Tailscale). Die Pi-URL steht in `.env.local` (in `.gitignore`): `FINANZ_URL`, z. B. `https://raspberrypi.<tailnet>.ts.net`.
- `npm run notes:pull` (Skript `scripts/pull-dev-notes.mjs`) holt die Datei und schreibt `docs/DEV_NOTES.md` mit Zeitstempel. Ist der Pi nicht erreichbar, bleibt die alte Datei bestehen und das Skript gibt eine Warnung aus.
- `docs/DEV_NOTES.md` wird **nicht** eingecheckt (steht in `.gitignore`), weil das Repo öffentlich ist und Notizen persönliche Details enthalten können.

## 7. Entscheidungen und offene Punkte

Gleiche Nummerierung wie in `ANFORDERUNGEN.md`. Stand 01.12.2026.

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
