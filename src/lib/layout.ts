import { mulberry32 } from './rng';

/** A rectangle of floor in scene units; tapes keep their centres inside it and out of `avoid`. */
export interface Area {
  x: number; y: number; w: number; h: number;
  avoid?: { x: number; y: number; w: number; h: number };
  /** Centres also stay inside this ellipse, so a whole tape lies on a round rug. */
  within?: { cx: number; cy: number; rx: number; ry: number };
  /** No tape may cover any part of another (needed where tapes are packed tight, as on a phone). */
  noOverlap?: boolean;
  /** No part of a tape may cover this box (checked with noOverlap, where a tape's turn is known first). */
  clear?: { x: number; y: number; w: number; h: number };
}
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
export const AREA_DESKTOP: Area = { x: 640, y: 652, w: 695, h: 128 }; // x: clear of the console's right hand
/**
 * The console's right hand, sitting and standing (Room.astro places the console), in scene units.
 * No tape may lie over it, or the hand looks cut off.
 */
export const HAND_DESKTOP = { x: 514, y: 636, w: 24, h: 60 };
export const HAND_MOBILE = { x: 354, y: 1180, w: 24, h: 62 };

export const SCALE_DESKTOP = 1.05;
export const SCALE_MOBILE = 1.18;
/** The floor is seen at an angle: depth is drawn this much shorter than width. */
export const FLOOR_SQUASH = 0.7;
/** The round rug in the mobile room (Room.astro draws it from this). */
export const RUG_MOBILE = { cx: 450, cy: 1345, rx: 440, ry: 260 };
export const AREA_MOBILE: Area = {
  x: 130, y: 1000, w: 630, h: 700, // x: inside the phone viewBox (40–860) by more than half a tape
  avoid: { x: 40, y: 1000, w: 420, h: 400 },
  // a whole tape (centre plus half a tape, turned at most MAX_ROT) stays on the rug
  within: { cx: RUG_MOBILE.cx, cy: RUG_MOBILE.cy, rx: RUG_MOBILE.rx - 66 * SCALE_MOBILE, ry: RUG_MOBILE.ry - 42 * SCALE_MOBILE * FLOOR_SQUASH },
  noOverlap: true,
  clear: HAND_MOBILE,
};
/** More tapes than this crowd the phone's rug; the rest are marked `boxed` and live in the crate. */
export const MAX_ON_RUG = 12;
export const MAX_ROT = 22;
export const LAYOUT_SEED = 2366; // chosen so no tape hides another's label on desktop with thirteen tapes
/** Tapes whose centres lie closer than this many tape widths count as neighbours (for colours). */
export const NEIGHBOUR = 1.5;
/** Neighbouring tapes must differ at least this much in colour. */
export const MIN_COLOR_DIST = 110;

/** Distance on the floor itself (depth unsquashed), so spacing looks even in perspective. */
const floorDist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) / FLOOR_SQUASH);

/** A tape's outline on screen: turned on the floor, then foreshortened, with a little margin. */
function outline(t: Slot, scale: number): [number, number][] {
  const r = (t.rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const hw = (CASSETTE_W / 2 + 4) * scale, hh = (CASSETTE_H / 2 + 4) * scale;
  return ([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]] as const).map(([x, y]) => [t.x + x * c - y * s, t.y + (x * s + y * c) * FLOOR_SQUASH]);
}

/** Whether two convex outlines overlap (separating-axis test). */
function polysOverlap(pa: [number, number][], pb: [number, number][]): boolean {
  for (const poly of [pa, pb])
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
      const nx = y1 - y2, ny = x2 - x1;
      const proj = (p: [number, number][]) => p.map(([x, y]) => x * nx + y * ny);
      const A = proj(pa), B = proj(pb);
      if (Math.max(...A) < Math.min(...B) || Math.max(...B) < Math.min(...A)) return false;
    }
  return true;
}

/** Whether two tapes cover each other on screen. */
export function tapesOverlap(a: Slot, b: Slot, scale: number): boolean {
  return polysOverlap(outline(a, scale), outline(b, scale));
}

/** Whether a tape covers any part of a box on screen. */
export function tapeCoversBox(t: Slot, scale: number, k: { x: number; y: number; w: number; h: number }): boolean {
  return polysOverlap(outline(t, scale), [[k.x, k.y], [k.x + k.w, k.y], [k.x + k.w, k.y + k.h], [k.x, k.y + k.h]]);
}

const anyOverlap = (slots: Slot[], scale: number) =>
  slots.some((a, i) => slots.some((b, j) => j > i && tapesOverlap(a, b, scale)));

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
    const clear = !area.noOverlap || !anyOverlap(slots, scale);
    if (gap >= minGap && clear) return slots;
    if (clear && gap > bestGap) [best, bestGap] = [slots, gap];
    if (!best.length) best = slots;
  }
  return best;
}

function toss(count: number, area: Area, scale: number, seed: number): Slot[] {
  const rnd = mulberry32(seed);
  // with noOverlap the turn is known before the spot is chosen; a separate stream keeps other areas' tosses unchanged
  const rotRnd = mulberry32(seed ^ 0x5bd1e995);
  const minGap = MIN_GAP * CASSETTE_W * scale;
  const inAvoid = (x: number, y: number) => {
    const a = area.avoid;
    const e = area.within;
    if (e && ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2 > 1) return true;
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
    const rot0 = area.noOverlap ? Math.round((rotRnd() * 2 - 1) * MAX_ROT) : 0;
    const clearOfBox = (c: { x: number; y: number }) => !area.clear || !tapeCoversBox({ ...c, rot: rot0 }, scale, area.clear);
    const free = (c: { x: number; y: number }) =>
      !area.noOverlap || (clearOfBox(c) && placed.every((s) => !tapesOverlap({ ...c, rot: rot0 }, s, scale)));
    const want = minGap * (1 + rnd() * 0.55);
    let pick: { x: number; y: number } | null = null;
    for (let t = 0; t < 80 && !pick; t++) {
      const c = candidate();
      if (room(c, placed) >= want && free(c)) pick = c;
    }
    if (!pick) {
      // crowded: take the roomiest of many tries (one that covers no other tape, if any does)
      let best = candidate();
      for (let t = 0; t < 400; t++) {
        const c = candidate();
        if ((free(c) && !free(best)) || (free(c) === free(best) && room(c, placed) > room(best, placed))) best = c;
      }
      pick = best;
    }
    placed.push({ x: pick.x, y: pick.y, rot: area.noOverlap ? rot0 : Math.round((rnd() * 2 - 1) * MAX_ROT) });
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
