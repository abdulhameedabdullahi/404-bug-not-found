/**
 * Human-readable control legends, built from the bindings in config.ts so the
 * on-screen help always matches the real keys.
 */
import { CONFIG } from '../config';
import type { DeviceKind } from './assign';

/** 'KeyW' → 'W', 'Digit1' → '1', 'Space' → 'Space'. */
export function keyName(code: string): string {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  return code;
}

/** One line per action group: [what, how]. */
export function controlLegend(player: 0 | 1, kind: DeviceKind): ReadonlyArray<readonly [string, string]> {
  if (kind === 'gamepad') {
    return [
      ['bug', 'L-stick / D-pad'],
      ['decoy', 'RB + dir'],
      ['aim', 'R-stick'],
      ['strike', 'hold RT'],
      ['hint', 'Y'],
    ];
  }
  const k = CONFIG.controls.versusKeyboard;
  if (player === 0) {
    const p = k.p1;
    return [
      ['bug', [p.up, p.left, p.down, p.right].map(keyName).join('')],
      ['decoy', `${keyName(p.decoy)} + dir`],
      ['aim', [p.aimUp, p.aimLeft, p.aimDown, p.aimRight].map(keyName).join('')],
      ['strike', `hold ${keyName(p.charge)}`],
      ['hint', keyName(p.hint)],
    ];
  }
  const p = k.p2;
  return [
    ['bug', [p.up, p.left, p.down, p.right].map(keyName).join('')],
    ['decoy', `${keyName(p.decoy)} + dir`],
    ['aim', 'mouse'],
    ['strike', 'hold click'],
    ['hint', 'right-click'],
  ];
}
