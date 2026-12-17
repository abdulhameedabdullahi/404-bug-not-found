/** Converts between board cells and screen pixels for one on-screen board. */
import { CONFIG } from '../config';
import { clampCell } from '../core/board';
import type { Cell } from '../core/types';
import { THEME } from '../theme';

/** Where a board sits on screen and how big its cells and text are. */
export interface BoardGeom {
  /** Top-left of cell (0, 0) in game pixels. */
  readonly x: number;
  readonly y: number;
  readonly cellW: number;
  readonly cellH: number;
  readonly cols: number;
  readonly rows: number;
  readonly gutterWidth: number;
  readonly codeSize: number;
  readonly lineNumberSize: number;
  readonly flickerSize: number;
}

/** The single Duel board. */
export const DUEL_GEOM: BoardGeom = {
  x: CONFIG.display.boardX,
  y: CONFIG.display.boardY,
  cellW: CONFIG.display.cellWidth,
  cellH: CONFIG.display.cellHeight,
  cols: CONFIG.board.cols,
  rows: CONFIG.board.rows,
  gutterWidth: THEME.board.gutterWidth,
  codeSize: THEME.size.code,
  lineNumberSize: THEME.size.lineNumber,
  flickerSize: THEME.size.flickerGlyph,
};

export function boardWidth(geom: BoardGeom): number {
  return geom.cols * geom.cellW;
}

export function boardHeight(geom: BoardGeom): number {
  return geom.rows * geom.cellH;
}

export function cellCenter(cell: Cell, geom: BoardGeom = DUEL_GEOM): { x: number; y: number } {
  return {
    x: geom.x + (cell.col + 0.5) * geom.cellW,
    y: geom.y + (cell.row + 0.5) * geom.cellH,
  };
}

export function cellTopLeft(cell: Cell, geom: BoardGeom = DUEL_GEOM): { x: number; y: number } {
  return { x: geom.x + cell.col * geom.cellW, y: geom.y + cell.row * geom.cellH };
}

/** The board cell under a screen point, clamped to the board. */
export function pointToCell(x: number, y: number, geom: BoardGeom = DUEL_GEOM): Cell {
  return clampCell(
    { col: Math.floor((x - geom.x) / geom.cellW), row: Math.floor((y - geom.y) / geom.cellH) },
    geom.cols,
    geom.rows,
  );
}

/** A screen point as fractional board cells (for smooth crosshairs). */
export function pointToBoard(x: number, y: number, geom: BoardGeom): { col: number; row: number } {
  return { col: (x - geom.x) / geom.cellW, row: (y - geom.y) / geom.cellH };
}

/** Fractional board cells back to a screen point. */
export function boardToPoint(pos: { col: number; row: number }, geom: BoardGeom): { x: number; y: number } {
  return { x: geom.x + pos.col * geom.cellW, y: geom.y + pos.row * geom.cellH };
}
