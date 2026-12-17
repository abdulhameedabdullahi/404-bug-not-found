/**
 * Which device each Versus player uses. Gamepads go to players in the order
 * they were connected (first pad = Player 1); anyone without a pad falls back
 * to the keyboard (Player 1) or keyboard + mouse (Player 2).
 */

export type DeviceKind = 'gamepad' | 'keyboard' | 'keyboardMouse';

export interface DeviceAssignment {
  readonly kind: DeviceKind;
  /** Gamepad API index when kind is 'gamepad'. */
  readonly padIndex: number | null;
}

/** `padOrder` lists connected pad indices, oldest connection first. */
export function assignDevices(padOrder: readonly number[]): [DeviceAssignment, DeviceAssignment] {
  const pad = (i: number): DeviceAssignment | null => {
    const index = padOrder[i];
    return index === undefined ? null : { kind: 'gamepad', padIndex: index };
  };
  return [
    pad(0) ?? { kind: 'keyboard', padIndex: null },
    pad(1) ?? { kind: 'keyboardMouse', padIndex: null },
  ];
}

export function sameAssignment(a: DeviceAssignment, b: DeviceAssignment): boolean {
  return a.kind === b.kind && a.padIndex === b.padIndex;
}
