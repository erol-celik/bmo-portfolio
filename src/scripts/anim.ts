import { gsap } from 'gsap';

/** Only these properties may be animated: they stay on the compositor (no layout, no paint). */
export const GPU_PROPS: ReadonlySet<string> = new Set([
  'x', 'y', 'xPercent', 'yPercent', 'rotation', 'scale', 'scaleX', 'scaleY',
  'opacity', 'autoAlpha', 'transformOrigin', 'svgOrigin',
]);

const TIMING = new Set([
  'duration', 'ease', 'delay', 'onComplete', 'onStart', 'onUpdate', 'repeat', 'yoyo',
  'repeatDelay', 'stagger', 'overwrite', 'immediateRender', 'id', 'keyframes',
]);

export function assertGpuVars(vars: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(vars)) {
    if (key === 'keyframes' && Array.isArray(value)) {
      for (const frame of value) assertGpuVars(frame as Record<string, unknown>);
      continue;
    }
    if (!GPU_PROPS.has(key) && !TIMING.has(key)) {
      throw new Error(`"${key}" is not a GPU-safe animation property (allowed: ${[...GPU_PROPS].join(', ')})`);
    }
  }
}

type Target = gsap.TweenTarget;
type Vars = gsap.TweenVars;

export function to(target: Target, vars: Vars): gsap.core.Tween {
  assertGpuVars(vars as Record<string, unknown>);
  return gsap.to(target, vars);
}

export function fromTo(target: Target, from: Vars, vars: Vars): gsap.core.Tween {
  assertGpuVars(from as Record<string, unknown>);
  assertGpuVars(vars as Record<string, unknown>);
  return gsap.fromTo(target, from, vars);
}

export function set(target: Target, vars: Vars): gsap.core.Tween {
  assertGpuVars(vars as Record<string, unknown>);
  return gsap.set(target, vars);
}

/** A timeline whose .to/.fromTo/.set are checked the same way. */
export function timeline(vars?: gsap.TimelineVars) {
  const tl = gsap.timeline(vars);
  return {
    tl,
    to(target: Target, v: Vars, pos?: gsap.Position) {
      assertGpuVars(v as Record<string, unknown>);
      tl.to(target, v, pos);
      return this;
    },
    fromTo(target: Target, f: Vars, v: Vars, pos?: gsap.Position) {
      assertGpuVars(f as Record<string, unknown>);
      assertGpuVars(v as Record<string, unknown>);
      tl.fromTo(target, f, v, pos);
      return this;
    },
    set(target: Target, v: Vars, pos?: gsap.Position) {
      assertGpuVars(v as Record<string, unknown>);
      tl.set(target, v, pos);
      return this;
    },
    call(fn: () => void, pos?: gsap.Position) {
      tl.call(fn, undefined, pos);
      return this;
    },
    done(): Promise<void> {
      return new Promise((resolve) => tl.eventCallback('onComplete', () => resolve()));
    },
  };
}
