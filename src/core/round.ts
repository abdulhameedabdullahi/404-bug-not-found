/**
 * One round: start reveal, 20-second live phase, strikes, result.
 * Pure logic only: no Phaser imports. `stepRound` advances exactly one tick,
 * so the same seed and inputs always produce the same round.
 */
import { CONFIG, msToTicks, type Config } from '../config';
import { GLITCH_GLYPHS } from './board';
import { createBug, IDLE_REPEATER, stepBug, updateRepeater, type BugState, type HoldRepeater } from './bug';
import { createRng, nextInt, type Rng } from './rng';
import { chargeRadius, isHit } from './strike';
import type { Cell, Direction, RoundOutcome } from './types';

export interface RoundRules {
  readonly cols: number;
  readonly rows: number;
  readonly revealTicks: number;
  readonly liveTicks: number;
  readonly stepRepeatTicks: number;
  readonly flickerTicks: number;
  readonly strikesPerRound: number;
  readonly minRadius: number;
  readonly maxRadius: number;
  readonly chargeTicks: number;
}

export function makeRoundRules(cfg: Config = CONFIG): RoundRules {
  return {
    cols: cfg.board.cols,
    rows: cfg.board.rows,
    revealTicks: msToTicks(cfg.bug.startRevealMs),
    liveTicks: msToTicks(cfg.round.durationMs),
    stepRepeatTicks: msToTicks(cfg.bug.stepRepeatMs),
    flickerTicks: msToTicks(cfg.bug.flickerMs),
    strikesPerRound: cfg.strike.perRound,
    minRadius: cfg.strike.minRadius,
    maxRadius: cfg.strike.maxRadius,
    chargeTicks: msToTicks(cfg.strike.chargeMs),
  };
}

export type RoundPhase = 'reveal' | 'live' | 'over';

export interface Flicker {
  readonly cell: Cell;
  readonly glyph: string;
  /** The flicker is visible while tick < untilTick. */
  readonly untilTick: number;
}

export interface StrikeRecord {
  readonly tick: number;
  readonly aim: Cell;
  readonly radius: number;
  readonly hit: boolean;
}

export interface RoundState {
  readonly tick: number;
  readonly phase: RoundPhase;
  readonly bug: BugState;
  readonly repeater: HoldRepeater;
  readonly flickers: readonly Flicker[];
  /** Ticks the button has been held for the current strike, or null when not charging. */
  readonly chargeTicks: number | null;
  readonly strikesLeft: number;
  readonly strikes: readonly StrikeRecord[];
  readonly outcome: RoundOutcome | null;
  readonly rng: Rng;
}

export interface RoundInput {
  /** The direction the hider is holding this tick, if any. */
  readonly hiderDir: Direction | null;
  /** The cell under the hunter's crosshair. */
  readonly aim: Cell;
  /** Whether the hunter's strike button is held this tick. */
  readonly pressed: boolean;
}

export function createRound(seed: number, rules: RoundRules): RoundState {
  let rng = createRng(seed);
  let col: number;
  let row: number;
  [col, rng] = nextInt(rng, 0, rules.cols - 1);
  [row, rng] = nextInt(rng, 0, rules.rows - 1);
  return {
    tick: 0,
    phase: 'reveal',
    bug: createBug({ col, row }),
    repeater: IDLE_REPEATER,
    flickers: [],
    chargeTicks: null,
    strikesLeft: rules.strikesPerRound,
    strikes: [],
    outcome: null,
    rng,
  };
}

/** Live-phase ticks remaining on the round timer. */
export function ticksLeft(state: RoundState, rules: RoundRules): number {
  if (state.phase === 'reveal') return rules.liveTicks;
  return Math.max(0, rules.liveTicks - (state.tick - rules.revealTicks));
}

export function currentRadius(state: RoundState, rules: RoundRules): number | null {
  return state.chargeTicks === null ? null : chargeRadius(state.chargeTicks, rules);
}

export function stepRound(state: RoundState, input: RoundInput, rules: RoundRules): RoundState {
  if (state.phase === 'over') return state;
  const tick = state.tick + 1;

  if (state.phase === 'reveal') {
    return { ...state, tick, phase: tick >= rules.revealTicks ? 'live' : 'reveal' };
  }

  // Hider: move first, so a strike released on the same tick sees the new cell.
  let { bug, rng } = state;
  let flickers = state.flickers.filter((f) => f.untilTick > tick);
  const [dir, repeater] = updateRepeater(state.repeater, input.hiderDir, tick, rules.stepRepeatTicks);
  if (dir) {
    const moved = stepBug(bug, dir, rules.cols, rules.rows);
    if (moved) {
      bug = moved;
      let g: number;
      [g, rng] = nextInt(rng, 0, GLITCH_GLYPHS.length - 1);
      flickers = [...flickers, { cell: bug.cell, glyph: GLITCH_GLYPHS[g] ?? '#', untilTick: tick + rules.flickerTicks }];
    }
  }

  // Hunter: press starts a charge, holding grows it, release fires.
  let { chargeTicks, strikesLeft, strikes } = state;
  let outcome: RoundOutcome | null = null;
  if (input.pressed) {
    if (chargeTicks !== null) chargeTicks += 1;
    else if (strikesLeft > 0) chargeTicks = 0;
  } else if (chargeTicks !== null) {
    const radius = chargeRadius(chargeTicks, rules);
    const hit = isHit(input.aim, radius, bug.cell);
    strikes = [...strikes, { tick, aim: input.aim, radius, hit }];
    strikesLeft -= 1;
    chargeTicks = null;
    if (hit) outcome = 'hit';
    else if (strikesLeft === 0) outcome = 'outOfStrikes';
  }

  if (!outcome && tick - rules.revealTicks >= rules.liveTicks) outcome = 'timeout';

  return {
    tick,
    phase: outcome ? 'over' : 'live',
    bug,
    repeater,
    flickers: outcome ? [] : flickers,
    chargeTicks: outcome ? null : chargeTicks,
    strikesLeft,
    strikes,
    outcome,
    rng,
  };
}
