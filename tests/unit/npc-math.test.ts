import { describe, expect, it } from 'vitest';
import { distToRect, eyeOffset } from '../../src/scripts/npc';

describe('distToRect', () => {
  const r = { left: 100, top: 100, right: 200, bottom: 150 };
  it('is zero inside the rectangle', () => expect(distToRect(150, 120, r)).toBe(0));
  it('measures straight out from a side', () => expect(distToRect(150, 40, r)).toBe(60));
  it('measures to the nearest corner diagonally', () => expect(distToRect(230, 190, r)).toBe(50));
});

describe('eyeOffset', () => {
  it('looks straight ahead when the pointer is on the eyes', () => expect(eyeOffset(0, 0)).toEqual([0, 0]));
  it('follows the pointer direction', () => {
    const [x, y] = eyeOffset(500, 0);
    expect(x).toBeCloseTo(6);
    expect(y).toBeCloseTo(0);
  });
  it('moves less when the pointer is close', () => {
    expect(Math.abs(eyeOffset(-50, 0)[0])).toBeLessThan(Math.abs(eyeOffset(-500, 0)[0]));
  });
  it('never leaves the screen', () => {
    const [x, y] = eyeOffset(-3000, 4000);
    expect(Math.abs(x)).toBeLessThanOrEqual(6);
    expect(Math.abs(y)).toBeLessThanOrEqual(4.5);
  });
});
