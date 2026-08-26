/**
 * Seedable randomness, so every quiz behaviour is reproducible in tests.
 * Callers pass an Rng in; nothing here reaches for Math.random on its own
 * except `createRng()` with no seed.
 */
export type Rng = () => number;

/** mulberry32 — small, fast, good enough for shuffling four options. */
export function createRng(seed?: number): Rng {
  let state = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform integer in [0, max). */
export function randomInt(rng: Rng, max: number): number {
  return Math.floor(rng() * max);
}

/** Fisher-Yates on a copy. Never mutates the input. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Up to `count` distinct items, chosen uniformly without replacement. */
export function sampleSize<T>(items: readonly T[], count: number, rng: Rng): T[] {
  if (count >= items.length) return shuffle(items, rng);
  const pool = items.slice();
  const taken: T[] = [];
  for (let i = 0; i < count; i++) {
    const index = randomInt(rng, pool.length);
    taken.push(pool[index]);
    pool[index] = pool[pool.length - 1];
    pool.pop();
  }
  return taken;
}
