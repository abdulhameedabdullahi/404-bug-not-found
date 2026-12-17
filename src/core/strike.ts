/**
 * Strike charge, radius and hit test. Pure logic only: no Phaser imports.
 * Cooldown after a miss arrives in M2.
 */
import type { Cell } from './types';

export interface ChargeRules {
  readonly minRadius: number;
  readonly maxRadius: number;
  readonly chargeTicks: number;
}

/** Radius in cells after holding the button for `heldTicks` ticks. */
export function chargeRadius(heldTicks: number, rules: ChargeRules): number {
  const t = Math.min(1, Math.max(0, heldTicks / rules.chargeTicks));
  return rules.minRadius + (rules.maxRadius - rules.minRadius) * t;
}

/** A strike hits if the target cell's centre is within `radius` cells of the aimed cell's centre. */
export function isHit(aim: Cell, radius: number, target: Cell): boolean {
  const dc = target.col - aim.col;
  const dr = target.row - aim.row;
  return dc * dc + dr * dr <= radius * radius;
}
