/**
 * Hunter hint: a horizontal band of lines that contains the bug.
 * Pure logic only: no Phaser imports.
 */

export interface HintRecord {
  /** Tick the hint was used on. */
  readonly tick: number;
  /** First board row of the band. */
  readonly topRow: number;
  /** Number of rows in the band. */
  readonly rows: number;
  /** The band is visible while tick < untilTick. */
  readonly untilTick: number;
}

/**
 * Top row of a band of `bandLines` rows on a board of `boardRows` rows.
 * The band's centre sits `offset` rows away from the bug (negative = up), but
 * it is always moved back so it contains `bugRow` and stays on the board.
 */
export function hintBandTop(bugRow: number, offset: number, bandLines: number, boardRows: number): number {
  const half = Math.floor((bandLines - 1) / 2);
  let top = bugRow - half + offset;
  // Keep the bug inside the band...
  top = Math.min(bugRow, Math.max(bugRow - (bandLines - 1), top));
  // ...and the band on the board.
  top = Math.min(boardRows - bandLines, top);
  return Math.max(0, top);
}

export function bandContains(hint: HintRecord, row: number): boolean {
  return row >= hint.topRow && row < hint.topRow + hint.rows;
}
