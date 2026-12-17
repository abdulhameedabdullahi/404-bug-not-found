/**
 * The static code editor: gutter, line numbers, syntax-coloured code, faint
 * grid dots, the current-line band and an idle caret. Draws only; no rules.
 */
import Phaser from 'phaser';
import type { Board } from '../core/board';
import { PALETTE, THEME, hex, textStyle } from '../theme';
import { DUEL_GEOM, type BoardGeom } from './layout';
import { tokenizeLine } from './syntax';

const B = THEME.board;

export class BoardView {
  private readonly rowContainers: Phaser.GameObjects.Container[] = [];
  private readonly lineNumbers: Phaser.GameObjects.Text[] = [];
  private readonly highlight: Phaser.GameObjects.Graphics;
  private activeRow: number | null = null;
  private glitchUntil = 0;
  private nextGlitchStep = 0;

  /** `accent` colours the file tab, so each Versus board shows its owner's colour. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly board: Board,
    private readonly geom: BoardGeom = DUEL_GEOM,
    accent: number = PALETTE.accent,
  ) {
    const D = geom;
    const height = board.rows * D.cellH;
    const gutterLeft = D.x - D.gutterWidth;
    const gutterW = D.gutterWidth - B.gutterGap;

    // Gutter, file tab and grid dots.
    const g = scene.add.graphics().setDepth(THEME.depth.grid);
    g.fillStyle(PALETTE.gutter, 1).fillRect(gutterLeft, D.y, gutterW, height);
    for (let r = 0; r <= board.rows; r++) {
      for (let c = 0; c <= board.cols; c++) {
        const s = B.gridDotSize;
        g.fillStyle(PALETTE.gridDot, 1).fillRect(D.x + c * D.cellW - s / 2, D.y + r * D.cellH - s / 2, s, s);
      }
    }
    const tab = B.fileTab;
    const fileName = /^\/\/\s*([\w.-]+\.ts)\b/.exec(board.lines[0] ?? '')?.[1] ?? tab.fallbackLabel;
    const tabText = scene.add
      .text(gutterLeft + tab.padX, D.y - tab.height / 2, fileName, textStyle(THEME.font.regular, THEME.size.fileTab, PALETTE.uiMuted))
      .setOrigin(0, 0.5)
      .setDepth(THEME.depth.code);
    const tabW = tabText.width + tab.padX * 2;
    g.fillStyle(PALETTE.lineHighlight, 1).fillRect(gutterLeft, D.y - tab.height, tabW, tab.height);
    g.fillStyle(accent, 1).fillRect(gutterLeft, D.y - tab.height, tabW, tab.topBorder);

    this.highlight = scene.add.graphics().setDepth(THEME.depth.lineHighlight);

    // Fit glyphs to the cell grid: pad each character's advance out to the cell width.
    const probe = scene.add.text(0, 0, 'M'.repeat(10), textStyle(THEME.font.regular, D.codeSize, PALETTE.code));
    const spacing = D.cellW - probe.width / 10;
    probe.destroy();

    board.lines.forEach((line, row) => {
      const y = D.y + row * D.cellH + D.cellH / 2;
      this.lineNumbers.push(
        scene.add
          .text(D.x - B.gutterGap - B.lineNumberRightPad, y, String(row + 1), textStyle(THEME.font.regular, D.lineNumberSize, PALETTE.lineNumber))
          .setOrigin(1, 0.5)
          .setDepth(THEME.depth.code),
      );
      const container = scene.add.container(0, y).setDepth(THEME.depth.code);
      for (const seg of tokenizeLine(line.trimEnd())) {
        container.add(
          scene.add
            .text(D.x + seg.start * D.cellW, 0, seg.text, textStyle(THEME.font.regular, D.codeSize, PALETTE.syntax[seg.kind]))
            .setLetterSpacing(spacing)
            .setOrigin(0, 0.5),
        );
      }
      this.rowContainers.push(container);
    });

    // Idle caret: breathes at the end of the last line of code so the screen never looks frozen.
    const lastRow = board.lines.map((l) => l.trimEnd().length > 0).lastIndexOf(true);
    const lastLen = board.lines[lastRow]?.trimEnd().length ?? 0;
    const caretH = D.cellH * B.caret.heightRatio;
    const caret = scene.add
      .rectangle(
        D.x + lastLen * D.cellW + B.caret.offsetX,
        D.y + Math.max(0, lastRow) * D.cellH + D.cellH / 2,
        B.caret.width,
        caretH,
        PALETTE.code,
      )
      .setAlpha(0)
      .setDepth(THEME.depth.code);
    scene.tweens.add({
      targets: caret,
      alpha: B.caret.maxAlpha,
      duration: B.caret.halfPeriodMs,
      ease: B.caret.ease,
      yoyo: true,
      repeat: -1,
    });

  }

  /** Soft band behind the row the hunter is aiming at; null hides it. */
  setActiveRow(row: number | null): void {
    if (row === this.activeRow) return;
    if (this.activeRow !== null) this.lineNumbers[this.activeRow]?.setColor(hex(PALETTE.lineNumber));
    this.activeRow = row;
    this.highlight.clear();
    if (row === null) return;
    this.lineNumbers[row]?.setColor(hex(PALETTE.code));
    const D = this.geom;
    this.highlight
      .fillStyle(PALETTE.lineHighlight, 1)
      .fillRect(D.x - D.gutterWidth, D.y + row * D.cellH, D.gutterWidth + this.board.cols * D.cellW, D.cellH);
  }

  /** Slice the code rows sideways for a moment (the 404 escape). Visual only. */
  glitch(durationMs: number): void {
    this.glitchUntil = this.scene.time.now + durationMs;
    this.nextGlitchStep = 0;
  }

  update(time: number): void {
    if (this.glitchUntil === 0) return;
    const G = THEME.banner.glitch;
    if (time >= this.glitchUntil) {
      this.glitchUntil = 0;
      for (const c of this.rowContainers) c.x = 0;
      return;
    }
    if (time < this.nextGlitchStep) return;
    this.nextGlitchStep = time + G.boardStepMs;
    for (const c of this.rowContainers) {
      c.x = Math.random() < G.boardRowChance ? Phaser.Math.Between(-G.boardRowMaxPx, G.boardRowMaxPx) : 0;
    }
  }
}
