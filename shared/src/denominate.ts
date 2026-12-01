import type { Cents } from './money';

export type DenominationKind = 'note' | 'coin';

export interface Denomination {
  /** Value in cents. */
  value: Cents;
  count: number;
  kind: DenominationKind;
}

/** Euro banknotes in cents, largest first. */
export const NOTE_VALUES: readonly Cents[] = [50000, 20000, 10000, 5000, 2000, 1000, 500];
/** Euro coins in cents, largest first. */
export const COIN_VALUES: readonly Cents[] = [200, 100, 50, 20, 10, 5, 2, 1];

/**
 * Splits an amount greedily into Euro notes and coins, largest first.
 * Only denominations with count > 0 are returned. Zero or negative amounts
 * return an empty list (the wallet is empty).
 */
export function denominate(cents: Cents): Denomination[] {
  if (!Number.isSafeInteger(cents)) throw new TypeError(`Expected integer cents, got ${cents}`);
  const result: Denomination[] = [];
  let rest = Math.max(0, cents);
  for (const value of NOTE_VALUES) {
    const count = Math.floor(rest / value);
    if (count > 0) {
      result.push({ value, count, kind: 'note' });
      rest -= count * value;
    }
  }
  for (const value of COIN_VALUES) {
    const count = Math.floor(rest / value);
    if (count > 0) {
      result.push({ value, count, kind: 'coin' });
      rest -= count * value;
    }
  }
  return result;
}

/** Short label for a denomination: 50000 -> "500 €", 50 -> "50 ct". */
export function denominationLabel(value: Cents): string {
  return value >= 100 ? `${value / 100}\u00a0€` : `${value}\u00a0ct`;
}

/** Text alternative, e.g. "1 × 100 €, 1 × 50 €, 2 × 20 €". */
export function describeDenominations(list: readonly Denomination[]): string {
  return list.map((d) => `${d.count} × ${denominationLabel(d.value)}`).join(', ');
}
