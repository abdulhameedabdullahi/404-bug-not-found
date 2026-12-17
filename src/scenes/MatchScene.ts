import Phaser from 'phaser';
import { CONFIG } from '../config';
import { createBoard, type Board } from '../core/board';
import { createRound, makeRoundRules, stepRound, ticksLeft, type RoundRules, type RoundState } from '../core/round';
import type { Direction } from '../core/types';
import { THEME } from '../theme';
import { Banner } from '../ui/banner';
import { BoardView } from '../ui/boardView';
import { Effects } from '../ui/effects';
import { Hud } from '../ui/hud';
import { cellCenter, pointToCell } from '../ui/layout';

const D = CONFIG.display;
const MS_PER_TICK = 1000 / CONFIG.sim.ticksPerSecond;
const PLAY_AGAIN = 'Press Enter to play again';

const DIR_KEYS: ReadonlyArray<[string, Direction]> = [
  [CONFIG.keys.up, 'up'],
  [CONFIG.keys.down, 'down'],
  [CONFIG.keys.left, 'left'],
  [CONFIG.keys.right, 'right'],
];

/**
 * M1 prototype: a single round. Phaser only draws the core state and reads
 * input; all rules run in src/core on a fixed 60 Hz tick. Visual effects
 * react to state changes and never feed back into the simulation.
 */
export class MatchScene extends Phaser.Scene {
  private rules!: RoundRules;
  private board!: Board;
  private state!: RoundState;
  private accumulator = 0;

  // Input
  private heldDirs: Direction[] = [];
  private pressLatched = false;
  private hintLatched = false;
  private onKeyDown = (e: KeyboardEvent) => this.handleKey(e, true);
  private onKeyUp = (e: KeyboardEvent) => this.handleKey(e, false);

  // Views
  private boardView!: BoardView;
  private effects!: Effects;
  private hud!: Hud;
  private banner!: Banner;
  private seenStrikes = 0;
  private hitRevealAt = 0;

  constructor() {
    super('Match');
  }

  create(): void {
    this.rules = makeRoundRules();
    this.board = createBoard(CONFIG.board.cols, CONFIG.board.rows);
    this.heldDirs = [];
    this.pressLatched = false;
    this.hintLatched = false;
    this.accumulator = 0;
    this.seenStrikes = 0;
    this.hitRevealAt = 0;

    this.boardView = new BoardView(this, this.board);
    this.effects = new Effects(this, this.rules, this.board);
    this.hud = new Hud(this);
    this.banner = new Banner(this);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearHeld);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.clearHeld);
    });

    // The crosshair replaces the system cursor.
    this.input.setDefaultCursor('none');
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) this.pressLatched = true;
      if (p.rightButtonDown()) this.hintLatched = true;
    });

    this.state = createRound(Math.floor(Math.random() * 0x7fffffff), this.rules);
  }

  update(time: number, delta: number): void {
    this.accumulator = Math.min(this.accumulator + delta, MS_PER_TICK * D.maxTicksPerFrame);
    const p = this.input.activePointer;
    while (this.accumulator >= MS_PER_TICK) {
      this.accumulator -= MS_PER_TICK;
      const prev = this.state;
      this.state = stepRound(
        this.state,
        {
          hiderDir: this.heldDirs[this.heldDirs.length - 1] ?? null,
          aim: pointToCell(p.worldX, p.worldY),
          pressed: p.leftButtonDown() || this.pressLatched,
          hint: this.hintLatched,
          decoyDir: null,
        },
        this.rules,
      );
      this.pressLatched = false;
      this.hintLatched = false;
      this.react(prev, this.state, time);
    }

    const s = this.state;
    const aim = pointToCell(p.worldX, p.worldY);
    const left = ticksLeft(s, this.rules);
    this.boardView.setActiveRow(s.phase === 'live' ? aim.row : null);
    this.boardView.update(time);
    this.effects.draw(s, { time, delta, pointer: { x: p.worldX, y: p.worldY }, aim, hitRevealAt: this.hitRevealAt });
    this.hud.update({
      secondsLeft: Math.ceil(left / CONFIG.sim.ticksPerSecond),
      timeFraction: left / this.rules.liveTicks,
      live: s.phase === 'live',
      strikesLeft: s.strikesLeft,
      strikesTotal: this.rules.strikesPerRound,
      hintsLeft: s.hintsLeft,
    });
    this.banner.update(time);
  }

  /** Fire one-off effects for what changed this tick. */
  private react(prev: RoundState, next: RoundState, time: number): void {
    for (const strike of next.strikes.slice(this.seenStrikes)) {
      if (!strike.hit) this.effects.missSnap(strike);
    }
    this.seenStrikes = next.strikes.length;

    if (prev.phase === 'over' || next.phase !== 'over') return;
    this.input.setDefaultCursor('default');
    const bugY = cellCenter(next.bug.cell).y;
    if (next.outcome === 'hit') {
      // Freeze frame, then the reveal.
      const freeze = THEME.fx.hit.freezeMs;
      this.hitRevealAt = time + freeze;
      this.time.delayedCall(freeze, () => {
        this.effects.hitBurst(next.bug.cell, this.time.now);
        this.banner.show('hunter', PLAY_AGAIN, bugY);
      });
    } else {
      this.boardView.glitch(THEME.banner.glitch.boardGlitchMs);
      this.banner.show('hider', PLAY_AGAIN, bugY);
    }
  }

  // ---- input -------------------------------------------------------------

  private handleKey(e: KeyboardEvent, down: boolean): void {
    const dir = DIR_KEYS.find(([code]) => code === e.code)?.[1];
    if (dir) {
      this.heldDirs = this.heldDirs.filter((d) => d !== dir);
      if (down) this.heldDirs.push(dir);
      e.preventDefault();
      return;
    }
    if (!down) return;
    if (e.code === CONFIG.keys.decoy) e.preventDefault();
    if (e.code === CONFIG.keys.back) {
      this.scene.restart();
    } else if (e.code === CONFIG.keys.confirm && this.state.phase === 'over' && this.banner.visible) {
      this.banner.hide(() => this.scene.restart());
    }
  }

  private clearHeld = (): void => {
    this.heldDirs = [];
  };
}
