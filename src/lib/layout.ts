import { mulberry32 } from './rng';

/** Centre of a tape and its tilt in degrees, in scene units. */
export interface Slot { x: number; y: number; rot: number }
/** Where the pile stands: bottom-centre on the floor, and how big a tape is drawn. */
export interface PileBase { x: number; y: number; scale: number }

/** A tape seen lying in the pile: its spine, in the cassette's own units. */
export const SPINE_W = 200;
export const SPINE_H = 28;
export const LAYOUT_SEED = 2026;
export const MAX_ROT = 2;
const JITTER = 9;

/**
 * Stacks tapes into one loose pile standing on `base`: slot 0 is the top of the pile, the last
 * slot rests on the floor. Each tape gets a small seeded sideways nudge and tilt so the pile looks
 * put together by hand.
 */
export function stackCassettes(count: number, base: PileBase, seed: number): Slot[] {
  const rnd = mulberry32(seed);
  const h = SPINE_H * base.scale;
  return Array.from({ length: count }, (_, p) => ({
    x: base.x + (rnd() * 2 - 1) * JITTER * base.scale,
    y: base.y - (count - 1 - p + 0.5) * h,
    rot: Math.round((rnd() * 2 - 1) * MAX_ROT * 10) / 10,
  }));
}

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Perceptual-ish distance between two #rrggbb colours (the "redmean" weighting), 0–765. */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/** Neighbouring tapes in the pile must differ at least this much. */
export const MIN_COLOR_DIST = 110;

/**
 * Order (top to bottom) for tapes given in their content order: keeps that order, except that a
 * tape whose colour looks like the one above it waits for the next tape that stands out.
 */
export function pileOrder(colors: string[], minDist = MIN_COLOR_DIST): number[] {
  const left = colors.map((_, i) => i);
  const out: number[] = [];
  while (left.length) {
    const prev = out.length ? colors[out[out.length - 1]] : null;
    let k = prev ? left.findIndex((i) => colorDistance(prev, colors[i]) >= minDist) : 0;
    if (k < 0) k = 0;
    out.push(left.splice(k, 1)[0]);
  }
  return out;
}
