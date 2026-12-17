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
