import { describe, expect, it } from 'vitest';
import { buildNotesFile, parseEnv } from './pull-dev-notes.mjs';

describe('pull-dev-notes', () => {
  it('parses .env files', () => {
    expect(
      parseEnv('# comment\nPORT=3000\nFINANZ_URL="https://pi.example.ts.net"\n  EMPTY=\n#X=1'),
    ).toEqual({ PORT: '3000', FINANZ_URL: 'https://pi.example.ts.net', EMPTY: '' });
  });

  it('builds the notes file with a Berlin timestamp', () => {
    const text = buildNotesFile(
      '- [#3, 2026-12-01] Größere Zahlen\n',
      new Date('2026-12-01T20:30:00Z'),
    );
    expect(text).toContain('# Entwicklungsnotizen');
    expect(text).toContain('Stand: 01.12.2026, 21:30');
    expect(text).toContain('- [#3, 2026-12-01] Größere Zahlen\n');
  });

  it('says so when there are no open notes', () => {
    expect(buildNotesFile('')).toContain('_Keine offenen Notizen._');
  });
});
