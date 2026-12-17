import { describe, expect, it } from 'vitest';
import { createRound, makeRoundRules, stepRound, ticksLeft, type RoundInput, type RoundState } from '../src/core/round';
import type { Cell } from '../src/core/types';
import { CONFIG } from '../src/config';

const rules = makeRoundRules();
const idle: RoundInput = { hiderDir: null, decoyDir: null, aim: { col: 0, row: 0 }, pressed: false, hint: false };

function run(state: RoundState, inputs: RoundInput[]): RoundState {
  return inputs.reduce((s, i) => stepRound(s, i, rules), state);
}
function repeat(input: RoundInput, n: number): RoundInput[] {
  return Array(n).fill(input);
}
function toLive(seed = 1): RoundState {
  return run(createRound(seed, rules), repeat(idle, rules.revealTicks));
}
/** Bug at a fixed, interior spot for strike tests. */
function liveAt(cell: Cell): RoundState {
  const s = toLive();
  return { ...s, bug: { cell, path: [cell] } };
}
function strike(aim: Cell, holdTicks: number): RoundInput[] {
  return [...repeat({ ...idle, aim, pressed: true }, holdTicks + 1), { ...idle, aim }];
}

describe('round', () => {
  it('spawns the bug on a board cell from the seed', () => {
    const a = createRound(99, rules);
    const b = createRound(99, rules);
    expect(a.bug.cell).toEqual(b.bug.cell);
    expect(a.bug.cell.col).toBeGreaterThanOrEqual(0);
    expect(a.bug.cell.col).toBeLessThan(rules.cols);
    expect(a.bug.cell.row).toBeLessThan(rules.rows);
  });

  it('ignores movement during the start reveal', () => {
    const start = createRound(1, rules);
    const s = run(start, repeat({ ...idle, hiderDir: 'down' }, rules.revealTicks - 1));
    expect(s.phase).toBe('reveal');
    expect(s.bug.cell).toEqual(start.bug.cell);
    expect(toLive().phase).toBe('live');
  });

  it('moves the bug and spawns a flicker that expires', () => {
    const s0 = liveAt({ col: 10, row: 10 });
    const s1 = stepRound(s0, { ...idle, hiderDir: 'right' }, rules);
    expect(s1.bug.cell).toEqual({ col: 11, row: 10 });
    expect(s1.flickers).toHaveLength(1);
    expect(s1.flickers[0]!.cell).toEqual({ col: 11, row: 10 });
    const s2 = run(s1, repeat(idle, rules.flickerTicks));
    expect(s2.flickers).toHaveLength(0);
  });

  it('a strike on the bug wins for the hunter', () => {
    const s = run(liveAt({ col: 10, row: 10 }), strike({ col: 10, row: 10 }, 0));
    expect(s.outcome).toBe('hit');
    expect(s.phase).toBe('over');
    expect(s.strikes[0]).toMatchObject({ hit: true, radius: 1 });
  });

  it('a charged strike reaches further', () => {
    const aim = { col: 10, row: 10 };
    const far = { col: 14, row: 10 };
    expect(run(liveAt(far), strike(aim, 0)).outcome).toBeNull();
    expect(run(liveAt(far), strike(aim, rules.chargeTicks)).outcome).toBe('hit');
  });

  it('gives the hunter 5 strikes per round', () => {
    expect(CONFIG.strike.perRound).toBe(5);
    expect(createRound(1, rules).strikesLeft).toBe(5);
  });

  it('five misses end the round for the hider', () => {
    const miss = strike({ col: 20, row: 10 }, 0);
    let s = run(liveAt({ col: 2, row: 2 }), [...miss, ...miss, ...miss, ...miss]);
    expect(s.strikesLeft).toBe(1);
    expect(s.outcome).toBeNull();
    s = run(s, miss);
    expect(s.strikesLeft).toBe(0);
    expect(s.outcome).toBe('outOfStrikes');
  });

  it('the timer running out ends the round for the hider', () => {
    const s0 = toLive();
    expect(ticksLeft(s0, rules)).toBe(rules.liveTicks);
    const s1 = run(s0, repeat(idle, rules.liveTicks - 1));
    expect(s1.phase).toBe('live');
    expect(ticksLeft(s1, rules)).toBe(1);
    const s2 = stepRound(s1, idle, rules);
    expect(s2.outcome).toBe('timeout');
  });

  it('does nothing once over', () => {
    const over = run(liveAt({ col: 10, row: 10 }), strike({ col: 10, row: 10 }, 0));
    expect(stepRound(over, { ...idle, hiderDir: 'up' }, rules)).toBe(over);
  });

  it('is deterministic for the same seed and inputs', () => {
    const dirs = ['up', 'up', 'left', null, 'down', 'right', 'right', null] as const;
    const inputs: RoundInput[] = [];
    for (let i = 0; i < 600; i++) {
      inputs.push({ hiderDir: dirs[Math.floor(i / 9) % dirs.length] ?? null, aim: { col: i % rules.cols, row: i % rules.rows }, pressed: i % 50 < 20, hint: i === 100, decoyDir: i === 200 ? 'left' : null });
    }
    expect(run(createRound(7, rules), inputs)).toEqual(run(createRound(7, rules), inputs));
  });
});
