/**
 * Browser glue for the input layer: listens to the keyboard, the scene's
 * pointer and the Gamepad API, routes each device to the player using it,
 * and hands scenes nothing but actions (plus menu presses) once per frame.
 *
 * Layouts:
 *   'duel'   player 0 = hider on the keyboard, player 1 = hunter on the mouse.
 *   'versus' one gamepad per player in connection order; keyboard fallbacks
 *            for anyone without a pad (P1 keys, P2 keys + mouse).
 *   'menu'   menu presses only.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { RELEASE_ALL, type Action } from './actions';
import { assignDevices, sameAssignment, type DeviceAssignment } from './assign';
import { GamepadPlayer, type PadSnapshot } from './gamepad';
import { KeyboardPlayer, type KeyboardBindings } from './keyboard';
import { MousePlayer } from './mouse';

export type InputLayout = 'duel' | 'versus' | 'menu';
export type ModeChoice = 'duel' | 'versus';

export interface MenuPresses {
  readonly confirm: boolean;
  readonly back: boolean;
  readonly mode: ModeChoice | null;
}

export interface InputFrame {
  /** Actions per player since the last poll, oldest first. */
  readonly players: readonly [readonly Action[], readonly Action[]];
  readonly menu: MenuPresses;
}

// ---- gamepad connection order (shared by every scene) ------------------------

const padOrder: number[] = [];
let padListening = false;

function listenForPads(): void {
  if (padListening || typeof window === 'undefined') return;
  padListening = true;
  for (const pad of navigator.getGamepads?.() ?? []) if (pad) padOrder.push(pad.index);
  window.addEventListener('gamepadconnected', (e) => {
    if (!padOrder.includes(e.gamepad.index)) padOrder.push(e.gamepad.index);
  });
  window.addEventListener('gamepaddisconnected', (e) => {
    const i = padOrder.indexOf(e.gamepad.index);
    if (i >= 0) padOrder.splice(i, 1);
  });
}

function readPad(index: number): PadSnapshot | null {
  const pad = navigator.getGamepads?.()[index];
  return pad ? { axes: pad.axes, buttons: pad.buttons } : null;
}

// ---- manager ------------------------------------------------------------------

const C = CONFIG.controls;
const DUEL_HIDER_KEYS: KeyboardBindings = {
  up: CONFIG.keys.up,
  down: CONFIG.keys.down,
  left: CONFIG.keys.left,
  right: CONFIG.keys.right,
  decoy: CONFIG.keys.decoy,
};

export class InputManager {
  private readonly queues: [Action[], Action[]] = [[], []];
  private readonly keyboards: [KeyboardPlayer | null, KeyboardPlayer | null];
  private readonly mouse: MousePlayer | null;
  private readonly pads: [GamepadPlayer, GamepadPlayer];
  private assignment: [DeviceAssignment, DeviceAssignment];
  private menu = { confirm: false, back: false, mode: null as ModeChoice | null };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: InputLayout,
  ) {
    const to = (p: 0 | 1) => (a: Action) => this.queues[p].push(a);
    if (layout === 'duel') {
      this.keyboards = [new KeyboardPlayer(DUEL_HIDER_KEYS, to(0)), null];
      this.mouse = new MousePlayer(C.mouse, to(1));
    } else if (layout === 'versus') {
      this.keyboards = [new KeyboardPlayer(C.versusKeyboard.p1, to(0)), new KeyboardPlayer(C.versusKeyboard.p2, to(1))];
      this.mouse = new MousePlayer(C.mouse, to(1));
    } else {
      this.keyboards = [null, null];
      this.mouse = null;
    }
    this.pads = [new GamepadPlayer(C.gamepad, to(0)), new GamepadPlayer(C.gamepad, to(1))];
    this.assignment = this.currentAssignment();

    listenForPads();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    scene.input.mouse?.disableContextMenu();
    scene.input.on('pointermove', this.onPointerMove);
    scene.input.on('pointerdown', this.onPointerDown);
    scene.input.on('pointerup', this.onPointerUp);
    scene.events.once('shutdown', () => this.destroy());

    // Start the pointer crosshair where the mouse already is.
    const p = scene.input.activePointer;
    if (this.usesMouse()) this.mouse?.pointerMove(p.worldX, p.worldY);
  }

  /** Which device each player is on right now (for the HUD icons). */
  get devices(): readonly [DeviceAssignment, DeviceAssignment] {
    return this.assignment;
  }

  /** Call once per frame. */
  poll(): InputFrame {
    this.reassignIfNeeded();
    if (this.layout === 'versus' || this.layout === 'menu') {
      ([0, 1] as const).forEach((p) => {
        const index = this.assignment[p].padIndex;
        const snap = index === null ? null : readPad(index);
        if (!snap) return;
        const presses = this.pads[p].update(snap);
        if (presses.confirm) this.menu.confirm = true;
        if (presses.back) this.menu.back = true;
      });
    }
    // A pad press on the menu picks Versus (Duel needs the keyboard and mouse).
    if (this.layout === 'menu' && this.menu.confirm) this.menu.mode = 'versus';

    const frame: InputFrame = {
      players: [this.queues[0].splice(0), this.queues[1].splice(0)],
      menu: { ...this.menu },
    };
    this.menu = { confirm: false, back: false, mode: null };
    return frame;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.scene.input.off('pointermove', this.onPointerMove);
    this.scene.input.off('pointerdown', this.onPointerDown);
    this.scene.input.off('pointerup', this.onPointerUp);
  }

  // ---- routing -----------------------------------------------------------------

  private currentAssignment(): [DeviceAssignment, DeviceAssignment] {
    if (this.layout !== 'duel') return assignDevices(padOrder);
    return [
      { kind: 'keyboard', padIndex: null },
      { kind: 'keyboardMouse', padIndex: null },
    ];
  }

  /** Hot-plugging: a player whose device changed lets go of everything first. */
  private reassignIfNeeded(): void {
    const next = this.currentAssignment();
    ([0, 1] as const).forEach((p) => {
      if (sameAssignment(next[p], this.assignment[p])) return;
      this.keyboards[p]?.reset();
      if (p === 1) this.mouse?.reset();
      this.pads[p].reset();
      this.queues[p].push(...RELEASE_ALL);
    });
    this.assignment = next;
  }

  private keyboardActive(p: 0 | 1): boolean {
    return this.assignment[p].kind !== 'gamepad';
  }

  private usesMouse(): boolean {
    return this.mouse !== null && this.assignment[1].kind === 'keyboardMouse';
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === CONFIG.keys.confirm) this.menu.confirm = true;
    if (e.code === CONFIG.keys.back) this.menu.back = true;
    if ((C.modeSelect.duel as readonly string[]).includes(e.code)) this.menu.mode = 'duel';
    if ((C.modeSelect.versus as readonly string[]).includes(e.code)) this.menu.mode = 'versus';
    this.routeKey(e, true);
  };

  private onKeyUp = (e: KeyboardEvent): void => this.routeKey(e, false);

  private routeKey(e: KeyboardEvent, down: boolean): void {
    ([0, 1] as const).forEach((p) => {
      const kb = this.keyboards[p];
      if (!kb?.owns(e.code)) return;
      e.preventDefault();
      if (this.keyboardActive(p)) kb.handleKey(e.code, down);
    });
  }

  private onBlur = (): void => {
    this.keyboards.forEach((kb) => kb?.reset());
    this.mouse?.reset();
  };

  private onPointerMove = (p: Phaser.Input.Pointer): void => {
    if (this.usesMouse()) this.mouse?.pointerMove(p.worldX, p.worldY);
  };

  private onPointerDown = (p: Phaser.Input.Pointer): void => {
    if (this.usesMouse()) this.mouse?.buttonDown(p.button, p.worldX, p.worldY);
  };

  private onPointerUp = (p: Phaser.Input.Pointer): void => {
    if (this.usesMouse()) this.mouse?.buttonUp(p.button);
  };
}
