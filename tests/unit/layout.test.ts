import { describe, expect, test } from 'vitest';
import { colorDistance, MAX_ROT, MIN_COLOR_DIST, pileOrder, SPINE_H, stackCassettes } from '../../src/lib/layout';
import { mulberry32, rollStatic, STATIC_CHANCE } from '../../src/lib/rng';
import fs from 'node:fs';

const BASE = { x: 800, y: 790, scale: 1 };

describe('stackCassettes', () => {
  test('same seed gives the same pile', () => {
    expect(stackCassettes(11, BASE, 2026)).toEqual(stackCassettes(11, BASE, 2026));
  });

  test('tapes sit exactly on top of each other, the last one resting on the floor', () => {
    for (const s of [1, 1.3]) {
      const slots = stackCassettes(11, { ...BASE, scale: s }, 2026);
      expect(slots).toHaveLength(11);
      expect(slots[10].y + (SPINE_H * s) / 2).toBeCloseTo(BASE.y);
      for (let i = 1; i < slots.length; i++) expect(slots[i].y - slots[i - 1].y).toBeCloseTo(SPINE_H * s);
    }
  });

  test('the pile is a little untidy, never toppling', () => {
    const slots = stackCassettes(24, BASE, 2026);
    expect(new Set(slots.map((s) => s.x)).size).toBeGreaterThan(1);
    for (const s of slots) {
      expect(Math.abs(s.rot)).toBeLessThanOrEqual(MAX_ROT);
      expect(Math.abs(s.x - BASE.x)).toBeLessThanOrEqual(10);
    }
  });
});

describe('pileOrder', () => {
  test('keeps the given order when neighbours already contrast', () => {
    expect(pileOrder(['#c8553d', '#3d5a80', '#f2c14e'])).toEqual([0, 1, 2]);
  });

  test('moves a look-alike colour away from its neighbour', () => {
    const order = pileOrder(['#c8553d', '#d0603f', '#3d5a80']);
    expect(order).toEqual([0, 2, 1]);
  });

  test('the real tapes: a permutation with no similar colours touching', () => {
    const dir = 'src/content/cassettes';
    const tapes = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')));
    tapes.sort((a, b) => a.order - b.order);
    const colors = tapes.map((t) => t.color as string);
    const order = pileOrder(colors);
    expect([...order].sort((a, b) => a - b)).toEqual(colors.map((_, i) => i));
    for (let i = 1; i < order.length; i++) {
      expect(colorDistance(colors[order[i - 1]], colors[order[i]]), `${colors[order[i - 1]]} / ${colors[order[i]]}`).toBeGreaterThanOrEqual(MIN_COLOR_DIST);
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
