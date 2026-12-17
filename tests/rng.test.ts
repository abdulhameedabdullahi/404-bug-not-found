import { describe, expect, it } from 'vitest';
import { createRng, nextFloat, nextInt, type Rng } from '../src/core/rng';
import { msToTicks } from '../src/config';

function sequence(seed: number, n: number): number[] {
  let rng: Rng = createRng(seed);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [v, next] = nextFloat(rng);
    out.push(v);
    rng = next;
  }
  return out;
}

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    expect(sequence(42, 20)).toEqual(sequence(42, 20));
  });

  it('differs across seeds', () => {
    expect(sequence(1, 5)).not.toEqual(sequence(2, 5));
  });

  it('does not mutate the input state', () => {
    const rng = createRng(7);
    nextFloat(rng);
    expect(rng.state).toBe(7);
  });

  it('keeps floats in [0, 1) and ints in range', () => {
    let rng = createRng(123);
    for (let i = 0; i < 1000; i++) {
      const [f] = nextFloat(rng);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const [n, next] = nextInt(rng, 6, 8);
      expect([6, 7, 8]).toContain(n);
      rng = next;
    }
  });
});

describe('msToTicks', () => {
  it('converts at 60 ticks per second', () => {
    expect(msToTicks(1000)).toBe(60);
    expect(msToTicks(120)).toBe(7);
    expect(msToTicks(20_000)).toBe(1200);
  });

  it('never returns zero', () => {
    expect(msToTicks(1)).toBe(1);
  });
});
