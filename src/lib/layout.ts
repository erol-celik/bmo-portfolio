import { mulberry32 } from './rng';

/** A rectangle of floor in scene units; tapes keep their centres inside it and out of `avoid`. */
export interface Area { x: number; y: number; w: number; h: number; avoid?: { x: number; y: number; w: number; h: number } }
/** Centre of a tape and its turn on the floor in degrees, in scene units. */
export interface Slot { x: number; y: number; rot: number }

/** One cassette, flat, in its own units. */
export const CASSETTE_W = 120;
export const CASSETTE_H = 76;
/** Tapes never lie closer than this many tape widths (centre to centre, on the floor). */
export const MIN_GAP = 0.8;
/**
 * Where tapes may lie, in scene units: desktop on the rug right of the console, between the wall
 * and the bottom of the frame; mobile on the rug around the console.
 */
export const AREA_DESKTOP: Area = { x: 585, y: 672, w: 750, h: 108 };
export const AREA_MOBILE: Area = { x: 140, y: 1090, w: 620, h: 470, avoid: { x: 40, y: 1000, w: 420, h: 400 } };
export const SCALE_DESKTOP = 1.05;
export const SCALE_MOBILE = 1.3;
/** The floor is seen at an angle: depth is drawn this much shorter than width. */
export const FLOOR_SQUASH = 0.7;
export const MAX_ROT = 22;
export const LAYOUT_SEED = 2026;
/** Tapes whose centres lie closer than this many tape widths count as neighbours (for colours). */
export const NEIGHBOUR = 1.5;
/** Neighbouring tapes must differ at least this much in colour. */
export const MIN_COLOR_DIST = 110;

/** Distance on the floor itself (depth unsquashed), so spacing looks even in perspective. */
const floorDist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) / FLOOR_SQUASH);

/**
 * Scatters tapes over an area of rug the way they'd land if tossed there: each tape wants a
 * random amount of room around it (so some lie close together and some further apart), and
 * gets a random turn. Seeded, so every build draws the same floor.
 */
export function scatterCassettes(count: number, area: Area, scale: number, seed: number): Slot[] {
  // A toss can leave a crowded corner; toss again (with a derived seed) until every tape has room.
  const minGap = MIN_GAP * CASSETTE_W * scale;
  let best: Slot[] = [];
  let bestGap = -1;
  for (let k = 0; k < 60; k++) {
    const slots = toss(count, area, scale, seed + k * 7919);
    let gap = Infinity;
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) gap = Math.min(gap, floorDist(slots[i], slots[j]));
    if (gap >= minGap) return slots;
    if (gap > bestGap) [best, bestGap] = [slots, gap];
  }
  return best;
}

function toss(count: number, area: Area, scale: number, seed: number): Slot[] {
  const rnd = mulberry32(seed);
  const minGap = MIN_GAP * CASSETTE_W * scale;
  const inAvoid = (x: number, y: number) => {
    const a = area.avoid;
    return !!a && x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h;
  };
  const candidate = () => {
    for (;;) {
      const x = area.x + rnd() * area.w;
      const y = area.y + rnd() * area.h;
      if (!inAvoid(x, y)) return { x, y };
    }
  };
  const room = (p: { x: number; y: number }, placed: Slot[]) => Math.min(Infinity, ...placed.map((s) => floorDist(p, s)));

  const placed: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const want = minGap * (1 + rnd() * 0.55);
    let pick: { x: number; y: number } | null = null;
    for (let t = 0; t < 80 && !pick; t++) {
      const c = candidate();
      if (room(c, placed) >= want) pick = c;
    }
    if (!pick) {
      // crowded: take the roomiest of many tries
      let best = candidate();
      for (let t = 0; t < 400; t++) {
        const c = candidate();
        if (room(c, placed) > room(best, placed)) best = c;
      }
      pick = best;
    }
    placed.push({ x: pick.x, y: pick.y, rot: Math.round((rnd() * 2 - 1) * MAX_ROT) });
  }
  return placed;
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

/**
 * Which tape (index into `colors`, given in content order) lies on each slot. Slots are filled
 * left to right in content order, except that a tape is skipped for now when a neighbour within
 * `radius` already has a look-alike colour. Backtracks when greedy filling runs into a corner.
 */
export function assignColors(colors: string[], slots: Slot[], radius: number): number[] {
  const order = slots.map((_, i) => i).sort((a, b) => slots[a].x - slots[b].x);
  const near = slots.map((a, i) => slots.map((b, j) => j !== i && floorDist(a, b) < radius));
  const tapeAt = new Array<number>(slots.length).fill(-1);
  const used = new Array<boolean>(colors.length).fill(false);
  const fits = (slot: number, tape: number) =>
    near[slot].every((n, j) => !n || tapeAt[j] < 0 || colorDistance(colors[tapeAt[j]], colors[tape]) >= MIN_COLOR_DIST);

  const fill = (k: number): boolean => {
    if (k === order.length) return true;
    const slot = order[k];
    for (let tape = 0; tape < colors.length; tape++) {
      if (used[tape] || !fits(slot, tape)) continue;
      tapeAt[slot] = tape;
      used[tape] = true;
      if (fill(k + 1)) return true;
      tapeAt[slot] = -1;
      used[tape] = false;
    }
    return false;
  };
  if (!fill(0)) {
    // no arrangement keeps every pair apart: fall back to plain content order
    order.forEach((slot, k) => (tapeAt[slot] = k));
  }
  return tapeAt;
}
