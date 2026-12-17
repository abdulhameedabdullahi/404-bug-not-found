/** Shared value types for the pure game core. No Phaser imports in src/core. */

export interface Cell {
  readonly col: number;
  readonly row: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

export type Role = 'hider' | 'hunter';

export type RoundOutcome = 'hit' | 'timeout' | 'outOfStrikes';

/** A recorded hider input, stamped with the simulation tick it happened on. */
export interface GhostInput {
  readonly tick: number;
  readonly type: 'move' | 'decoy';
  readonly dir: Direction;
}

/** A pro's recorded hider round for Beat the Pro (PRD: Data shapes). */
export interface Ghost {
  readonly id: string;
  readonly name: string;
  readonly seed: number;
  readonly startCell: Cell;
  readonly recordedAt: string;
  readonly inputs: readonly GhostInput[];
}

export type LeaderboardMode = 'duel' | 'pro';

export interface LeaderboardEntry {
  readonly initials: string;
  readonly score: number;
  readonly mode: LeaderboardMode;
  readonly ghostId?: string;
  readonly date: string;
}
