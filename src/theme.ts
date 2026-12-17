/**
 * Every visual value: colours, fonts, sizes, effect durations and easing.
 * Gameplay numbers (grid, timings, radii, scores) stay in config.ts.
 * The reasoning behind these choices is in docs/design.md.
 */
import type Phaser from 'phaser';

/** "Skyline": an original dark editor palette. Contrast ratios are in docs/design.md. */
export const PALETTE = {
  bg: 0x0f1626,
  letterbox: 0x070b14,
  gutter: 0x0a101d,
  lineHighlight: 0x18233b,
  gridDot: 0x24304a,
  lineNumber: 0x4f5e7a,
  code: 0xe8eef7,
  syntax: {
    plain: 0xe8eef7,
    keyword: 0xc4a7ff,
    string: 0xf2c98b,
    number: 0xe3e08a,
    comment: 0x7486a6,
    function: 0x7fe0d4,
    punctuation: 0x98a6be,
  },
  /** Sky blue: a nod to the brand, deliberately not its exact colour. */
  accent: 0x3ec6ff,
  hunter: 0x3ec6ff,
  hider: 0xff3dcb,
  /** Versus player colours: blue / orange is a colour-blind-safe pair, and neither is the flicker magenta. */
  p1: 0x3ec6ff,
  p2: 0xff9b3d,
  success: 0x3be38a,
  danger: 0xff4d5e,
  warning: 0xffc23d,
  uiMuted: 0x8592ab,
  white: 0xffffff,
  /** Dark text on bright bands (same as bg). */
  ink: 0x0f1626,
  /** RGB-split copies behind glitching glyphs. */
  glitchCyan: 0x00e5ff,
  glitchRed: 0xff2a3d,
} as const;

export const THEME = {
  font: {
    face: 'JetBrains Mono',
    /** Used everywhere; the fallbacks only show if the bundled font fails to load. */
    family: '"JetBrains Mono", Consolas, "Cascadia Mono", Menlo, monospace',
    /** Paths relative to the site base (files live in public/fonts). */
    files: [
      { weight: '400', path: 'fonts/JetBrainsMono-Regular.woff2' },
      { weight: '700', path: 'fonts/JetBrainsMono-Bold.woff2' },
      { weight: '800', path: 'fonts/JetBrainsMono-ExtraBold.woff2' },
    ],
    /** Start the game anyway if the fonts take longer than this. */
    loadTimeoutMs: 3000,
    regular: '400',
    bold: '700',
    extraBold: '800',
  },

  /** Font sizes in px at 1920 x 1080. */
  size: {
    code: 80,
    lineNumber: 30,
    fileTab: 24,
    hudLabel: 40,
    hudCount: 32,
    timer: 64,
    flickerGlyph: 84,
    spawnLabel: 34,
    bannerHeadline: 150,
    bannerSubline: 48,
    prompt: 30,
  },

  /** Draw order. */
  depth: {
    grid: 0,
    lineHighlight: 1,
    underCode: 1.5,
    code: 2,
    fx: 5,
    flicker: 6,
    fxLabel: 7,
    hud: 10,
    banner: 20,
    scanlines: 30,
  },

  board: {
    gutterWidth: 110,
    /** Gap between the gutter's right edge and the first code column. */
    gutterGap: 12,
    lineNumberRightPad: 30,
    gridDotSize: 3,
    /** Inset of cell fills so neighbouring cells never touch. */
    cellInset: 2,
    fileTab: {
      /** Used when the code's first line is not a `// name.ts` header. */
      fallbackLabel: 'tournament_bot.ts',
      height: 30,
      padX: 22,
      topBorder: 3,
    },
    caret: {
      width: 6,
      /** Caret height as a fraction of the cell height. */
      heightRatio: 0.72,
      offsetX: 6,
      maxAlpha: 0.22,
      halfPeriodMs: 600,
      ease: 'Sine.easeInOut',
    },
  },

  hud: {
    height: 130,
    sideZoneWidth: 760,
    sideTintAlpha: 0.07,
    sideBarHeight: 6,
    edgePad: 56,
    iconGap: 22,
    groupGap: 52,
    iconLineWidth: 4,
    keyboardWidth: 70,
    mouseHeight: 56,
    hintIconSize: 38,
    /** Duel: decoys left, shown after the hider label. */
    decoyGap: 28,
    strikeDot: { radius: 13, gap: 14, hollowLineWidth: 3 },
    timer: {
      ringRadius: 54,
      ringWidth: 7,
      trackAlpha: 0.18,
      /** The timer turns danger colour and pulses for the last N seconds. */
      dangerSeconds: 3,
      pulseScale: 1.22,
      pulseMs: 280,
      pulseEase: 'Back.easeOut',
    },
  },

  fx: {
    /** Bug start reveal. */
    spawn: {
      blockPulseHz: 4,
      blockAlphaMin: 0.7,
      ringCount: 2,
      ringsPerReveal: 2,
      ringMinRadius: 0.6,
      ringMaxRadius: 2.4,
      ringLineWidth: 5,
      fadeOutMs: 200,
      labelGap: 14,
      labelPadX: 18,
      labelPadY: 8,
      labelRadius: 8,
    },
    /** The hider's movement clue: the most important effect in the game. */
    flicker: {
      pool: 24,
      flashMs: 50,
      flashGrowPx: 6,
      haloGrowPx: 16,
      haloAlpha: 0.3,
      jitterPx: 3,
      jitterStepMs: 33,
      splitPx: 4,
      splitAlpha: 0.9,
      /** Fraction of the flicker's life spent fading out. */
      fadeRatio: 0.3,
    },
    crosshair: { arm: 26, gap: 10, lineWidth: 3, dotRadius: 3, bracket: 14, bracketLineWidth: 3, bracketAlpha: 0.7 },
    charge: {
      discAlpha: 0.1,
      discPulseAlpha: 0.06,
      ringLineWidth: 3,
      ringAlphaMin: 0.45,
      ringAlphaMax: 0.95,
      ringPulseScale: 0.035,
      /** Pulse speeds up as the charge grows. */
      pulseHzMin: 2,
      pulseHzMax: 7,
      arcLineWidth: 9,
      arcSegments: 72,
      /** A sliver of arc shows as soon as the button goes down. */
      arcMinFraction: 0.02,
    },
    miss: {
      snapScale: 0.85,
      snapMs: 120,
      snapEase: 'Back.easeIn',
      shakeMs: 120,
      shakeIntensity: 0.004,
      markAlpha: 0.5,
      markLineWidth: 3,
      markDashes: 28,
      markDuty: 0.55,
      markCrossSize: 26,
    },
    hit: {
      freezeMs: 80,
      impactAlpha: 0.25,
      impactLineWidth: 8,
      shakeMs: 280,
      shakeIntensity: 0.012,
      particles: 40,
      particleGlyphs: '{};01<>/',
      particleSize: 34,
      particleSpeedMin: 260,
      particleSpeedMax: 780,
      particleLifeMin: 500,
      particleLifeMax: 950,
      particleGravity: 700,
      lineFlashPeakAlpha: 0.55,
      lineFlashRestAlpha: 0.14,
      lineFlashMs: 700,
      ringLineWidth: 5,
      tickSize: 44,
      tickLineWidth: 9,
    },
    /** Anti-camping "stale code" pulse on a bug that stands still too long. */
    stale: {
      pulseHz: 1.2,
      alphaMin: 0.2,
      alphaMax: 0.7,
      /** Cell fill alpha as a fraction of the outline alpha. */
      fillRatio: 0.35,
      lineWidth: 3,
    },
    hint: {
      sweepMs: 180,
      fadeMs: 250,
      fillAlpha: 0.18,
      edgeAlpha: 0.85,
      edgeWidth: 3,
    },
    reveal: {
      /** Where the bug was, shown after the hider escapes. */
      blockAlpha: 0.9,
      ringRadius: 1.4,
      ringLineWidth: 5,
      ringDashes: 18,
      ringDuty: 0.5,
    },
  },

  /** Start screen (temporary until M3's attract mode and mode select). */
  menu: {
    titleY: 260,
    titleSize: 120,
    taglineY: 360,
    taglineSize: 32,
    optionY: 560,
    optionGap: 120,
    optionWidth: 1100,
    optionHeight: 96,
    optionRadius: 14,
    optionLineWidth: 3,
    keySize: 56,
    labelSize: 46,
    detailSize: 26,
    padX: 36,
    footerY: 960,
    footerSize: 24,
  },

  /** Versus: two 20 x 12 boards side by side at 1920 x 1080. */
  versus: {
    /** Outer edge to the first gutter. */
    edgePad: 30,
    gutterWidth: 80,
    cellW: 40,
    cellH: 52,
    boardY: 228,
    codeSize: 44,
    lineNumberSize: 24,
    flickerSize: 50,
    /** Centre divider between the boards. */
    dividerWidth: 4,
    dividerAlpha: 0.6,
    /** Each board's owner colour, as a thin frame and a tinted gutter edge. */
    frameWidth: 3,
    frameAlpha: 0.9,
    framePad: 10,
    /** Bottom legend: the controls each player is using. */
    legendY: 928,
    legendSize: 22,
    /** "P1 hides here · hunted by P2" caption under each board. */
    captionY: 898,
    captionSize: 26,
    hud: {
      edgePad: 40,
      nameSize: 44,
      winPip: { radius: 12, gap: 12, lineWidth: 3 },
      strikeDot: { radius: 10, gap: 10, hollowLineWidth: 3 },
      countSize: 28,
      iconSize: 44,
      rowGap: 34,
      roundLabelSize: 26,
      /** Under the bar, in the gap between the boards. */
      roundLabelY: 158,
    },
    banner: {
      bandHeight: 260,
      headlineSize: 110,
      sublineSize: 40,
      drawHeadlineSize: 150,
      promptSize: 30,
      headlineY: -40,
      sublineY: 60,
      /** Absolute y of the "next round" prompt, below the legend row. */
      promptY: 1030,
      /** "404" on the loser's board. */
      glitchSize: 220,
      glitchAlpha: 0.92,
    },
  },

  banner: {
    bandHeight: 340,
    headlineY: -62,
    sublineY: 62,
    promptY: 132,
    sublinePadX: 26,
    sublinePadY: 12,
    sublineRadius: 14,
    sublineIconGap: 18,
    headlineIconSize: 110,
    headlineIconGap: 36,
    headlineIconLineWidth: 18,
    headlineStroke: 10,
    slideInMs: 280,
    slideInEase: 'Cubic.easeOut',
    punchFromScale: 1.3,
    punchMs: 360,
    punchDelayMs: 140,
    punchEase: 'Back.easeOut',
    slideOutMs: 220,
    slideOutEase: 'Cubic.easeIn',
    promptAlpha: 0.75,
    glitch: {
      stepMs: 70,
      splitMinPx: 4,
      splitMaxPx: 16,
      splitJitterY: 2,
      jumpChance: 0.15,
      jumpPx: 24,
      boardGlitchMs: 400,
      boardStepMs: 50,
      boardRowChance: 0.5,
      boardRowMaxPx: 44,
    },
    scanlines: {
      spacing: 4,
      thickness: 2,
      burstAlpha: 0.6,
      restAlpha: 0.22,
      burstMs: 500,
      rollHeight: 90,
      rollAlpha: 0.05,
      rollSpeedPxPerSec: 420,
    },
  },
} as const;

/** 0xRRGGBB to '#rrggbb' for Phaser text styles. */
export function hex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}

/** Phaser text style for a font weight ('400' | '700' | '800'), size in px and colour. */
export function textStyle(weight: string, size: number, color: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: THEME.font.family, fontStyle: weight, fontSize: `${size}px`, color: hex(color) };
}
