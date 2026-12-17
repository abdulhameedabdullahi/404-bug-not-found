/**
 * Bug position and movement. Pure logic only: no Phaser imports.
 * The stale-pulse timer lives in round.ts (`lastMoveTick`, `isStale`).
 */
import { inBounds } from './board';
import type { Cell, Direction } from './types';

export const DIR_DELTA: Readonly<Record<Direction, Cell>> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

export interface BugState {
  readonly cell: Cell;
  /** Every cell the bug has occupied, in order, starting with its spawn cell. */
  readonly path: readonly Cell[];
}

export function createBug(start: Cell): BugState {
  return { cell: start, path: [start] };
}

/** Moves one cell. Returns null when the board edge blocks the step. */
export function stepBug(bug: BugState, dir: Direction, cols: number, rows: number): BugState | null {
  const d = DIR_DELTA[dir];
  const cell = { col: bug.cell.col + d.col, row: bug.cell.row + d.row };
  if (!inBounds(cell, cols, rows)) return null;
  return { cell, path: [...bug.path, cell] };
}

/**
 * Turns "which direction is held this tick" into discrete step events:
 * a step on the first tick a direction is held, then one every `repeatTicks`.
 */
export interface HoldRepeater {
  readonly dir: Direction | null;
  readonly nextTick: number;
}

export const IDLE_REPEATER: HoldRepeater = { dir: null, nextTick: 0 };

export function updateRepeater(
  rep: HoldRepeater,
  held: Direction | null,
  tick: number,
  repeatTicks: number,
): [Direction | null, HoldRepeater] {
  if (held === null) return [null, IDLE_REPEATER];
  if (held !== rep.dir || tick >= rep.nextTick) {
    return [held, { dir: held, nextTick: tick + repeatTicks }];
  }
  return [null, rep];
}
