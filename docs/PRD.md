# 404: Bug Not Found — PRD

Dec 17, 2026 · Yaseer

## Overview

404: Bug Not Found is a two-player bluffing duel for the Cloud9 booth: one player hides an invisible bug inside a stylised code editor, the other hunts it with charged strikes, and they swap roles like a penalty shootout. A "Beat the Pro" mode lets fans hunt a bug hidden by a recorded Cloud9 pro.

**Entry:** Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026, Category 3 (Event Mini Game). Submission deadline Jan 12, 2027, 8:00pm WAT; target submission Jan 11.

**Goals**

- A match a stranger understands in 10 seconds of watching and finishes in about 2 minutes.
- Fun to watch as well as to play: every strike is a visible read-and-bluff moment.
- A credible booth tool for Cloud9: "Beat the Pro" for talent meet-and-greets, a resettable leaderboard, an idle attract mode.
- Built visibly with JetBrains tools and an AI coding agent, documented for the bonus prize.

**Success criteria**

- Two first-time players complete a match with no verbal explanation.
- Playtesters ask for a rematch.
- The build runs from a public link and offline, at 60 fps on an ordinary laptop.
- The demo video shows the full loop working inside 3 minutes.

## Audience and booth context

The game serves two crowds at once: esports fans at a Cloud9 booth and developers at a JetBrains booth. Last year's winning event game was demoed at the JetBrains booth at GDC alongside Cloud9 pros, so both crowds are realistic.

| Who | What they need |
| --- | --- |
| Players | Learn it in seconds, finish in about 2 minutes, want a rematch |
| People in the queue | Follow the action from 10 feet away; know who is winning at a glance |
| Cloud9 / JetBrains booth staff | No setup, instant restart, a leaderboard they can reset, a mode for pro meet-and-greets |
| Judges | See it all from a video under 3 minutes and a playable link; they never see a real booth |

**Booth constraints**

- Loud floor: no gameplay information may depend on sound.
- One laptop, one screen, one keyboard and one mouse. Players sit side by side.
- No reliable internet: the game must run fully offline.
- No instructions read: the first seconds on screen show the controls visually.

## Core gameplay

Each round, the hider keeps an invisible bug alive for 20 seconds while the hunter tries to hit it with one of three charged strikes. All numbers below are starting values; they live in one config file and get tuned in playtests.

**The board**

- A stylised code editor of original, fake code: about 24 lines by 48 characters.
- The board is a grid. Every character is one cell. The bug always sits on exactly one cell.

**The bug (hider)**

- Invisible to everyone, including the hider.
- Moves one cell per step, in four directions. Holding a direction repeats the step every 120 ms.
- Every step makes the character it lands on glitch for 150 ms. That flicker is the hunter's main clue.
- The bug starts each round on a random cell, shown to both players for 1 second, then vanishes.
- **Anti-camping:** if the bug stays still for 3 seconds, its cell shows a faint "stale code" pulse until it moves.

**Decoys (hider)**

- 2 per round.
- The hider presses the decoy key plus a direction. A fake flicker trail appears 6 to 8 cells away in that direction and runs 3 steps, looking exactly like a real move.
- The real bug does not move while a decoy plays. The bluff is "I went that way."

**Strikes (hunter)**

- The hunter aims with the mouse. A crosshair follows the cursor.
- Holding the button grows a strike circle from a 1-cell radius to a 6-cell radius over 1.5 seconds.
- Releasing fires the strike. It hits if the bug's cell is inside the circle.
- 3 strikes per round, with a 0.8-second cooldown after each miss.

**Round end**

- **Hit:** the hunter wins the round. "BUG FIXED" plays and the bug's position is revealed.
- **Timer reaches 0, or all 3 strikes miss:** the hider wins the round. "404: BUG NOT FOUND" plays and the bug's whole path is replayed on the board so spectators can see the bluff.

**Match**

- Players alternate roles, like a penalty shootout: 2 rounds each, 4 rounds in total.
- The higher total score wins (see Scoring). A tie goes to one more round each, as sudden death.

## Game modes

The duel is the core game; Beat the Pro is the headline mode for booth events and is built on the same systems.

**Duel (2 players, about 2 minutes)**

- The full match described in Core gameplay.
- Ends on the scorecard, then both players can enter initials for the duel leaderboard.

**Beat the Pro (1 player, about 30 seconds)**

- A Cloud9 pro (or anyone staff choose) plays one round as hider in Record mode. Every input is saved with its timestamp.
- Fans then hunt that recorded bug. The replay moves it exactly as the pro did, decoys included.
- Score = the normal hunter score. The Beat the Pro leaderboard ranks fans per ghost, with the pro's name on the screen.
- Several ghosts can be stored; the mode screen lets the player pick one.
- The build ships with one demo ghost recorded by the developer and labelled as a placeholder, since no real pro is available before submission.

**Record mode (staff only)**

- Opened with a hidden key combination (Ctrl+Shift+R) so players never land in it.
- Staff type the ghost's display name, the pro plays one hider round, and the ghost is saved.

**Versus mode (2 players, simultaneous)**

Both players hide and hunt at the same time on two boards side by side, so neither waits for a turn. Added Dec 17 as a second mode next to the duel, which is unchanged.

- **Boards:** the screen splits into two 20-column x 12-line boards of fake code. The left board belongs to Player 1 (sky blue), the right to Player 2 (orange), with a divider between them. Each board is framed in its owner's colour.
- **Hide and hunt at once:** each player hides an invisible bug on their own board and hunts the opponent's bug on the opponent's board. Bug movement, flicker clues, decoys, strike charge and release, the hint band and the stale pulse work exactly as in the duel, per board.
- **Crosshair colours:** each crosshair and charge circle is drawn in the hunting player's colour, so spectators can tell who is aiming where.
- **Round:** one shared timer (20 s). Each player has 5 strikes, 1 hint and 2 decoys.
  - The first player to hit the opponent's bug wins the round: "BUG FIXED" on the winner's half and a glitching "404" on the loser's board.
  - The round is a draw ("STALEMATE") if the timer runs out, both players run out of strikes, or both hit on the same tick.
  - The next round starts by itself after a short pause, or straight away with Enter or Start.
- **Match:** first to 3 round wins. Draws do not count. The top bar shows each player's round wins, strikes, hint, decoys and input device, with the timer and round number in the centre.

| Player | Gamepad (standard mapping) | Keyboard fallback |
| --- | --- | --- |
| Move the bug (repeats while held) | Left stick or D-pad | P1: W A S D. P2: I J K L |
| Aim | Right stick (smooth) | P1: T F G H. P2: mouse |
| Charge, then strike | Hold, then release, the right trigger | P1: hold, then release, Space. P2: hold, then release, the left button |
| Decoy | Right bumper + a left-stick direction | P1: Q + a direction. P2: U + a direction |
| Hint | Y / Triangle | P1: E. P2: right-click |

- **Gamepads:** one per player, assigned in connection order (the first pad connected is Player 1), with hot-plugging.
- **Keyboard fallback:** anyone without a pad uses the keyboard fallback, so zero, one or two pads all work, including one pad against keyboard and mouse.
- **Device icons:** each player's HUD shows an icon for the device they are using, and a legend under their board lists its controls.
- **Bindings:** every binding lives in `config.ts`.
- **Starting a mode:** until M3's mode select, a start screen offers 1 for Duel and 2 for Versus; `?mode=versus` or `?mode=duel` skips it.
- **Code:** in code, Versus is two lanes of the normal round logic stepped on one tick (`core/versus.ts`), and devices reach the game only as abstract actions (`src/input/`).

## Scoring

Both roles score every round, so a player can lose a round and still win the match on points. Starting values, tuned in playtests:

| Role | Event | Points |
| --- | --- | --- |
| Hunter | Hit | 100 |
| Hunter | Precision bonus: smaller circle at release | up to 100 (1-cell radius = 100, 6-cell radius = 0) |
| Hunter | Speed bonus | 5 per second left on the timer |
| Hider | Survival | 5 per second the bug stays alive |
| Hider | Dodge | 50 per strike that misses |
| Hider | Full escape (timer runs out) | 100 |

The match total decides the winner. The scorecard shows each player's points by round, rounds won, and their best strike (smallest circle that hit). Beat the Pro uses the hunter rows only.

## Controls and input

The hider uses the keyboard and the hunter uses the mouse, so two people share one laptop without touching the same device.

| Player | Input | Action |
| --- | --- | --- |
| Hider | W A S D | Move the bug one cell; hold to keep moving |
| Hider | Space + a direction | Launch a decoy trail that way |
| Hunter | Mouse move | Aim the crosshair |
| Hunter | Hold left button | Grow the strike circle |
| Hunter | Release left button | Strike |
| Anyone | Enter | Start, confirm, continue |
| Anyone | Esc | Back to the attract screen |
| Staff | Ctrl+Shift+R | Record a pro ghost |
| Staff | Ctrl+Shift+L | Reset leaderboards |

- The hider sits on the left at the keyboard; the hunter sits on the right with the mouse, facing the screen, not the hider's hands.
- A 3-second controls card at the start of the match shows a keyboard and a mouse with these actions as pictures, not text.
- Keyboard keys are remappable in the config file for booth layouts other than QWERTY.

## Screens and flow

Two paths leave the mode screen, a duel and a Beat the Pro hunt, and both end on the leaderboard before returning to attract mode.

```
Attract mode ──▶ Mode select ──Duel──▶ Controls (3 s) ──▶ Match (4 rounds, swap) ──▶ Scorecard ──┐
   ▲   ┆                  └──Beat the Pro──▶ Pick a ghost ──▶ Hunt round (3 strikes) ──▶ Result ─┤
   │   └┄Ctrl+Shift+R┄▶ Record ghost (staff only) ┄saves ghost┄▶ Pick a ghost                     ▼
   └────────────── back to attract ◀── Leaderboard (top 10, reset) ◀── Initials (3 letters) ◀─────┘
```

Phaser scenes, one per screen: Attract, ModeSelect, Controls, Match, RoundResult, Scorecard, GhostPicker, ProHunt, ProResult, Initials, Leaderboard, RecordGhost. Esc on any screen, or 30 seconds without input outside a match, returns to Attract.

## Visual and audio direction

The look is "a game set inside a code editor," not a real IDE: big, bold, high-contrast, and readable from 10 feet.

**Look**

- Dark editor background, large monospace code with syntax colours, line numbers in the gutter. Designed at 1920 x 1080 and scaled to fit.
- Accent colour: a bright sky blue, a nod to the Cloud9 brand without using its logo.
- The fake code is original and readable as a joke for developers (for example, a tiny "tournament bot" program), never copied from a real codebase.
- Every effect speaks the editor's language:
  - Bug flicker = a character glitching into a random symbol.
  - Decoy = the same glitch, indistinguishable from a real move.
  - Strike = a breakpoint circle dropping onto the code.
  - Hit = the line turns green, "BUG FIXED" and a test-passed tick.
  - Escape = the screen glitches and "404: BUG NOT FOUND" fills it.
  - Final scorecard = a "Deploy successful" terminal printout.
- Top bar: both players' names, roles, scores, the round timer and remaining strikes, large enough to read from the queue.

**Game feel (visual first)**

- Screen shake and particles on a hit; a brief freeze frame before the reveal.
- The strike circle pulses as it charges, so spectators feel the tension.
- The bug's path replay after each round shows the bluff to the crowd.

**Audio (optional layer)**

- Short synthesised blips for steps, charge, hit and miss, made with the Web Audio API: no licensed music or sound files.
- A mute toggle. With sound off the game loses no information.

**Branding rule**

- No Cloud9, JetBrains or Riot logos in the game or the video unless the organisers confirm permission in the Cloud9 Discord. Names may appear in text where the rules allow (for example, "Built with JetBrains WebStorm").

## Technical architecture

A static TypeScript browser game on Phaser 3, with the game rules in plain TypeScript modules that run and test without Phaser.

**Stack**

- TypeScript, Phaser 3, Vite. Vitest for logic tests.
- No backend. Leaderboards and ghosts live in the browser's `localStorage`, with JSON export and import for backup.
- Built as static files: deployed to Netlify or Vercel for judges, and runnable offline from a local build at the booth.

**Key rule: logic separate from rendering**

- The game runs on a fixed 60-ticks-per-second loop with a seeded random generator.
- All rules (board, bug, decoys, strikes, rounds, scoring) are pure functions of state plus inputs. Phaser only draws the state and reads input.
- This makes the rules unit-testable and makes ghost replay exact: the same inputs and seed always give the same round.

**Folder layout**

```
src/
  config.ts       all tunable numbers (grid, timings, radii, scores, keys)
  core/           pure logic, no Phaser imports
    board.ts      grid, fake code text, cell lookup
    bug.ts        position, movement, stale-pulse timer
    decoys.ts     decoy trails
    strike.ts     charge, radius, hit test, cooldown
    round.ts      timer, strikes left, round result
    match.ts      roles, round order, sudden death, totals
    scoring.ts    points rules
    ghost.ts      input recording and replay
    rng.ts        seeded random
  scenes/         Phaser scenes (one per screen)
  ui/             HUD, scorecard, initials entry, effects
  storage/        leaderboard and ghost persistence
tests/            Vitest tests for every core module
```

**Data shapes**

- Ghost: `{ id, name, seed, startCell, recordedAt, inputs: [{ tick, type: 'move' | 'decoy', dir }] }`
- Leaderboard entry: `{ initials, score, mode, ghostId?, date }`, top 10 per board.

**Performance targets**

- 60 fps on an integrated-graphics laptop in Chrome.
- Under 5 MB total download; no external network calls at runtime.

## Hackathon compliance and submission

Judging starts with a pass/fail check that the project fits Category 3 and visibly uses a JetBrains tool, so the JetBrains evidence is a requirement, not a nice-to-have. Rules: Official Rules.

**JetBrains tool use**

- Develop in WebStorm, and run Claude Code from WebStorm's built-in terminal or through JetBrains Air.
- Commit the `.idea` and `.air` folders as evidence.
- The text description names each JetBrains tool used and what it did.

**Repository**

- Public GitHub repo with all source, assets and run instructions.
- An open-source licence (MIT) at the root, visible in the repo's About section.

**Content rules**

- Original names, art, code text and sounds only. Nothing recreating Riot Games content.
- Demo video: no third-party trademarks or copyrighted music; synthesised or royalty-free audio only.

**Submission checklist**

- [ ] Category 3 selected
- [ ] Public repo URL with licence
- [ ] Live link to the playable build
- [ ] Text description: features, and which JetBrains tools did what
- [ ] Methodology write-up: approach and how it solves the booth problem
- [ ] Demo video under 3 minutes, public on YouTube, showing real gameplay
- [ ] Bonus: `AI_SHOWCASE.md` in the repo on building with JetBrains tools and an AI coding agent
- [ ] Everything in English

## Milestones and build order

Six milestones from Dec 18 to submission on Jan 11, with one go/no-go gate on Dec 20: if the prototype isn't fun, fix the core before building anything else.

1. **M1 Prototype (Dec 18 to 20).** Project setup, config, board, invisible bug with flickers, mouse strike with charge and release, one 20-second round, hit or escape result. Placeholder visuals.
   - Gate, Dec 20: two people play it. Can the hider track the bug? Do good reads beat guessing? Do they want another go? Fix before moving on.
2. **M2 Full duel (Dec 21 to 27).** Decoys, anti-camping pulse, 3 strikes with cooldown, scoring, role swaps, 4-round match, sudden death, path replay after each round.
3. **M3 Booth flow (Dec 28 to Jan 1).** Attract mode, mode select, controls card, scorecard, initials entry, duel leaderboard, staff reset.
4. **M4 Beat the Pro (Jan 2 to 5).** Record mode, deterministic replay, ghost picker, pro leaderboard, one demo ghost, JSON export and import.
5. **M5 Polish (Jan 6 to 8).** Final visuals, effects, sound layer, balance tuning from playtests, offline build, deploy, README.
6. **M6 Submission (Jan 9 to 11).** Demo video, description, methodology write-up, `AI_SHOWCASE.md`, final checks, submit on Jan 11.

## Risks, open questions and scope

The biggest risk is that the hider loses track of their own invisible bug; the prototype must test this before anything else is built.

| Risk | Fallback |
| --- | --- |
| Hider loses track of the bug | Grid steps make it countable; if still lost, add a hider-only cue (e.g. a faint marker on the hider's side of a split HUD) or a 0.5-second self-reveal on demand that costs points |
| Strikes feel like coin flips | Tune flicker length, decoy count and charge speed until good reads win most rounds |
| Hider camps in one spot | Stale-code pulse after 3 seconds; shorten it if camping still wins |
| Hunter watches the hider's hands | Seat players apart; booth tip in the README |
| Scope overrun from other hackathons | Beat the Pro is cut to "record and replay only, no picker" if behind on Jan 2 |

**Open questions**

- May the game or video show the Cloud9 and JetBrains names or logos? Ask in the Cloud9 Discord.
- What hardware do Cloud9 booths use? Assume a laptop with keyboard and mouse unless told otherwise.

**Out of scope**

- Online multiplayer, phone controllers, audience voting
- AI opponents (attract mode uses a scripted random walk, not AI)
- Accounts, servers, a global online leaderboard
- Touch screens and mobile layouts
- 3D graphics

## Building with Claude Code

Claude Code builds one milestone at a time from this PRD, inside WebStorm's terminal, and the developer reviews and plays every milestone before the next starts.

**Setup**

1. Export this doc as Markdown and save it in the repo as `docs/PRD.md`.
2. Create the repo in WebStorm, open its terminal, and start Claude Code there.
3. Add the `CLAUDE.md` at the repo root. Claude Code reads it at the start of every session.
4. Keep a `docs/ai-log.md` of notable prompts and fixes as you go: it becomes `AI_SHOWCASE.md` for the bonus prize.

**Prompt per milestone (example for M1)**

```
Read docs/PRD.md. Build milestone M1 only: project setup plus the playable
prototype (board, invisible bug with flickers, mouse strike with charge and
release, 20-second round, hit or escape result). Placeholder visuals are fine.
Start with src/config.ts and src/core with tests, then a single Phaser scene.
Tell me how to play-test it when you are done.
```

**Developer's job at each milestone**

- Play it before accepting it. Fun and feel are judged by a person, not by tests.
- Tune `config.ts` yourself after playtests.
- Commit, push, and note what the AI did well or badly in `docs/ai-log.md`.
