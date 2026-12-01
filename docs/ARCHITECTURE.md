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
| Grafik | Handgeschriebenes SVG in Svelte-Komponenten | Keine Chart-Bibliothek nötig, volle Kontrolle über die Bargeld-Optik |
| Tests | Vitest, Playwright | Standard im Vite-Umfeld |

Bewusst **nicht**: kein Postgres, kein Redis, kein Next.js/SSR-Framework, kein ORM (bei 3–4 Tabellen reicht SQL), keine CSS-Frameworks mit großem Laufzeitanteil.

## Projektstruktur

```
/
├─ CLAUDE.md
├─ docs/                SPEC.md, ARCHITECTURE.md
├─ shared/              reine Logik + Zod-Schemas (periods.ts, money.ts, denominate.ts, history.ts, analysis.ts)
├─ server/
│  ├─ src/
│  │  ├─ index.ts       Fastify-Start, statische Auslieferung von web/dist
│  │  ├─ db.ts          Verbindung, Migrationen beim Start
│  │  ├─ routes/        budgets, expenses, overview, history, analysis, export, dev-notes
│  └─ migrations/       001_init.sql, ...
├─ web/
│  ├─ src/
│  │  ├─ lib/components/  CashWallet.svelte, Banknote.svelte, Coin.svelte, BudgetCard.svelte, AmountPad.svelte
│  │  ├─ routes/ bzw. pages/
│  └─ public/icons/
├─ scripts/            pull-dev-notes.mjs (Notizen vom Pi → docs/DEV_NOTES.md)
├─ deploy/
│  ├─ finanz-pwa.service        systemd-Unit
│  └─ README.md                  Installation auf dem Pi inkl. tailscale serve
└─ package.json          npm workspaces: shared, server, web
```

## Laufzeit und Deployment

- `npm run build` baut `web/` nach `web/dist` und den Server nach `server/dist`. Der Fastify-Server liefert API und statische Dateien unter einem Port aus (Standard `3000`).
- Konfiguration über Umgebungsvariablen: `PORT`, `DATA_DIR` (Standard `/var/lib/finanz-pwa`), `TZ=Europe/Berlin`. Der Server lauscht nur auf `127.0.0.1`; nach außen geht es ausschließlich über `tailscale serve`.
- systemd-Dienst mit `Restart=always`, eigenem Nutzer, `ReadWritePaths=$DATA_DIR`.
- Bauen am besten auf dem Entwicklungsrechner; auf den Pi kommen nur `dist/` + `npm ci --omit=dev`. Alternativ Docker-Image für `linux/arm64` (optional).

### HTTPS über Tailscale (entschieden)

Service Worker und „Zum Startbildschirm hinzufügen“ brauchen **HTTPS**. Lösung: `tailscale serve --bg https / http://127.0.0.1:3000` auf dem Pi. Das liefert ein echtes Zertifikat für `https://<pi>.<tailnet>.ts.net`, erreichbar von allen eigenen Geräten im Tailnet, nicht aus dem offenen Internet.

## Datenhaltung

- SQLite im WAL-Modus, Datei `$DATA_DIR/finanz.db`.
- Migrationen: nummerierte SQL-Dateien, Tabelle `schema_migrations`, Ausführung beim Start.
- Keine Backup-Funktion in der App (entschieden). Der CSV/JSON-Export dient als manuelle Sicherung; Kolja regelt Backups später selbst.

## Online-only

- Die App funktioniert nur mit Verbindung zum Pi. Kein Offline-Puffer, keine Synchronisation.
- Der Service Worker cacht höchstens die App-Shell für schnelleren Start; ohne Verbindung zeigt die App einen klaren Hinweis „Pi nicht erreichbar“.

## Sicherheit

- Kein Login, keine Sitzungen, keine Nutzerverwaltung (entschieden). Der Schutz ist allein Tailscale.
- Daraus folgt: Server bindet nur an `127.0.0.1`, niemals Port-Forwarding oder `tailscale funnel`.
- Keine Bankzugangsdaten (manuelle Erfassung).
