/**
 * Every tunable number in the game. Starting values come from docs/PRD.md;
 * tune them here after playtests. Nothing else in the codebase may hard-code
 * timings, radii, scores or keys.
 *
 * Durations are in milliseconds for readability; core logic converts them to
 * ticks with `msToTicks` so the simulation stays on the fixed 60 Hz loop.
 */
export const CONFIG = {
  sim: {
    ticksPerSecond: 60,
  },

  display: {
    width: 1920,
    height: 1080,
    /** Board cell size in px. Near-square so strike circles look round. */
    cellWidth: 68, // was 34 (48x24 board)
    cellHeight: 72, // was 36
    boardX: 199,
    boardY: 160,
    gutterWidth: 110,
    codeFontSize: 80, // was 40
    hudHeight: 130,
    /** Max simulation ticks run per rendered frame, so a stall can't spiral. */
    maxTicksPerFrame: 5,
  },

  board: {
    cols: 24, // was 48
    rows: 12, // was 24
  },

  bug: {
    /** Holding a direction repeats the step this often. */
    stepRepeatMs: 120,
    /** How long a cell glitches after the bug (or a decoy) lands on it. */
    flickerMs: 300, // was 150
    /** Start-of-round reveal of the bug's cell to both players. */
    startRevealMs: 1000,
    /** Standing still this long triggers the "stale code" pulse. */
    staleAfterMs: 3000,
  },

  decoy: {
    perRound: 2,
    /** The fake trail starts this many cells away in the chosen direction. */
    minDistance: 6,
    maxDistance: 8,
    steps: 3,
    /** Decoy steps play at the same pace as real moves so they look identical. */
    stepMs: 120,
  },

  strike: {
    perRound: 5, // was 3
    /** Radii in cells. */
    minRadius: 1,
    maxRadius: 4, // was 6
    /** Time to charge from min to max radius while the button is held. */
    chargeMs: 1000, // was 1500
    cooldownAfterMissMs: 800,
  },

  hint: {
    /** Hunter right-click: briefly shows a band of lines that contains the bug. */
    perRound: 1,
    bandLines: 3,
    durationMs: 1000,
    /** The band centre is shifted up to this many lines off the bug (seeded RNG). */
    maxOffsetLines: 1,
  },

  round: {
    durationMs: 12_000, // was 20_000
  },

  match: {
    roundsPerPlayer: 2,
    /** Extra rounds per player in each sudden-death pair after a tie. */
    suddenDeathRoundsPerPlayer: 1,
  },

  scoring: {
    hunter: {
      hit: 100,
      /** Awarded in full at minRadius, scaling linearly to 0 at maxRadius. */
      precisionMax: 100,
      speedPerSecondLeft: 5,
    },
    hider: {
      survivalPerSecond: 5,
      dodgePerMiss: 50,
      fullEscape: 100,
    },
  },

  booth: {
    controlsCardMs: 3000,
    /** Inactivity outside a match returns to Attract. */
    idleTimeoutMs: 30_000,
    leaderboardSize: 10,
    initialsLength: 3,
  },

  /** Keyboard bindings (KeyboardEvent.code values). Remap here for non-QWERTY booths. */
  keys: {
    up: 'KeyW',
    left: 'KeyA',
    down: 'KeyS',
    right: 'KeyD',
    decoy: 'Space',
    confirm: 'Enter',
    back: 'Escape',
    mute: 'KeyM',
    /** Staff combos: Ctrl+Shift+<key>. */
    staffRecordGhost: 'KeyR',
    staffResetLeaderboards: 'KeyL',
  },

  colors: {
    background: 0x0d1117,
    gutter: 0x161b22,
    lineNumber: 0x6e7681,
    text: 0xe6edf3,
    /** Sky-blue accent: a nod to the brand without using its logo. */
    accent: 0x4fc3f7,
    hit: 0x3fb950,
    miss: 0xf85149,
    stale: 0xd29922,
    hintBand: 0xffd54f,
    hintBandAlpha: 0.22,
    glitchBackground: 0x1565c0, // was 0x0b3a52 (brighter for distance viewing)
    syntax: {
      plain: 0xe6edf3,
      keyword: 0xff7b72,
      string: 0xa5d6ff,
      number: 0x79c0ff,
      comment: 0x8b949e,
    },
  },
} as const;

export type Config = typeof CONFIG;

/** Converts a duration in ms to whole simulation ticks (at least 1). */
export function msToTicks(ms: number, ticksPerSecond: number = CONFIG.sim.ticksPerSecond): number {
  return Math.max(1, Math.round((ms * ticksPerSecond) / 1000));
}
