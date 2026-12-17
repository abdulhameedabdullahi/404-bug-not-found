/**
 * Per-frame board effects drawn from core round state: the spawn reveal, the
 * bug flicker, the strike charge, miss and hit marks, and the hint band.
 * Effects never change game state, so replays stay deterministic.
 */
import Phaser from 'phaser';
import { CONFIG } from '../config';
import type { Board } from '../core/board';
import { activeHint, currentRadius, isStale, type RoundRules, type RoundState, type StrikeRecord } from '../core/round';
import type { Cell } from '../core/types';
import { PALETTE, THEME, hex, textStyle } from '../theme';
import { strokeDashedEllipse, strokeEllipseArc } from './draw';
import { drawCross, drawTick } from './icons';
import { DUEL_GEOM, cellCenter, cellTopLeft, type BoardGeom } from './layout';

const FX = THEME.fx;
const MS_PER_TICK = 1000 / CONFIG.sim.ticksPerSecond;
const PARTICLE_TEXTURE = 'fx-code-glyphs';

interface FlickerSprite {
  readonly main: Phaser.GameObjects.Text;
  readonly cyan: Phaser.GameObjects.Text;
  readonly red: Phaser.GameObjects.Text;
}

/** Colours of whoever hides and hunts on this board. */
export interface EffectColors {
  /** Crosshair, charge circle and hit particles. */
  readonly hunter: number;
}

export const DUEL_COLORS: EffectColors = { hunter: PALETTE.hunter };

export interface FrameContext {
  readonly time: number;
  readonly delta: number;
  /** Pointer position in game pixels. */
  readonly pointer: { readonly x: number; readonly y: number };
  readonly aim: Cell;
  /** On a hit, the bug stays hidden until this time (the freeze frame). */
  readonly hitRevealAt: number;
}

/** Small deterministic hash so the flicker jitter doesn't touch any RNG. */
function hash3(a: number, b: number, c: number): number {
  let h = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x7f4a, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15;
  return h >>> 0;
}

export class Effects {
  private readonly g: Phaser.GameObjects.Graphics;
  /** Bands drawn behind the code text (hint, hit line flash), so letters stay crisp. */
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly flickers: FlickerSprite[];
  private readonly spawnLabel: Phaser.GameObjects.Text;
  private readonly particles: Phaser.GameObjects.Particles.ParticleEmitter;
  private chargePhase = 0;
  private lineFlash: { row: number; start: number } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rules: RoundRules,
    private readonly board: Board,
    private readonly geom: BoardGeom = DUEL_GEOM,
    private readonly colors: EffectColors = DUEL_COLORS,
  ) {
    this.g = scene.add.graphics().setDepth(THEME.depth.fx);
    this.under = scene.add.graphics().setDepth(THEME.depth.underCode);
    const glyph = (color: number) =>
      scene.add
        .text(0, 0, '', textStyle(THEME.font.extraBold, geom.flickerSize, color))
        .setOrigin(0.5)
        .setDepth(THEME.depth.flicker)
        .setVisible(false);
    this.flickers = Array.from({ length: FX.flicker.pool }, () => ({
      cyan: glyph(PALETTE.glitchCyan),
      red: glyph(PALETTE.glitchRed),
      main: glyph(PALETTE.white),
    }));

    const S = FX.spawn;
    this.spawnLabel = scene.add
      .text(0, 0, 'BUG SPAWNED', textStyle(THEME.font.extraBold, THEME.size.spawnLabel, PALETTE.white))
      .setOrigin(0.5)
      .setPadding(S.labelPadX, S.labelPadY)
      .setBackgroundColor(hex(PALETTE.hider))
      .setDepth(THEME.depth.fxLabel)
      .setVisible(false);

    this.particles = scene.add
      .particles(0, 0, this.particleTexture(), {
        frame: Array.from(FX.hit.particleGlyphs, (_, i) => String(i)),
        speed: { min: FX.hit.particleSpeedMin, max: FX.hit.particleSpeedMax },
        angle: { min: 0, max: 360 },
        lifespan: { min: FX.hit.particleLifeMin, max: FX.hit.particleLifeMax },
        scale: { start: 1, end: 0.3 },
        alpha: { start: 1, end: 0 },
        rotate: { min: -180, max: 180 },
        gravityY: FX.hit.particleGravity,
        tint: [PALETTE.success, PALETTE.white, colors.hunter],
        emitting: false,
      })
      .setDepth(THEME.depth.fxLabel);
  }

  /** One texture holding every particle glyph as a frame. */
  private particleTexture(): string {
    const textures = this.scene.textures;
    if (textures.exists(PARTICLE_TEXTURE)) return PARTICLE_TEXTURE;
    const glyphs = Array.from(FX.hit.particleGlyphs);
    const size = FX.hit.particleSize;
    const tex = textures.createCanvas(PARTICLE_TEXTURE, size * glyphs.length, size);
    if (!tex) return PARTICLE_TEXTURE;
    const ctx = tex.getContext();
    ctx.font = `${THEME.font.extraBold} ${size}px ${THEME.font.family}`;
    ctx.fillStyle = hex(PALETTE.white);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    glyphs.forEach((ch, i) => {
      ctx.fillText(ch, i * size + size / 2, size / 2);
      tex.add(String(i), 0, i * size, 0, size, size);
    });
    tex.refresh();
    return PARTICLE_TEXTURE;
  }

  // ---- one-off moments -----------------------------------------------------

  /** The circle snaps down and fades, with a small shake. */
  missSnap(strike: StrikeRecord): void {
    const M = FX.miss;
    const { x, y } = cellCenter(strike.aim, this.geom);
    const ring = this.scene.add.graphics({ x, y }).setDepth(THEME.depth.fx);
    ring.lineStyle(FX.charge.arcLineWidth, PALETTE.danger, 1);
    ring.strokeEllipse(0, 0, strike.radius * 2 * this.geom.cellW, strike.radius * 2 * this.geom.cellH);
    this.scene.tweens.add({
      targets: ring,
      scale: M.snapScale,
      alpha: 0,
      duration: M.snapMs,
      ease: M.snapEase,
      onComplete: () => ring.destroy(),
    });
    this.scene.cameras.main.shake(M.shakeMs, M.shakeIntensity);
  }

  /** After the freeze frame: shake, code-glyph burst and the line flash. */
  hitBurst(cell: Cell, time: number): void {
    const H = FX.hit;
    const { x, y } = cellCenter(cell, this.geom);
    this.scene.cameras.main.shake(H.shakeMs, H.shakeIntensity);
    this.particles.explode(H.particles, x, y);
    this.lineFlash = { row: cell.row, start: time };
  }

  // ---- per-frame drawing ---------------------------------------------------

  draw(s: RoundState, ctx: FrameContext): void {
    this.g.clear();
    this.under.clear();
    this.drawHint(s);
    this.drawLineFlash(ctx.time);
    this.drawStrikeMarks(s, ctx);
    this.drawStale(s, ctx.time);
    this.drawFlickers(s);
    this.drawSpawn(s);
    if (s.phase === 'live') this.drawAim(s, ctx);
    if (s.phase === 'over') this.drawOutcome(s, ctx);
  }

  private fillCell(cell: Cell, color: number, alpha: number, grow = 0): void {
    const { x, y } = cellTopLeft(cell, this.geom);
    const inset = THEME.board.cellInset - grow;
    this.g.fillStyle(color, alpha).fillRect(x + inset, y + inset, this.geom.cellW - inset * 2, this.geom.cellH - inset * 2);
  }

  /** Search-highlight band: sweeps in left to right, holds, fades. */
  private drawHint(s: RoundState): void {
    const hint = activeHint(s);
    if (!hint) return;
    const H = FX.hint;
    const ageMs = (s.tick - hint.tick) * MS_PER_TICK;
    const leftMs = (hint.untilTick - s.tick) * MS_PER_TICK;
    const sweep = Math.min(1, ageMs / H.sweepMs);
    const fade = Math.min(1, leftMs / H.fadeMs);
    const x = this.geom.x;
    const y = this.geom.y + hint.topRow * this.geom.cellH;
    const w = this.board.cols * this.geom.cellW * Phaser.Math.Easing.Cubic.Out(sweep);
    const h = hint.rows * this.geom.cellH;
    this.under.fillStyle(PALETTE.warning, H.fillAlpha * fade).fillRect(x, y, w, h);
    this.under.fillStyle(PALETTE.warning, H.edgeAlpha * fade);
    this.under.fillRect(x, y, w, H.edgeWidth).fillRect(x, y + h - H.edgeWidth, w, H.edgeWidth);
  }

  private drawLineFlash(time: number): void {
    if (!this.lineFlash) return;
    const H = FX.hit;
    const t = Math.min(1, (time - this.lineFlash.start) / H.lineFlashMs);
    const alpha = Phaser.Math.Linear(H.lineFlashPeakAlpha, H.lineFlashRestAlpha, Phaser.Math.Easing.Cubic.Out(t));
    this.under.fillStyle(PALETTE.success, alpha).fillRect(this.geom.x, this.geom.y + this.lineFlash.row * this.geom.cellH, this.board.cols * this.geom.cellW, this.geom.cellH);
  }

  /** Past strikes stay on the board: dashed red ring + ✗ for a miss, solid green for a hit. */
  private drawStrikeMarks(s: RoundState, ctx: FrameContext): void {
    const M = FX.miss;
    for (const st of s.strikes) {
      const { x, y } = cellCenter(st.aim, this.geom);
      const rx = st.radius * this.geom.cellW;
      const ry = st.radius * this.geom.cellH;
      if (st.hit) {
        if (ctx.time < ctx.hitRevealAt) {
          // Freeze frame: a white impact ring, bug not revealed yet.
          this.g.fillStyle(PALETTE.white, FX.hit.impactAlpha).fillEllipse(x, y, rx * 2, ry * 2);
          this.g.lineStyle(FX.hit.impactLineWidth, PALETTE.white, 1).strokeEllipse(x, y, rx * 2, ry * 2);
        } else {
          this.g.lineStyle(FX.hit.ringLineWidth, PALETTE.success, 1).strokeEllipse(x, y, rx * 2, ry * 2);
        }
        continue;
      }
      this.g.lineStyle(M.markLineWidth, PALETTE.danger, M.markAlpha);
      strokeDashedEllipse(this.g, x, y, rx, ry, M.markDashes, M.markDuty);
      drawCross(this.g, x, y, M.markCrossSize, PALETTE.danger, M.markLineWidth);
    }
  }

  /** Anti-camping: a slow amber pulse on the bug's cell while it has stood still too long. */
  private drawStale(s: RoundState, time: number): void {
    if (!isStale(s, this.rules)) return;
    const S = FX.stale;
    const pulse = 0.5 + 0.5 * Math.sin((time / 1000) * S.pulseHz * Math.PI * 2);
    const alpha = Phaser.Math.Linear(S.alphaMin, S.alphaMax, pulse);
    this.fillCell(s.bug.cell, PALETTE.warning, alpha * S.fillRatio);
    const { x, y } = cellTopLeft(s.bug.cell, this.geom);
    const inset = THEME.board.cellInset;
    this.g.lineStyle(S.lineWidth, PALETTE.warning, alpha);
    this.g.strokeRect(x + inset, y + inset, this.geom.cellW - inset * 2, this.geom.cellH - inset * 2);
  }

  /**
   * The bug's movement clue: the cell turns into a solid magenta block and the
   * character glitches into a symbol with an RGB split and a tiny jitter.
   * Decoys (M2) must use this same path so they look identical.
   */
  private drawFlickers(s: RoundState): void {
    const F = FX.flicker;
    const lifeTicks = this.rules.flickerTicks;
    this.flickers.forEach((sprite, i) => {
      const f = s.flickers[s.flickers.length - 1 - i];
      if (!f) {
        sprite.main.setVisible(false);
        sprite.cyan.setVisible(false);
        sprite.red.setVisible(false);
        return;
      }
      const ageMs = (s.tick - (f.untilTick - lifeTicks)) * MS_PER_TICK;
      const t = Math.min(1, ageMs / (lifeTicks * MS_PER_TICK));
      const fade = t > 1 - F.fadeRatio ? (1 - t) / F.fadeRatio : 1;
      const flash = ageMs < F.flashMs;

      // Soft halo first, so the clue still reads from the back of the queue.
      this.fillCell(f.cell, PALETTE.hider, F.haloAlpha * fade, F.haloGrowPx);
      this.fillCell(f.cell, flash ? PALETTE.white : PALETTE.hider, fade, flash ? F.flashGrowPx : 0);

      const h = hash3(f.cell.col, f.cell.row, Math.floor(ageMs / F.jitterStepMs));
      const span = F.jitterPx * 2 + 1;
      const jx = (h % span) - F.jitterPx;
      const jy = ((h >>> 8) % span) - F.jitterPx;
      const { x, y } = cellCenter(f.cell, this.geom);
      sprite.main.setText(f.glyph).setPosition(x + jx, y + jy).setAlpha(fade).setVisible(true);
      sprite.main.setColor(hex(flash ? PALETTE.hider : PALETTE.white));
      sprite.cyan.setText(f.glyph).setPosition(x + jx - F.splitPx, y + jy).setAlpha(F.splitAlpha * fade).setVisible(!flash);
      sprite.red.setText(f.glyph).setPosition(x + jx + F.splitPx, y + jy).setAlpha(F.splitAlpha * fade).setVisible(!flash);
    });
  }

  /** Bug start reveal: pulsing magenta block, pinging rings and a label, then a fade. */
  private drawSpawn(s: RoundState): void {
    if (s.phase !== 'reveal') {
      this.spawnLabel.setVisible(false);
      return;
    }
    const S = FX.spawn;
    const elapsedMs = s.tick * MS_PER_TICK;
    const totalMs = this.rules.revealTicks * MS_PER_TICK;
    const fade = Math.min(1, (totalMs - elapsedMs) / S.fadeOutMs);
    const p = elapsedMs / totalMs;
    const pulse = 0.5 + 0.5 * Math.sin(elapsedMs / 1000 * S.blockPulseHz * Math.PI * 2);
    this.fillCell(s.bug.cell, PALETTE.hider, Phaser.Math.Linear(S.blockAlphaMin, 1, pulse) * fade);

    const { x, y } = cellCenter(s.bug.cell, this.geom);
    for (let k = 0; k < S.ringCount; k++) {
      const phase = (p * S.ringsPerReveal + k / S.ringCount) % 1;
      const r = Phaser.Math.Linear(S.ringMinRadius, S.ringMaxRadius, phase);
      this.g.lineStyle(S.ringLineWidth, PALETTE.hider, (1 - phase) * fade);
      this.g.strokeEllipse(x, y, r * 2 * this.geom.cellW, r * 2 * this.geom.cellH);
    }

    // Label above the cell, or below it on the top row.
    const above = s.bug.cell.row > 0;
    const offset = this.geom.cellH / 2 + S.labelGap + this.spawnLabel.height / 2;
    const lx = Phaser.Math.Clamp(x, this.geom.x + this.spawnLabel.width / 2, this.geom.x + this.board.cols * this.geom.cellW - this.spawnLabel.width / 2);
    this.spawnLabel.setPosition(lx, above ? y - offset : y + offset).setAlpha(fade).setVisible(true);
  }

  /** Crosshair at the pointer, brackets on the aimed cell, and the charging breakpoint circle. */
  private drawAim(s: RoundState, ctx: FrameContext): void {
    const X = FX.crosshair;
    const { x: px, y: py } = ctx.pointer;
    const g = this.g;

    // Corner brackets on the aimed cell: the hit test counts from this cell.
    const tl = cellTopLeft(ctx.aim, this.geom);
    const b = X.bracket;
    g.lineStyle(X.bracketLineWidth, this.colors.hunter, X.bracketAlpha);
    const corners: Array<[number, number, number, number]> = [
      [tl.x, tl.y, 1, 1], [tl.x + this.geom.cellW, tl.y, -1, 1],
      [tl.x, tl.y + this.geom.cellH, 1, -1], [tl.x + this.geom.cellW, tl.y + this.geom.cellH, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      g.lineBetween(cx, cy, cx + b * sx, cy);
      g.lineBetween(cx, cy, cx, cy + b * sy);
    }

    const radius = currentRadius(s, this.rules);
    if (radius !== null) {
      const C = FX.charge;
      const f = (radius - this.rules.minRadius) / Math.max(1e-6, this.rules.maxRadius - this.rules.minRadius);
      this.chargePhase += (ctx.delta / 1000) * Phaser.Math.Linear(C.pulseHzMin, C.pulseHzMax, f) * Math.PI * 2;
      const pulse = 0.5 + 0.5 * Math.sin(this.chargePhase);
      const { x, y } = cellCenter(ctx.aim, this.geom);
      const rx = radius * this.geom.cellW;
      const ry = radius * this.geom.cellH;
      const grow = 1 + C.ringPulseScale * pulse;

      g.fillStyle(this.colors.hunter, C.discAlpha + C.discPulseAlpha * pulse).fillEllipse(x, y, rx * 2, ry * 2);
      g.lineStyle(C.ringLineWidth, this.colors.hunter, Phaser.Math.Linear(C.ringAlphaMin, C.ringAlphaMax, pulse));
      g.strokeEllipse(x, y, rx * 2 * grow, ry * 2 * grow);
      // Charge progress: an arc from 12 o'clock that closes (amber) at full charge.
      g.lineStyle(C.arcLineWidth, f >= 1 ? PALETTE.warning : this.colors.hunter, 1);
      strokeEllipseArc(g, x, y, rx, ry, 0, Math.max(f, C.arcMinFraction) * Math.PI * 2, C.arcSegments);
    } else {
      this.chargePhase = 0;
    }

    // Gapped crosshair with a centre dot.
    g.lineStyle(X.lineWidth, this.colors.hunter, 1);
    g.lineBetween(px - X.gap - X.arm, py, px - X.gap, py);
    g.lineBetween(px + X.gap, py, px + X.gap + X.arm, py);
    g.lineBetween(px, py - X.gap - X.arm, px, py - X.gap);
    g.lineBetween(px, py + X.gap, px, py + X.gap + X.arm);
    g.fillStyle(this.colors.hunter, 1).fillCircle(px, py, X.dotRadius);
  }

  /** Round over: show where the bug was. */
  private drawOutcome(s: RoundState, ctx: FrameContext): void {
    const { x, y } = cellCenter(s.bug.cell, this.geom);
    if (s.outcome === 'hit') {
      if (ctx.time < ctx.hitRevealAt) return;
      this.fillCell(s.bug.cell, PALETTE.success, 1);
      drawTick(this.g, x, y, FX.hit.tickSize, PALETTE.ink, FX.hit.tickLineWidth);
      return;
    }
    const R = FX.reveal;
    this.fillCell(s.bug.cell, PALETTE.hider, R.blockAlpha);
    this.g.lineStyle(R.ringLineWidth, PALETTE.hider, 1);
    strokeDashedEllipse(this.g, x, y, R.ringRadius * this.geom.cellW, R.ringRadius * this.geom.cellH, R.ringDashes, R.ringDuty);
  }
}
