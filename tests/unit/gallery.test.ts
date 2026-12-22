import { describe, expect, it } from 'vitest';
import { isPhoneSet, stepIndex } from '../../src/lib/gallery';

describe('gallery', () => {
  it('uses phones only when every image is a tall screenshot', () => {
    expect(isPhoneSet([{ width: 1082, height: 2202 }, { width: 600, height: 1177 }])).toBe(true);
    expect(isPhoneSet([{ width: 640, height: 960 }])).toBe(false);
    expect(isPhoneSet([{ width: 600, height: 1177 }, { width: 1400, height: 1050 }])).toBe(false);
    expect(isPhoneSet([])).toBe(false);
  });
  it('wraps around at both ends', () => {
    expect(stepIndex(0, -1, 3)).toBe(2);
    expect(stepIndex(2, 1, 3)).toBe(0);
    expect(stepIndex(0, 1, 3)).toBe(1);
  });
});
