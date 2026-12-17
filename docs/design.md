# 404: Bug Not Found: visual design spec

Status: approved 2026-12-17; implemented in src/theme.ts.

## The idea in one line

A dark editor theme turned up to arcade volume. The board stays calm and quiet so that the one loud thing on screen, the bug's glitch, is impossible to miss from 10 feet away.

## Colour as meaning

Every colour on screen has one job. A spectator who has never coded learns the whole code in one round:

- **Magenta = the hider.** The bug's flicker, decoys, the hider's HUD side and the 404 banner.
- **Sky blue = the hunter.** Crosshair, strike circle, the hunter's HUD side.
- **Green with a tick = success.** Hit, "BUG FIXED". **Red with a cross = a miss or danger.** Missed strikes, the last 3 seconds.
- **The code itself uses soft, low-saturation colours.** Nothing in the syntax palette may compete with magenta or sky blue.

## 1. Palette (theme name: "Skyline")

An original palette. Nothing is copied from an existing IDE theme; the current colours in `config.ts` (taken from GitHub Dark) are replaced.

| Token | Hex | Use | Contrast on `bg` |
|---|---|---|---|
| `bg` | `#0F1626` | Editor background (deep ink navy, not black: projectors crush pure black) | n/a |
| `letterbox` | `#070B14` | Bars outside the 16:9 frame | n/a |
| `gutter` | `#0A101D` | Line-number gutter (darker than the board) | n/a |
| `lineHighlight` | `#18233B` | Current-line band (the hunter's aimed row) | n/a |
| `gridDot` | `#24304A` | Faint dots at cell corners | n/a |
| `lineNumber` | `#4F5E7A` | Line numbers | 2.8 (dim on purpose) |
| `code` | `#E8EEF7` | Plain code text | 15.5 |
| `syntax.keyword` | `#C4A7FF` | `function`, `let`, `return` (lavender) | 8.9 |
| `syntax.string` | `#F2C98B` | `"GG"`, `"rematch?"` (sand) | 11.6 |
| `syntax.number` | `#E3E08A` | `0`, `9` (pale citron) | 13.2 |
| `syntax.comment` | `#7486A6` | `// TODO: fix bug` (slate; no italic, so no synthetic slant) | 4.9 |
| `syntax.function` | `#7FE0D4` | `play`, `tilt` call names (soft teal) | 11.6 |
| `syntax.punctuation` | `#98A6BE` | `{ } ( ) ; :` | 7.3 |
| `accent` | `#3EC6FF` | Sky blue. Brand nod, deliberately not Cloud9's exact blue | 9.2 |
| `hunter` | `#3EC6FF` | Same as accent (see open questions) | 9.2 |
| `hider` | `#FF3DCB` | Hot magenta | 5.8 |
| `success` | `#3BE38A` | Hit, tick, "BUG FIXED" | 10.8 |
| `danger` | `#FF4D5E` | Miss, last 3 seconds | 5.6 |
| `warning` | `#FFC23D` | Hint band edges, full-charge ring | 11.2 |
| `uiMuted` | `#8592AB` | Secondary HUD text, "Press Enter" | 5.8 |
| `white` | `#FFFFFF` | Flicker glyph, banner text | 18.1 |

Projector check (WCAG ratios, computed): every signal colour is at least 5.5:1 on `bg`, every syntax colour is above 4.5:1, and signal colours are fully saturated while syntax colours are pastel, so the bright booth screen keeps the two groups apart. Banner text always sits on a solid band, never on the busy board.

## 2. Typography

- **JetBrains Mono** (SIL Open Font Licence 1.1), bundled as `.woff2` in `public/fonts/` with `OFL.txt`. Weights: Regular 400 (code), Bold 700 (HUD), ExtraBold 800 (banners and timer). Loaded with `@font-face` and awaited with `document.fonts.load` before Phaser starts, so the first frame never shows a fallback font.
- One family for everything. Banners get their character from weight, size and the glitch treatment, not from a second typeface.

| Role | Weight | Size (px at 1080p) |
|---|---|---|
| Code board | 400 | 80 (from `config.display.codeFontSize`, which also sets the grid) |
| Line numbers | 400 | 30 |
| HUD role labels ("HIDER", "HUNTER") | 800 | 40 |
| HUD timer (inside its ring) | 800 | 64 |
| HUD small counts (hint ×1) | 700 | 32 |
| Spawn label ("BUG SPAWNED") | 800 | 34 |
| Round banner headline | 800 | 150 |
| Round banner subline ("HUNTER WINS THE ROUND") | 700 | 48 |
| Prompts ("Press Enter for next round") | 400 | 32 |

Role labels and banners are upper case on purpose: they are game callouts read from a distance, not interface labels.

## 3. Layout at 1920 × 1080

Designed at 1920 × 1080; Phaser `Scale.FIT` with `CENTER_BOTH` letterboxes it on any screen, with `letterbox` bars. Board geometry stays in `config.ts` (the core and hit test depend on it); everything else visual moves to `src/theme.ts`.

```
y=0    ┌───────────────────────────────────────────────────────────────────┐
       │ [⌨] HIDER   ● ● ● (unused)      ◯ 12 ◯      ● ● ● ● ●  🔍×1  HUNTER [🖱] │  HUD 130 px
y=130  ├──┬─ bot_lite.ts ─────────────────────────────────────────────────────┤  file tab (thin)
y=160  │ 1│ // bot_lite.ts                                                  │
       │ 2│ let tilt = 0;                                                   │
       │ 3│                                                                 │
       │ …│        code board: 24 cols × 12 rows, 68 × 72 px cells          │
       │12│ export { play };                                                │
y=1024 │  │                                                                 │
       └──┴─────────────────────────────────────────────────────────────────┘
        gutter x=89..187   board x=199..1831
```

- HUD bar: hider on the left (keyboard icon, "HIDER", magenta), hunter on the right (mouse icon, "HUNTER", sky blue), timer dead centre. Each side sits on a faint tint of its colour, so the screen splits into "magenta half" and "blue half" at a glance, matching where the players sit.
- The hider currently has no counters (decoys come in M2); the left side leaves room for them.
- Board: the visual centre, 1632 × 864 px, left-aligned code, with a 56 px bottom margin.
- The layout reads cell size, rows and columns from config, so the board looks right at the earlier 48 × 24 size too.

## 4. Colour-blind safety

No signal relies on hue alone:

| Signal | Colour | Paired with |
|---|---|---|
| Hider vs hunter | Magenta vs blue | Screen side, keyboard vs mouse icon, the word |
| Hit vs miss | Green vs red | Solid ring + ✓ vs dashed ring + ✗; "BUG FIXED" text |
| Strikes left vs used | n/a | Filled dot vs hollow dot |
| Last 3 seconds | Red | Timer pulses in size, ring empties |
| Full charge | Amber | Progress arc closes the full circle |
| Round winner | Role colour | Role name and icon in the banner |

## 5. Effects

All durations, sizes and easing live in `theme.fx`. Effects are drawn from core state and never change it; the hit freeze only pauses drawing after the round is already over, so replays stay deterministic.

1. **Code board.** Syntax colouring extended to function names and punctuation. Dim gutter. A soft current-line band follows the hunter's aimed row. Grid "feel" from tiny dots at cell corners (no lines).
2. **Bug spawn (1 s reveal).** Magenta cell block with an expanding double ring pinging out twice, and a "BUG SPAWNED" tag above the cell, then fades in the last 200 ms.
3. **Flicker (the key effect).** For the flicker's lifetime: a soft magenta halo one notch larger than the cell, a solid magenta cell block, the glyph in white ExtraBold, with a cyan and red copy offset 3 px either side (an RGB split), a white flash on the first 50 ms, and ±3 px jitter that steps every 2 ticks. Decoys use exactly the same code path, so they stay indistinguishable.
4. **Strike charge.** Translucent blue disc, outer ring pulsing faster as the charge grows, a thick progress arc running clockwise from 12 o'clock to show charge, and a gapped crosshair. At full charge the arc turns amber and closes.
5. **Strike miss.** The circle snaps to 85% and fades (90 ms), a small camera shake, then a faint dashed red ring with an ✗ at its centre stays on the board.
6. **Strike hit.** 80 ms freeze, camera shake, a burst of small code-character particles (`{ } ; 0 1`), the bug's line flashes green, a ✓ on the bug's cell, then the "BUG FIXED" banner.
7. **Hint.** Drawn behind the code text so letters stay crisp, an amber "search match" band sweeps left to right across its lines in 180 ms (18% fill, brighter top and bottom edges), holds, and fades over the last 250 ms.
8. **Round-end banners.** A full-width band over the half of the board that does not hold the bug (so the reveal stays visible) slides in from the winner's side, the headline punches from 130% to 100%, and it slides out when Enter is pressed.
   - Hunter wins: green band, "✓ BUG FIXED", subline "HUNTER WINS THE ROUND" in blue with the mouse icon.
   - Hider wins: "404: BUG NOT FOUND" in white on magenta with an RGB split, scanlines over the whole screen, and the board rows slice sideways for 400 ms. Subline "HIDER WINS THE ROUND" with the keyboard icon.
9. **Idle life.** A thin caret at the end of the last code line breathes (a smooth fade, never a hard blink, so it can't be mistaken for a flicker) at 20% opacity, every 1.2 s.

## Performance

Code is drawn once as static text. Per-frame work is one `Graphics` clear-and-redraw plus a small pool of flicker texts. Particles use one generated texture. No images over a few KB; three woff2 files about 90 KB each.

## Open questions

- Hunter colour equals the accent. That makes "blue = hunter" read instantly, but the brand nod then belongs to one player. The alternative is a separate hunter colour (for example amber).
- The 404 banner uses hider magenta (the hider won), not danger red.
- No player names exist until M3, so banners name the role ("HIDER WINS THE ROUND").
- Visual values move out of `config.ts` into `theme.ts`. That changes the CLAUDE.md rule "every tunable number lives in config.ts": proposed new rule, "gameplay numbers in config.ts, visual values in theme.ts".
