/**
 * Decoy trails: the hider sends a fake flicker trail some cells away while the
 * real bug stays put. Pure logic only: no Phaser imports.
 */
import { inBounds } from './board';
import { DIR_DELTA } from './bug';
import type { Cell, Direction } from './types';

/** A decoy trail that is playing: one flicker per step, `stepTicks` apart. */
export interface DecoyRun {
  readonly cells: readonly Cell[];
  /** Index of the next cell to flicker. */
  readonly next: number;
  /** Tick the next cell flickers on. */
  readonly nextTick: number;
}

/**
 * The cells of a trail that starts `distance` cells from `from` in `dir` and
 * runs `steps` cells further that way. If it would leave the board, the
 * distance shrinks until it fits. Returns null when no distance fits (the
 * bug is too close to the edge in that direction).
 */
export function planDecoy(
  from: Cell,
  dir: Direction,
  distance: number,
  steps: number,
  cols: number,
  rows: number,
): Cell[] | null {
  const d = DIR_DELTA[dir];
  for (let dist = distance; dist >= 1; dist--) {
    const cells: Cell[] = [];
    for (let i = 0; i < steps; i++) {
      cells.push({ col: from.col + d.col * (dist + i), row: from.row + d.row * (dist + i) });
    }
    if (cells.every((c) => inBounds(c, cols, rows))) return cells;
  }
  return null;
}

export function startDecoy(cells: readonly Cell[], tick: number): DecoyRun {
  return { cells, next: 0, nextTick: tick };
}

/**
 * Advances a decoy run to `tick`. Returns the cell that flickers this tick (or
 * null) and the run afterwards (null once the last cell has flickered).
 */
export function stepDecoy(run: DecoyRun, tick: number, stepTicks: number): [Cell | null, DecoyRun | null] {
  if (tick < run.nextTick) return [null, run];
  const cell = run.cells[run.next] ?? null;
  const next = run.next + 1;
  if (next >= run.cells.length) return [cell, null];
  return [cell, { ...run, next, nextTick: tick + stepTicks }];
}
