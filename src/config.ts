/**
 * Every tunable gameplay number. Starting values come from docs/PRD.md;
 * tune them here after playtests. Nothing else in the codebase may hard-code
 * timings, radii, scores or keys. Visual values (colours, fonts, effect
 * timings) live in src/theme.ts.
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

  /**
   * Versus: both players hide and hunt at once on two side-by-side boards.
   * Anything not listed here (flicker, decoy trail shape, charge, hint band,
   * stale pulse) uses the same values as the duel above.
   */
  versus: {
    cols: 20,
    rows: 12,
    /** One shared round timer for both boards. */
    roundMs: 20_000,
    strikesPerRound: 5,
    hintsPerRound: 1,
    decoysPerRound: 2,
    /** First player to this many round wins takes the match. */
    winsToWin: 3,
    /** Crosshair speed at full stick (or key) deflection, in cells per second. */
    aimCellsPerSecond: 16,
    /** Pause on the round result before the next round starts by itself. */
    betweenRoundsMs: 3500,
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

  /** Device bindings for src/input. Keyboard values are KeyboardEvent.code. */
  controls: {
    /** Start screen (temporary until M3). */
    modeSelect: {
      duel: ['Digit1', 'Numpad1'],
      versus: ['Digit2', 'Numpad2'],
    },
    /** Versus keyboard fallback, used when a player has no gamepad. */
    versusKeyboard: {
      p1: {
        up: 'KeyW',
        left: 'KeyA',
        down: 'KeyS',
        right: 'KeyD',
        /** Hold with a direction to launch a decoy. */
        decoy: 'KeyQ',
        aimUp: 'KeyT',
        aimLeft: 'KeyF',
        aimDown: 'KeyG',
        aimRight: 'KeyH',
        /** Hold to charge, release to strike. */
        charge: 'Space',
        hint: 'KeyE',
      },
      /** Player 2 aims, charges and asks for hints with the mouse. */
      p2: {
        up: 'KeyI',
        left: 'KeyJ',
        down: 'KeyK',
        right: 'KeyL',
        decoy: 'KeyU',
      },
    },
    /** MouseEvent.button values. */
    mouse: {
      charge: 0,
      hint: 2,
    },
    /** Gamepad API "standard" mapping indices. */
    gamepad: {
      moveX: 0,
      moveY: 1,
      aimX: 2,
      aimY: 3,
      dpadUp: 12,
      dpadDown: 13,
      dpadLeft: 14,
      dpadRight: 15,
      /** Right trigger: hold to charge, release to strike. */
      charge: 7,
      /** Right bumper + a left-stick direction = decoy. */
      decoy: 5,
      /** Y / Triangle. */
      hint: 3,
      /** Start / Options and A / Cross continue; Back / Share leaves. */
      confirm: [9, 0],
      back: [8],
      /** Left-stick deflection that counts as a direction. */
      moveDeadzone: 0.5,
      /** Right-stick deflection ignored around the centre. */
      aimDeadzone: 0.15,
      /** Trigger value that counts as held. */
      chargeThreshold: 0.4,
    },
  },
} as const;

export type Config = typeof CONFIG;

/** Converts a duration in ms to whole simulation ticks (at least 1). */
export function msToTicks(ms: number, ticksPerSecond: number = CONFIG.sim.ticksPerSecond): number {
  return Math.max(1, Math.round((ms * ticksPerSecond) / 1000));
}
