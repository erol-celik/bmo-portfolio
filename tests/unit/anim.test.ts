import { describe, expect, test } from 'vitest';
import { assertGpuVars, GPU_PROPS } from '../../src/scripts/anim';

describe('assertGpuVars', () => {
  test('accepts transform, opacity and timing keys', () => {
    expect(() =>
      assertGpuVars({ x: 1, y: 2, rotation: 3, scale: 1.2, opacity: 0, autoAlpha: 1, duration: 1, ease: 'power2.out', delay: 0.1, onComplete: () => {} }),
    ).not.toThrow();
  });

  test.each(['width', 'height', 'top', 'left', 'margin', 'fill', 'strokeDashoffset'])('rejects layout/paint property %s', (prop) => {
    expect(() => assertGpuVars({ [prop]: 10 })).toThrow(prop);
  });

  test('keyframes are checked too', () => {
    expect(() => assertGpuVars({ keyframes: [{ y: -10 }, { top: 0 }] })).toThrow('top');
  });

  test('the allowed list is exactly transform + opacity', () => {
    expect([...GPU_PROPS].sort()).toEqual(
      ['autoAlpha', 'opacity', 'rotation', 'scale', 'scaleX', 'scaleY', 'svgOrigin', 'transformOrigin', 'x', 'xPercent', 'y', 'yPercent'].sort(),
    );
  });
});
