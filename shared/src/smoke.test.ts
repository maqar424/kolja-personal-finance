import { describe, expect, it } from 'vitest';

describe('test setup', () => {
  it('runs in Europe/Berlin', () => {
    expect(process.env.TZ).toBe('Europe/Berlin');
  });
});
