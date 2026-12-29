# SPEC – Finanz-PWA

Fachliche Spezifikation für die Umsetzung. Die nutzerfreundliche Zusammenfassung steht in `ANFORDERUNGEN.md`.

## 1. Begriffe

- **Kategorie**: benannter Bereich für Ausgaben, z. B. „Haushalt“, „Anschaffungen“, „Urlaub“. Jede Kategorie hat eine feste **Periode** (`monthly` oder `yearly`) und optional ein **Budget**.
- **Budget**: optionaler fester Betrag einer Kategorie pro Periode. Kategorien ohne Budget zeigen nur, wie viel ausgegeben wurde (reines Tracking). Ein Budget kann jederzeit ergänzt, geändert oder entfernt werden; das gilt ab der aktuellen Periode.
- **Unterkategorie**: optionale feinere Einteilung innerhalb einer Kategorie, z. B. „Drogerie“ in „Haushalt“. Genau eine Ebene, keine tiefere Hierarchie.
- **Periode**: Kalendermonat bzw. Kalenderjahr in `Europe/Berlin`.
- **Ausgabe**: Betrag (Cent, > 0), gehört zu genau einer Kategorie und optional zu einer ihrer Unterkategorien, hat ein Datum. Das Datum bestimmt die Periode.
- **Restbetrag** (nur mit Budget) = Budget der Periode − Summe der Ausgaben in der Periode (kann negativ werden).
- **Soll-Stand heute** (nur mit Budget) = Budget × (verbleibende Tage der Periode inkl. heute / Tage der Periode). Zeigt, wie viel bei gleichmäßigem Ausgeben noch da sein sollte.

## 2. Datenmodell

```
category
  id            INTEGER PK
  name          TEXT NOT NULL            -- "Haushalt", eindeutig unter den aktiven Kategorien
  period        TEXT NOT NULL            -- 'monthly' | 'yearly', nach dem Anlegen fest
  color         TEXT                     -- z. B. '#2e7d32'
  icon          TEXT                     -- Emoji
  sort_order    INTEGER NOT NULL DEFAULT 0
  archived_at   TEXT NULL
  created_at    TEXT NOT NULL

category_budget                           -- Budget über die Zeit, damit Änderungen vergangene Perioden nicht verfälschen
  category_id   INTEGER FK
  valid_from    TEXT NOT NULL            -- erster Tag der Periode, ab der der Eintrag gilt
  amount_cents  INTEGER NULL             -- NULL = ab dieser Periode kein Budget
  -- Jede Kategorie bekommt beim Anlegen einen Eintrag (mit oder ohne Betrag);
  -- der erste Eintrag markiert die erste Periode, in der es die Kategorie gibt.

subcategory
  id            INTEGER PK
  category_id   INTEGER FK NOT NULL
  name          TEXT NOT NULL            -- eindeutig unter den aktiven Unterkategorien der Kategorie
  sort_order    INTEGER NOT NULL DEFAULT 0
  archived_at   TEXT NULL
  created_at    TEXT NOT NULL

expense
  id             INTEGER PK
  category_id    INTEGER FK NOT NULL
  subcategory_id INTEGER FK NULL         -- muss zur Kategorie gehören (zusammengesetzter Fremdschlüssel)
  amount_cents   INTEGER NOT NULL CHECK (amount_cents > 0)
  date           TEXT NOT NULL           -- 'YYYY-MM-DD'
  necessity      INTEGER NOT NULL CHECK (necessity IN (1,2,3))  -- 1 Verzichtbar, 2 Angemessen, 3 Notwendig
  note           TEXT
  created_at     TEXT NOT NULL
  updated_at     TEXT NOT NULL

dev_note                                  -- Entwicklungsnotizen (F11)
  id            INTEGER PK
  text          TEXT NOT NULL
  status        TEXT NOT NULL DEFAULT 'open'   -- 'open' | 'done'
  created_at    TEXT NOT NULL
  done_at       TEXT NULL

settings                                  -- Key/Value für Kleinigkeiten
```

Vorbelegung beim ersten Start (in der App änderbar):

| Kategorie | Periode | Budget | Unterkategorien |
|---|---|---|---|
| Haushalt | monatlich | 200 € | Lebensmittel, Drogerie |
| Anschaffungen | jährlich | ohne | Klamotten, Technik |
| Urlaub | jährlich | 600 € | – |

Es gibt keinen Rollover: Jede Periode startet mit dem vollen Budget, Reste verfallen.

## 3. Bildschirme

### 3.1 Übersicht (Startseite)
- Oben: aktueller Monat, darunter Karten für jede **monatliche Kategorie**, dann ein Abschnitt für **jährliche Kategorien**.
- Karte **mit Budget**: Name, Restbetrag groß als Zahl, „übrig von 300,00 €“, kleiner Hinweis „Soll heute: 210,00 €“, schlanker Füllstandsbalken (grün → gelb → rot je nach Verhältnis Restbetrag zu Soll-Stand heute, mit Markierung für den Soll-Stand). Überzogen: Restbetrag rot mit Minus.
- Karte **ohne Budget**: Name, Ausgaben der Periode groß als Zahl, „im Dezember ausgegeben“ bzw. „2026 ausgegeben“.
- Jede Karte hat einen eigenen **„+“-Button** → Ausgabe in dieser Kategorie erfassen. Es gibt keinen globalen „+“-Button mehr.
- Tap auf die Karte → Detailansicht der Kategorie.

### 3.2 Ausgabe erfassen
- Geöffnet über das „+“ einer Kategorie: Die Kategorie steht fest oben, mit kleinem „ändern“, das die Kategorie-Auswahl öffnet (falls man das falsche „+“ getroffen hat). Ohne Kategorie im Link erscheint direkt die Auswahl.
- Ziffernblock-Eingabe für den Betrag (Eingabe in Cent, rechtsbündig wie beim Kartenterminal).
- Darunter die **Unterkategorien** der Kategorie als Chips, optional, ohne Vorauswahl (erneutes Tippen hebt die Auswahl auf). Ein Chip „+ neu“ legt direkt eine neue Unterkategorie an und wählt sie aus.
- **Notwendigkeit** als drei große Knöpfe: „Verzichtbar“ (hätte nicht sein müssen), „Angemessen“ (im vernünftigen Rahmen), „Notwendig“ (musste sein). Jede Stufe hat ein eigenes Icon: ein dreiteiliger Ring, bei dem so viele Segmente gefüllt sind, wie die Stufe hoch ist (keine Emojis). Keine Vorauswahl, Pflichtfeld. Bewusst gut sichtbar, damit man kurz innehält.
- Datum (Standard heute), Notiz optional.
- Speichern → zurück zur Übersicht; die betroffene Karte wird kurz hervorgehoben.
- Wird eine Ausgabe in eine andere Kategorie verschoben, entfällt ihre Unterkategorie.
- Ziel: „+“ der Kategorie, Betrag, Notwendigkeit, Speichern.

### 3.3 Kategorie-Detail
- Restbetrag mit Füllstandsbalken (mit Budget) bzw. Ausgaben der Periode (ohne Budget).
- **Nach Unterkategorie**: Summe und Anzahl je Unterkategorie in der Periode, größte zuerst, „ohne Unterkategorie“ zuletzt. Nur sichtbar, wenn mindestens eine Ausgabe eine Unterkategorie hat.
- Liste der Ausgaben der Periode (neueste oben) mit Unterkategorie als kleinem Etikett, Tap zum Bearbeiten oder Löschen.
- Umschalten auf vorherige Perioden.

### 3.4 Kategorien verwalten
- **Anlegen**: Name, Periode (monatlich oder jährlich), Budget (mit oder ohne; mit: Betrag pro Periode), Unterkategorien, Farbe/Symbol.
- **Bearbeiten**: Name, Budget (ergänzen, ändern, entfernen), Unterkategorien (hinzufügen, umbenennen, sortieren, entfernen), Farbe/Symbol, Reihenfolge. Die **Periode ist nach dem Anlegen fest** (ein Wechsel monatlich ↔ jährlich würde die Historie unvergleichbar machen). Wer wechseln will, entfernt die Kategorie und legt sie neu an; die App weist im Bearbeiten-Dialog darauf hin.
- **Budget-Änderungen** gelten ab der aktuellen Periode (Eintrag in `category_budget`); vergangene Perioden behalten ihr Budget bzw. „kein Budget“.
- **Entfernen** = archivieren (`archived_at` setzen), nie physisch löschen. Archivierte Kategorien erscheinen nicht mehr in Übersicht und Erfassung, bleiben aber in Historie, Durchschnitt (für ihre aktiven Perioden) und Monatsanalyse vergangener Monate sichtbar, gekennzeichnet als „archiviert“. Eine archivierte Kategorie kann wiederhergestellt werden.
- **Unterkategorien entfernen** = ebenfalls archivieren: Sie verschwinden aus der Auswahl, alte Ausgaben behalten sie. Wird später eine Unterkategorie mit gleichem Namen angelegt, kommt die archivierte zurück.
- Namen sind eindeutig: Kategorien unter den aktiven Kategorien, Unterkategorien innerhalb ihrer Kategorie. Groß-/Kleinschreibung zählt nicht. Höchstens 30 Unterkategorien pro Kategorie.

### 3.5 Historie
- Pro Kategorie eine Zeitleiste der vergangenen Perioden (Monate bzw. Jahre): ausgegeben, dazu Budget und Differenz, wenn es in der Periode ein Budget gab.
- **Über/unter Budget muss auf einen Blick erkennbar sein:** Differenz mit Vorzeichen und Farbe (grün „+23,50 € übrig“, rot „−41,20 € überzogen“), dazu ein deutliches Symbol. Keine Übertragung in die Folgeperiode. Perioden ohne Budget zeigen nur die Ausgaben.
- Einfaches Balkendiagramm (SVG, keine Chart-Bibliothek): ausgegeben je Periode, gestrichelte Linie für das Budget (historisch korrekt aus `category_budget`), nur dort, wo es eines gab.
- Kopfzeile: „X von Y Monaten eingehalten“ (nur Perioden mit Budget zählen).
- **Durchschnitt** je Kategorie: Mittelwert der tatsächlichen Ausgaben der letzten 3 / 6 / 12 abgeschlossenen Perioden (umschaltbar, Standard 6), daneben das aktuelle Budget bzw. „ohne Budget“. Der laufende Monat zählt nicht mit. Perioden vor Anlage der Kategorie zählen nicht.
- Kleiner Hinweis, wenn Durchschnitt und Budget deutlich auseinanderliegen (z. B. > 20 %): „Du gibst im Schnitt 340 € aus, geplant sind 300 €.“ Nur Hinweis, keine automatische Anpassung. Ohne Budget kein Hinweis.

### 3.5a Monatsanalyse
Erreichbar aus der Historie für jeden abgeschlossenen Monat; der laufende Monat als „Zwischenstand“. Ab dem 1. des Folgemonats erscheint auf der Übersicht ein Hinweis „Dein November ist ausgewertet“ (OPEN O18).

Inhalt:
1. **Kategorien**: je monatlicher Kategorie mit Budget eingehalten oder überzogen, mit Betrag; alle anderen Kategorien (jährliche und solche ohne Budget) nur mit ihren Ausgaben im Monat.
2. **Notwendigkeit**: Anteil der Ausgaben (nach Betrag und nach Anzahl) je Stufe, als gestapelter Balken in drei Farben.
3. **Größte verzichtbare Posten** (Top 5, mit Datum, Kategorie, Unterkategorie, Notiz).
4. **Vergleich zum Vormonat**: Gesamtausgaben und Anteil „Verzichtbar“ (± Prozentpunkte).
5. **Fazit**: 2–3 Sätze, regelbasiert aus festen Textbausteinen, z. B. „Alle Budgets eingehalten. 18 % deiner Ausgaben waren verzichtbar, 6 Punkte weniger als im Oktober.“ Freundlich und nüchtern, nicht belehrend. Ohne monatliche Budgets entfällt der Budget-Satz.
6. Optional eine **Note/Ampel** für den Monat aus: Budgets eingehalten und Anteil „Verzichtbar“ (Grenzen in `shared/analysis.ts` als Konstanten, leicht anpassbar).

Die Berechnung ist eine reine Funktion `analyzeMonth(expenses, categories, prevMonth)` in `shared/`.

### 3.6 Entwicklungsnotizen
- Eigener Bereich, erreichbar über das Menü (nicht auf der Übersicht, damit diese aufgeräumt bleibt).
- Großes Textfeld + „Speichern“. Darunter Liste der Notizen, neueste oben, mit Datum.
- Notiz bearbeiten, löschen, als „erledigt“ markieren. Erledigte eingeklappt anzeigen.
- Die Notizen sind reine Notizen: Die App wertet sie nicht aus und ändert sich nicht dadurch.

### 3.7 Einstellungen
- Export CSV/JSON (CSV mit Kategorie und Unterkategorie je Ausgabe). (Kein Login, keine Backup-Funktion.)

## 4. Darstellung

Die frühere Bargeld-Visualisierung (Scheine und Münzen im Portemonnaie) wurde am 29.12.2026 entfernt. Stattdessen:
- Zahlen stehen im Vordergrund: Restbetrag (mit Budget) bzw. Ausgaben der Periode (ohne Budget).
- Ein schlanker **Füllstandsbalken** bei Kategorien mit Budget: grün → gelb → rot je nach Verhältnis Restbetrag zu Soll-Stand heute (`fillLevel` in `shared/budget.ts`), Markierung für den Soll-Stand.
- Jede Grafik (Füllstandsbalken, Diagramme) hat eine Textalternative.
- `prefers-reduced-motion` wird respektiert.

## 5. API

```
GET    /api/overview?date=YYYY-MM-DD                   -> Kategorien der Perioden zu diesem Datum mit Ausgaben, Restbetrag, Soll-Stand
GET    /api/categories?includeArchived=1
POST   /api/categories           { name, period, budgetCents?, color?, icon?, subcategories?: [{ name }] }
PATCH  /api/categories/:id       { name?, budgetCents? (null = kein Budget), color?, icon?, sortOrder?, archived?: false,
                                   subcategories?: [{ id?, name }] }   -- vollständige Liste der aktiven Unterkategorien
DELETE /api/categories/:id                             -> archiviert nur
POST   /api/categories/:id/subcategories  { name }     -> Schnell-Anlage beim Erfassen (bestehende wird zurückgegeben)
GET    /api/categories/:id/expenses?period=2026-12|2026 -> Ausgaben der Periode plus Summen je Unterkategorie
POST   /api/expenses              { categoryId, subcategoryId?, amountCents, necessity, date, note? }
PATCH  /api/expenses/:id
DELETE /api/expenses/:id
GET    /api/history?categoryId=&from=&to=              -> Perioden mit Budget/ausgegeben/Differenz
GET    /api/averages?months=3|6|12                     -> Durchschnitt je Kategorie
GET    /api/analysis/:month                            -> Monatsanalyse, z. B. /api/analysis/2026-11
GET    /api/export.csv | /api/export.json
GET    /api/dev-notes                 ?status=open|done|all
POST   /api/dev-notes                 { text }
PATCH  /api/dev-notes/:id             { text?, status? }
DELETE /api/dev-notes/:id
GET    /api/dev-notes.md              -> offene Notizen als Markdown (für Claude Code)
```

## 6. Akzeptanzkriterien

1. Auf dem Handy als App installierbar, startet im Vollbild.
2. Budget von Haushalt auf 300 € setzen, 112,60 € über das „+“ der Haushalt-Karte erfassen → Übersicht zeigt 187,40 € übrig als Zahl und im Füllstandsbalken.
3. Am 1. des Folgemonats zeigt Haushalt wieder 300 €; Urlaub (jährlich) läuft weiter.
4. Ausgabe bearbeiten/löschen aktualisiert Zahl und Balken sofort.
5. Neustart des Pi: Daten bleiben erhalten, Dienst startet automatisch.
6. Die App ist über die Tailscale-Adresse per HTTPS erreichbar und ohne Login nutzbar.
7. Notiz in der App erfassen → `npm run notes:pull` auf dem Entwicklungsrechner schreibt sie nach `docs/DEV_NOTES.md`.
8. Budget „Haushalt“ von 300 € auf 350 € ändern → vergangene Monate in der Historie zeigen weiterhin 300 € als Budget.
9. Ausgabe ohne Notwendigkeits-Bewertung lässt sich nicht speichern.
10. Monatsanalyse für einen Testmonat zeigt korrekte Anteile je Notwendigkeitsstufe und Top-Posten (Unit-Test für `analyzeMonth`).
11. Durchschnitt über 6 Monate stimmt mit Handrechnung überein, laufender Monat ausgeschlossen.
12. Eine Kategorie ohne Budget zeigt die Ausgaben der Periode, ohne Restbetrag. Ein später ergänztes oder entferntes Budget gilt ab der aktuellen Periode; frühere Perioden bleiben unverändert.
13. Beim Erfassen lässt sich eine Unterkategorie wählen oder neu anlegen, muss aber nicht; die Detailansicht zeigt die Summen je Unterkategorie.

## 6a. Entwicklungsnotizen → Claude Code

- `GET /api/dev-notes.md` liefert offene Notizen als Markdown-Liste (`- [#12, 2026-12-03] Text`).
- Kein Token nötig (keine Anmeldung, Zugriff über Tailscale). Die Pi-URL steht in `.env.local` (in `.gitignore`): `FINANZ_URL`, z. B. `https://raspberrypi.<tailnet>.ts.net`.
- `npm run notes:pull` (Skript `scripts/pull-dev-notes.mjs`) holt die Datei und schreibt `docs/DEV_NOTES.md` mit Zeitstempel. Ist der Pi nicht erreichbar, bleibt die alte Datei bestehen und das Skript gibt eine Warnung aus.
- `docs/DEV_NOTES.md` wird **nicht** eingecheckt (steht in `.gitignore`), weil das Repo öffentlich ist und Notizen persönliche Details enthalten können.

## 7. Entscheidungen und offene Punkte

Gleiche Nummerierung wie in `ANFORDERUNGEN.md`. Stand 29.12.2026.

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
| O23 | Umbau Dezember 2026 | Datenbank neu aufgesetzt (Kategorien statt Budgets), bisherige Daten werden nicht übernommen. Die App startet nicht mit einer Datenbank im alten Schema. |
| – | App-Form | Reine PWA, keine native Hülle, kein App-Store, kein dynamisches App-Icon. |
| – | Euro | Alle Beträge in Euro, keine anderen Währungen. |

**Vorbelegung (in der App änderbar):** Haushalt (monatlich, 200 €), Anschaffungen (jährlich, ohne Budget), Urlaub (jährlich, 600 €), siehe Abschnitt 2.

### Noch offen (mit Standard, der bis zur Entscheidung gilt)

| # | Frage | Standard |
|---|---|---|
| O13 | Wie kommen die Entwicklungsnotizen zu Claude Code? | `npm run notes:pull` holt sie per HTTP über Tailscale nach `docs/DEV_NOTES.md` (kein Token nötig, da keine Anmeldung). |
| O14 | Wer markiert Notizen als erledigt? | Kolja in der App; Claude Code nennt nur, was erledigt ist. |
| O15 | Notwendigkeit Pflicht? | Ja, ohne Vorauswahl. |
| O16 | Anzahl Stufen | 3: Verzichtbar / Angemessen / Notwendig (bis 29.12.2026: „überhaupt nicht notwendig / okay / sehr notwendig“). |
| O18 | Wann erscheint die Monatsanalyse? | Hinweis ab dem 1. des Folgemonats, Zwischenstand jederzeit. |
