/**
 * Grid, fake code text, cell lookup. Pure logic only: no Phaser imports.
 * Every character is one cell; the bug always sits on exactly one cell.
 */
import type { Cell } from './types';

/** Original fake code: a tiny "tournament bot". 24 lines, each at most 48 chars. */
export const FAKE_CODE: readonly string[] = [
  '// tournament_bot.ts : totally bug-free (?)',
  'import { coffee, panic } from "./dev-life";',
  '',
  'const MAX_TILT = 9000;',
  'let morale = 100;',
  '',
  'function draftPick(team: Team): Hero {',
  '  if (team.vibes < 0) return panic();',
  '  const pick = team.pool.sort(byMeta)[0];',
  '  return pick ?? coffee.refill();',
  '}',
  '',
  'async function playMatch(a: Team, b: Team) {',
  '  while (!a.won && !b.won) {',
  '    a.focus = morale * Math.random();',
  '    await sleep(0); // works on my machine',
  '    if (a.focus > MAX_TILT) a.tilt();',
  '  }',
  '  return a.won ? "GG" : "rematch?";',
  '}',
  '',
  'export default {',
  '  draftPick, playMatch, // TODO: fix bug',
  '};',
];

/** Short original fake code for small boards. 12 lines, each at most 24 chars. */
export const FAKE_CODE_SHORT: readonly string[] = [
  '// bot_lite.ts',
  'let tilt = 0;',
  '',
  'function play(t: Team) {',
  '  if (t.lag) tilt++;',
  '  return tilt > 9',
  '    ? "rematch?"',
  '    : "GG";',
  '}',
  '',
  '// TODO: fix bug',
  'export { play };',
];

/** Versus, left board (Player 1). 12 lines, each at most 20 chars. */
export const FAKE_CODE_LANE_A: readonly string[] = [
  '// lane_a.ts',
  'let hp = 3;',
  '',
  'function dodge() {',
  '  if (hp < 1) {',
  '    return "404";',
  '  }',
  '  hp -= 1;',
  '  return "ok";',
  '}',
  '',
  '// TODO: fix bug',
];

/** Versus, right board (Player 2). 12 lines, each at most 20 chars. */
export const FAKE_CODE_LANE_B: readonly string[] = [
  '// lane_b.ts',
  'const ping = 999;',
  '',
  'function gg() {',
  '  while (ping) {',
  '    lag();',
  '  }',
  '  return "gg";',
  '}',
  '',
  '// works on my pc',
  'export { gg };',
];

/** Fake code texts, largest first. */
export const FAKE_CODE_SOURCES: readonly (readonly string[])[] = [FAKE_CODE, FAKE_CODE_SHORT, FAKE_CODE_LANE_A];

function fits(source: readonly string[], cols: number, rows: number): boolean {
  return source.length <= rows && source.every((line) => line.length <= cols);
}

/** The largest fake code text that fits a cols x rows board. Throws if none fits. */
export function fakeCodeFor(cols: number, rows: number): readonly string[] {
  const source = FAKE_CODE_SOURCES.find((s) => fits(s, cols, rows));
  if (!source) throw new Error(`No fake code fits a ${cols}x${rows} board`);
  return source;
}

/** Symbols a cell glitches into when the bug (or a decoy) lands on it. */
export const GLITCH_GLYPHS = '#$%&@?!*<>{}[]~^=+';

export interface Board {
  readonly cols: number;
  readonly rows: number;
  /** Exactly `rows` lines, each padded to exactly `cols` characters. */
  readonly lines: readonly string[];
}

export function createBoard(cols: number, rows: number, source: readonly string[] = fakeCodeFor(cols, rows)): Board {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    const line = source[r] ?? '';
    if (line.length > cols) {
      throw new Error(`Board line ${r + 1} is ${line.length} chars, max is ${cols}`);
    }
    lines.push(line.padEnd(cols, ' '));
  }
  return { cols, rows, lines };
}

export function inBounds(cell: Cell, cols: number, rows: number): boolean {
  return cell.col >= 0 && cell.col < cols && cell.row >= 0 && cell.row < rows;
}

export function clampCell(cell: Cell, cols: number, rows: number): Cell {
  return {
    col: Math.min(cols - 1, Math.max(0, cell.col)),
    row: Math.min(rows - 1, Math.max(0, cell.row)),
  };
}

export function charAt(board: Board, cell: Cell): string {
  if (!inBounds(cell, board.cols, board.rows)) return ' ';
  return board.lines[cell.row]?.[cell.col] ?? ' ';
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row;
}
