import { describe, expect, it } from 'vitest';
import { formatEuro, formatEuroShort, formatSignedEuro, parseEuroToCents, sumCents } from './money';

const nb = '\u00a0';

describe('formatEuro', () => {
  it('formats cents in de-DE', () => {
    expect(formatEuro(18740)).toBe(`187,40${nb}€`);
    expect(formatEuro(0)).toBe(`0,00${nb}€`);
    expect(formatEuro(5)).toBe(`0,05${nb}€`);
    expect(formatEuro(123456789)).toBe(`1.234.567,89${nb}€`);
  });

  it('uses a real minus sign for negative amounts', () => {
    expect(formatEuro(-4120)).toBe(`−41,20${nb}€`);
  });

  it('rejects non-integer cents', () => {
    expect(() => formatEuro(1.5)).toThrow(TypeError);
  });
});

describe('formatSignedEuro', () => {
  it('always shows a sign', () => {
    expect(formatSignedEuro(2350)).toBe(`+23,50${nb}€`);
    expect(formatSignedEuro(-4120)).toBe(`−41,20${nb}€`);
    expect(formatSignedEuro(0)).toBe(`±0,00${nb}€`);
  });
});

describe('formatEuroShort', () => {
  it('omits zero cents', () => {
    expect(formatEuroShort(30000)).toBe(`300${nb}€`);
    expect(formatEuroShort(120000)).toBe(`1.200${nb}€`);
    expect(formatEuroShort(18740)).toBe(`187,40${nb}€`);
    expect(formatEuroShort(-30000)).toBe(`−300${nb}€`);
  });
});

describe('parseEuroToCents', () => {
  it.each([
    ['300', 30000],
    ['12,5', 1250],
    ['12,50', 1250],
    ['0,99 €', 99],
    ['1.234,56', 123456],
    ['1.234', 123400],
    ['12.50', 1250],
    [',5', 50],
    ['-3', -300],
    ['  42  ', 4200],
  ])('%s -> %i', (input, expected) => {
    expect(parseEuroToCents(input)).toBe(expected);
  });

  it.each(['', 'abc', '1,234', '1,2,3', '1.2.3', '€'])('rejects %j', (input) => {
    expect(parseEuroToCents(input)).toBeNull();
  });

  it('accepts a trailing decimal comma', () => {
    expect(parseEuroToCents('12,')).toBe(1200);
  });

  it('avoids float errors', () => {
    expect(parseEuroToCents('0,29')).toBe(29);
    expect(parseEuroToCents('1,15')).toBe(115);
  });
});

describe('sumCents', () => {
  it('sums integers and rejects floats', () => {
    expect(sumCents([100, 250, 1])).toBe(351);
    expect(() => sumCents([1, 0.5])).toThrow(TypeError);
  });
});
