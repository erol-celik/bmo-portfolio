import { describe, expect, test } from 'vitest';
import { CASSETTE_W, CASSETTE_H, layoutCassettes, type Area } from '../../src/lib/layout';
import { mulberry32, rollStatic, STATIC_CHANCE } from '../../src/lib/rng';

const DESKTOP: Area = { x: 820, y: 640, w: 700, h: 220 };
const MOBILE: Area = { x: 60, y: 1180, w: 780, h: 360 };

const rowsOf = (ys: number[]) => {
  const rows: number[] = [];
  let last = Number.NaN;
  for (const y of ys) {
    if (Number.isNaN(last) || Math.abs(y - last) > CASSETTE_H * 0.5) rows.push(0);
    rows[rows.length - 1]++;
    last = y;
  }
  return rows;
};

describe('layoutCassettes', () => {
  test('11 tapes with 4 per row make rows of 4, 4, 3', () => {
    const { slots } = layoutCassettes(11, MOBILE, 4, 2026);
    expect(rowsOf(slots.map((s) => s.y))).toEqual([4, 4, 3]);
  });

  test('same seed gives the same layout', () => {
    expect(layoutCassettes(11, DESKTOP, 6, 2026)).toEqual(layoutCassettes(11, DESKTOP, 6, 2026));
  });

  test('every tape is tilted at most 8 degrees', () => {
    const { slots } = layoutCassettes(24, DESKTOP, 6, 2026);
    for (const s of slots) expect(Math.abs(s.rot)).toBeLessThanOrEqual(8);
  });

  test.each([
    ['desktop', DESKTOP, 6],
    ['mobile', MOBILE, 4],
  ] as const)('%s: 1 to 24 tapes stay inside the area without overlapping', (_n, area, perRow) => {
    for (let count = 1; count <= 24; count++) {
      const { slots, scale } = layoutCassettes(count, area, perRow, 2026);
      expect(slots).toHaveLength(count);
      const hw = (CASSETTE_W * scale) / 2;
      const hh = (CASSETTE_H * scale) / 2;
      for (const s of slots) {
        expect(s.x - hw, `count ${count}`).toBeGreaterThanOrEqual(area.x);
        expect(s.x + hw, `count ${count}`).toBeLessThanOrEqual(area.x + area.w);
        expect(s.y - hh, `count ${count}`).toBeGreaterThanOrEqual(area.y);
        expect(s.y + hh, `count ${count}`).toBeLessThanOrEqual(area.y + area.h);
      }
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
          const d = Math.hypot(slots[i].x - slots[j].x, slots[i].y - slots[j].y);
          expect(d, `count ${count}: ${i}-${j}`).toBeGreaterThanOrEqual(0.8 * CASSETTE_W * scale);
        }
      }
    }
  });
});

describe('rng', () => {
  test('mulberry32 is deterministic and in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  test('rollStatic follows STATIC_CHANCE', () => {
    expect(rollStatic(() => STATIC_CHANCE - 0.01)).toBe(true);
    expect(rollStatic(() => STATIC_CHANCE)).toBe(false);
  });
});
