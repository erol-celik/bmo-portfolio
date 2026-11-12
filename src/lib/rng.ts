/** Small seeded PRNG so the "messy" tape pile looks the same on every visit. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How often the TV shows static when it turns on. */
export const STATIC_CHANCE = 0.25;

export function rollStatic(rnd: () => number): boolean {
  return rnd() < STATIC_CHANCE;
}
