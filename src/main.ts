import Phaser from 'phaser';
import { CONFIG } from './config';
import { MatchScene } from './scenes/MatchScene';
import { ModeSelectScene } from './scenes/ModeSelectScene';
import { VersusScene } from './scenes/VersusScene';
import { PALETTE, hex } from './theme';
import { loadFonts } from './ui/fonts';
import { cellCenter } from './ui/layout';

document.body.style.background = hex(PALETTE.letterbox);

/** `?mode=duel` or `?mode=versus` skips the start screen; Phaser starts the first scene listed. */
function scenesFor(mode: string | null): Phaser.Types.Scenes.SceneType[] {
  if (mode === 'versus') return [VersusScene, ModeSelectScene, MatchScene];
  if (mode === 'duel') return [MatchScene, ModeSelectScene, VersusScene];
  return [ModeSelectScene, MatchScene, VersusScene];
}

loadFonts().then(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: CONFIG.display.width,
    height: CONFIG.display.height,
    backgroundColor: PALETTE.bg,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: scenesFor(new URLSearchParams(window.location.search).get('mode')),
  });
  // Dev builds only: lets scripts/screenshots.mjs read game state to stage shots.
  if (import.meta.env.DEV) Object.assign(window, { __game: game, __cellCenter: cellCenter });
});
