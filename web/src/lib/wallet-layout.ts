// Pure layout for the cash wallet graphic (SVG coordinates).
// Kept free of Svelte so it can be unit-tested.
import { denominate, type Cents, type Denomination } from '@finanz/shared';

export const VIEW_W = 320;
export const VIEW_H = 160;

/** Wallet body (the leather part). */
export const WALLET = { x: 6, y: 70, w: 228, h: 84, pocketY: 78 } as const;

export const NOTE_W = 104;
export const NOTE_H = 56;
/** Y of the notes' bottom edge (hidden behind the pocket). */
const NOTE_BOTTOM = 82;
const FAN_CENTER_X = 128;
/** Maximum horizontal distance between the centres of the first and last note. */
const FAN_MAX_SPAN = 150;
const FAN_MAX_STEP = 30;
const FAN_ANGLE_STEP = 4;
const FAN_MAX_ANGLE = 8;

/** From this many identical notes/coins on, only a stack with a number is shown. */
export const STACK_MAX_LAYERS = 3;
/** Offset between stacked layers. */
export const LAYER_OFFSET = { note: { x: 1.5, y: -3 }, coin: { x: 0, y: -3 } } as const;

/** Coin radius in SVG units, roughly proportional to the real diameters. */
export const COIN_RADIUS: Record<number, number> = {
  200: 17.4,
  100: 15.7,
  50: 16.4,
  20: 15,
  10: 13.4,
  5: 14.3,
  2: 12.7,
  1: 11,
};

/** Slots for the coin pile right of the wallet, bottom row first. */
const COIN_SLOTS: readonly [number, number][] = [
  [258, 136],
  [297, 139],
  [262, 101],
  [299, 104],
  [259, 68],
  [297, 71],
  [262, 37],
  [298, 40],
];

export interface NoteItem {
  key: string;
  value: Cents;
  count: number;
  layers: number;
  /** Bottom centre of the note; the note is rotated around this point. */
  x: number;
  y: number;
  angle: number;
}

export interface CoinItem {
  key: string;
  value: Cents;
  count: number;
  layers: number;
  cx: number;
  cy: number;
  r: number;
}

export interface WalletLayout {
  notes: NoteItem[];
  coins: CoinItem[];
  empty: boolean;
  overdrawn: boolean;
}

function layoutNotes(notes: readonly Denomination[]): NoteItem[] {
  const n = notes.length;
  const step = n > 1 ? Math.min(FAN_MAX_STEP, FAN_MAX_SPAN / (n - 1)) : 0;
  const angleStep = n > 1 ? Math.min(FAN_ANGLE_STEP, (2 * FAN_MAX_ANGLE) / (n - 1)) : 0;
  const mid = (n - 1) / 2;
  return notes.map((d, i) => ({
    key: `note-${d.value}`,
    value: d.value,
    count: d.count,
    layers: Math.min(d.count, STACK_MAX_LAYERS),
    x: round(FAN_CENTER_X + (i - mid) * step),
    y: NOTE_BOTTOM,
    angle: round((i - mid) * angleStep),
  }));
}

function layoutCoins(coins: readonly Denomination[]): CoinItem[] {
  return coins.map((d, i) => {
    const [cx, cy] = COIN_SLOTS[i] ?? COIN_SLOTS[COIN_SLOTS.length - 1]!;
    return {
      key: `coin-${d.value}`,
      value: d.value,
      count: d.count,
      layers: Math.min(d.count, STACK_MAX_LAYERS),
      cx,
      cy,
      r: COIN_RADIUS[d.value] ?? 10,
    };
  });
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

export function layoutWallet(remainingCents: Cents): WalletLayout {
  const denoms = denominate(remainingCents);
  return {
    notes: layoutNotes(denoms.filter((d) => d.kind === 'note')),
    coins: layoutCoins(denoms.filter((d) => d.kind === 'coin')),
    empty: remainingCents <= 0,
    overdrawn: remainingCents < 0,
  };
}
