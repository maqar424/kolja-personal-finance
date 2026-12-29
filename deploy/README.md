# Installation auf dem Raspberry Pi (Docker)

Ziel: Die App läuft in **einem Docker-Container** auf dem Pi. Der Container ist nur über
`127.0.0.1:3000` des Pi erreichbar; nach außen geht es ausschließlich über `tailscale serve`
(HTTPS, nur im eigenen Tailnet). Kein Login: Der Schutz ist allein dein Tailnet.

Für Raspberry Pi OS 64-bit (Bookworm) auf Pi 4/5. Platzhalter in spitzen Klammern (`<pi>`,
`<tailnet>`) durch deine Werte ersetzen.

```
Handy ──(Tailnet, HTTPS)──> tailscale serve (Pi-Host) ──> 127.0.0.1:3000 ──> Container finanz-pwa
                                                                              └─ Volume finanz-pwa-data (SQLite)
```

## 1. Einmalig: Pi vorbereiten

Docker installieren:

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # danach einmal ab- und wieder anmelden
docker compose version             # Compose-Plugin ist dabei
```

Docker startet beim Booten automatisch (`systemctl is-enabled docker` → `enabled`).

Einen Ordner für die Datenbank musst du nicht anlegen: Docker legt beim ersten Start das Volume
`finanz-pwa-data` selbst an, mit den richtigen Rechten.

Tailscale auf dem Pi (nicht im Container) installieren und anmelden, falls noch nicht geschehen:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

In der Tailscale-Admin-Konsole unter **DNS** müssen **MagicDNS** und **HTTPS Certificates**
aktiviert sein.

## 2. Code holen und Container starten

Das Repository enthält keine persönlichen Daten und kann direkt auf den Pi geklont werden:

```bash
git clone https://github.com/maqar424/kolja-personal-finance.git ~/finanz-pwa
cd ~/finanz-pwa
docker compose up -d --build
```

Der erste Build dauert auf dem Pi einige Minuten. Danach:

```bash
docker compose ps                                  # Status sollte "healthy" werden
curl -s http://127.0.0.1:3000/api/categories       # zeigt die drei Start-Kategorien
docker compose logs -f                             # Logs ansehen
```

Der Container startet nach einem Neustart des Pi automatisch wieder (`restart: unless-stopped`).

## 3. HTTPS über Tailscale

```bash
sudo tailscale serve --bg 3000
tailscale serve status
```

Das stellt `https://<pi>.<tailnet>.ts.net` mit echtem Zertifikat bereit und leitet auf
`http://127.0.0.1:3000` weiter. Die Einstellung bleibt über Neustarts erhalten.
(Ältere Tailscale-Versionen: `sudo tailscale serve --bg https / http://127.0.0.1:3000`.)

**Läuft auf dem Pi schon ein anderer Dienst über `tailscale serve`?** Dann nicht den Befehl oben
verwenden (er würde Port 443 überschreiben), sondern einen eigenen HTTPS-Port nehmen:

```bash
tailscale serve status                       # welche Ports sind schon belegt?
sudo tailscale serve --bg --https=8443 3000  # App unter https://<pi>.<tailnet>.ts.net:8443
```

Einen Unterpfad (`--set-path`) bitte nicht verwenden, die App muss unter `/` laufen. Nur die App
wieder entfernen: `sudo tailscale serve --https=8443 off`.

**Niemals** `tailscale funnel`, eine Portweiterleitung am Router oder eine andere Port-Freigabe in
`docker-compose.yml` (z. B. `3000:3000` ohne `127.0.0.1:`) verwenden: Die App hat keinen Login und
darf nicht aus dem offenen Internet oder dem Heimnetz erreichbar sein.

## 4. Auf dem Handy installieren

Das Handy muss im selben Tailnet sein (Tailscale-App, angemeldet).

- **iPhone (Safari):** `https://<pi>.<tailnet>.ts.net` öffnen → Teilen → „Zum Home-Bildschirm“.
- **Android (Chrome):** Adresse öffnen → Menü ⋮ → „App installieren“.

Die App startet dann ohne Browserleiste.

## 5. Updates

```bash
cd ~/finanz-pwa
git pull
docker compose up -d --build
docker image prune -f        # alte Images aufräumen
```

Datenbank-Migrationen laufen beim Start automatisch. Die App aktualisiert sich auf dem Handy beim
nächsten Öffnen selbst.

### Einmalig: Umstieg auf Kategorien (Dezember 2026)

Mit dem Umbau von Budgets auf Kategorien wurde die Datenbank neu aufgesetzt; die bisherigen Daten
werden **nicht** übernommen. Startet die neue Version mit der alten Datenbank, bricht sie mit dem
Hinweis „Die Datenbank stammt aus einer älteren Version …“ ab (`docker compose logs`). Dann einmal
die alte Datenbank löschen und neu starten:

```bash
cd ~/finanz-pwa
# optional vorher sichern: docker cp finanz-pwa:/data/finanz.db ./finanz-alt.db
git pull
docker compose down -v        # löscht das Volume finanz-pwa-data mit der alten Datenbank
docker compose up -d --build
```

Die App startet danach mit den Start-Kategorien (Haushalt, Anschaffungen, Urlaub).

## 6. Entwicklungsnotizen abholen

Auf dem Entwicklungsrechner `.env.local` anlegen (wird nicht eingecheckt):

```bash
cp .env.example .env.local
# FINANZ_URL=https://<pi>.<tailnet>.ts.net eintragen
npm run notes:pull
```

## Konfiguration

In `docker-compose.yml` über Umgebungsvariablen (z. B. in einer `.env`-Datei neben der
Compose-Datei, wird nicht eingecheckt):

| Variable | Standard | Bedeutung |
|---|---|---|
| `FINANZ_PORT` | `3000` | Port auf `127.0.0.1` des Pi |

Der Container selbst ist schreibgeschützt (`read_only`), läuft ohne Root-Rechte und ohne
Linux-Capabilities; geschrieben wird nur in den Datenordner.

### Speicher

Node begrenzt seinen Speicher im Container selbst (`NODE_OPTIONS=--max-old-space-size=192` im
`Dockerfile`); die App braucht im Betrieb etwa 30–60 MB. Ein Docker-Speicherlimit (`mem_limit`)
ist bewusst nicht gesetzt: Raspberry Pi OS schaltet die nötige Kernel-Funktion (Memory-cgroup)
standardmäßig ab, Docker würde es mit der Warnung „Your kernel does not support memory limit
capabilities“ ignorieren.

Wer trotzdem eine harte Grenze möchte: in `/boot/firmware/cmdline.txt` ans Ende der (einzigen)
Zeile ` cgroup_enable=memory cgroup_memory=1` anhängen, neu starten, prüfen mit
`docker info | grep -i "memory limit"` (keine Warnung mehr) und dann in `docker-compose.yml` beim
Dienst `mem_limit: 300m` ergänzen.

## Daten

- Datenbank: `finanz.db` (SQLite, WAL-Modus) im Docker-Volume `finanz-pwa-data`. Bleibt bei
  Neustarts, Updates und beim Neubau des Containers erhalten (auch bei `docker compose down`).
  Gelöscht wird sie nur mit `docker compose down -v` oder `docker volume rm finanz-pwa-data`.
- Wo das Volume auf dem Pi liegt: `docker volume inspect finanz-pwa-data` (Feld `Mountpoint`,
  meist `/var/lib/docker/volumes/finanz-pwa-data/_data`, nur mit `sudo` lesbar).
- Eine Backup-Funktion gibt es bewusst nicht. Für eine eigene Sicherung: Export in der App unter
  „Einstellungen & Export“, oder bei gestopptem Container (`docker compose stop`) die Datenbank
  herauskopieren: `docker cp finanz-pwa:/data/finanz.db ./finanz.db`.
