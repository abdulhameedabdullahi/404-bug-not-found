# 404: Bug Not Found

Two-player bluffing duel for an esports booth. Full spec: docs/PRD.md. Read it before any task.

## Stack
TypeScript, Phaser 3, Vite, Vitest. No backend. localStorage only.

## Rules for this codebase
- All game rules live in src/core as pure TypeScript with no Phaser imports.
- Every tunable gameplay number lives in src/config.ts. Never hard-code timings, radii or scores elsewhere.
- Every visual value (colours, fonts, sizes, effect durations, easing) lives in src/theme.ts. No magic numbers in scenes.
- Fixed 60-tick loop and seeded RNG; replays must be deterministic.
- Write or update Vitest tests for any change in src/core, and run `npm test` before finishing.
- No gameplay information may depend on sound.
- Original assets only: no Riot, Cloud9 or JetBrains logos or copied content.

## How to work
- Build only the milestone you are asked for. Do not start the next one.
- Explain the plan before writing code, then implement, then list how to test it by hand.
- Keep commits small, one feature each.
