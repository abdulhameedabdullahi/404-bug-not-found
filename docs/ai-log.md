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
