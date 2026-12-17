/**
 * Versus: both players hide and hunt at the same time.
 *
 * A Versus round is two independent lanes of the normal round logic
 * (`stepRound`), advanced together on one shared tick and timer:
 *   lane 0 holds Player 1's bug and is hunted by Player 2 (left board),
 *   lane 1 holds Player 2's bug and is hunted by Player 1 (right board).
 * So a player's index is also the index of the lane they hide in, and they
 * hunt in lane `1 - index`. Each lane gets its own seed from the match RNG.
 *
 * Pure logic only: no Phaser imports.
 */
import { CONFIG, msToTicks, type Config } from '../config';
import { clampCell } from './board';
import { createRng, nextInt, type Rng } from './rng';
import { createRound, makeRoundRules, stepRound, type RoundInput, type RoundRules, type RoundState } from './round';
import type { Cell, Direction } from './types';

export type PlayerIndex = 0 | 1;
export const PLAYERS: readonly PlayerIndex[] = [0, 1];

/** The other player. */
export function opponent(p: PlayerIndex): PlayerIndex {
  return p === 0 ? 1 : 0;
}

export interface VersusRules {
  /** Rules for each lane: the duel rules with the Versus board, timer and counts. */
  readonly round: RoundRules;
  readonly winsToWin: number;
  /** Crosshair speed at full deflection, in cells per tick. */
  readonly aimCellsPerTick: number;
}

export function makeVersusRules(cfg: Config = CONFIG): VersusRules {
  const v = cfg.versus;
  return {
    round: {
      ...makeRoundRules(cfg),
      cols: v.cols,
      rows: v.rows,
      liveTicks: msToTicks(v.roundMs),
      strikesPerRound: v.strikesPerRound,
      hintsPerRound: v.hintsPerRound,
      decoysPerRound: v.decoysPerRound,
    },
    winsToWin: v.winsToWin,
    aimCellsPerTick: v.aimCellsPerSecond / cfg.sim.ticksPerSecond,
  };
}

/** A crosshair position in board cells; fractional so sticks move it smoothly. */
export interface AimPos {
  readonly col: number;
  readonly row: number;
}

/** One player's abstract actions for one tick (built by src/input, never from raw devices here). */
export interface VersusPlayerInput {
  /** Bug direction held (moveBug). */
  readonly move: Direction | null;
  /** Decoy launched this tick, or null. */
  readonly decoy: Direction | null;
  /** Crosshair velocity as a deflection, -1..1 on each axis (aim). */
  readonly aimDx: number;
  readonly aimDy: number;
  /** Absolute crosshair position on the opponent's board (aimAt), or null. Overrides aimDx/aimDy. */
  readonly aimAt: AimPos | null;
  /** Strike button held: true from chargeStart until chargeRelease. */
  readonly charging: boolean;
  /** Hint asked for this tick. */
  readonly hint: boolean;
}

export const IDLE_PLAYER: VersusPlayerInput = {
  move: null,
  decoy: null,
  aimDx: 0,
  aimDy: 0,
  aimAt: null,
  charging: false,
  hint: false,
};

export type VersusResultReason = 'hit' | 'doubleHit' | 'timeout' | 'outOfStrikes';

export interface VersusResult {
  /** Who won the round, or null for a draw ("stalemate"). */
  readonly winner: PlayerIndex | null;
  readonly reason: VersusResultReason;
}

export interface VersusRound {
  readonly tick: number;
  /** lanes[p] holds player p's bug. */
  readonly lanes: readonly [RoundState, RoundState];
  /** aims[p] is player p's crosshair, on the opponent's lane. */
  readonly aims: readonly [AimPos, AimPos];
  readonly result: VersusResult | null;
}

export interface VersusMatch {
  readonly rng: Rng;
  /** 1-based. */
  readonly roundNumber: number;
  readonly wins: readonly [number, number];
  readonly draws: number;
  readonly round: VersusRound;
  /** Set once a player reaches `winsToWin`. */
  readonly winner: PlayerIndex | null;
}

// ---- crosshair ---------------------------------------------------------------

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function centreAim(rules: VersusRules): AimPos {
  return { col: Math.floor(rules.round.cols / 2) + 0.5, row: Math.floor(rules.round.rows / 2) + 0.5 };
}

/** Moves a crosshair for one tick: jump to `aimAt` if given, else drift by the deflection. */
export function moveAim(pos: AimPos, input: VersusPlayerInput, rules: VersusRules): AimPos {
  const { cols, rows } = rules.round;
  if (input.aimAt) return { col: clamp(input.aimAt.col, 0, cols), row: clamp(input.aimAt.row, 0, rows) };
  const dx = clamp(input.aimDx, -1, 1);
  const dy = clamp(input.aimDy, -1, 1);
  if (dx === 0 && dy === 0) return pos;
  return {
    col: clamp(pos.col + dx * rules.aimCellsPerTick, 0, cols),
    row: clamp(pos.row + dy * rules.aimCellsPerTick, 0, rows),
  };
}

/** The board cell under a crosshair. */
export function aimCell(pos: AimPos, rules: VersusRules): Cell {
  return clampCell({ col: Math.floor(pos.col), row: Math.floor(pos.row) }, rules.round.cols, rules.round.rows);
}

// ---- round -------------------------------------------------------------------

export function createVersusRound(seedA: number, seedB: number, rules: VersusRules): VersusRound {
  return {
    tick: 0,
    lanes: [createRound(seedA, rules.round), createRound(seedB, rules.round)],
    aims: [centreAim(rules), centreAim(rules)],
    result: null,
  };
}

/** Live ticks left on the shared timer. */
export function versusTicksLeft(round: VersusRound, rules: VersusRules): number {
  const r = rules.round;
  if (round.tick < r.revealTicks) return r.liveTicks;
  return Math.max(0, r.liveTicks - (round.tick - r.revealTicks));
}

/** Who wins, if anyone, after both lanes have stepped on the same tick. */
export function judgeRound(lanes: readonly [RoundState, RoundState]): VersusResult | null {
  // Player p wins by hitting the bug in the opponent's lane.
  const p1Hit = lanes[1].outcome === 'hit';
  const p2Hit = lanes[0].outcome === 'hit';
  if (p1Hit && p2Hit) return { winner: null, reason: 'doubleHit' };
  if (p1Hit) return { winner: 0, reason: 'hit' };
  if (p2Hit) return { winner: 1, reason: 'hit' };
  if (lanes[0].phase === 'over' && lanes[1].phase === 'over') {
    const timedOut = lanes.some((l) => l.outcome === 'timeout');
    return { winner: null, reason: timedOut ? 'timeout' : 'outOfStrikes' };
  }
  return null;
}

export function stepVersusRound(
  round: VersusRound,
  inputs: readonly [VersusPlayerInput, VersusPlayerInput],
  rules: VersusRules,
): VersusRound {
  if (round.result) return round;
  const aims: [AimPos, AimPos] = [moveAim(round.aims[0], inputs[0], rules), moveAim(round.aims[1], inputs[1], rules)];

  const laneInput = (owner: PlayerIndex): RoundInput => {
    const hider = inputs[owner];
    const hunter = opponent(owner);
    return {
      hiderDir: hider.move,
      decoyDir: hider.decoy,
      aim: aimCell(aims[hunter], rules),
      pressed: inputs[hunter].charging,
      hint: inputs[hunter].hint,
    };
  };
  const lanes: [RoundState, RoundState] = [
    stepRound(round.lanes[0], laneInput(0), rules.round),
    stepRound(round.lanes[1], laneInput(1), rules.round),
  ];
  return { tick: round.tick + 1, lanes, aims, result: judgeRound(lanes) };
}

// ---- match -------------------------------------------------------------------

function newRound(rng: Rng, rules: VersusRules): [VersusRound, Rng] {
  let seedA: number;
  let seedB: number;
  [seedA, rng] = nextInt(rng, 0, 0x7fffffff);
  [seedB, rng] = nextInt(rng, 0, 0x7fffffff);
  return [createVersusRound(seedA, seedB, rules), rng];
}

export function createVersusMatch(seed: number, rules: VersusRules): VersusMatch {
  const [round, rng] = newRound(createRng(seed), rules);
  return { rng, roundNumber: 1, wins: [0, 0], draws: 0, round, winner: null };
}

/** Advances the current round one tick and books the result when it ends. */
export function stepVersus(
  match: VersusMatch,
  inputs: readonly [VersusPlayerInput, VersusPlayerInput],
  rules: VersusRules,
): VersusMatch {
  if (match.round.result) return match;
  const round = stepVersusRound(match.round, inputs, rules);
  const result = round.result;
  if (!result) return { ...match, round };
  if (result.winner === null) return { ...match, round, draws: match.draws + 1 };
  const wins: [number, number] = [match.wins[0], match.wins[1]];
  wins[result.winner] += 1;
  const winner = wins[result.winner] >= rules.winsToWin ? result.winner : null;
  return { ...match, round, wins, winner };
}

/** Starts the next round once the current one is over (no-op otherwise, or once the match is won). */
export function nextVersusRound(match: VersusMatch, rules: VersusRules): VersusMatch {
  if (!match.round.result || match.winner !== null) return match;
  const [round, rng] = newRound(match.rng, rules);
  return { ...match, rng, round, roundNumber: match.roundNumber + 1 };
}
