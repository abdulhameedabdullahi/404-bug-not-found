import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import type { Cell } from '../src/core/types';
import {
  IDLE_PLAYER,
  aimCell,
  createVersusMatch,
  makeVersusRules,
  moveAim,
  nextVersusRound,
  stepVersus,
  versusTicksLeft,
  type PlayerIndex,
  type VersusMatch,
  type VersusPlayerInput,
} from '../src/core/versus';

const rules = makeVersusRules();
type Inputs = readonly [VersusPlayerInput, VersusPlayerInput];
const IDLE: Inputs = [IDLE_PLAYER, IDLE_PLAYER];

function run(m: VersusMatch, inputs: readonly Inputs[]): VersusMatch {
  return inputs.reduce((s, i) => stepVersus(s, i, rules), m);
}
function repeat(i: Inputs, n: number): Inputs[] {
  return Array(n).fill(i);
}
/** A match in the live phase with both bugs at known cells (lane 0 = P1's bug). */
function liveWithBugs(p1Bug: Cell, p2Bug: Cell, seed = 1): VersusMatch {
  const m = run(createVersusMatch(seed, rules), repeat(IDLE, rules.round.revealTicks));
  const [a, b] = m.round.lanes;
  return {
    ...m,
    round: { ...m.round, lanes: [{ ...a, bug: { cell: p1Bug, path: [p1Bug] } }, { ...b, bug: { cell: p2Bug, path: [p2Bug] } }] },
  };
}
const at = (cell: Cell) => ({ col: cell.col + 0.5, row: cell.row + 0.5 });
/** Inputs for a quick tap strike at `cell` by `who` (or both): press one tick, release the next. */
function tap(target: Partial<Record<PlayerIndex, Cell>>): Inputs[] {
  const make = (p: PlayerIndex, charging: boolean): VersusPlayerInput => {
    const cell = target[p];
    return cell ? { ...IDLE_PLAYER, aimAt: at(cell), charging } : IDLE_PLAYER;
  };
  return [
    [make(0, true), make(1, true)],
    [make(0, false), make(1, false)],
  ];
}

describe('versus rules', () => {
  it('uses the versus config values', () => {
    expect(rules.round.cols).toBe(CONFIG.versus.cols);
    expect(rules.round.rows).toBe(CONFIG.versus.rows);
    expect(rules.round.strikesPerRound).toBe(5);
    expect(rules.round.hintsPerRound).toBe(1);
    expect(rules.round.decoysPerRound).toBe(2);
    expect(rules.winsToWin).toBe(3);
    expect(rules.round.liveTicks).toBe(20 * CONFIG.sim.ticksPerSecond);
  });
});

describe('versus round', () => {
  it('runs both lanes at once on one tick', () => {
    const m0 = liveWithBugs({ col: 5, row: 5 }, { col: 10, row: 5 });
    const m1 = stepVersus(
      m0,
      [
        { ...IDLE_PLAYER, move: 'right', aimAt: at({ col: 0, row: 0 }), charging: true },
        { ...IDLE_PLAYER, move: 'down' },
      ],
      rules,
    );
    const [a, b] = m1.round.lanes;
    // Each player's movement drives their own lane...
    expect(a.bug.cell).toEqual({ col: 6, row: 5 });
    expect(b.bug.cell).toEqual({ col: 10, row: 6 });
    expect(a.flickers).toHaveLength(1);
    expect(b.flickers).toHaveLength(1);
    // ...and their hunting drives the opponent's lane.
    expect(b.chargeTicks).toBe(0);
    expect(a.chargeTicks).toBeNull();
    expect(m1.round.tick).toBe(m0.round.tick + 1);
    expect(a.tick).toBe(b.tick);
  });

  it('gives each lane its own seed', () => {
    const m = createVersusMatch(42, rules);
    expect(m.round.lanes[0].rng).not.toEqual(m.round.lanes[1].rng);
  });

  it('the first hit wins the round for the player who hit', () => {
    const p2Bug = { col: 10, row: 5 };
    const m = run(liveWithBugs({ col: 2, row: 2 }, p2Bug), tap({ 0: p2Bug }));
    expect(m.round.result).toEqual({ winner: 0, reason: 'hit' });
    expect(m.wins).toEqual([1, 0]);
    // The round is frozen once decided.
    expect(stepVersus(m, [{ ...IDLE_PLAYER, move: 'up' }, IDLE_PLAYER], rules)).toBe(m);
  });

  it('player 2 wins by hitting player 1’s bug', () => {
    const p1Bug = { col: 3, row: 7 };
    const m = run(liveWithBugs(p1Bug, { col: 15, row: 1 }), tap({ 1: p1Bug }));
    expect(m.round.result).toEqual({ winner: 1, reason: 'hit' });
    expect(m.wins).toEqual([0, 1]);
  });

  it('a miss does not end the round', () => {
    const m = run(liveWithBugs({ col: 2, row: 2 }, { col: 15, row: 10 }), tap({ 0: { col: 2, row: 10 } }));
    expect(m.round.result).toBeNull();
    expect(m.round.lanes[1].strikesLeft).toBe(4);
  });

  it('hits on the same tick are a draw', () => {
    const p1Bug = { col: 3, row: 3 };
    const p2Bug = { col: 12, row: 8 };
    const m = run(liveWithBugs(p1Bug, p2Bug), tap({ 0: p2Bug, 1: p1Bug }));
    expect(m.round.result).toEqual({ winner: null, reason: 'doubleHit' });
    expect(m.wins).toEqual([0, 0]);
    expect(m.draws).toBe(1);
  });

  it('the shared timer running out is a draw', () => {
    const m0 = liveWithBugs({ col: 2, row: 2 }, { col: 15, row: 10 });
    expect(versusTicksLeft(m0.round, rules)).toBe(rules.round.liveTicks);
    const m1 = run(m0, repeat(IDLE, rules.round.liveTicks - 1));
    expect(m1.round.result).toBeNull();
    expect(versusTicksLeft(m1.round, rules)).toBe(1);
    const m2 = stepVersus(m1, IDLE, rules);
    expect(m2.round.result).toEqual({ winner: null, reason: 'timeout' });
    expect(m2.draws).toBe(1);
  });

  it('both players out of strikes is a draw; one player out is not', () => {
    const miss1 = { col: 19, row: 0 }; // far from both bugs
    let m = liveWithBugs({ col: 2, row: 10 }, { col: 2, row: 10 });
    for (let i = 0; i < rules.round.strikesPerRound; i++) m = run(m, tap({ 0: miss1 }));
    expect(m.round.lanes[1].strikesLeft).toBe(0);
    expect(m.round.result).toBeNull();
    // P1's own bug can still be hunted by P2.
    for (let i = 0; i < rules.round.strikesPerRound; i++) m = run(m, tap({ 1: miss1 }));
    expect(m.round.result).toEqual({ winner: null, reason: 'outOfStrikes' });
  });

  it('a player out of strikes can still lose to the other player', () => {
    const p1Bug = { col: 2, row: 10 };
    let m = liveWithBugs(p1Bug, { col: 2, row: 10 });
    for (let i = 0; i < rules.round.strikesPerRound; i++) m = run(m, tap({ 0: { col: 19, row: 0 } }));
    m = run(m, tap({ 1: p1Bug }));
    expect(m.round.result).toEqual({ winner: 1, reason: 'hit' });
  });
});

describe('versus match', () => {
  /** Plays one round to a P-win by striking the opponent's bug where it spawned. */
  function winRound(m: VersusMatch, p: PlayerIndex): VersusMatch {
    m = run(m, repeat(IDLE, rules.round.revealTicks));
    const target = m.round.lanes[p === 0 ? 1 : 0].bug.cell;
    return run(m, tap({ [p]: target }));
  }

  it('is first to 3 round wins; draws do not count', () => {
    let m = createVersusMatch(5, rules);
    m = winRound(m, 0);
    m = nextVersusRound(m, rules);
    m = run(m, repeat(IDLE, rules.round.revealTicks + rules.round.liveTicks)); // a draw
    expect(m.round.result?.winner).toBeNull();
    m = nextVersusRound(m, rules);
    m = winRound(m, 1);
    m = nextVersusRound(m, rules);
    m = winRound(m, 0);
    expect(m.winner).toBeNull();
    m = nextVersusRound(m, rules);
    m = winRound(m, 0);
    expect(m.wins).toEqual([3, 1]);
    expect(m.draws).toBe(1);
    expect(m.winner).toBe(0);
    expect(m.roundNumber).toBe(5);
    // No more rounds once the match is won.
    expect(nextVersusRound(m, rules)).toBe(m);
  });

  it('does not start a new round while one is running', () => {
    const m = createVersusMatch(5, rules);
    expect(nextVersusRound(m, rules)).toBe(m);
  });

  it('is deterministic for the same seed and inputs', () => {
    const dirs = ['up', 'left', null, 'down', 'right', null] as const;
    const inputs: Inputs[] = [];
    for (let i = 0; i < 900; i++) {
      inputs.push([
        {
          move: dirs[Math.floor(i / 7) % dirs.length] ?? null,
          decoy: i === 150 ? 'right' : null,
          aimDx: Math.sin(i / 20),
          aimDy: Math.cos(i / 25),
          aimAt: null,
          charging: i % 70 < 25,
          hint: i === 300,
        },
        {
          move: dirs[Math.floor(i / 5) % dirs.length] ?? null,
          decoy: i === 200 ? 'up' : null,
          aimDx: 0,
          aimDy: 0,
          aimAt: { col: (i * 7) % 20, row: (i * 3) % 12 },
          charging: i % 90 < 30,
          hint: i === 400,
        },
      ]);
    }
    const play = () => {
      let m = createVersusMatch(99, rules);
      for (const i of inputs) {
        m = stepVersus(m, i, rules);
        if (m.round.result) m = nextVersusRound(m, rules);
      }
      return m;
    };
    expect(play()).toEqual(play());
  });
});

describe('crosshair', () => {
  it('drifts with the stick and stays on the board', () => {
    const start = { col: 10.5, row: 6.5 };
    const right = moveAim(start, { ...IDLE_PLAYER, aimDx: 1 }, rules);
    expect(right.col).toBeCloseTo(10.5 + rules.aimCellsPerTick);
    expect(right.row).toBe(6.5);
    let pos = start;
    for (let i = 0; i < 600; i++) pos = moveAim(pos, { ...IDLE_PLAYER, aimDx: 1, aimDy: -1 }, rules);
    expect(aimCell(pos, rules)).toEqual({ col: rules.round.cols - 1, row: 0 });
  });

  it('jumps to an absolute position (mouse) over the stick', () => {
    const pos = moveAim({ col: 1, row: 1 }, { ...IDLE_PLAYER, aimDx: 1, aimAt: { col: 7.2, row: 3.9 } }, rules);
    expect(aimCell(pos, rules)).toEqual({ col: 7, row: 3 });
  });
});
