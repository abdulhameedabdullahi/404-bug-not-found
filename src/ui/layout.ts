/** Converts between board cells and screen pixels. */
import { CONFIG } from '../config';
import { clampCell } from '../core/board';
import type { Cell } from '../core/types';

const D = CONFIG.display;

export function cellCenter(cell: Cell): { x: number; y: number } {
  return {
    x: D.boardX + (cell.col + 0.5) * D.cellWidth,
    y: D.boardY + (cell.row + 0.5) * D.cellHeight,
  };
}

export function cellTopLeft(cell: Cell): { x: number; y: number } {
  return { x: D.boardX + cell.col * D.cellWidth, y: D.boardY + cell.row * D.cellHeight };
}

/** The board cell under a screen point, clamped to the board. */
export function pointToCell(x: number, y: number): Cell {
  return clampCell(
    { col: Math.floor((x - D.boardX) / D.cellWidth), row: Math.floor((y - D.boardY) / D.cellHeight) },
    CONFIG.board.cols,
    CONFIG.board.rows,
  );
}

export function hex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}
