# 404: Bug Not Found

A two-player bluffing duel set inside a code editor. One player hides an invisible bug with the keyboard; the other hunts it with charged mouse strikes. Swap roles, penalty-shootout style. Built for the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026 (Category 3: Event Mini Game).

Full spec: [docs/PRD.md](docs/PRD.md).

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # dev server with hot reload
npm test           # Vitest logic tests
npm run build      # type-check + static build into dist/
npm run preview    # serve dist/ locally (offline booth use)
```

## Project layout

```
src/config.ts   every tunable number (grid, timings, radii, scores, keys)
src/core/       pure game rules, no Phaser imports, fully unit-tested
src/scenes/     Phaser scenes, one per screen
src/ui/         HUD, scorecard, initials entry, effects
src/storage/    localStorage leaderboards and ghosts
tests/          Vitest tests for src/core
docs/           PRD and AI build log
```

## Booth tip

Seat the hider on the left at the keyboard and the hunter on the right with the mouse, facing the screen, so the hunter can't read the hider's hands.

## Status

M1 prototype built (one round, placeholder visuals). Next: Dec 20 playtest gate, then M2.

## License

[MIT](LICENSE)
