/**
 * Seeded, immutable random number generator (mulberry32).
 * Every call returns the value and the next state, so core logic stays pure
 * and a round replays identically from the same seed and inputs.
 */
export interface Rng {
  readonly state: number;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

/** Returns a float in [0, 1) and the advanced generator. */
export function nextFloat(rng: Rng): [number, Rng] {
  const state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, { state }];
}

/** Returns an integer in [min, max] (inclusive) and the advanced generator. */
export function nextInt(rng: Rng, min: number, max: number): [number, Rng] {
  const [f, next] = nextFloat(rng);
  return [min + Math.floor(f * (max - min + 1)), next];
}
