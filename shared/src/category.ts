import type { Cents } from './money';

/** Normalised form of a category or subcategory name for uniqueness checks. */
export function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase('de-DE');
}

/** True if two names count as the same (ignoring case and surrounding spaces). */
export function sameName(a: string, b: string): boolean {
  return nameKey(a) === nameKey(b);
}

/** First name that occurs more than once in the list (ignoring case), or null. */
export function duplicateName(names: readonly string[]): string | null {
  const seen = new Set<string>();
  for (const name of names) {
    const key = nameKey(name);
    if (seen.has(key)) return name.trim();
    seen.add(key);
  }
  return null;
}

export interface SubcategoryTotal {
  /** null for expenses without subcategory. */
  subcategoryId: number | null;
  /** null for expenses without subcategory. */
  name: string | null;
  spentCents: Cents;
  count: number;
}

/**
 * Spending per subcategory, largest first; expenses without subcategory come
 * last. Only subcategories with expenses are listed.
 */
export function subcategoryTotals(
  expenses: readonly { subcategoryId: number | null; amountCents: Cents }[],
  subcategories: readonly { id: number; name: string }[],
): SubcategoryTotal[] {
  const names = new Map(subcategories.map((s) => [s.id, s.name]));
  const totals = new Map<number | null, SubcategoryTotal>();
  for (const e of expenses) {
    const id = e.subcategoryId;
    const total = totals.get(id) ?? {
      subcategoryId: id,
      name: id === null ? null : (names.get(id) ?? '?'),
      spentCents: 0,
      count: 0,
    };
    total.spentCents += e.amountCents;
    total.count += 1;
    totals.set(id, total);
  }
  return [...totals.values()].sort(
    (a, b) =>
      Number(a.subcategoryId === null) - Number(b.subcategoryId === null) ||
      b.spentCents - a.spentCents ||
      (a.name ?? '').localeCompare(b.name ?? '', 'de'),
  );
}
