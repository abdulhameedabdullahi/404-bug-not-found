import { describe, expect, it } from 'vitest';
import { createBug, IDLE_REPEATER, stepBug, updateRepeater, type HoldRepeater } from '../src/core/bug';
import type { Direction } from '../src/core/types';

describe('stepBug', () => {
  it('moves one cell and records the path', () => {
    const bug = stepBug(createBug({ col: 5, row: 5 }), 'right', 48, 24)!;
    expect(bug.cell).toEqual({ col: 6, row: 5 });
    expect(bug.path).toEqual([{ col: 5, row: 5 }, { col: 6, row: 5 }]);
  });

  it('is blocked at the board edge', () => {
    expect(stepBug(createBug({ col: 0, row: 0 }), 'up', 48, 24)).toBeNull();
    expect(stepBug(createBug({ col: 0, row: 0 }), 'left', 48, 24)).toBeNull();
    expect(stepBug(createBug({ col: 47, row: 23 }), 'down', 48, 24)).toBeNull();
  });
});

describe('updateRepeater', () => {
  function stepsFor(held: (Direction | null)[], repeatTicks = 7): number[] {
    let rep: HoldRepeater = IDLE_REPEATER;
    const ticks: number[] = [];
    held.forEach((dir, i) => {
      const [step, next] = updateRepeater(rep, dir, i + 1, repeatTicks);
      if (step) ticks.push(i + 1);
      rep = next;
    });
    return ticks;
  }

  it('steps immediately, then every repeat interval while held', () => {
    expect(stepsFor(Array(20).fill('up'))).toEqual([1, 8, 15]);
  });

  it('steps immediately on a direction change', () => {
    const held: Direction[] = ['up', 'up', 'up', 'left', 'left'];
    expect(stepsFor(held)).toEqual([1, 4]);
  });

  it('taps step once each', () => {
    expect(stepsFor(['up', null, 'up', null, 'up'])).toEqual([1, 3, 5]);
  });

  it('does nothing when idle', () => {
    expect(stepsFor([null, null, null])).toEqual([]);
  });
});
