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

/** Symbols a cell glitches into when the bug (or a decoy) lands on it. */
export const GLITCH_GLYPHS = '#$%&@?!*<>{}[]~^=+';

export interface Board {
  readonly cols: number;
  readonly rows: number;
  /** Exactly `rows` lines, each padded to exactly `cols` characters. */
  readonly lines: readonly string[];
}

export function createBoard(cols: number, rows: number, source: readonly string[] = FAKE_CODE): Board {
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
