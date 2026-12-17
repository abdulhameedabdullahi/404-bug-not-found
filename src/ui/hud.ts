/**
 * Top bar: hider on the left (keyboard, magenta), hunter on the right (mouse,
 * sky blue), the round timer in the centre. Readable from 10 feet away.
 */
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { PALETTE, THEME, hex, textStyle } from '../theme';
import { MOUSE_ASPECT, drawKeyboard, drawMagnifier, drawMouse } from './icons';

const H = THEME.hud;
const W = CONFIG.display.width;

export interface HudView {
  readonly secondsLeft: number;
  /** Remaining fraction of the round timer, 0..1. */
  readonly timeFraction: number;
  readonly live: boolean;
  readonly strikesLeft: number;
  readonly strikesTotal: number;
  readonly hintsLeft: number;
  readonly decoysLeft: number;
}

/** The round timer: a ring that drains clockwise and a number that pulses in the last seconds. */
export class TimerRing {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private lastSeconds = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    depth: number,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
    this.text = scene.add
      .text(x, y, '', textStyle(THEME.font.extraBold, THEME.size.timer, PALETTE.code))
      .setOrigin(0.5)
      .setDepth(depth + 1);
  }

  update(secondsLeft: number, timeFraction: number, live: boolean): void {
    const T = H.timer;
    const g = this.g.clear();
    const danger = live && secondsLeft <= T.dangerSeconds;
    const color = danger ? PALETTE.danger : PALETTE.code;
    g.lineStyle(T.ringWidth, color, T.trackAlpha).strokeCircle(this.x, this.y, T.ringRadius);
    if (timeFraction > 0) {
      const start = -Math.PI / 2;
      g.lineStyle(T.ringWidth, danger ? PALETTE.danger : PALETTE.accent, 1);
      g.beginPath();
      g.arc(this.x, this.y, T.ringRadius, start, start + timeFraction * Math.PI * 2, false);
      g.strokePath();
    }
    if (secondsLeft !== this.lastSeconds) {
      this.lastSeconds = secondsLeft;
      this.text.setText(String(secondsLeft)).setColor(hex(color));
      if (danger) {
        // A size pulse each second, so the warning doesn't rely on colour.
        this.scene.tweens.killTweensOf(this.text);
        this.text.setScale(T.pulseScale);
        this.scene.tweens.add({ targets: this.text, scale: 1, duration: T.pulseMs, ease: T.pulseEase });
      }
    }
  }
}

export class Hud {
  private readonly dynamic: Phaser.GameObjects.Graphics;
  private readonly timer: TimerRing;
  private readonly hintText: Phaser.GameObjects.Text;
  private readonly decoyText: Phaser.GameObjects.Text;
  private readonly strikesRight: number;
  private readonly hintIconX: number;

  constructor(scene: Phaser.Scene) {
    const cy = H.height / 2;
    const depth = THEME.depth.hud;
    const g = scene.add.graphics().setDepth(depth);

    // Bar and the two player halves.
    g.fillStyle(PALETTE.gutter, 1).fillRect(0, 0, W, H.height);
    g.fillStyle(PALETTE.hider, H.sideTintAlpha).fillRect(0, 0, H.sideZoneWidth, H.height);
    g.fillStyle(PALETTE.hunter, H.sideTintAlpha).fillRect(W - H.sideZoneWidth, 0, H.sideZoneWidth, H.height);
    g.fillStyle(PALETTE.hider, 1).fillRect(0, H.height - H.sideBarHeight, H.sideZoneWidth, H.sideBarHeight);
    g.fillStyle(PALETTE.hunter, 1).fillRect(W - H.sideZoneWidth, H.height - H.sideBarHeight, H.sideZoneWidth, H.sideBarHeight);

    const label = (x: number, text: string, color: number, originX: number) =>
      scene.add.text(x, cy, text, textStyle(THEME.font.extraBold, THEME.size.hudLabel, color)).setOrigin(originX, 0.5).setDepth(depth);

    // Left: [keyboard] HIDER
    let x = H.edgePad + H.keyboardWidth / 2;
    drawKeyboard(g, x, cy, H.keyboardWidth, PALETTE.hider, H.iconLineWidth);
    x += H.keyboardWidth / 2 + H.iconGap;
    const hider = label(x, 'HIDER', PALETTE.hider, 0);
    this.decoyText = scene.add
      .text(x + hider.width + H.decoyGap, cy, '', textStyle(THEME.font.bold, THEME.size.hudCount, PALETTE.hider))
      .setOrigin(0, 0.5)
      .setDepth(depth);

    // Right: hint ×n   ● ● ● ● ●   HUNTER [mouse]
    const mouseW = H.mouseHeight * MOUSE_ASPECT;
    x = W - H.edgePad - mouseW / 2;
    drawMouse(g, x, cy, H.mouseHeight, PALETTE.hunter, H.iconLineWidth);
    x -= mouseW / 2 + H.iconGap;
    const hunter = label(x, 'HUNTER', PALETTE.hunter, 1);
    this.strikesRight = x - hunter.width - H.groupGap;

    const dot = H.strikeDot;
    const strikesWidth = CONFIG.strike.perRound * (dot.radius * 2 + dot.gap) - dot.gap;
    const hintRight = this.strikesRight - strikesWidth - H.groupGap;
    this.hintText = scene.add
      .text(hintRight, cy, '', textStyle(THEME.font.bold, THEME.size.hudCount, PALETTE.warning))
      .setOrigin(1, 0.5)
      .setDepth(depth);
    this.hintIconX = hintRight;

    this.timer = new TimerRing(scene, W / 2, cy, depth);
    this.dynamic = scene.add.graphics().setDepth(depth);
  }

  update(v: HudView): void {
    const g = this.dynamic.clear();
    const cy = H.height / 2;
    this.timer.update(v.secondsLeft, v.timeFraction, v.live);

    // Strikes: filled = left, hollow = used.
    const dot = H.strikeDot;
    for (let i = 0; i < v.strikesTotal; i++) {
      const x = this.strikesRight - dot.radius - i * (dot.radius * 2 + dot.gap);
      if (i < v.strikesLeft) g.fillStyle(PALETTE.hunter, 1).fillCircle(x, cy, dot.radius);
      else g.lineStyle(dot.hollowLineWidth, PALETTE.uiMuted, 1).strokeCircle(x, cy, dot.radius - dot.hollowLineWidth / 2);
    }

    // Decoys left (Space + direction), dimmed when used up.
    this.decoyText.setText(`DECOY ×${v.decoysLeft}`).setColor(hex(v.decoysLeft > 0 ? PALETTE.hider : PALETTE.uiMuted));

    // Hint: magnifier + count, dimmed when used up.
    const hintColor = v.hintsLeft > 0 ? PALETTE.warning : PALETTE.uiMuted;
    this.hintText.setText(`×${v.hintsLeft}`).setColor(hex(hintColor));
    const iconX = this.hintIconX - this.hintText.width - H.iconGap / 2 - H.hintIconSize / 2;
    drawMagnifier(g, iconX, cy, H.hintIconSize, hintColor, H.iconLineWidth);
  }
}
