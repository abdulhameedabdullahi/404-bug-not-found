import { describe, expect, it } from 'vitest';
import { charAt, clampCell, createBoard, FAKE_CODE, FAKE_CODE_LANE_A, FAKE_CODE_LANE_B, FAKE_CODE_SHORT, fakeCodeFor, inBounds } from '../src/core/board';
import { CONFIG } from '../src/config';

describe('board', () => {
  const board = createBoard(CONFIG.board.cols, CONFIG.board.rows);

  it('has exactly rows x cols cells', () => {
    expect(board.lines).toHaveLength(CONFIG.board.rows);
    for (const line of board.lines) expect(line).toHaveLength(CONFIG.board.cols);
  });

  it('fake code fits the grid', () => {
    const source = fakeCodeFor(CONFIG.board.cols, CONFIG.board.rows);
    expect(source.length).toBeLessThanOrEqual(CONFIG.board.rows);
    for (const line of source) expect(line.length).toBeLessThanOrEqual(CONFIG.board.cols);
  });

  it('picks the largest fake code that fits', () => {
    expect(fakeCodeFor(48, 24)).toBe(FAKE_CODE);
    expect(fakeCodeFor(24, 12)).toBe(FAKE_CODE_SHORT);
    expect(createBoard(48, 24).lines[1]!.trimEnd()).toBe(FAKE_CODE[1]);
    expect(createBoard(24, 12).lines[1]!.trimEnd()).toBe(FAKE_CODE_SHORT[1]);
  });

  it('both Versus boards have their own code that fits the Versus grid', () => {
    const { cols, rows } = CONFIG.versus;
    for (const source of [FAKE_CODE_LANE_A, FAKE_CODE_LANE_B]) {
      expect(() => createBoard(cols, rows, source)).not.toThrow();
    }
    expect(FAKE_CODE_LANE_A).not.toEqual(FAKE_CODE_LANE_B);
    expect(fakeCodeFor(cols, rows)).toBe(FAKE_CODE_LANE_A);
  });

  it('throws when no fake code fits', () => {
    expect(() => fakeCodeFor(10, 5)).toThrow();
  });

  it('rejects lines that are too long', () => {
    expect(() => createBoard(4, 1, ['12345'])).toThrow();
  });

  it('looks up characters and pads with spaces', () => {
    expect(charAt(board, { col: 0, row: 0 })).toBe('/');
    expect(charAt(board, { col: CONFIG.board.cols - 1, row: 0 })).toBe(' ');
    expect(charAt(board, { col: -1, row: 0 })).toBe(' ');
  });

  it('checks and clamps bounds', () => {
    expect(inBounds({ col: 0, row: 0 }, 48, 24)).toBe(true);
    expect(inBounds({ col: 48, row: 0 }, 48, 24)).toBe(false);
    expect(inBounds({ col: 0, row: -1 }, 48, 24)).toBe(false);
    expect(clampCell({ col: 99, row: -5 }, 48, 24)).toEqual({ col: 47, row: 0 });
  });
});
