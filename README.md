# Persönliche Finanz-PWA

Eine schlichte, selbst gehostete Budget-App für den Raspberry Pi. Jedes Budget wird wie **Bargeld im Portemonnaie** dargestellt, damit man auch beim digitalen Bezahlen sieht, wie viel noch übrig ist.

- Monatliche Budgets (z. B. Haushalt, Vergnügen) und jährliche Budgets (z. B. Urlaub, Klamotten), frei anlegbar
- Ausgaben mit Bewertung „überhaupt nicht notwendig / okay / sehr notwendig“
- Historie, Durchschnitt und Monatsanalyse
- Notizfeld für Entwicklungswünsche, das in die nächste Claude-Code-Session einfließt
- Kein Abo, kein Login, keine Cloud: läuft nur im eigenen Tailnet

> **Status:** Spezifikation steht, die App ist noch nicht gebaut.

## Dokumentation

| Datei | Inhalt |
|---|---|
| [docs/ANFORDERUNGEN.md](docs/ANFORDERUNGEN.md) | Zusammenfassung der Idee und Anforderungen |
| [docs/SPEC.md](docs/SPEC.md) | Fachliche Spezifikation, Datenmodell, API, Entscheidungen |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technik-Stack und Betrieb auf dem Pi |
| [docs/STARTPROMPT.md](docs/STARTPROMPT.md) | Prompt für die erste Claude-Code-Session |
| [CLAUDE.md](CLAUDE.md) | Arbeitsregeln für Claude Code |

## Stack

Node.js 22 · TypeScript · Fastify · SQLite (`better-sqlite3`) · Svelte 5 + Vite · `vite-plugin-pwa`

## Datenschutz

Dieses Repository ist öffentlich. Die Datenbank mit den echten Ausgaben liegt nur auf dem Pi und ist per `.gitignore` ausgeschlossen.
