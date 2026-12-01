import { describe, expect, it } from 'vitest';
import { denominate, denominationLabel, describeDenominations } from './denominate';

const total = (list: ReturnType<typeof denominate>) =>
  list.reduce((s, d) => s + d.value * d.count, 0);

describe('denominate', () => {
  it('splits 187,40 € greedily', () => {
    expect(denominate(18740)).toEqual([
      { value: 10000, count: 1, kind: 'note' },
      { value: 5000, count: 1, kind: 'note' },
      { value: 2000, count: 1, kind: 'note' },
      { value: 1000, count: 1, kind: 'note' },
      { value: 500, count: 1, kind: 'note' },
      { value: 200, count: 1, kind: 'coin' },
      { value: 20, count: 2, kind: 'coin' },
    ]);
  });

  it('uses large notes for large amounts', () => {
    expect(denominate(60000)).toEqual([
      { value: 50000, count: 1, kind: 'note' },
      { value: 10000, count: 1, kind: 'note' },
    ]);
    expect(denominate(250000)).toEqual([{ value: 50000, count: 5, kind: 'note' }]);
  });

  it('handles coins only', () => {
    expect(denominate(388)).toEqual([
      { value: 200, count: 1, kind: 'coin' },
      { value: 100, count: 1, kind: 'coin' },
      { value: 50, count: 1, kind: 'coin' },
      { value: 20, count: 1, kind: 'coin' },
      { value: 10, count: 1, kind: 'coin' },
      { value: 5, count: 1, kind: 'coin' },
      { value: 2, count: 1, kind: 'coin' },
      { value: 1, count: 1, kind: 'coin' },
    ]);
  });

  it('returns an empty wallet for zero and negative amounts', () => {
    expect(denominate(0)).toEqual([]);
    expect(denominate(-4120)).toEqual([]);
  });

  it('always adds up to the amount', () => {
    for (const cents of [1, 99, 100, 499, 501, 18740, 99999, 123456, 3333333]) {
      expect(total(denominate(cents))).toBe(cents);
    }
  });

  it('rejects floats', () => {
    expect(() => denominate(1.5)).toThrow(TypeError);
  });
});

describe('labels', () => {
  it('describes denominations', () => {
    expect(denominationLabel(50000)).toBe('500\u00a0€');
    expect(denominationLabel(50)).toBe('50\u00a0ct');
    expect(describeDenominations(denominate(4250))).toBe(
      '2 × 20\u00a0€, 1 × 2\u00a0€, 1 × 50\u00a0ct',
    );
  });
});
