import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { bandContains, hintBandTop } from '../src/core/hint';
import { activeHint, createRound, makeRoundRules, stepRound, type RoundInput, type RoundState } from '../src/core/round';

const rules = makeRoundRules();
const idle: RoundInput = { hiderDir: null, decoyDir: null, aim: { col: 0, row: 0 }, pressed: false, hint: false };
const hint: RoundInput = { ...idle, hint: true };

function run(state: RoundState, inputs: RoundInput[]): RoundState {
  return inputs.reduce((s, i) => stepRound(s, i, rules), state);
}
function toLive(seed: number): RoundState {
  return run(createRound(seed, rules), Array(rules.revealTicks).fill(idle));
}

describe('hintBandTop', () => {
  it('contains the bug for every offset and row, and stays on the board', () => {
    for (const bandLines of [1, 3, 4]) {
      for (let row = 0; row < 12; row++) {
        for (let offset = -3; offset <= 3; offset++) {
          const topRow = hintBandTop(row, offset, bandLines, 12);
          expect(bandContains({ tick: 0, topRow, rows: bandLines, untilTick: 1 }, row)).toBe(true);
          expect(topRow).toBeGreaterThanOrEqual(0);
          expect(topRow + bandLines).toBeLessThanOrEqual(12);
        }
      }
    }
  });

  it('shifts the band by the offset in the middle of the board', () => {
    expect(hintBandTop(5, 0, 3, 12)).toBe(4);
    expect(hintBandTop(5, -1, 3, 12)).toBe(3);
    expect(hintBandTop(5, 1, 3, 12)).toBe(5);
  });

  it('clamps at the board edges', () => {
    expect(hintBandTop(0, -1, 3, 12)).toBe(0);
    expect(hintBandTop(11, 1, 3, 12)).toBe(9);
  });
});

describe('hunter hint in a round', () => {
  it('uses the configured values', () => {
    expect(CONFIG.hint.perRound).toBe(1);
    expect(rules.hintsPerRound).toBe(1);
    expect(rules.hintBandLines).toBe(3);
  });

  it('can be used once per round', () => {
    const s0 = toLive(3);
    expect(s0.hintsLeft).toBe(1);
    const s1 = stepRound(s0, hint, rules);
    expect(s1.hintsLeft).toBe(0);
    expect(s1.hints).toHaveLength(1);
    expect(s1.hints[0]!.tick).toBe(s1.tick);
    const s2 = run(s1, [idle, hint, hint]);
    expect(s2.hintsLeft).toBe(0);
    expect(s2.hints).toHaveLength(1);
  });

  it('is ignored during the start reveal', () => {
    const s = stepRound(createRound(3, rules), hint, rules);
    expect(s.hintsLeft).toBe(1);
    expect(s.hints).toHaveLength(0);
  });

  it('shows a band that contains the bug, for the configured time', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = stepRound(toLive(seed), hint, rules);
      const band = activeHint(s);
      expect(band).not.toBeNull();
      expect(band!.rows).toBe(CONFIG.hint.bandLines);
      expect(bandContains(band!, s.bug.cell.row)).toBe(true);
      expect(activeHint(run(s, Array(rules.hintTicks - 1).fill(idle)))).not.toBeNull();
      expect(activeHint(run(s, Array(rules.hintTicks).fill(idle)))).toBeNull();
    }
  });

  it('does not always centre on the bug', () => {
    const offsets = new Set<number>();
    for (let seed = 1; seed <= 50; seed++) {
      const live = toLive(seed);
      const bug = { cell: { col: 10, row: 5 }, path: [{ col: 10, row: 5 }] };
      const s = stepRound({ ...live, bug }, hint, rules);
      offsets.add(s.hints[0]!.topRow - (5 - 1));
    }
    expect(offsets).toEqual(new Set([-1, 0, 1]));
  });

  it('is deterministic with the same seed', () => {
    const inputs = [hint, ...Array(30).fill({ ...idle, hiderDir: 'down' })];
    const a = run(toLive(11), inputs);
    const b = run(toLive(11), inputs);
    expect(a.hints).toEqual(b.hints);
    expect(a).toEqual(b);
  });
});
