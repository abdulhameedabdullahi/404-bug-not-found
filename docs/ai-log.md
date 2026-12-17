# AI log

Notable prompts, results and fixes while building with Claude Code. Becomes `AI_SHOWCASE.md` at M6.

## 2026-12-17 — Project scaffold

**Prompt:** "read the prd and scaffold the project"

**What the AI did**
- Converted the PRD PDF into `docs/PRD.md` and added `CLAUDE.md` from the PRD.
- Set up TypeScript + Phaser 3 + Vite + Vitest, with the folder layout from the PRD.
- Put every starting value from the PRD (grid, timings, radii, scores, keys, colours) into `src/config.ts`.
- Implemented the seeded RNG (`src/core/rng.ts`) with tests; other core modules are stubs labelled with their milestone.
- Placeholder Phaser scene so `npm run dev` shows something.

**Notes / what to watch**
- _Fill in after review._

## 2026-12-17 — M1 prototype

**Prompt:** "ok proceed" (build M1)

**What the AI did**
- Pure core: `board.ts` (fake tournament-bot code, bounds), `bug.ts` (steps + hold-to-repeat), `strike.ts` (charge radius, hit test), `round.ts` (one `stepRound` per 60 Hz tick: 1 s reveal, 20 s live, strikes, outcome).
- 31 Vitest tests, including a determinism test (same seed + inputs = same round).
- One Phaser `MatchScene` that only draws state and reads input, with a fixed-tick accumulator.
- Scoped out to M2: decoys, stale pulse, strike cooldown, scoring, path replay.

**Notes / what to watch**
- _Fill in after the playtest._

## 2026-12-17 — Move to WebStorm

Dec 17 – Project moved into JetBrains WebStorm. M1 was built with Claude Code before the move; from M2 onward the project is built with JetBrains' AI coding agent Junie inside WebStorm.

## 2026-12-17 — Visual design pass (Claude Code)

**Prompt:** design the visual layer ("a game set inside a code editor"): spec first in `docs/design.md`, wait for OK, then theme, HUD and effects.

**What the AI did**
- Wrote `docs/design.md`: the "Skyline" palette with computed contrast ratios, JetBrains Mono type scale, 1920×1080 layout, colour-blind pairings. Approved before any code.
- `src/theme.ts` now holds every visual value; colours left `config.ts` and the CLAUDE.md / Junie rule was split into "gameplay numbers in config.ts, visual values in theme.ts".
- Bundled JetBrains Mono (OFL) in `public/fonts/` and loaded it before Phaser starts, so the game works offline.
- HUD (hider half / hunter half / timer ring), board (gutter, grid dots, aimed-row band, idle caret) and all effects (flicker, spawn, charge, miss, hit, hint, round banners). Effects read core state only; `src/core` is unchanged.
- `scripts/screenshots.mjs` (`npm run screenshots`) drives headless Chrome over the DevTools protocol, with no new dependencies, and saved 11 shots to `docs/screenshots/`. It reads state through a `window.__game` hook that exists in dev builds only.
- Fixes made after looking at the screenshots: the round banner sat on top of the revealed bug (it now uses the other half of the board), hint and line-flash bands dulled the code (they now sit behind it), and the flicker got a halo for distance viewing.

**Decisions to review**
- Hunter colour = accent sky blue; the 404 banner uses hider magenta, not red.
- Banners name the role ("HIDER WINS THE ROUND") until player names exist (M3).
- The 24×12 board with 68×72 px cells makes code look letter-spaced; that is the grid, not the font.
- The system cursor is hidden during play (the crosshair replaces it).
