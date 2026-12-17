/**
 * Gamepad → actions for one player (Gamepad API "standard" mapping).
 * Works on plain snapshots, so it is testable without a browser: the input
 * manager copies `navigator.getGamepads()` into a `PadSnapshot` each frame.
 */
import type { Direction } from '../core/types';
import { aim, chargeRelease, chargeStart, decoy, hint, moveBug, type Action } from './actions';

export interface PadSnapshot {
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
}

export interface GamepadBindings {
  readonly moveX: number;
  readonly moveY: number;
  readonly aimX: number;
  readonly aimY: number;
  readonly dpadUp: number;
  readonly dpadDown: number;
  readonly dpadLeft: number;
  readonly dpadRight: number;
  readonly charge: number;
  readonly decoy: number;
  readonly hint: number;
  readonly confirm: readonly number[];
  readonly back: readonly number[];
  readonly moveDeadzone: number;
  readonly aimDeadzone: number;
  readonly chargeThreshold: number;
}

/** The pad's state reduced to what the game cares about. */
interface PadState {
  readonly dir: Direction | null;
  readonly decoyHeld: boolean;
  readonly aimDx: number;
  readonly aimDy: number;
  readonly charge: boolean;
  readonly hint: boolean;
  readonly confirm: boolean;
  readonly back: boolean;
}

const NEUTRAL: PadState = {
  dir: null,
  decoyHeld: false,
  aimDx: 0,
  aimDy: 0,
  charge: false,
  hint: false,
  confirm: false,
  back: false,
};

function pressed(pad: PadSnapshot, index: number): boolean {
  return pad.buttons[index]?.pressed ?? false;
}

/** Rescales a stick axis so the deadzone edge is 0 and full tilt is ±1. */
function shapeAxis(v: number, deadzone: number): number {
  const a = Math.abs(v);
  if (a <= deadzone) return 0;
  return Math.sign(v) * Math.min(1, (a - deadzone) / (1 - deadzone));
}

/** D-pad wins; otherwise the left stick's dominant axis past the deadzone. */
export function padDirection(pad: PadSnapshot, b: GamepadBindings): Direction | null {
  if (pressed(pad, b.dpadUp)) return 'up';
  if (pressed(pad, b.dpadDown)) return 'down';
  if (pressed(pad, b.dpadLeft)) return 'left';
  if (pressed(pad, b.dpadRight)) return 'right';
  const x = pad.axes[b.moveX] ?? 0;
  const y = pad.axes[b.moveY] ?? 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < b.moveDeadzone) return null;
  if (Math.abs(x) >= Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

function readPad(pad: PadSnapshot, b: GamepadBindings): PadState {
  const trigger = pad.buttons[b.charge];
  return {
    dir: padDirection(pad, b),
    decoyHeld: pressed(pad, b.decoy),
    aimDx: shapeAxis(pad.axes[b.aimX] ?? 0, b.aimDeadzone),
    aimDy: shapeAxis(pad.axes[b.aimY] ?? 0, b.aimDeadzone),
    charge: (trigger?.value ?? 0) >= b.chargeThreshold || (trigger?.pressed ?? false),
    hint: pressed(pad, b.hint),
    confirm: b.confirm.some((i) => pressed(pad, i)),
    back: b.back.some((i) => pressed(pad, i)),
  };
}

export class GamepadPlayer {
  private prev: PadState = NEUTRAL;
  private lastMove: Direction | null = null;

  constructor(
    private readonly b: GamepadBindings,
    private readonly emit: (action: Action) => void,
  ) {}

  /** Call once per frame with the pad's latest snapshot. Returns menu presses (rising edges). */
  update(pad: PadSnapshot): { confirm: boolean; back: boolean } {
    const now = readPad(pad, this.b);
    const prev = this.prev;
    this.prev = now;

    // Right bumper + a new direction = decoy; the bug holds still while the bumper is down.
    if (now.decoyHeld && now.dir && now.dir !== prev.dir) this.emit(decoy(now.dir));
    const move = now.decoyHeld ? null : now.dir;
    if (move !== this.lastMove) {
      this.lastMove = move;
      this.emit(moveBug(move));
    }
    if (now.aimDx !== prev.aimDx || now.aimDy !== prev.aimDy) this.emit(aim(now.aimDx, now.aimDy));
    if (now.charge && !prev.charge) this.emit(chargeStart());
    if (!now.charge && prev.charge) this.emit(chargeRelease());
    if (now.hint && !prev.hint) this.emit(hint());
    return { confirm: now.confirm && !prev.confirm, back: now.back && !prev.back };
  }

  /** Lets go of everything (pad unplugged or reassigned). */
  reset(): void {
    this.update({ axes: [], buttons: [] });
  }
}
