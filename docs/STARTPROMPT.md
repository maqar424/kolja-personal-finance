# Startprompt für Claude Code

> **Historisch:** Prompt der allerersten Session. Seit dem 29.12.2026 gibt es keine Bargeld-Visualisierung mehr, aus Budgets wurden Kategorien mit optionalem Budget und Unterkategorien. Maßgeblich sind `SPEC.md` und `ANFORDERUNGEN.md`.


Vorgehen: Im Repo-Ordner `claude` starten und den folgenden Text einfügen. Die Entscheidungen stehen in `docs/SPEC.md` Abschnitt 7; für die wenigen offenen Punkte nimmt Claude Code den dort genannten Standard.

---

```
Wir bauen die Finanz-PWA aus diesem Repository. Lies zuerst CLAUDE.md, dann docs/SPEC.md und docs/ARCHITECTURE.md vollständig.

Ziel dieser Sitzung: ein lauffähiger MVP gemäß SPEC Abschnitt 6 (Akzeptanzkriterien), mit dem in ARCHITECTURE.md beschriebenen Stack.

Vorgehen:
1. Stell mir zuerst einen kurzen Umsetzungsplan vor (Meilensteine, max. 10 Punkte) und nenne die noch offenen Punkte aus SPEC Abschnitt 7, bei denen du den Standard übernimmst. Warte auf mein OK.
2. Setze dann in dieser Reihenfolge um, jeweils mit Tests und einem Commit pro Schritt:
   a. Monorepo-Gerüst (npm workspaces: shared, server, web), Lint, Vitest.
   b. shared/: Geldformatierung (de-DE), Periodenberechnung (Europe/Berlin), Restbetrag, Soll-Stand heute, denominate(), Historie/Durchschnitt, analyzeMonth() – mit gründlichen Unit-Tests inkl. Monats-/Jahreswechsel und Sommerzeit.
   c. server/: SQLite + Migrationen, Seed (Haushalt 200 €, Vergnügen 80 €, Urlaub 600 €/Jahr, Klamotten 360 €/Jahr), API laut SPEC Abschnitt 5. Kein Login.
   d. web/: Übersicht mit BudgetCard und CashWallet (Bargeld-Visualisierung laut SPEC Abschnitt 4), Ausgabe erfassen mit Ziffernblock und Notwendigkeits-Bewertung, Budget-Detail, Budgets verwalten.
   d1. web/: Historie mit Durchschnitt und Monatsanalyse (SPEC 3.5, 3.5a).
   d2. web/: Bereich Entwicklungsnotizen (SPEC 3.6) und scripts/pull-dev-notes.mjs mit npm-Skript notes:pull (SPEC 6a).
   e. PWA: Manifest, Icons, minimaler Service Worker (nur online, kein Offline-Modus).
   f. deploy/: systemd-Unit, kurze README für die Installation auf dem Raspberry Pi (inkl. HTTPS über Tailscale).
   g. Playwright-Test für Akzeptanzkriterium 2 und 4.
3. Die Bargeld-Visualisierung ist das Herzstück: Nimm dir dafür Zeit, mach sie hübsch und flüssig, aber halte sie bei großen Beträgen übersichtlich. Zeig mir nach Schritt d einen Screenshot oder beschreibe, wie ich sie lokal ansehe, damit wir sie gemeinsam verfeinern.

Rahmen: Halte dich an den Umfang der SPEC, füge keine zusätzlichen Features hinzu. Markiere Stellen, die an offenen Fragen hängen, im Code mit `// OPEN(Ox):`. Oberfläche auf Deutsch, Code auf Englisch.
```
