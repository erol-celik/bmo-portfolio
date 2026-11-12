import { mulberry32 } from './rng';

export interface Area { x: number; y: number; w: number; h: number }
/** Centre of a tape and its tilt in degrees, in scene units. */
export interface Slot { x: number; y: number; rot: number }

export const CASSETTE_W = 120;
export const CASSETTE_H = 76;
export const PER_ROW_DESKTOP = 6;
export const PER_ROW_MOBILE = 4;
export const LAYOUT_SEED = 2026;

const MAX_ROT = 8;
const JITTER = 10;
const CELL_W = CASSETTE_W * 1.25 + JITTER * 2;
const CELL_H = CASSETTE_H * 1.35 + JITTER * 2;

/**
 * Lays tapes out in loose rows: rows fill left to right, odd rows shift by
 * half a cell, and every tape gets a small seeded nudge and tilt. Shrinks
 * (scale < 1) when the pile would not fit the area.
 */
export function layoutCassettes(count: number, area: Area, perRow: number, seed: number): { slots: Slot[]; scale: number } {
  if (count <= 0) return { slots: [], scale: 1 };
  const cols = Math.min(perRow, count);
  const rows = Math.ceil(count / perRow);
  const shift = rows > 1 ? CELL_W / 2 : 0;
  const scale = Math.min(1, area.w / (cols * CELL_W + shift), area.h / (rows * CELL_H));

  const blockW = (cols * CELL_W + shift) * scale;
  const blockH = rows * CELL_H * scale;
  const left = area.x + (area.w - blockW) / 2;
  const top = area.y + (area.h - blockH) / 2;

  const rnd = mulberry32(seed);
  const nudge = () => (rnd() * 2 - 1) * JITTER * scale;
  const slots: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / perRow);
    const c = i % perRow;
    slots.push({
      x: left + (r % 2 ? shift * scale : 0) + (c + 0.5) * CELL_W * scale + nudge(),
      y: top + (r + 0.5) * CELL_H * scale + nudge(),
      rot: Math.round((rnd() * 2 - 1) * MAX_ROT * 10) / 10,
    });
  }
  return { slots, scale };
}
