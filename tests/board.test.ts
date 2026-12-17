import { describe, expect, it } from 'vitest';
import { charAt, clampCell, createBoard, FAKE_CODE, inBounds } from '../src/core/board';
import { CONFIG } from '../src/config';

describe('board', () => {
  const board = createBoard(CONFIG.board.cols, CONFIG.board.rows);

  it('has exactly rows x cols cells', () => {
    expect(board.lines).toHaveLength(CONFIG.board.rows);
    for (const line of board.lines) expect(line).toHaveLength(CONFIG.board.cols);
  });

  it('fake code fits the grid', () => {
    expect(FAKE_CODE.length).toBeLessThanOrEqual(CONFIG.board.rows);
    for (const line of FAKE_CODE) expect(line.length).toBeLessThanOrEqual(CONFIG.board.cols);
  });

  it('rejects lines that are too long', () => {
    expect(() => createBoard(4, 1, ['12345'])).toThrow();
  });

  it('looks up characters and pads with spaces', () => {
    expect(charAt(board, { col: 0, row: 0 })).toBe('/');
    expect(charAt(board, { col: 47, row: 0 })).toBe(' ');
    expect(charAt(board, { col: -1, row: 0 })).toBe(' ');
  });

  it('checks and clamps bounds', () => {
    expect(inBounds({ col: 0, row: 0 }, 48, 24)).toBe(true);
    expect(inBounds({ col: 48, row: 0 }, 48, 24)).toBe(false);
    expect(inBounds({ col: 0, row: -1 }, 48, 24)).toBe(false);
    expect(clampCell({ col: 99, row: -5 }, 48, 24)).toEqual({ col: 47, row: 0 });
  });
});
