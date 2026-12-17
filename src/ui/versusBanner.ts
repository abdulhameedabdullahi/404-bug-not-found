/**
 * Versus round-end overlays.
 *   Round win: "BUG FIXED" on the winner's half, a glitching "404" on the loser's board.
 *   Draw:      "STALEMATE" across both boards.
 *   Match win: the winner's colour across the screen with the final score.
 * Every result names the player in text as well as colour.
 */
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { PALETTE, THEME, hex, textStyle } from '../theme';
import { drawTick } from './icons';
import { boardHeight, boardWidth, type BoardGeom } from './layout';

const W = CONFIG.display.width;
const B = THEME.banner;
const VB = THEME.versus.banner;

interface GlitchText {
  readonly main: Phaser.GameObjects.Text;
  readonly cyan: Phaser.GameObjects.Text;
  readonly red: Phaser.GameObjects.Text;
}

export class VersusBanner {
  private glitches: GlitchText[] = [];
  private nextGlitchStep = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** `winnerSide` 0 = left half, 1 = right half. `loserBoard` is the loser's own board; `bugY` keeps the text off the bug. */
  showRoundWin(winnerSide: 0 | 1, name: string, color: number, loserBoard: BoardGeom, bugY: number, prompt: string): void {
    const half = W / 2;
    const left = winnerSide === 0 ? 0 : half;
    const centreY = loserBoard.y + boardHeight(loserBoard) / 2;
    const c = this.band(left, half, centreY, PALETTE.success, winnerSide === 0 ? -1 : 1);

    const head = this.scene.add.text(0, 0, 'BUG FIXED', textStyle(THEME.font.extraBold, VB.headlineSize, PALETTE.ink)).setOrigin(0.5);
    const icon = this.scene.add.graphics();
    const total = B.headlineIconSize * 0.7 + B.headlineIconGap + head.width;
    drawTick(icon, -total / 2 + (B.headlineIconSize * 0.7) / 2, 0, B.headlineIconSize * 0.7, PALETTE.ink, B.headlineIconLineWidth * 0.8);
    head.setX(-total / 2 + B.headlineIconSize * 0.7 + B.headlineIconGap + head.width / 2);
    c.add(this.scene.add.container(left + half / 2, VB.headlineY, [icon, head]));
    c.add(this.pill(left + half / 2, VB.sublineY, `${name} WINS THE ROUND`, color));
    this.prompt(prompt);

    // The loser's board crashes: a big glitching 404 on the half away from the bug.
    const bh = boardHeight(loserBoard);
    const top = bugY < loserBoard.y + bh / 2;
    const gy = top ? loserBoard.y + bh * 0.75 : loserBoard.y + bh * 0.25;
    this.glitches.push(this.glitchText(loserBoard.x + boardWidth(loserBoard) / 2, gy, '404', VB.glitchSize));
  }

  showDraw(reason: string, prompt: string, centreY: number): void {
    const c = this.band(0, W, centreY, PALETTE.uiMuted, 0);
    c.add(
      this.scene.add
        .text(W / 2, VB.headlineY, 'STALEMATE', textStyle(THEME.font.extraBold, VB.drawHeadlineSize, PALETTE.ink))
        .setOrigin(0.5),
    );
    c.add(this.pill(W / 2, VB.sublineY + 20, reason, PALETTE.code));
    this.prompt(prompt);
  }

  showMatchWin(name: string, color: number, score: string, prompt: string, centreY: number): void {
    const c = this.band(0, W, centreY, color, 0);
    c.add(
      this.scene.add
        .text(W / 2, VB.headlineY, `${name} WINS THE MATCH`, textStyle(THEME.font.extraBold, VB.headlineSize, PALETTE.ink))
        .setOrigin(0.5),
    );
    c.add(this.pill(W / 2, VB.sublineY + 20, score, color));
    this.prompt(prompt);
  }

  update(time: number): void {
    if (this.glitches.length === 0 || time < this.nextGlitchStep) return;
    const G = B.glitch;
    this.nextGlitchStep = time + G.stepMs;
    for (const t of this.glitches) {
      const split = Phaser.Math.Between(G.splitMinPx, G.splitMaxPx);
      const jump = Math.random() < G.jumpChance ? Phaser.Math.Between(-G.jumpPx, G.jumpPx) : 0;
      const x = t.main.getData('x') as number;
      t.main.setX(x + jump);
      t.cyan.setPosition(x + jump - split, t.main.y + Phaser.Math.Between(-G.splitJitterY, G.splitJitterY));
      t.red.setPosition(x + jump + split, t.main.y + Phaser.Math.Between(-G.splitJitterY, G.splitJitterY));
    }
  }

  // ---- pieces ---------------------------------------------------------------

  /** A coloured band sliding in from `from` (-1 left, 1 right, 0 punch in place). */
  private band(left: number, width: number, centreY: number, color: number, from: -1 | 0 | 1): Phaser.GameObjects.Container {
    const c = this.scene.add.container(0, centreY).setDepth(THEME.depth.banner);
    const g = this.scene.add.graphics();
    g.fillStyle(color, 1).fillRect(left, -VB.bandHeight / 2, width, VB.bandHeight);
    c.add(g);
    if (from !== 0) {
      c.x = from * width;
      this.scene.tweens.add({ targets: c, x: 0, duration: B.slideInMs, ease: B.slideInEase });
    } else {
      c.setAlpha(0);
      this.scene.tweens.add({ targets: c, alpha: 1, duration: B.slideInMs, ease: B.slideInEase });
    }
    return c;
  }

  private pill(x: number, y: number, text: string, color: number): Phaser.GameObjects.Container {
    const t = this.scene.add.text(0, 0, text, textStyle(THEME.font.extraBold, VB.sublineSize, color)).setOrigin(0.5);
    const w = t.width + B.sublinePadX * 2;
    const h = t.height + B.sublinePadY * 2;
    const g = this.scene.add.graphics();
    g.fillStyle(PALETTE.ink, 1).fillRoundedRect(-w / 2, -h / 2, w, h, B.sublineRadius);
    return this.scene.add.container(x, y, [g, t]);
  }

  private prompt(text: string): void {
    this.scene.add
      .text(W / 2, VB.promptY, text, textStyle(THEME.font.bold, VB.promptSize, PALETTE.code))
      .setOrigin(0.5)
      .setAlpha(B.promptAlpha)
      .setDepth(THEME.depth.banner);
  }

  private glitchText(x: number, y: number, text: string, size: number): GlitchText {
    const make = (color: number) =>
      this.scene.add
        .text(x, y, text, textStyle(THEME.font.extraBold, size, color))
        .setOrigin(0.5)
        .setAlpha(VB.glitchAlpha)
        .setDepth(THEME.depth.banner);
    const cyan = make(PALETTE.glitchCyan);
    const red = make(PALETTE.glitchRed);
    const main = make(PALETTE.white).setStroke(hex(PALETTE.ink), B.headlineStroke).setData('x', x);
    return { main, cyan, red };
  }
}
