import Phaser from 'phaser';
import { CONFIG } from '../config';
import { FAKE_CODE_LANE_A, FAKE_CODE_LANE_B, createBoard, type Board } from '../core/board';
import type { RoundState } from '../core/round';
import {
  PLAYERS,
  aimCell,
  createVersusMatch,
  makeVersusRules,
  nextVersusRound,
  opponent,
  stepVersus,
  versusTicksLeft,
  type PlayerIndex,
  type VersusMatch,
  type VersusPlayerInput,
  type VersusResult,
  type VersusRules,
} from '../core/versus';
import { IDLE_CONTROL, reduceActions, type Action, type ControlState } from '../input/actions';
import type { DeviceKind } from '../input/assign';
import { controlLegend } from '../input/labels';
import { InputManager } from '../input/manager';
import { PALETTE, THEME, textStyle } from '../theme';
import { BoardView } from '../ui/boardView';
import { Effects } from '../ui/effects';
import { boardHeight, boardToPoint, boardWidth, cellCenter, pointToBoard, type BoardGeom } from '../ui/layout';
import { VersusBanner } from '../ui/versusBanner';
import { VersusHud } from '../ui/versusHud';

const D = CONFIG.display;
const V = THEME.versus;
const MS_PER_TICK = 1000 / CONFIG.sim.ticksPerSecond;
const PLAYER_COLORS: readonly [number, number] = [PALETTE.p1, PALETTE.p2];
const NAMES = ['P1', 'P2'] as const;

/** The board player p hides on: P1 left, P2 right. */
function makeGeom(p: PlayerIndex): BoardGeom {
  const width = CONFIG.versus.cols * V.cellW;
  return {
    x: p === 0 ? V.edgePad + V.gutterWidth : D.width - V.edgePad - width,
    y: V.boardY,
    cellW: V.cellW,
    cellH: V.cellH,
    cols: CONFIG.versus.cols,
    rows: CONFIG.versus.rows,
    gutterWidth: V.gutterWidth,
    codeSize: V.codeSize,
    lineNumberSize: V.lineNumberSize,
    flickerSize: V.flickerSize,
  };
}

const REASONS: Record<VersusResult['reason'], string> = {
  hit: '',
  doubleHit: 'BOTH BUGS FIXED AT ONCE',
  timeout: 'TIME UP',
  outOfStrikes: 'BOTH OUT OF STRIKES',
};

interface VersusData {
  /** Carried between rounds; absent for a fresh match. */
  readonly match?: VersusMatch;
}

/**
 * Versus: both players hide a bug on their own board and hunt the other's at
 * the same time. Rules run in src/core/versus.ts on the fixed 60 Hz tick; this
 * scene only turns actions into ticks and draws the state. The scene restarts
 * for each round with the match carried in its data.
 */
export class VersusScene extends Phaser.Scene {
  private rules!: VersusRules;
  private match!: VersusMatch;
  private controls!: InputManager;
  private held: [ControlState, ControlState] = [IDLE_CONTROL, IDLE_CONTROL];
  private accumulator = 0;

  private geoms!: [BoardGeom, BoardGeom];
  private views!: [BoardView, BoardView];
  private effects!: [Effects, Effects];
  private hud!: VersusHud;
  private banner!: VersusBanner;
  private legends: Phaser.GameObjects.Text[] = [];
  private legendDevices: string[] = [];
  private seenStrikes: [number, number] = [0, 0];
  private hitRevealAt: [number, number] = [0, 0];
  /** When the round result appeared; the next round starts by itself after a pause. */
  private resultAt: number | null = null;

  constructor() {
    super('Versus');
  }

  create(data: VersusData): void {
    this.rules = makeVersusRules();
    this.match = data.match ?? createVersusMatch(Math.floor(Math.random() * 0x7fffffff), this.rules);
    this.held = [IDLE_CONTROL, IDLE_CONTROL];
    this.accumulator = 0;
    this.seenStrikes = [0, 0];
    this.hitRevealAt = [0, 0];
    this.resultAt = null;
    this.legends = [];
    this.legendDevices = [];

    this.geoms = [makeGeom(0), makeGeom(1)];
    const boards: [Board, Board] = [
      createBoard(CONFIG.versus.cols, CONFIG.versus.rows, FAKE_CODE_LANE_A),
      createBoard(CONFIG.versus.cols, CONFIG.versus.rows, FAKE_CODE_LANE_B),
    ];
    this.drawFrame();
    this.views = [
      new BoardView(this, boards[0], this.geoms[0], PLAYER_COLORS[0]),
      new BoardView(this, boards[1], this.geoms[1], PLAYER_COLORS[1]),
    ];
    // Each board's crosshair and charge circle are drawn in the colour of the player HUNTING there.
    this.effects = [
      new Effects(this, this.rules.round, boards[0], this.geoms[0], { hunter: PLAYER_COLORS[1] }),
      new Effects(this, this.rules.round, boards[1], this.geoms[1], { hunter: PLAYER_COLORS[0] }),
    ];
    this.hud = new VersusHud(this);
    this.banner = new VersusBanner(this);
    this.controls = new InputManager(this, 'versus');
    this.input.setDefaultCursor('none');
  }

  update(time: number, delta: number): void {
    const frame = this.controls.poll();
    if (frame.menu.back) {
      this.scene.start('ModeSelect');
      return;
    }
    const result = this.match.round.result;
    if (result) {
      if (this.match.winner !== null) {
        if (frame.menu.confirm) this.scene.restart({});
      } else if (frame.menu.confirm || (this.resultAt !== null && time - this.resultAt >= CONFIG.versus.betweenRoundsMs)) {
        this.scene.restart({ match: nextVersusRound(this.match, this.rules) } satisfies VersusData);
        return;
      }
    }

    this.accumulator = Math.min(this.accumulator + delta, MS_PER_TICK * D.maxTicksPerFrame);
    // This frame's actions go to the first tick; later ticks keep what is held.
    let actions: [readonly Action[], readonly Action[]] = [frame.players[0], frame.players[1]];
    while (this.accumulator >= MS_PER_TICK) {
      this.accumulator -= MS_PER_TICK;
      const inputs = PLAYERS.map((p) => this.tickInput(p, actions[p])) as [VersusPlayerInput, VersusPlayerInput];
      actions = [[], []];
      const prev = this.match;
      this.match = stepVersus(this.match, inputs, this.rules);
      this.react(prev, this.match, time);
    }
    this.render(time, delta);
  }

  /** One player's actions → one tick of core input. A pointer aims on the board this player hunts. */
  private tickInput(p: PlayerIndex, actions: readonly Action[]): VersusPlayerInput {
    const [t, held] = reduceActions(this.held[p], actions);
    this.held[p] = held;
    const huntGeom = this.geoms[opponent(p)];
    return {
      move: t.move,
      decoy: t.decoy,
      aimDx: t.aimDx,
      aimDy: t.aimDy,
      aimAt: t.aimAt ? pointToBoard(t.aimAt.x, t.aimAt.y, huntGeom) : null,
      charging: t.charging,
      hint: t.hint,
    };
  }

  /** One-off effects for what changed this tick. */
  private react(prev: VersusMatch, next: VersusMatch, time: number): void {
    PLAYERS.forEach((lane) => {
      const strikes = next.round.lanes[lane].strikes;
      for (const s of strikes.slice(this.seenStrikes[lane])) if (!s.hit) this.effects[lane].missSnap(s);
      this.seenStrikes[lane] = strikes.length;
    });
    const result = next.round.result;
    if (!result || prev.round.result) return;

    // Freeze frame, then the hit reveal on every board where a bug was found.
    const freeze = THEME.fx.hit.freezeMs;
    PLAYERS.forEach((lane) => {
      const l = next.round.lanes[lane];
      if (l.outcome !== 'hit') return;
      this.hitRevealAt[lane] = time + freeze;
      this.time.delayedCall(freeze, () => this.effects[lane].hitBurst(l.bug.cell, this.time.now));
    });
    this.showResult(result, time);
  }

  private showResult(result: VersusResult, time: number): void {
    this.resultAt = time;
    this.input.setDefaultCursor('default');
    const m = this.match;
    const boardMidY = V.boardY + boardHeight(this.geoms[0]) / 2;
    if (m.winner !== null) {
      const score = `${m.wins[m.winner]} – ${m.wins[opponent(m.winner)]}`;
      this.banner.showMatchWin(NAMES[m.winner], PLAYER_COLORS[m.winner], score, 'Enter / Start: rematch   ·   Esc / Back: menu', boardMidY);
      return;
    }
    const prompt = 'Next round starts in a moment   ·   Enter / Start: now';
    if (result.winner === null) {
      this.banner.showDraw(REASONS[result.reason], prompt, boardMidY);
      return;
    }
    // The loser's own board is where their bug was found.
    const loser = opponent(result.winner);
    this.views[loser].glitch(THEME.banner.glitch.boardGlitchMs);
    const bugY = cellCenter(m.round.lanes[loser].bug.cell, this.geoms[loser]).y;
    this.banner.showRoundWin(result.winner, NAMES[result.winner], PLAYER_COLORS[result.winner], this.geoms[loser], bugY, prompt);
  }

  private render(time: number, delta: number): void {
    const m = this.match;
    const round = m.round;
    const over = round.result !== null;

    PLAYERS.forEach((lane) => {
      const hunter = opponent(lane);
      const geom = this.geoms[lane];
      // Once the round is decided, both boards reveal where their bug was.
      const state: RoundState = over ? { ...round.lanes[lane], phase: 'over' } : round.lanes[lane];
      const aimPos = round.aims[hunter];
      const aim = aimCell(aimPos, this.rules);
      this.views[lane].setActiveRow(state.phase === 'live' ? aim.row : null);
      this.views[lane].update(time);
      this.effects[lane].draw(state, {
        time,
        delta,
        pointer: boardToPoint(aimPos, geom),
        aim,
        hitRevealAt: this.hitRevealAt[lane],
      });
    });

    const left = versusTicksLeft(round, this.rules);
    const devices = this.controls.devices;
    this.hud.update({
      secondsLeft: Math.ceil(left / CONFIG.sim.ticksPerSecond),
      timeFraction: left / this.rules.round.liveTicks,
      live: !over && round.tick >= this.rules.round.revealTicks,
      roundNumber: m.roundNumber,
      players: [this.sideView(0, devices[0].kind), this.sideView(1, devices[1].kind)],
    });
    this.updateLegends();
    this.banner.update(time);
  }

  private sideView(p: PlayerIndex, device: DeviceKind) {
    const own = this.match.round.lanes[p];
    const hunting = this.match.round.lanes[opponent(p)];
    return {
      wins: this.match.wins[p],
      winsToWin: this.rules.winsToWin,
      strikesLeft: hunting.strikesLeft,
      strikesTotal: this.rules.round.strikesPerRound,
      hintsLeft: hunting.hintsLeft,
      decoysLeft: own.decoysLeft,
      device,
    };
  }

  // ---- static frame ---------------------------------------------------------

  /** Divider, owner-coloured frames and "who hides / who hunts" captions. */
  private drawFrame(): void {
    const g = this.add.graphics().setDepth(THEME.depth.grid);
    const top = V.boardY - THEME.board.fileTab.height - V.framePad;
    const bottom = V.boardY + boardHeight(this.geoms[0]) + V.framePad;
    g.fillStyle(PALETTE.uiMuted, V.dividerAlpha).fillRect(D.width / 2 - V.dividerWidth / 2, top, V.dividerWidth, bottom - top);

    PLAYERS.forEach((p) => {
      const geom = this.geoms[p];
      const color = PLAYER_COLORS[p];
      const left = geom.x - geom.gutterWidth - V.framePad;
      const width = geom.gutterWidth + boardWidth(geom) + V.framePad * 2;
      g.lineStyle(V.frameWidth, color, V.frameAlpha).strokeRect(left, top, width, bottom - top);

      // "P1 HIDES HERE · P2 HUNTS HERE", each name in its colour.
      const style = (c: number) => textStyle(THEME.font.bold, V.captionSize, c);
      const cx = geom.x - geom.gutterWidth / 2 + boardWidth(geom) / 2;
      const a = this.add.text(0, V.captionY, `${NAMES[p]} HIDES HERE`, style(color)).setOrigin(0, 0.5);
      const dot = this.add.text(0, V.captionY, '  ·  ', style(PALETTE.uiMuted)).setOrigin(0, 0.5);
      const b = this.add.text(0, V.captionY, `${NAMES[opponent(p)]} HUNTS HERE`, style(PLAYER_COLORS[opponent(p)])).setOrigin(0, 0.5);
      let x = cx - (a.width + dot.width + b.width) / 2;
      for (const t of [a, dot, b]) {
        t.setX(x);
        x += t.width;
      }

      this.legends.push(
        this.add
          .text(cx, V.legendY, '', {
            ...textStyle(THEME.font.regular, V.legendSize, PALETTE.uiMuted),
            align: 'center',
            wordWrap: { width: width - V.framePad * 2 },
          })
          .setOrigin(0.5, 0),
      );
    });
  }

  /** Under each player's own board: the controls of the device they are using right now. */
  private updateLegends(): void {
    const devices = this.controls.devices;
    PLAYERS.forEach((p) => {
      const kind = devices[p].kind;
      if (this.legendDevices[p] === kind) return;
      this.legendDevices[p] = kind;
      const text = controlLegend(p, kind)
        .map(([what, how]) => `${how} ${what}`)
        .join('  ·  ');
      this.legends[p]?.setText(`${NAMES[p]}:  ${text}`);
    });
  }
}
