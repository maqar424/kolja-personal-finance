# CLAUDE.md

Kontext für Claude Code. Diese Datei zuerst lesen, dann `docs/SPEC.md` und `docs/ARCHITECTURE.md`. Die nutzerfreundliche Zusammenfassung steht in `docs/ANFORDERUNGEN.md`, der Startprompt für die erste Session in `docs/STARTPROMPT.md`.

## Zu Beginn jeder Session: Entwicklungsnotizen

Kolja schreibt beim Benutzen der App Änderungswünsche in das Notizfeld der App (SPEC 3.6).
1. `npm run notes:pull` ausführen (holt die offenen Notizen vom Pi nach `docs/DEV_NOTES.md`). Schlägt das fehl, die vorhandene Datei nutzen und das kurz erwähnen.
2. `docs/DEV_NOTES.md` lesen und die Notizen kurz zusammenfassen.
3. Notizen sind **Wünsche, keine Aufträge**: nicht ungefragt umsetzen. Vorschlagen, welche sich in dieser Session anbieten, und auf Koljas OK warten.
4. Am Ende der Session auflisten, welche Notizen (mit #Nummer) erledigt sind, damit Kolja sie in der App abhaken kann. Notizen nicht selbst über die API ändern.

(Solange die App noch nicht existiert, entfällt dieser Abschnitt.)

## ⚠️ Öffentliches Repository

Das Repo `github.com/maqar424/kolja-personal-finance` ist **öffentlich**. Es dürfen **niemals** persönliche Finanzdaten committet werden:
- keine Datenbankdateien (`*.db`, `*.db-wal`, `*.db-shm`, `data/`), keine Exporte, kein `docs/DEV_NOTES.md`, keine `.env`-Dateien (alles in `.gitignore`, nicht daraus entfernen);
- Seeds, Tests und Fixtures nur mit erfundenen Beispieldaten;
- keine Tailscale-Hostnamen/Tailnet-Namen im Code oder in Doku (nur in `.env.local`, Vorlage in `.env.example` mit Platzhaltern);
- vor jedem Commit `git status` prüfen; taucht eine solche Datei auf, abbrechen und Kolja Bescheid geben.

Die Datenbank liegt im Betrieb außerhalb des Repos (`DATA_DIR`, Standard `/var/lib/finanz-pwa`), in der Entwicklung unter `./data/` (ignoriert).

## Projekt

„Finanz-PWA“ (Arbeitstitel): eine schlichte, selbst gehostete Finanz-App für eine Person, die auf einem Raspberry Pi läuft. Ausgaben werden in **Kategorien** erfasst (optional mit **Unterkategorien**); pro Kategorie kann es ein **Budget** geben, muss aber nicht. Mit Budget zeigt die App, was übrig ist, ohne Budget nur, was ausgegeben wurde. Die frühere Bargeld-Visualisierung wurde am 29.12.2026 entfernt (nicht wieder einbauen).

## Leitlinien

- **Einfach bleibt einfach.** Keine Features über `docs/SPEC.md` hinaus ohne Rückfrage. Lieber weniger, dafür gut.
- **Pi-tauglich.** Wenig RAM, wenig CPU, keine schweren Abhängigkeiten. Keine nativen Build-Schritte auf dem Pi, wenn es sich vermeiden lässt.
- **Oberfläche auf Deutsch**, Code, Bezeichner und Commit-Messages auf Englisch.
- **Geld immer in Cent als Integer** speichern und rechnen. Niemals Float für Beträge.
- **Datumslogik** in der Zeitzone `Europe/Berlin`. Periodengrenzen (Monat/Jahr) zentral in einer Funktion berechnen und testen.
- **Entscheidungen** stehen in `docs/SPEC.md` Abschnitt 7 und sind verbindlich. Für die wenigen noch offenen Punkte gilt der dort genannte Standard; solche Stellen im Code mit `// OPEN(Ox):` markieren und in der Zusammenfassung erwähnen.
- **Bewusst weggelassen** (nicht nachrüsten, nicht vorschlagen): Login/PIN, Offline-Modus/Sync, Backup-Funktion, Budget-Übertrag, Einnahmen, Bankimport, andere Währungen.
- **Reine PWA.** Keine native Hülle (Capacitor o. Ä.), kein App-Store, kein dynamisches App-Icon. Nicht vorschlagen.

## Stack (Kurzfassung, Details in `docs/ARCHITECTURE.md`)

- Node.js 22 LTS, TypeScript
- Backend: Fastify + SQLite über `better-sqlite3`, Migrationen als SQL-Dateien
- Frontend: Svelte 5 + Vite, PWA über `vite-plugin-pwa`
- Tests: Vitest (Unit), Playwright (ein paar E2E-Flows)
- Betrieb: ein Docker-Container auf dem Pi (`docker compose`), Port nur auf `127.0.0.1`, erreichbar nur über `tailscale serve`

## Befehle

Node 22 ist auf dem Entwicklungsrechner per nvm installiert (`~/.nvm`).

```
npm install
npm run dev        # Frontend (Vite, :5173) + Backend (:3000) im Watch-Modus, DB in ./data
npm run demo       # wie dev, aber mit erfundenen Beispieldaten in ./data/demo (Historie, Analyse)
npm run build      # Produktions-Build: web/dist + server/dist
npm start          # Produktionsserver (DATA_DIR, PORT aus der Umgebung)
npm test           # Unit- und API-Tests (Vitest)
npm run test:e2e   # Playwright (baut und startet eine frische Instanz auf :3101)
npm run lint       # ESLint + Typecheck (tsc, svelte-check)
npm run format     # Prettier
npm run notes:pull # Entwicklungsnotizen vom Pi holen (FINANZ_URL in .env.local)
docker compose up -d --build   # Container bauen und starten (Betrieb auf dem Pi)
```

Installation auf dem Pi (Docker): `deploy/README.md`. App-Icons neu rendern: `node scripts/render-icons.mjs`.

## Konventionen

- Kleine, gut benannte Module. Geschäftslogik (Perioden, Budget-Historie, Restbetrag, Summen je Unterkategorie, Historie/Durchschnitt, Monatsanalyse) als reine Funktionen in `shared/`, damit Front- und Backend sie teilen und sie leicht testbar sind.
- API unter `/api/...`, JSON, Validierung mit Zod.
- Kein globaler State-Manager nötig; Svelte-Stores bzw. Runes reichen.
- Begriffe: „Kategorie“ ist der Bereich (Haushalt), „Budget“ nur der optionale Betrag einer Kategorie. Im Code entsprechend `category`, `subcategory`, `budgetCents` (null = kein Budget).
- Barrierefreiheit: Grafiken (Füllstandsbalken, Diagramme) brauchen immer auch eine Textalternative.
