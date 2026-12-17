import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  IDLE_CONTROL,
  aim,
  aimAt,
  chargeRelease,
  chargeStart,
  decoy,
  hint,
  moveBug,
  reduceActions,
  type Action,
} from '../src/input/actions';
import { assignDevices } from '../src/input/assign';
import { GamepadPlayer, padDirection, type PadSnapshot } from '../src/input/gamepad';
import { KeyboardPlayer } from '../src/input/keyboard';
import { MousePlayer } from '../src/input/mouse';

const P1 = CONFIG.controls.versusKeyboard.p1;
const P2 = CONFIG.controls.versusKeyboard.p2;

function keyboard(bindings: ConstructorParameters<typeof KeyboardPlayer>[0]) {
  const out: Action[] = [];
  const kb = new KeyboardPlayer(bindings, (a) => out.push(a));
  const press = (...codes: string[]) => codes.forEach((c) => kb.handleKey(c, true));
  const release = (...codes: string[]) => codes.forEach((c) => kb.handleKey(c, false));
  return { kb, out, press, release };
}

describe('keyboard: Player 1 (WASD, TFGH, Space, Q, E)', () => {
  it('uses the documented default keys', () => {
    expect(P1).toMatchObject({
      up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD',
      aimUp: 'KeyT', aimLeft: 'KeyF', aimDown: 'KeyG', aimRight: 'KeyH',
      charge: 'Space', decoy: 'KeyQ', hint: 'KeyE',
    });
  });

  it('WASD moves the bug; the newest held key wins; release stops it', () => {
    const { out, press, release } = keyboard(P1);
    press('KeyD');
    press('KeyW');
    release('KeyW');
    release('KeyD');
    expect(out).toEqual([moveBug('right'), moveBug('up'), moveBug('right'), moveBug(null)]);
  });

  it('TFGH aims the crosshair as a held velocity', () => {
    const { out, press, release } = keyboard(P1);
    press('KeyH');
    press('KeyT');
    release('KeyH', 'KeyT');
    expect(out).toEqual([aim(1, 0), aim(1, -1), aim(0, -1), aim(0, 0)]);
  });

  it('Space charges on press and strikes on release, ignoring key repeat', () => {
    const { out, press, release } = keyboard(P1);
    press('Space', 'Space', 'Space');
    release('Space');
    expect(out).toEqual([chargeStart(), chargeRelease()]);
  });

  it('Q + a direction launches a decoy and does not move the bug', () => {
    const { out, press, release } = keyboard(P1);
    press('KeyQ', 'KeyA');
    release('KeyA', 'KeyQ');
    expect(out).toEqual([decoy('left')]);
  });

  it('E asks for a hint once per press', () => {
    const { out, press, release } = keyboard(P1);
    press('KeyE', 'KeyE');
    release('KeyE');
    press('KeyE');
    expect(out).toEqual([hint(), hint()]);
  });

  it('ignores the other player’s keys', () => {
    const { out, press } = keyboard(P1);
    press('KeyI', 'KeyJ', 'KeyU', 'Enter');
    expect(out).toEqual([]);
  });

  it('reset lets go of everything', () => {
    const { kb, out, press } = keyboard(P1);
    press('KeyD', 'KeyF', 'Space');
    out.length = 0;
    kb.reset();
    expect(out).toEqual([chargeRelease(), moveBug(null), aim(0, 0)]);
  });
});

describe('keyboard + mouse: Player 2 (IJKL, U, mouse)', () => {
  it('IJKL moves the bug and U + direction is a decoy', () => {
    const { out, press, release } = keyboard(P2);
    press('KeyL');
    release('KeyL');
    press('KeyU', 'KeyK');
    expect(out).toEqual([moveBug('right'), moveBug(null), decoy('down')]);
  });

  it('the mouse aims, left button charges and strikes, right button hints', () => {
    const out: Action[] = [];
    const m = new MousePlayer(CONFIG.controls.mouse, (a) => out.push(a));
    m.pointerMove(100, 200);
    m.buttonDown(0, 110, 210);
    m.buttonUp(0);
    m.buttonDown(2, 120, 220);
    m.buttonUp(2);
    expect(out).toEqual([
      aimAt(100, 200),
      aimAt(110, 210),
      chargeStart(),
      chargeRelease(),
      aimAt(120, 220),
      hint(),
    ]);
  });
});

describe('reduceActions', () => {
  it('turns held actions into per-tick state', () => {
    const [t1, s1] = reduceActions(IDLE_CONTROL, [moveBug('up'), aim(1, 0), chargeStart()]);
    expect(t1).toMatchObject({ move: 'up', aimDx: 1, aimDy: 0, charging: true, decoy: null, hint: false, aimAt: null });
    const [t2, s2] = reduceActions(s1, []);
    expect(t2).toMatchObject({ move: 'up', charging: true });
    const [t3] = reduceActions(s2, [chargeRelease(), moveBug(null)]);
    expect(t3).toMatchObject({ move: null, charging: false });
  });

  it('a press and release inside one tick still strikes (held one tick)', () => {
    const [t1, s1] = reduceActions(IDLE_CONTROL, [chargeStart(), chargeRelease()]);
    expect(t1.charging).toBe(true);
    const [t2] = reduceActions(s1, []);
    expect(t2.charging).toBe(false);
  });

  it('decoy, hint and pointer moves only last one tick', () => {
    const [t1, s1] = reduceActions(IDLE_CONTROL, [decoy('left'), hint(), aimAt(5, 6)]);
    expect(t1).toMatchObject({ decoy: 'left', hint: true, aimAt: { x: 5, y: 6 } });
    const [t2, s2] = reduceActions(s1, []);
    expect(t2).toMatchObject({ decoy: null, hint: false, aimAt: null });
    expect(s2.pointer).toEqual({ x: 5, y: 6 });
  });
});

describe('gamepad', () => {
  const B = CONFIG.controls.gamepad;
  function pad(opts: { axes?: number[]; buttons?: number[]; trigger?: number } = {}): PadSnapshot {
    const buttons = Array.from({ length: 17 }, (_, i) => ({
      pressed: opts.buttons?.includes(i) ?? false,
      value: i === B.charge ? (opts.trigger ?? 0) : opts.buttons?.includes(i) ? 1 : 0,
    }));
    return { axes: opts.axes ?? [0, 0, 0, 0], buttons };
  }
  function player() {
    const out: Action[] = [];
    return { gp: new GamepadPlayer(B, (a) => out.push(a)), out };
  }

  it('left stick and D-pad move the bug', () => {
    expect(padDirection(pad({ axes: [0.9, 0.2, 0, 0] }), B)).toBe('right');
    expect(padDirection(pad({ axes: [0.1, -0.8, 0, 0] }), B)).toBe('up');
    expect(padDirection(pad({ axes: [0.2, 0.1, 0, 0] }), B)).toBeNull();
    expect(padDirection(pad({ buttons: [B.dpadLeft], axes: [0.9, 0, 0, 0] }), B)).toBe('left');
  });

  it('maps sticks, trigger, bumper and Y to actions', () => {
    const { gp, out } = player();
    gp.update(pad({ axes: [0, 1, 0, 0] }));
    gp.update(pad({ axes: [0, 0, 1, 0] }));
    gp.update(pad({ trigger: 1 }));
    gp.update(pad({ trigger: 0 }));
    gp.update(pad({ buttons: [B.hint] }));
    gp.update(pad({ buttons: [B.hint] }));
    expect(out).toEqual([
      moveBug('down'),
      moveBug(null),
      aim(1, 0),
      aim(0, 0),
      chargeStart(),
      chargeRelease(),
      hint(),
    ]);
  });

  it('right bumper + a stick direction is a decoy, not a move', () => {
    const { gp, out } = player();
    gp.update(pad({ buttons: [B.decoy] }));
    gp.update(pad({ buttons: [B.decoy], axes: [-1, 0, 0, 0] }));
    gp.update(pad({ buttons: [B.decoy], axes: [-1, 0, 0, 0] }));
    expect(out).toEqual([decoy('left')]);
  });

  it('reports confirm presses on the rising edge only', () => {
    const { gp } = player();
    expect(gp.update(pad({ buttons: [9] })).confirm).toBe(true);
    expect(gp.update(pad({ buttons: [9] })).confirm).toBe(false);
  });
});

describe('assignDevices', () => {
  it('falls back to keyboard (P1) and keyboard + mouse (P2) without pads', () => {
    expect(assignDevices([])).toEqual([
      { kind: 'keyboard', padIndex: null },
      { kind: 'keyboardMouse', padIndex: null },
    ]);
  });

  it('gives the first connected pad to Player 1, mixed with keyboard + mouse', () => {
    expect(assignDevices([2])).toEqual([
      { kind: 'gamepad', padIndex: 2 },
      { kind: 'keyboardMouse', padIndex: null },
    ]);
  });

  it('gives pads to players in connection order', () => {
    expect(assignDevices([3, 0, 1])).toEqual([
      { kind: 'gamepad', padIndex: 3 },
      { kind: 'gamepad', padIndex: 0 },
    ]);
  });
});
