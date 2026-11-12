import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import {
  AREA_DESKTOP as DESKTOP, AREA_MOBILE as MOBILE, CASSETTE_W, colorDistance, FLOOR_SQUASH, MAX_ROT, MIN_COLOR_DIST, MIN_GAP, NEIGHBOUR,
  SCALE_DESKTOP, SCALE_MOBILE, assignColors, scatterCassettes,
} from '../../src/lib/layout';
import { mulberry32, rollStatic, STATIC_CHANCE } from '../../src/lib/rng';

const floorDist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) / FLOOR_SQUASH);

describe('scatterCassettes', () => {
  test('same seed gives the same scatter', () => {
    expect(scatterCassettes(11, DESKTOP, SCALE_DESKTOP, 2026)).toEqual(scatterCassettes(11, DESKTOP, SCALE_DESKTOP, 2026));
  });

  test.each([
    ['desktop', DESKTOP, SCALE_DESKTOP],
    ['mobile', MOBILE, SCALE_MOBILE],
  ] as const)('%s: 1 to 12 tapes stay on the rug area, apart enough to click, tilted naturally', (_n, area, scale) => {
    for (let count = 1; count <= 12; count++) {
      const slots = scatterCassettes(count, area, scale, 2026);
      expect(slots).toHaveLength(count);
      for (const s of slots) {
        expect(s.x).toBeGreaterThanOrEqual(area.x);
        expect(s.x).toBeLessThanOrEqual(area.x + area.w);
        expect(s.y).toBeGreaterThanOrEqual(area.y);
        expect(s.y).toBeLessThanOrEqual(area.y + area.h);
        expect(Math.abs(s.rot)).toBeLessThanOrEqual(MAX_ROT);
        if (area.avoid) {
          const a = area.avoid;
          expect(s.x > a.x && s.x < a.x + a.w && s.y > a.y && s.y < a.y + a.h, `count ${count}`).toBe(false);
        }
      }
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++)
          expect(floorDist(slots[i], slots[j]), `count ${count}: ${i}-${j}`).toBeGreaterThanOrEqual(MIN_GAP * CASSETTE_W * scale);
    }
  });

  test('gaps between neighbours vary: some tapes lie close, others further apart', () => {
    const slots = scatterCassettes(11, DESKTOP, SCALE_DESKTOP, 2026);
    const nearest = slots.map((a, i) => Math.min(...slots.filter((_, j) => j !== i).map((b) => floorDist(a, b))));
    expect(Math.max(...nearest) - Math.min(...nearest)).toBeGreaterThan(0.2 * CASSETTE_W);
  });
});

describe('assignColors', () => {
  test('look-alike colours never lie next to each other on the rug', () => {
    const dir = 'src/content/cassettes';
    const colors = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')))
      .sort((a, b) => a.order - b.order).map((t) => t.color as string);
    for (const [area, scale] of [[DESKTOP, SCALE_DESKTOP], [MOBILE, SCALE_MOBILE]] as const) {
      const slots = scatterCassettes(colors.length, area, scale, 2026);
      const tapeAt = assignColors(colors, slots, NEIGHBOUR * CASSETTE_W * scale);
      expect([...tapeAt].sort((a, b) => a - b)).toEqual(colors.map((_, i) => i));
      for (let i = 0; i < slots.length; i++)
        for (let j = i + 1; j < slots.length; j++)
          if (floorDist(slots[i], slots[j]) < NEIGHBOUR * CASSETTE_W * scale)
            expect(colorDistance(colors[tapeAt[i]], colors[tapeAt[j]])).toBeGreaterThanOrEqual(MIN_COLOR_DIST);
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
