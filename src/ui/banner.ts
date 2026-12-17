/**
 * Full-width round-end banners.
 * Hunter wins: green band, tick, "BUG FIXED".
 * Hider wins: magenta band, "404: BUG NOT FOUND" with an RGB-split glitch and scanlines.
 * Each names the winning role in that role's colour, with its input icon.
 */
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { PALETTE, THEME, hex, textStyle } from '../theme';
import { MOUSE_ASPECT, drawKeyboard, drawMouse, drawTick } from './icons';

const W = CONFIG.display.width;
const H = CONFIG.display.height;
const B = THEME.banner;
const HUD = THEME.hud;

export type BannerWinner = 'hunter' | 'hider';

export class Banner {
  private container: Phaser.GameObjects.Container | null = null;
  private headline: Phaser.GameObjects.Text | null = null;
  private splits: Phaser.GameObjects.Text[] = [];
  private scanlines: Phaser.GameObjects.Graphics | null = null;
  private shownAt = 0;
  private nextGlitchStep = 0;
  private hiding = false;

  constructor(private readonly scene: Phaser.Scene) {}

  get visible(): boolean {
    return this.container !== null;
  }

  /**
   * Shows the banner over the half of the board that does not hold the bug,
   * so the reveal underneath stays visible. `bugY` is the bug's screen y.
   */
  show(winner: BannerWinner, promptText: string, bugY: number): void {
    const scene = this.scene;
    const D = CONFIG.display;
    const boardBottom = D.boardY + CONFIG.board.rows * D.cellHeight;
    const bugInTopHalf = bugY < (D.boardY + boardBottom) / 2;
    const centreY = bugInTopHalf ? boardBottom - B.bandHeight / 2 : D.boardY + B.bandHeight / 2;
    const hunter = winner === 'hunter';
    const band = hunter ? PALETTE.success : PALETTE.hider;
    const roleColor = hunter ? PALETTE.hunter : PALETTE.hider;
    const c = scene.add.container(0, centreY).setDepth(THEME.depth.banner);
    this.container = c;
    this.shownAt = scene.time.now;

    const g = scene.add.graphics();
    g.fillStyle(band, 1).fillRect(0, -B.bandHeight / 2, W, B.bandHeight);
    c.add(g);

    // Headline.
    const text = hunter ? 'BUG FIXED' : '404: BUG NOT FOUND';
    const headStyle = textStyle(THEME.font.extraBold, THEME.size.bannerHeadline, hunter ? PALETTE.ink : PALETTE.white);
    const head = scene.add.text(0, 0, text, headStyle).setOrigin(0.5);
    const headGroup = scene.add.container(W / 2, B.headlineY);
    if (hunter) {
      const icon = scene.add.graphics();
      const total = B.headlineIconSize + B.headlineIconGap + head.width;
      drawTick(icon, -total / 2 + B.headlineIconSize / 2, 0, B.headlineIconSize, PALETTE.ink, B.headlineIconLineWidth);
      head.setX(-total / 2 + B.headlineIconSize + B.headlineIconGap + head.width / 2);
      headGroup.add([icon, head]);
    } else {
      head.setStroke(hex(PALETTE.ink), B.headlineStroke);
      this.splits = [PALETTE.glitchCyan, PALETTE.glitchRed].map((color) =>
        scene.add.text(0, 0, text, textStyle(THEME.font.extraBold, THEME.size.bannerHeadline, color)).setOrigin(0.5),
      );
      headGroup.add([...this.splits, head]);
    }
    this.headline = head;
    c.add(headGroup);

    // Subline pill: icon + "HUNTER WINS THE ROUND" in the role's colour.
    const sub = scene.add
      .text(0, 0, `${winner.toUpperCase()} WINS THE ROUND`, textStyle(THEME.font.extraBold, THEME.size.bannerSubline, roleColor))
      .setOrigin(0, 0.5);
    const iconW = hunter ? HUD.mouseHeight * MOUSE_ASPECT : HUD.keyboardWidth;
    const pillW = B.sublinePadX * 2 + iconW + B.sublineIconGap + sub.width;
    const pillH = sub.height + B.sublinePadY * 2;
    const pill = scene.add.graphics();
    pill.fillStyle(PALETTE.ink, 1).fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, B.sublineRadius);
    const iconX = -pillW / 2 + B.sublinePadX + iconW / 2;
    if (hunter) drawMouse(pill, iconX, 0, HUD.mouseHeight, roleColor, HUD.iconLineWidth);
    else drawKeyboard(pill, iconX, 0, HUD.keyboardWidth, roleColor, HUD.iconLineWidth);
    sub.setX(iconX + iconW / 2 + B.sublineIconGap);
    c.add(scene.add.container(W / 2, B.sublineY, [pill, sub]));

    c.add(
      scene.add
        .text(W / 2, B.promptY, promptText, textStyle(THEME.font.bold, THEME.size.prompt, PALETTE.ink))
        .setOrigin(0.5)
        .setAlpha(B.promptAlpha),
    );

    // In: slide from the winner's side of the screen, then the headline punches.
    const side = hunter ? 1 : -1;
    c.x = side * W;
    scene.tweens.add({ targets: c, x: 0, duration: B.slideInMs, ease: B.slideInEase });
    headGroup.setScale(B.punchFromScale);
    scene.tweens.add({ targets: headGroup, scale: 1, duration: B.punchMs, delay: B.punchDelayMs, ease: B.punchEase });

    if (!hunter) {
      this.scanlines = scene.add.graphics().setDepth(THEME.depth.scanlines);
    }
  }

  /** Slide out toward the far side, then call `done`. */
  hide(done: () => void): void {
    if (!this.container || this.hiding) return;
    this.hiding = true;
    this.scene.tweens.add({
      targets: this.container,
      x: -this.container.x - W,
      duration: B.slideOutMs,
      ease: B.slideOutEase,
      onComplete: done,
    });
  }

  update(time: number): void {
    if (!this.container || !this.headline || this.splits.length === 0) return;
    const G = B.glitch;
    if (time >= this.nextGlitchStep) {
      this.nextGlitchStep = time + G.stepMs;
      const [cyan, red] = this.splits;
      const split = Phaser.Math.Between(G.splitMinPx, G.splitMaxPx);
      const jump = Math.random() < G.jumpChance ? Phaser.Math.Between(-G.jumpPx, G.jumpPx) : 0;
      this.headline.setX(jump);
      cyan?.setPosition(jump - split, Phaser.Math.Between(-G.splitJitterY, G.splitJitterY));
      red?.setPosition(jump + split, Phaser.Math.Between(-G.splitJitterY, G.splitJitterY));
    }
    this.drawScanlines(time);
  }

  private drawScanlines(time: number): void {
    const S = B.scanlines;
    const g = this.scanlines;
    if (!g) return;
    const age = time - this.shownAt;
    const alpha = age < S.burstMs ? Phaser.Math.Linear(S.burstAlpha, S.restAlpha, age / S.burstMs) : S.restAlpha;
    g.clear().fillStyle(PALETTE.ink, alpha);
    for (let y = 0; y < H; y += S.spacing) g.fillRect(0, y, W, S.thickness);
    const rollY = ((age / 1000) * S.rollSpeedPxPerSec) % (H + S.rollHeight) - S.rollHeight;
    g.fillStyle(PALETTE.white, S.rollAlpha).fillRect(0, rollY, W, S.rollHeight);
  }
}
