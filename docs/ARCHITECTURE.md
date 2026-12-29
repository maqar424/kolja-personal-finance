# ARCHITECTURE – Finanz-PWA

## Ziele

- Läuft dauerhaft auf einem Raspberry Pi (Pi 4/5 empfohlen, Pi 3B+ sollte reichen) mit Raspberry Pi OS 64-bit.
- Ein einziger Prozess, eine einzige Datenbankdatei, kaum Wartung.
- Wenige, verbreitete Abhängigkeiten.

## Stack und Begründung

| Bereich | Wahl | Warum |
|---|---|---|
| Laufzeit | Node.js 22 LTS (ARM64) | Ein Ökosystem für Front- und Backend, gut auf dem Pi verfügbar |
| Sprache | TypeScript | Sicherheit bei Geld- und Datumslogik |
| Backend | Fastify | Schnell, klein, gute Validierung/Plugins |
| Datenbank | SQLite via `better-sqlite3` (WAL-Modus) | Keine separate DB, eine Datei, einfach zu sichern; Prebuilds für ARM64 vorhanden |
| Validierung | Zod (geteilt zwischen Client und Server) | Ein Schema für beide Seiten |
| Frontend | Svelte 5 + Vite | Sehr kleines Bundle, schnell auf schwachen Handys und dem Pi |
| PWA | `vite-plugin-pwa` | Manifest und minimaler Service Worker (nur für Installierbarkeit, kein Offline-Betrieb) |
| Grafik | Handgeschriebenes SVG/CSS in Svelte-Komponenten | Keine Chart-Bibliothek nötig für Füllstandsbalken und Verlaufsdiagramm |
| Tests | Vitest, Playwright | Standard im Vite-Umfeld |
| Betrieb | Docker (ein Container, `docker compose`) | Reproduzierbar, einfache Updates, Pi-Host bleibt sauber |

Bewusst **nicht**: kein Postgres, kein Redis, kein Next.js/SSR-Framework, kein ORM (bei einer Handvoll Tabellen reicht SQL), keine CSS-Frameworks mit großem Laufzeitanteil.

## Projektstruktur

```
/
├─ CLAUDE.md
├─ docs/                SPEC.md, ARCHITECTURE.md
├─ shared/              reine Logik + Zod-Schemas (periods.ts, money.ts, budget.ts, category.ts, history.ts, analysis.ts)
├─ server/
│  ├─ src/
│  │  ├─ index.ts       Fastify-Start, statische Auslieferung von web/dist
│  │  ├─ db.ts          Verbindung, Migrationen beim Start
│  │  ├─ routes/        categories, expenses, overview, history, analysis, export, dev-notes
│  └─ migrations/       001_init.sql, ...
├─ web/
│  ├─ src/
│  │  ├─ lib/components/  CategoryCard.svelte, FillBar.svelte, AmountPad.svelte, SubcategoryPicker.svelte, …
│  │  ├─ routes/ bzw. pages/
│  └─ public/icons/
├─ scripts/            pull-dev-notes.mjs (Notizen vom Pi → docs/DEV_NOTES.md)
├─ deploy/
│  └─ README.md                  Installation auf dem Pi (Docker) inkl. tailscale serve
├─ Dockerfile            Multi-Stage-Build: Web + Server in einem Image
├─ docker-compose.yml    Dienst auf dem Pi (Port nur 127.0.0.1, Datenordner als Volume)
└─ package.json          npm workspaces: shared, server, web
```

## Laufzeit und Deployment

- `npm run build` baut `web/` nach `web/dist` und den Server nach `server/dist`. Der Fastify-Server liefert API und statische Dateien unter einem Port aus (Standard `3000`).
- **Betrieb in Docker (entschieden):** Ein Container (`Dockerfile`, Multi-Stage auf `node:22-bookworm-slim`) mit Server und gebauter Web-App, gestartet über `docker compose up -d --build` direkt auf dem Pi (linux/arm64). `restart: unless-stopped` sorgt für den automatischen Start nach einem Neustart.
- Konfiguration über Umgebungsvariablen: `PORT`, `HOST` (Standard `127.0.0.1`, im Container `0.0.0.0`), `DATA_DIR` (Standard `/var/lib/finanz-pwa`, im Container `/data`), `TZ=Europe/Berlin`.
- Der Container veröffentlicht den Port nur auf `127.0.0.1` des Pi; nach außen geht es ausschließlich über `tailscale serve` auf dem Host. Die Datenbank liegt im benannten Docker-Volume `finanz-pwa-data` (Docker setzt die Rechte selbst, keine Vorbereitung auf dem Host nötig).
- Container-Härtung: Nicht-Root-Nutzer, schreibgeschütztes Dateisystem, keine Capabilities, `no-new-privileges`, Speicherlimit.
- Abhängigkeiten werden mit `npm ci --ignore-scripts` installiert: `better-sqlite3` bringt fertige Binaries für linux-x64/arm64 mit, es wird nichts kompiliert.

### HTTPS über Tailscale (entschieden)

Service Worker und „Zum Startbildschirm hinzufügen“ brauchen **HTTPS**. Lösung: `tailscale serve --bg https / http://127.0.0.1:3000` auf dem Pi. Das liefert ein echtes Zertifikat für `https://<pi>.<tailnet>.ts.net`, erreichbar von allen eigenen Geräten im Tailnet, nicht aus dem offenen Internet.

## Datenhaltung

- SQLite im WAL-Modus, Datei `$DATA_DIR/finanz.db`.
- Migrationen: nummerierte SQL-Dateien, Tabelle `schema_migrations`, Ausführung beim Start.
- Beim Umbau auf Kategorien (Dezember 2026) wurde das Schema neu aufgesetzt (`001_init.sql`), ohne Datenübernahme. Findet der Server eine Datenbank im alten Schema (Tabelle `budget`), bricht er mit einem Hinweis ab, statt sie zu verändern; die alte Datenbank muss einmal gelöscht werden (`deploy/README.md`).
- Keine Backup-Funktion in der App (entschieden). Der CSV/JSON-Export dient als manuelle Sicherung; Kolja regelt Backups später selbst.

## Online-only

- Die App funktioniert nur mit Verbindung zum Pi. Kein Offline-Puffer, keine Synchronisation.
- Der Service Worker cacht höchstens die App-Shell für schnelleren Start; ohne Verbindung zeigt die App einen klaren Hinweis „Pi nicht erreichbar“.

## Sicherheit

- Kein Login, keine Sitzungen, keine Nutzerverwaltung (entschieden). Der Schutz ist allein Tailscale.
- Daraus folgt: Der Dienst ist nur auf `127.0.0.1` des Pi erreichbar (Container-Port nur dort veröffentlicht), niemals Port-Forwarding oder `tailscale funnel`.
- Keine Bankzugangsdaten (manuelle Erfassung).
