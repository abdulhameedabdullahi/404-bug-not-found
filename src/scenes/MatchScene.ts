import Phaser from 'phaser';
import { CONFIG } from '../config';
import { createBoard, type Board } from '../core/board';
import {
  activeHint,
  createRound,
  currentRadius,
  makeRoundRules,
  stepRound,
  ticksLeft,
  type RoundRules,
  type RoundState,
} from '../core/round';
import type { Cell, Direction } from '../core/types';
import { cellCenter, cellTopLeft, hex, pointToCell } from '../ui/layout';
import { tokenizeLine } from '../ui/syntax';

const D = CONFIG.display;
const C = CONFIG.colors;
const FONT = 'Consolas, "Cascadia Mono", Menlo, "DejaVu Sans Mono", monospace';
const MS_PER_TICK = 1000 / CONFIG.sim.ticksPerSecond;
const FLICKER_POOL = 24;

const DIR_KEYS: ReadonlyArray<[string, Direction]> = [
  [CONFIG.keys.up, 'up'],
  [CONFIG.keys.down, 'down'],
  [CONFIG.keys.left, 'left'],
  [CONFIG.keys.right, 'right'],
];

/**
 * M1 prototype: a single round. Phaser only draws the core state and reads
 * input; all rules run in src/core on a fixed 60 Hz tick.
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

  // Drawing
  private fx!: Phaser.GameObjects.Graphics;
  private flickerTexts: Phaser.GameObjects.Text[] = [];
  private timerText!: Phaser.GameObjects.Text;
  private strikesText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;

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

    this.drawEditor();
    this.fx = this.add.graphics();
    this.flickerTexts = Array.from({ length: FLICKER_POOL }, () =>
      this.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: `${D.codeFontSize}px`, fontStyle: 'bold', color: hex(C.accent) })
        .setOrigin(0.5)
        .setVisible(false),
    );
    this.drawHud();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearHeld);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.clearHeld);
    });

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) this.pressLatched = true;
      if (p.rightButtonDown()) this.hintLatched = true;
    });

    this.state = createRound(Math.floor(Math.random() * 0x7fffffff), this.rules);
  }

  update(_time: number, delta: number): void {
    this.accumulator = Math.min(this.accumulator + delta, MS_PER_TICK * D.maxTicksPerFrame);
    while (this.accumulator >= MS_PER_TICK) {
      this.accumulator -= MS_PER_TICK;
      const p = this.input.activePointer;
      this.state = stepRound(
        this.state,
        {
          hiderDir: this.heldDirs[this.heldDirs.length - 1] ?? null,
          aim: pointToCell(p.worldX, p.worldY),
          pressed: p.leftButtonDown() || this.pressLatched,
          hint: this.hintLatched,
        },
        this.rules,
      );
      this.pressLatched = false;
      this.hintLatched = false;
    }
    this.render();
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
    if ((e.code === CONFIG.keys.confirm && this.state.phase === 'over') || e.code === CONFIG.keys.back) {
      this.scene.restart();
    }
  }

  private clearHeld = (): void => {
    this.heldDirs = [];
  };

  // ---- static drawing ----------------------------------------------------

  private drawEditor(): void {
    const g = this.add.graphics();
    g.fillStyle(C.gutter, 1);
    g.fillRect(D.boardX - D.gutterWidth, D.boardY, D.gutterWidth - 12, this.board.rows * D.cellHeight);

    // Fit glyphs to the cell grid: pad each character's advance out to the cell width.
    const probe = this.add.text(0, 0, 'M'.repeat(10), { fontFamily: FONT, fontSize: `${D.codeFontSize}px` });
    const spacing = D.cellWidth - probe.width / 10;
    probe.destroy();

    this.board.lines.forEach((line, row) => {
      const y = D.boardY + row * D.cellHeight + D.cellHeight / 2;
      this.add
        .text(D.boardX - 30, y, String(row + 1), { fontFamily: FONT, fontSize: '26px', color: hex(C.lineNumber) })
        .setOrigin(1, 0.5);
      for (const seg of tokenizeLine(line.trimEnd())) {
        if (!seg.text.trim()) continue;
        this.add
          .text(D.boardX + seg.start * D.cellWidth, y, seg.text, {
            fontFamily: FONT,
            fontSize: `${D.codeFontSize}px`,
            color: hex(C.syntax[seg.kind]),
          })
          .setLetterSpacing(spacing)
          .setOrigin(0, 0.5);
      }
    });
  }

  private drawHud(): void {
    const y = D.hudHeight / 2;
    const label = (x: number, text: string, color: number, originX: number) =>
      this.add.text(x, y, text, { fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: hex(color) }).setOrigin(originX, 0.5);

    label(60, 'HIDER  [W A S D]', C.text, 0);
    this.timerText = label(D.width / 2, '', C.accent, 0.5).setFontSize(72);
    this.strikesText = label(D.width - 60, '', C.text, 1);

    this.bannerText = this.add
      .text(D.width / 2, D.height / 2, '', { fontFamily: FONT, fontSize: '120px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5)
      .setStroke('#000000', 12)
      .setDepth(10);
    this.hintText = this.add
      .text(D.width / 2, D.height / 2 + 110, '', { fontFamily: FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5)
      .setStroke('#000000', 8)
      .setDepth(10);
  }

  // ---- per-frame drawing -------------------------------------------------

  private render(): void {
    const s = this.state;
    const g = this.fx;
    g.clear();

    // HUD
    const secs = Math.ceil(ticksLeft(s, this.rules) / CONFIG.sim.ticksPerSecond);
    this.timerText.setText(`00:${String(secs).padStart(2, '0')}`);
    this.timerText.setColor(hex(secs <= 5 && s.phase === 'live' ? C.miss : C.accent));
    const strikeDots = `${'●'.repeat(s.strikesLeft)}${'○'.repeat(this.rules.strikesPerRound - s.strikesLeft)}`;
    this.strikesText.setText(`HUNTER [MOUSE]  ${strikeDots}  Hint: ${s.hintsLeft}`);

    // Hint band: full board width, drawn under flickers so glitches stay readable.
    const hint = activeHint(s);
    if (hint) {
      g.fillStyle(C.hintBand, C.hintBandAlpha);
      g.fillRect(D.boardX, D.boardY + hint.topRow * D.cellHeight, this.board.cols * D.cellWidth, hint.rows * D.cellHeight);
    }

    // Flickers: the character glitches into a symbol.
    this.flickerTexts.forEach((t, i) => {
      const f = s.flickers[s.flickers.length - 1 - i];
      if (!f) {
        t.setVisible(false);
        return;
      }
      this.fillCell(f.cell, C.glitchBackground, 1);
      const { x, y } = cellCenter(f.cell);
      t.setPosition(x, y).setText(f.glyph).setVisible(true);
    });

    // Past strikes stay as faint rings so spectators can follow the hunt.
    for (const st of s.strikes) {
      this.strokeCircle(st.aim, st.radius, st.hit ? C.hit : C.miss, 0.5, 3);
    }

    if (s.phase === 'reveal') {
      const blink = Math.floor(s.tick / 8) % 2 === 0;
      if (blink) this.fillCell(s.bug.cell, C.accent, 0.9);
      this.strokeCircle(s.bug.cell, 1.5, C.accent, 1, 4);
    }

    if (s.phase === 'live') this.drawCrosshair();

    if (s.phase === 'over') {
      const won = s.outcome === 'hit';
      this.fillCell(s.bug.cell, won ? C.hit : C.miss, 0.9);
      this.strokeCircle(s.bug.cell, 1.5, won ? C.hit : C.miss, 1, 5);
      this.bannerText.setText(won ? 'BUG FIXED ✔' : '404: BUG NOT FOUND').setColor(hex(won ? C.hit : C.miss));
      this.hintText.setText(won ? 'Hunter wins the round — ENTER to play again' : 'Hider wins the round — ENTER to play again');
    } else {
      this.bannerText.setText(s.phase === 'reveal' ? 'BUG SPAWNED' : '');
      this.bannerText.setColor(hex(C.accent));
      this.hintText.setText('');
    }
  }

  private drawCrosshair(): void {
    const p = this.input.activePointer;
    const aim: Cell = pointToCell(p.worldX, p.worldY);
    const { x, y } = cellCenter(aim);
    const g = this.fx;
    g.lineStyle(3, C.accent, 1);
    g.lineBetween(x - 22, y, x - 8, y);
    g.lineBetween(x + 8, y, x + 22, y);
    g.lineBetween(x, y - 22, x, y - 8);
    g.lineBetween(x, y + 8, x, y + 22);

    const radius = currentRadius(this.state, this.rules);
    if (radius !== null) {
      // Pulse while charging so the crowd feels the tension.
      const pulse = 0.55 + 0.45 * Math.sin(this.state.tick * 0.5);
      g.fillStyle(C.accent, 0.12 + 0.08 * pulse);
      g.fillEllipse(x, y, radius * 2 * D.cellWidth, radius * 2 * D.cellHeight);
      this.strokeCircle(aim, radius, C.accent, 0.6 + 0.4 * pulse, 5);
    }
  }

  private fillCell(cell: Cell, color: number, alpha: number): void {
    const { x, y } = cellTopLeft(cell);
    this.fx.fillStyle(color, alpha);
    this.fx.fillRect(x + 1, y + 1, D.cellWidth - 2, D.cellHeight - 2);
  }

  private strokeCircle(center: Cell, radius: number, color: number, alpha: number, width: number): void {
    const { x, y } = cellCenter(center);
    this.fx.lineStyle(width, color, alpha);
    this.fx.strokeEllipse(x, y, radius * 2 * D.cellWidth, radius * 2 * D.cellHeight);
  }
}
