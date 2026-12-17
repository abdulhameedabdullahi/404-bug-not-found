import Phaser from 'phaser';
import { CONFIG } from '../config';
import { createBoard, type Board } from '../core/board';
import { createRound, makeRoundRules, stepRound, ticksLeft, type RoundRules, type RoundState } from '../core/round';
import { IDLE_CONTROL, reduceActions, type ControlState } from '../input/actions';
import { InputManager } from '../input/manager';
import { THEME } from '../theme';
import { Banner } from '../ui/banner';
import { BoardView } from '../ui/boardView';
import { Effects } from '../ui/effects';
import { Hud } from '../ui/hud';
import { cellCenter, pointToCell } from '../ui/layout';

const D = CONFIG.display;
const MS_PER_TICK = 1000 / CONFIG.sim.ticksPerSecond;
const PLAY_AGAIN = 'Press Enter to play again';

/**
 * Duel (M1 prototype): a single round. Phaser only draws the core state; all
 * rules run in src/core on a fixed 60 Hz tick, fed by actions from src/input
 * (hider = keyboard, hunter = mouse). Visual effects react to state changes
 * and never feed back into the simulation.
 */
export class MatchScene extends Phaser.Scene {
  private rules!: RoundRules;
  private board!: Board;
  private state!: RoundState;
  private accumulator = 0;

  // Input: player 0 = hider, player 1 = hunter.
  private controls!: InputManager;
  private hider: ControlState = IDLE_CONTROL;
  private hunter: ControlState = IDLE_CONTROL;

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
    this.hider = IDLE_CONTROL;
    this.hunter = IDLE_CONTROL;
    this.accumulator = 0;
    this.seenStrikes = 0;
    this.hitRevealAt = 0;

    this.boardView = new BoardView(this, this.board);
    this.effects = new Effects(this, this.rules, this.board);
    this.hud = new Hud(this);
    this.banner = new Banner(this);

    this.controls = new InputManager(this, 'duel');

    // The crosshair replaces the system cursor.
    this.input.setDefaultCursor('none');

    this.state = createRound(Math.floor(Math.random() * 0x7fffffff), this.rules);
  }

  update(time: number, delta: number): void {
    const frame = this.controls.poll();
    if (frame.menu.back) {
      this.scene.start('ModeSelect');
      return;
    }
    if (frame.menu.confirm && this.state.phase === 'over' && this.banner.visible) {
      this.banner.hide(() => this.scene.restart());
    }

    this.accumulator = Math.min(this.accumulator + delta, MS_PER_TICK * D.maxTicksPerFrame);
    // This frame's actions go to the first tick; later ticks keep what is held.
    let hiderActions = frame.players[0];
    let hunterActions = frame.players[1];
    while (this.accumulator >= MS_PER_TICK) {
      this.accumulator -= MS_PER_TICK;
      const [h, hider] = reduceActions(this.hider, hiderActions);
      const [k, hunter] = reduceActions(this.hunter, hunterActions);
      this.hider = hider;
      this.hunter = hunter;
      hiderActions = [];
      hunterActions = [];
      const prev = this.state;
      this.state = stepRound(
        this.state,
        { hiderDir: h.move, decoyDir: h.decoy, aim: this.aim(), pressed: k.charging, hint: k.hint },
        this.rules,
      );
      this.react(prev, this.state, time);
    }

    const s = this.state;
    const p = this.pointer();
    const aim = this.aim();
    const left = ticksLeft(s, this.rules);
    this.boardView.setActiveRow(s.phase === 'live' ? aim.row : null);
    this.boardView.update(time);
    this.effects.draw(s, { time, delta, pointer: p, aim, hitRevealAt: this.hitRevealAt });
    this.hud.update({
      secondsLeft: Math.ceil(left / CONFIG.sim.ticksPerSecond),
      timeFraction: left / this.rules.liveTicks,
      live: s.phase === 'live',
      strikesLeft: s.strikesLeft,
      strikesTotal: this.rules.strikesPerRound,
      hintsLeft: s.hintsLeft,
      decoysLeft: s.decoysLeft,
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

  /** The hunter's pointer, in game pixels. */
  private pointer(): { x: number; y: number } {
    // Until the first pointer action arrives, aim at the board centre.
    return this.hunter.pointer ?? cellCenter({ col: Math.floor(CONFIG.board.cols / 2), row: Math.floor(CONFIG.board.rows / 2) });
  }

  private aim() {
    const p = this.pointer();
    return pointToCell(p.x, p.y);
  }
}
