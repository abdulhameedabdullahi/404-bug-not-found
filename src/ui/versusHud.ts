/**
 * Versus top bar: Player 1 on the left, Player 2 on the right, each in their
 * colour with their device icon, round wins, strikes, hint and decoys. The
 * shared round timer and the round number sit in the centre.
 */
import Phaser from 'phaser';
import { CONFIG } from '../config';
import type { DeviceKind } from '../input/assign';
import { PALETTE, THEME, hex, textStyle } from '../theme';
import { TimerRing } from './hud';
import { MOUSE_ASPECT, drawGamepad, drawKeyboard, drawMagnifier, drawMouse } from './icons';

const W = CONFIG.display.width;
const H = THEME.hud;
const V = THEME.versus.hud;

export interface VersusSideView {
  readonly wins: number;
  readonly winsToWin: number;
  readonly strikesLeft: number;
  readonly strikesTotal: number;
  readonly hintsLeft: number;
  readonly decoysLeft: number;
  readonly device: DeviceKind;
}

export interface VersusHudView {
  readonly secondsLeft: number;
  readonly timeFraction: number;
  readonly live: boolean;
  readonly roundNumber: number;
  readonly players: readonly [VersusSideView, VersusSideView];
}

/** One player's half of the bar. `dir` is +1 laid out left-to-right, -1 right-to-left. */
class Side {
  private readonly icons: Phaser.GameObjects.Graphics;
  private readonly dynamic: Phaser.GameObjects.Graphics;
  private readonly name: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;
  private readonly decoyText: Phaser.GameObjects.Text;
  private device: DeviceKind | null = null;
  private readonly row1: number;
  private readonly row2: number;
  private readonly edge: number;

  constructor(
    scene: Phaser.Scene,
    label: string,
    private readonly color: number,
    private readonly dir: 1 | -1,
  ) {
    const depth = THEME.depth.hud;
    const mid = H.height / 2;
    this.row1 = mid - V.rowGap / 2 - 4;
    this.row2 = mid + V.rowGap / 2 + 4;
    this.edge = dir === 1 ? V.edgePad : W - V.edgePad;
    const origin = dir === 1 ? 0 : 1;
    this.icons = scene.add.graphics().setDepth(depth);
    this.dynamic = scene.add.graphics().setDepth(depth);
    this.name = scene.add
      .text(0, this.row1, label, textStyle(THEME.font.extraBold, V.nameSize, color))
      .setOrigin(origin, 0.5)
      .setDepth(depth);
    const count = (c: number) =>
      scene.add.text(0, this.row2, '', textStyle(THEME.font.bold, V.countSize, c)).setOrigin(origin, 0.5).setDepth(depth);
    this.hintText = count(PALETTE.warning);
    this.decoyText = count(PALETTE.hider);
  }

  update(v: VersusSideView): void {
    const d = this.dir;
    const g = this.dynamic.clear();

    // Row 1: [device] P1  ● ● ○  (round wins)
    if (v.device !== this.device) this.drawDevice(v.device);
    let x = this.edge + d * (this.deviceWidth(v.device) + H.iconGap);
    this.name.setX(x);
    x += d * (this.name.width + H.groupGap / 2);
    const pip = V.winPip;
    for (let i = 0; i < v.winsToWin; i++) {
      const cx = x + d * (pip.radius + i * (pip.radius * 2 + pip.gap));
      if (i < v.wins) g.fillStyle(this.color, 1).fillCircle(cx, this.row1, pip.radius);
      else g.lineStyle(pip.lineWidth, this.color, 0.6).strokeCircle(cx, this.row1, pip.radius - pip.lineWidth / 2);
    }

    // Row 2: strikes  hint ×n  DECOY ×n
    const dot = V.strikeDot;
    x = this.edge;
    for (let i = 0; i < v.strikesTotal; i++) {
      const cx = x + d * (dot.radius + i * (dot.radius * 2 + dot.gap));
      if (i < v.strikesLeft) g.fillStyle(this.color, 1).fillCircle(cx, this.row2, dot.radius);
      else g.lineStyle(dot.hollowLineWidth, PALETTE.uiMuted, 1).strokeCircle(cx, this.row2, dot.radius - dot.hollowLineWidth / 2);
    }
    x += d * (v.strikesTotal * (dot.radius * 2 + dot.gap) + H.groupGap / 2);

    const hintColor = v.hintsLeft > 0 ? PALETTE.warning : PALETTE.uiMuted;
    const icon = V.countSize;
    drawMagnifier(g, x + (d * icon) / 2, this.row2, icon, hintColor, H.iconLineWidth - 1);
    x += d * (icon + H.iconGap / 2);
    this.hintText.setText(`×${v.hintsLeft}`).setColor(hex(hintColor)).setX(x);
    x += d * (this.hintText.width + H.groupGap / 2);
    this.decoyText
      .setText(`DECOY ×${v.decoysLeft}`)
      .setColor(hex(v.decoysLeft > 0 ? PALETTE.hider : PALETTE.uiMuted))
      .setX(x);
  }

  private deviceWidth(kind: DeviceKind): number {
    const mouseW = V.iconSize * MOUSE_ASPECT;
    if (kind === 'keyboardMouse') return V.iconSize + H.iconGap / 2 + mouseW;
    return V.iconSize;
  }

  /** Redrawn only when the device changes (hot-plug). */
  private drawDevice(kind: DeviceKind): void {
    this.device = kind;
    const g = this.icons.clear();
    const d = this.dir;
    const size = V.iconSize;
    const lw = H.iconLineWidth;
    const first = this.edge + (d * size) / 2;
    if (kind === 'gamepad') {
      drawGamepad(g, first, this.row1, size, this.color, lw);
      return;
    }
    drawKeyboard(g, first, this.row1, size, this.color, lw);
    if (kind === 'keyboardMouse') {
      const mouseW = size * MOUSE_ASPECT;
      drawMouse(g, first + d * (size / 2 + H.iconGap / 2 + mouseW / 2), this.row1, size * 0.8, this.color, lw);
    }
  }
}

export class VersusHud {
  private readonly timer: TimerRing;
  private readonly roundLabel: Phaser.GameObjects.Text;
  private readonly sides: [Side, Side];

  constructor(scene: Phaser.Scene) {
    const depth = THEME.depth.hud;
    const g = scene.add.graphics().setDepth(depth);
    g.fillStyle(PALETTE.gutter, 1).fillRect(0, 0, W, H.height);
    g.fillStyle(PALETTE.p1, H.sideTintAlpha).fillRect(0, 0, W / 2, H.height);
    g.fillStyle(PALETTE.p2, H.sideTintAlpha).fillRect(W / 2, 0, W / 2, H.height);
    g.fillStyle(PALETTE.p1, 1).fillRect(0, H.height - H.sideBarHeight, W / 2, H.sideBarHeight);
    g.fillStyle(PALETTE.p2, 1).fillRect(W / 2, H.height - H.sideBarHeight, W / 2, H.sideBarHeight);
    // The centre stays neutral behind the timer.
    const gap = H.timer.ringRadius + H.groupGap;
    g.fillStyle(PALETTE.gutter, 1).fillRect(W / 2 - gap, 0, gap * 2, H.height);

    this.timer = new TimerRing(scene, W / 2, H.height / 2, depth);
    this.roundLabel = scene.add
      .text(W / 2, V.roundLabelY, '', textStyle(THEME.font.bold, V.roundLabelSize, PALETTE.uiMuted))
      .setOrigin(0.5)
      .setDepth(depth + 1);
    this.sides = [new Side(scene, 'P1', PALETTE.p1, 1), new Side(scene, 'P2', PALETTE.p2, -1)];
  }

  update(v: VersusHudView): void {
    this.timer.update(v.secondsLeft, v.timeFraction, v.live);
    this.roundLabel.setText(`ROUND ${v.roundNumber}`);
    this.sides[0].update(v.players[0]);
    this.sides[1].update(v.players[1]);
  }
}
