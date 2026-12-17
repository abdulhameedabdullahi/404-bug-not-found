/**
 * Keyboard → actions for one player. Feed it key codes with `handleKey`;
 * it emits actions only when what the player holds actually changes, so
 * OS key repeat never double-fires a strike, hint or decoy.
 */
import type { Direction } from '../core/types';
import { aim, chargeRelease, chargeStart, decoy, hint, moveBug, type Action } from './actions';

export interface KeyboardBindings {
  readonly up: string;
  readonly down: string;
  readonly left: string;
  readonly right: string;
  /** Hold with a direction key to launch a decoy that way. */
  readonly decoy?: string;
  readonly aimUp?: string;
  readonly aimDown?: string;
  readonly aimLeft?: string;
  readonly aimRight?: string;
  readonly charge?: string;
  readonly hint?: string;
}

export class KeyboardPlayer {
  private readonly held = new Set<string>();
  /** Direction keys in the order they went down; the newest wins. */
  private dirs: Direction[] = [];
  private lastMove: Direction | null = null;
  private lastAim = { dx: 0, dy: 0 };

  constructor(
    private readonly keys: KeyboardBindings,
    private readonly emit: (action: Action) => void,
  ) {}

  /** True if the code is one of this player's keys (so the caller can preventDefault). */
  owns(code: string): boolean {
    return Object.values(this.keys).includes(code);
  }

  handleKey(code: string, down: boolean): void {
    if (!this.owns(code)) return;
    const wasHeld = this.held.has(code);
    if (down === wasHeld) return; // OS key repeat, or a stray key-up
    if (down) this.held.add(code);
    else this.held.delete(code);
    const k = this.keys;

    const dir = this.dirOf(code);
    if (dir) {
      this.dirs = this.dirs.filter((d) => d !== dir);
      if (down) {
        this.dirs.push(dir);
        if (k.decoy && this.held.has(k.decoy)) this.emit(decoy(dir));
      }
    }
    if (code === k.charge) this.emit(down ? chargeStart() : chargeRelease());
    if (code === k.hint && down) this.emit(hint());
    this.syncMove();
    this.syncAim();
  }

  /** Lets go of everything (window blur, device switch). */
  reset(): void {
    if (this.keys.charge && this.held.has(this.keys.charge)) this.emit(chargeRelease());
    this.held.clear();
    this.dirs = [];
    this.syncMove();
    this.syncAim();
  }

  private dirOf(code: string): Direction | null {
    const k = this.keys;
    if (code === k.up) return 'up';
    if (code === k.down) return 'down';
    if (code === k.left) return 'left';
    if (code === k.right) return 'right';
    return null;
  }

  /** While the decoy key is held, direction keys aim decoys and the bug stays still. */
  private syncMove(): void {
    const decoyHeld = this.keys.decoy !== undefined && this.held.has(this.keys.decoy);
    const move = decoyHeld ? null : (this.dirs[this.dirs.length - 1] ?? null);
    if (move === this.lastMove) return;
    this.lastMove = move;
    this.emit(moveBug(move));
  }

  private syncAim(): void {
    const k = this.keys;
    const on = (code?: string) => (code !== undefined && this.held.has(code) ? 1 : 0);
    const dx = on(k.aimRight) - on(k.aimLeft);
    const dy = on(k.aimDown) - on(k.aimUp);
    if (dx === this.lastAim.dx && dy === this.lastAim.dy) return;
    this.lastAim = { dx, dy };
    this.emit(aim(dx, dy));
  }
}
