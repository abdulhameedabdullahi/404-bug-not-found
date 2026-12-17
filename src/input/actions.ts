/**
 * Abstract per-player actions. Devices (keyboard, mouse, gamepad) turn raw
 * events into these; scenes and the core only ever see actions.
 * No Phaser imports, so the mapping is unit-testable.
 */
import type { Direction } from '../core/types';

export type Action =
  /** The bug direction now held, or null when released. */
  | { readonly type: 'moveBug'; readonly dir: Direction | null }
  /** Crosshair velocity now held, -1..1 per axis (stick or keys). */
  | { readonly type: 'aim'; readonly dx: number; readonly dy: number }
  /** Crosshair jumped to a screen point in game pixels (pointer). */
  | { readonly type: 'aimAt'; readonly x: number; readonly y: number }
  | { readonly type: 'chargeStart' }
  | { readonly type: 'chargeRelease' }
  | { readonly type: 'decoy'; readonly dir: Direction }
  | { readonly type: 'hint' };

export const moveBug = (dir: Direction | null): Action => ({ type: 'moveBug', dir });
export const aim = (dx: number, dy: number): Action => ({ type: 'aim', dx, dy });
export const aimAt = (x: number, y: number): Action => ({ type: 'aimAt', x, y });
export const chargeStart = (): Action => ({ type: 'chargeStart' });
export const chargeRelease = (): Action => ({ type: 'chargeRelease' });
export const decoy = (dir: Direction): Action => ({ type: 'decoy', dir });
export const hint = (): Action => ({ type: 'hint' });

/** Actions that leave a player with nothing held (used when their device changes). */
export const RELEASE_ALL: readonly Action[] = [moveBug(null), aim(0, 0), chargeRelease()];

/** What a player is holding between ticks. */
export interface ControlState {
  readonly move: Direction | null;
  readonly aimDx: number;
  readonly aimDy: number;
  readonly charging: boolean;
  /** A release arrived in the same tick as its press: hold one tick, then release. */
  readonly releasePending: boolean;
  /** Last pointer position, kept so the crosshair can be drawn between moves. */
  readonly pointer: { readonly x: number; readonly y: number } | null;
}

export const IDLE_CONTROL: ControlState = {
  move: null,
  aimDx: 0,
  aimDy: 0,
  charging: false,
  releasePending: false,
  pointer: null,
};

/** One player's input for one simulation tick. */
export interface PlayerTick {
  readonly move: Direction | null;
  readonly decoy: Direction | null;
  readonly aimDx: number;
  readonly aimDy: number;
  /** Pointer position if it moved since the last tick, in game pixels. */
  readonly aimAt: { readonly x: number; readonly y: number } | null;
  readonly charging: boolean;
  readonly hint: boolean;
}

/**
 * Folds the actions that arrived since the last tick into one tick of input.
 * A press and release inside the same tick still counts as a one-tick strike.
 */
export function reduceActions(state: ControlState, actions: readonly Action[]): [PlayerTick, ControlState] {
  let { move, aimDx, aimDy, charging, pointer } = state;
  let decoyDir: Direction | null = null;
  let hintAsked = false;
  let movedTo: { x: number; y: number } | null = null;
  // A release left over from the previous tick's tap.
  if (state.releasePending) charging = false;
  let startedNow = false;
  let releasePending = false;

  for (const a of actions) {
    switch (a.type) {
      case 'moveBug':
        move = a.dir;
        break;
      case 'aim':
        aimDx = a.dx;
        aimDy = a.dy;
        break;
      case 'aimAt':
        movedTo = { x: a.x, y: a.y };
        pointer = movedTo;
        break;
      case 'chargeStart':
        if (!charging) startedNow = true;
        charging = true;
        releasePending = false;
        break;
      case 'chargeRelease':
        if (startedNow) releasePending = true;
        else charging = false;
        break;
      case 'decoy':
        decoyDir = a.dir;
        break;
      case 'hint':
        hintAsked = true;
        break;
    }
  }

  const tick: PlayerTick = { move, decoy: decoyDir, aimDx, aimDy, aimAt: movedTo, charging, hint: hintAsked };
  return [tick, { move, aimDx, aimDy, charging, releasePending, pointer }];
}
