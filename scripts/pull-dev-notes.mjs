#!/usr/bin/env node
// Fetches the open development notes from the app on the Pi and writes them to
// docs/DEV_NOTES.md (ignored by git, the repository is public).
// OPEN(O13): plain HTTP over Tailscale, no token (the app has no login).
//
// Configuration: FINANZ_URL in the environment or in .env.local, e.g.
//   FINANZ_URL=https://<pi-name>.<tailnet>.ts.net
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${ROOT}docs/DEV_NOTES.md`;
const TIMEOUT_MS = 10_000;

/** Minimal .env parser: KEY=value lines, # comments, optional quotes. */
export function parseEnv(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trimStart().startsWith('#')) continue;
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return env;
}

/** Content of docs/DEV_NOTES.md for the given Markdown list. */
export function buildNotesFile(markdownList, now = new Date()) {
  const stamp = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(now);
  const body = markdownList.trim() || '_Keine offenen Notizen._';
  return [
    '# Entwicklungsnotizen',
    '',
    `Stand: ${stamp} (geholt mit \`npm run notes:pull\`). Nicht einchecken.`,
    '',
    'Notizen sind Wünsche, keine Aufträge. Erledigte Notizen hakt Kolja in der App ab.',
    '',
    body,
    '',
  ].join('\n');
}

function resolveUrl() {
  if (process.env.FINANZ_URL) return process.env.FINANZ_URL;
  const file = `${ROOT}.env.local`;
  if (existsSync(file)) return parseEnv(readFileSync(file, 'utf8')).FINANZ_URL;
  return undefined;
}

function keepNotice() {
  console.warn(
    existsSync(OUT)
      ? '   Die vorhandene docs/DEV_NOTES.md bleibt bestehen.'
      : '   Es gibt noch keine docs/DEV_NOTES.md.',
  );
}

async function main() {
  const base = resolveUrl();
  if (!base || base.includes('<')) {
    console.warn('⚠️  FINANZ_URL fehlt. Bitte in .env.local eintragen (siehe .env.example).');
    keepNotice();
    process.exit(1);
  }
  const url = `${base.replace(/\/+$/, '')}/api/dev-notes.md`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const markdown = await res.text();
    writeFileSync(OUT, buildNotesFile(markdown));
    const count = markdown.split('\n').filter((l) => l.startsWith('- [#')).length;
    console.log(`✓ ${count} offene Notiz(en) nach docs/DEV_NOTES.md geschrieben.`);
  } catch (err) {
    console.warn(`⚠️  Pi nicht erreichbar (${err.message ?? err}).`);
    keepNotice();
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
