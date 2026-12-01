# Installation auf dem Raspberry Pi

Ziel: Die App läuft als systemd-Dienst auf dem Pi, lauscht nur auf `127.0.0.1:3000` und ist
ausschließlich über Tailscale per HTTPS erreichbar. Kein Login: Der Schutz ist allein dein Tailnet.

Getestet für Raspberry Pi OS 64-bit (Bookworm) auf Pi 4/5. Platzhalter in spitzen Klammern
(`<pi>`, `<tailnet>`) durch deine Werte ersetzen.

## 1. Einmalig: Pi vorbereiten

```bash
# Node.js 22 LTS (ARM64) über NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs rsync
node -v   # v22.x

# Eigener Systemnutzer und Programmordner
sudo useradd --system --home /opt/finanz-pwa --shell /usr/sbin/nologin finanz
sudo mkdir -p /opt/finanz-pwa
sudo chown "$USER" /opt/finanz-pwa
```

Tailscale installieren und anmelden (falls noch nicht geschehen):

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

In der Tailscale-Admin-Konsole unter **DNS** müssen **MagicDNS** und **HTTPS Certificates**
aktiviert sein.

## 2. Bauen und übertragen (auf dem Entwicklungsrechner)

```bash
npm ci
npm test
npm run build          # baut web/dist und server/dist

rsync -av --delete \
  --exclude node_modules --exclude data --exclude .git --exclude '.env*' \
  --exclude docs/DEV_NOTES.md --exclude test-results --exclude playwright-report \
  ./ <pi>:/opt/finanz-pwa/
```

`--exclude data` ist wichtig: So landet keine Entwicklungs-Datenbank auf dem Pi, und
`--delete` kann nichts außerhalb von `/opt/finanz-pwa` löschen. Die echte Datenbank liegt in
`/var/lib/finanz-pwa` und wird vom Kopieren nie berührt.

## 3. Auf dem Pi: Abhängigkeiten und Dienst

```bash
cd /opt/finanz-pwa
npm ci --omit=dev      # nur Laufzeit-Pakete; better-sqlite3 kommt als fertiges ARM64-Prebuild

sudo cp deploy/finanz-pwa.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now finanz-pwa
systemctl status finanz-pwa
curl -s http://127.0.0.1:3000/api/budgets   # sollte die vier Start-Budgets zeigen
```

Falls `npm ci` für `better-sqlite3` doch kompilieren will (kein Prebuild gefunden), einmalig
`sudo apt-get install -y build-essential python3` und `npm ci --omit=dev` wiederholen.

Logs ansehen: `journalctl -u finanz-pwa -f`

## 4. HTTPS über Tailscale

```bash
sudo tailscale serve --bg 3000
tailscale serve status
```

Das stellt `https://<pi>.<tailnet>.ts.net` mit echtem Zertifikat bereit und leitet auf
`http://127.0.0.1:3000` weiter. Die Einstellung bleibt über Neustarts erhalten.
(Ältere Tailscale-Versionen: `sudo tailscale serve --bg https / http://127.0.0.1:3000`.)

**Niemals** `tailscale funnel` oder eine Portweiterleitung am Router verwenden: Die App hat keinen
Login und darf nicht aus dem offenen Internet erreichbar sein.

## 5. Auf dem Handy installieren

Das Handy muss im selben Tailnet sein (Tailscale-App, angemeldet).

- **iPhone (Safari):** `https://<pi>.<tailnet>.ts.net` öffnen → Teilen → „Zum Home-Bildschirm“.
- **Android (Chrome):** Adresse öffnen → Menü ⋮ → „App installieren“.

Die App startet dann ohne Browserleiste im Vollbild.

## 6. Updates

Schritt 2 wiederholen, dann auf dem Pi:

```bash
cd /opt/finanz-pwa && npm ci --omit=dev && sudo systemctl restart finanz-pwa
```

Datenbank-Migrationen laufen beim Start automatisch. Die App aktualisiert sich auf dem Handy beim
nächsten Öffnen selbst.

## 7. Entwicklungsnotizen abholen

Auf dem Entwicklungsrechner `.env.local` anlegen (wird nicht eingecheckt):

```bash
cp .env.example .env.local
# FINANZ_URL=https://<pi>.<tailnet>.ts.net eintragen
npm run notes:pull
```

## Daten

- Datenbank: `/var/lib/finanz-pwa/finanz.db` (SQLite, WAL-Modus). Bleibt bei Neustarts und
  Updates erhalten.
- Eine Backup-Funktion gibt es bewusst nicht. Für eine eigene Sicherung: Export in der App unter
  „Einstellungen & Export“, oder die Datenbankdatei z. B. mit
  `sqlite3 /var/lib/finanz-pwa/finanz.db ".backup /pfad/zur/sicherung.db"` kopieren.
