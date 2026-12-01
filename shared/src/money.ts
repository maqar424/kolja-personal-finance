// Money is always handled as integer cents. Never use floats for amounts.

export type Cents = number;

const euroFormat = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Typographic minus sign, used for negative amounts in the UI. */
export const MINUS = '−';

function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`Amount must be an integer number of cents, got ${cents}`);
  }
}

/**
 * Formats cents as Euro in de-DE, e.g. 18740 -> "187,40 €".
 * Negative amounts use a real minus sign: -4120 -> "−41,20 €".
 * Uses a non-breaking space between number and currency sign.
 */
export function formatEuro(cents: Cents): string {
  assertCents(cents);
  const abs = euroFormat.format(Math.abs(cents) / 100);
  return cents < 0 ? `${MINUS}${abs}` : abs;
}

/** Like formatEuro but always with sign: "+23,50 €", "−41,20 €", "±0,00 €". */
export function formatSignedEuro(cents: Cents): string {
  assertCents(cents);
  if (cents === 0) return `±${formatEuro(0)}`;
  return cents > 0 ? `+${formatEuro(cents)}` : formatEuro(cents);
}

/** Short form without cents when they are zero: 30000 -> "300 €", 18740 -> "187,40 €". */
export function formatEuroShort(cents: Cents): string {
  assertCents(cents);
  if (cents % 100 !== 0) return formatEuro(cents);
  const abs = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.abs(cents) / 100,
  );
  return `${cents < 0 ? MINUS : ''}${abs}\u00a0€`;
}

/**
 * Parses user input like "300", "12,5", "1.234,56", "12.50" or "0,99 €" into cents.
 * Returns null for invalid input. Works on the string, never via float math.
 */
export function parseEuroToCents(input: string): Cents | null {
  let s = input.trim().replace(/\s|€/g, '');
  if (s === '') return null;
  let negative = false;
  if (s.startsWith('-') || s.startsWith(MINUS)) {
    negative = true;
    s = s.slice(1);
  }
  let intPart: string;
  let fracPart = '';
  if (s.includes(',')) {
    // German style: "." are thousands separators, "," is the decimal separator.
    const parts = s.split(',');
    if (parts.length !== 2) return null;
    intPart = parts[0]!.replace(/\./g, '');
    fracPart = parts[1]!;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.234" -> thousands separator
    intPart = s.replace(/\./g, '');
  } else {
    const parts = s.split('.');
    if (parts.length > 2) return null;
    intPart = parts[0]!;
    fracPart = parts[1] ?? '';
  }
  if (intPart === '') intPart = '0';
  if (!/^\d+$/.test(intPart) || !/^\d{0,2}$/.test(fracPart)) return null;
  const cents = Number(intPart) * 100 + Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

/** Sum of cents, guarded against accidental floats. */
export function sumCents(values: readonly Cents[]): Cents {
  let total = 0;
  for (const v of values) {
    assertCents(v);
    total += v;
  }
  return total;
}
