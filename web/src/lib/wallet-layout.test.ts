import { describe, expect, it } from 'vitest';
import { COIN_RADIUS, NOTE_W, STACK_MAX_LAYERS, VIEW_W, layoutWallet } from './wallet-layout';

describe('layoutWallet', () => {
  it('lays out 187,40 € as a fan of notes and a coin pile', () => {
    const l = layoutWallet(18740);
    expect(l.notes.map((n) => n.value)).toEqual([10000, 5000, 2000, 1000, 500]);
    expect(l.coins.map((c) => [c.value, c.count])).toEqual([
      [200, 1],
      [20, 2],
    ]);
    expect(l.empty).toBe(false);
    // fan is symmetric around the centre and ordered left to right
    const xs = l.notes.map((n) => n.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(l.notes[0]!.angle).toBe(-l.notes[4]!.angle);
  });

  it('keeps all notes within the view, even with every denomination', () => {
    const l = layoutWallet(88500 + 388); // 500+200+100+50+20+10+5 € + all coins
    expect(l.notes).toHaveLength(7);
    expect(l.coins).toHaveLength(8);
    for (const n of l.notes) {
      expect(n.x - NOTE_W / 2).toBeGreaterThanOrEqual(-10);
      expect(n.x + NOTE_W / 2).toBeLessThanOrEqual(VIEW_W);
    }
    const keys = [...l.notes, ...l.coins].map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('caps stacks for large amounts', () => {
    const l = layoutWallet(500000); // 10 × 500 €
    expect(l.notes).toEqual([
      expect.objectContaining({ value: 50000, count: 10, layers: STACK_MAX_LAYERS, angle: 0 }),
    ]);
  });

  it('shows an empty wallet for zero and an IOU when overdrawn', () => {
    expect(layoutWallet(0)).toMatchObject({ notes: [], coins: [], empty: true, overdrawn: false });
    expect(layoutWallet(-4120)).toMatchObject({
      notes: [],
      coins: [],
      empty: true,
      overdrawn: true,
    });
  });

  it('sizes coins by value', () => {
    const l = layoutWallet(201);
    expect(l.coins.map((c) => c.r)).toEqual([COIN_RADIUS[200], COIN_RADIUS[1]]);
  });
});
