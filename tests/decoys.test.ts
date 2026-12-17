import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { planDecoy, startDecoy, stepDecoy } from '../src/core/decoys';
import { createRound, isStale, makeRoundRules, stepRound, type RoundInput, type RoundState } from '../src/core/round';
import type { Cell } from '../src/core/types';

const rules = makeRoundRules();
const idle: RoundInput = { hiderDir: null, decoyDir: null, aim: { col: 0, row: 0 }, pressed: false, hint: false };

function run(state: RoundState, inputs: RoundInput[]): RoundState {
  return inputs.reduce((s, i) => stepRound(s, i, rules), state);
}
function repeat(input: RoundInput, n: number): RoundInput[] {
  return Array(n).fill(input);
}
function liveAt(cell: Cell, seed = 1): RoundState {
  const s = run(createRound(seed, rules), repeat(idle, rules.revealTicks));
  return { ...s, bug: { cell, path: [cell] } };
}

describe('planDecoy', () => {
  it('starts the trail `distance` cells away and runs `steps` cells further', () => {
    expect(planDecoy({ col: 2, row: 5 }, 'right', 6, 3, 24, 12)).toEqual([
      { col: 8, row: 5 },
      { col: 9, row: 5 },
      { col: 10, row: 5 },
    ]);
  });

  it('comes closer when the trail would leave the board', () => {
    // Going up from row 5: rows 4, 3, 2 is the furthest 3-step trail that fits (distance 1..3).
    expect(planDecoy({ col: 2, row: 5 }, 'up', 6, 3, 24, 12)).toEqual([
      { col: 2, row: 2 },
      { col: 2, row: 1 },
      { col: 2, row: 0 },
    ]);
  });

  it('is refused at the board edge', () => {
    expect(planDecoy({ col: 0, row: 5 }, 'left', 6, 3, 24, 12)).toBeNull();
    expect(planDecoy({ col: 22, row: 5 }, 'right', 6, 3, 24, 12)).toBeNull();
  });
});

describe('stepDecoy', () => {
  it('flickers one cell per step, then ends', () => {
    const cells = [{ col: 1, row: 0 }, { col: 2, row: 0 }];
    let run = startDecoy(cells, 10);
    let cell;
    [cell, run] = stepDecoy(run, 10, 5) as [Cell | null, ReturnType<typeof startDecoy>];
    expect(cell).toEqual(cells[0]);
    expect(stepDecoy(run, 14, 5)[0]).toBeNull();
    const [last, done] = stepDecoy(run, 15, 5);
    expect(last).toEqual(cells[1]);
    expect(done).toBeNull();
  });
});

describe('decoys in a round', () => {
  const decoyRight: RoundInput = { ...idle, decoyDir: 'right' };

  it('plays a 3-step flicker trail 6 to 8 cells away and uses one decoy', () => {
    const from = { col: 2, row: 5 };
    let s = stepRound(liveAt(from), decoyRight, rules);
    expect(s.decoysLeft).toBe(CONFIG.decoy.perRound - 1);
    // Collect every distinct flickering cell, in the order they appear.
    const seen = new Map<string, Cell>();
    for (let i = 0; i <= rules.decoySteps * rules.decoyStepTicks; i++) {
      for (const f of s.flickers) seen.set(`${f.cell.col},${f.cell.row}`, f.cell);
      s = stepRound(s, idle, rules);
    }
    const cells = [...seen.values()];
    expect(cells).toHaveLength(CONFIG.decoy.steps);
    const first = cells[0]!.col - from.col;
    expect(first).toBeGreaterThanOrEqual(CONFIG.decoy.minDistance);
    expect(first).toBeLessThanOrEqual(CONFIG.decoy.maxDistance);
    expect(cells.map((c) => c.col - cells[0]!.col)).toEqual([0, 1, 2]);
    expect(cells.every((c) => c.row === from.row)).toBe(true);
    expect(s.decoy).toBeNull();
  });

  it('decoy flickers look exactly like real moves', () => {
    const real = stepRound(liveAt({ col: 2, row: 5 }), { ...idle, hiderDir: 'right' }, rules).flickers[0]!;
    const fake = stepRound(liveAt({ col: 2, row: 5 }), decoyRight, rules).flickers[0]!;
    expect(Object.keys(fake).sort()).toEqual(Object.keys(real).sort());
    expect(fake.untilTick).toBe(real.untilTick);
  });

  it('keeps the real bug still while the trail plays', () => {
    const from = { col: 2, row: 5 };
    let s = stepRound(liveAt(from), decoyRight, rules);
    // The last trail cell flickers (steps - 1) step-intervals after the first.
    s = run(s, repeat({ ...idle, hiderDir: 'down' }, (rules.decoySteps - 1) * rules.decoyStepTicks));
    expect(s.decoy).toBeNull();
    expect(s.bug.cell).toEqual(from);
    // Once the trail is done, a held direction moves the bug again.
    s = stepRound(s, { ...idle, hiderDir: 'down' }, rules);
    expect(s.bug.cell.row).toBe(from.row + 1);
  });

  it('runs out after the configured number', () => {
    let s = liveAt({ col: 2, row: 5 });
    for (let i = 0; i < CONFIG.decoy.perRound + 1; i++) {
      s = run(s, [decoyRight, ...repeat(idle, rules.decoySteps * rules.decoyStepTicks)]);
    }
    expect(s.decoysLeft).toBe(0);
    expect(s.flickers).toHaveLength(0);
    const again = stepRound(s, decoyRight, rules);
    expect(again.decoy).toBeNull();
    expect(again.flickers).toHaveLength(0);
  });

  it('a refused decoy is not used up', () => {
    const s = stepRound(liveAt({ col: 0, row: 5 }), { ...idle, decoyDir: 'left' }, rules);
    expect(s.decoysLeft).toBe(CONFIG.decoy.perRound);
    expect(s.decoy).toBeNull();
  });
});

describe('stale pulse', () => {
  it('shows after standing still for the configured time and clears on a move', () => {
    let s = liveAt({ col: 5, row: 5 });
    s = run(s, repeat(idle, rules.staleTicks - 1));
    expect(isStale(s, rules)).toBe(false);
    s = stepRound(s, idle, rules);
    expect(isStale(s, rules)).toBe(true);
    s = stepRound(s, { ...idle, hiderDir: 'up' }, rules);
    expect(isStale(s, rules)).toBe(false);
  });

  it('is not reset by a decoy', () => {
    let s = liveAt({ col: 2, row: 5 });
    s = stepRound(s, { ...idle, decoyDir: 'right' }, rules);
    s = run(s, repeat(idle, rules.staleTicks));
    expect(isStale(s, rules)).toBe(true);
  });

  it('never shows during the start reveal', () => {
    const s = run(createRound(1, rules), repeat(idle, rules.revealTicks - 1));
    expect(isStale(s, rules)).toBe(false);
  });
});
