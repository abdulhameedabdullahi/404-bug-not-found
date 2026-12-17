/**
 * Mouse → actions for one player: the pointer aims, one button charges and
 * strikes, another asks for a hint. Positions are game pixels.
 */
import { aimAt, chargeRelease, chargeStart, hint, type Action } from './actions';

export interface MouseBindings {
  readonly charge: number;
  readonly hint: number;
}

export class MousePlayer {
  private charging = false;

  constructor(
    private readonly buttons: MouseBindings,
    private readonly emit: (action: Action) => void,
  ) {}

  pointerMove(x: number, y: number): void {
    this.emit(aimAt(x, y));
  }

  buttonDown(button: number, x: number, y: number): void {
    this.emit(aimAt(x, y));
    if (button === this.buttons.charge && !this.charging) {
      this.charging = true;
      this.emit(chargeStart());
    }
    if (button === this.buttons.hint) this.emit(hint());
  }

  buttonUp(button: number): void {
    if (button === this.buttons.charge && this.charging) {
      this.charging = false;
      this.emit(chargeRelease());
    }
  }

  reset(): void {
    if (this.charging) this.buttonUp(this.buttons.charge);
  }
}
