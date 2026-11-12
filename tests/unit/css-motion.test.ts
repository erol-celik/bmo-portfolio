import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// CSS transitions/animations may only move compositor-friendly properties (Global Constraints).
const DIR = join(process.cwd(), 'src/styles');
const ALLOWED = new Set(['transform', 'opacity', 'visibility']);

describe('css motion', () => {
  for (const file of readdirSync(DIR).filter((f) => f.endsWith('.css'))) {
    it(`${file} transitions only transform/opacity`, () => {
      const css = readFileSync(join(DIR, file), 'utf8');
      for (const m of css.matchAll(/transition(?:-property)?\s*:\s*([^;}]+)/g)) {
        for (const part of m[1].split(',')) {
          const prop = part.trim().split(/\s+/)[0];
          expect(ALLOWED.has(prop), `${file}: transition on "${prop}"`).toBe(true);
        }
      }
    });
  }
});
