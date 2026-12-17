import { describe, expect, it } from 'vitest';
import { chargeRadius, isHit } from '../src/core/strike';

const rules = { minRadius: 1, maxRadius: 6, chargeTicks: 90 };

describe('chargeRadius', () => {
  it('grows linearly from min to max', () => {
    expect(chargeRadius(0, rules)).toBe(1);
    expect(chargeRadius(45, rules)).toBe(3.5);
    expect(chargeRadius(90, rules)).toBe(6);
  });

  it('clamps past full charge', () => {
    expect(chargeRadius(500, rules)).toBe(6);
  });
});

describe('isHit', () => {
  const aim = { col: 10, row: 10 };
  it('hits the aimed cell and its neighbours at radius 1', () => {
    expect(isHit(aim, 1, aim)).toBe(true);
    expect(isHit(aim, 1, { col: 11, row: 10 })).toBe(true);
    expect(isHit(aim, 1, { col: 10, row: 9 })).toBe(true);
  });

  it('misses diagonals and cells beyond the radius', () => {
    expect(isHit(aim, 1, { col: 11, row: 11 })).toBe(false);
    expect(isHit(aim, 3, { col: 14, row: 10 })).toBe(false);
  });

  it('includes cells exactly on the edge', () => {
    expect(isHit(aim, 5, { col: 13, row: 14 })).toBe(true);
  });
});
