import Phaser from 'phaser';
import { CONFIG } from './config';
import { MatchScene } from './scenes/MatchScene';
import { PALETTE, hex } from './theme';
import { loadFonts } from './ui/fonts';

document.body.style.background = hex(PALETTE.letterbox);

loadFonts().then(() => {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: CONFIG.display.width,
    height: CONFIG.display.height,
    backgroundColor: PALETTE.bg,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [MatchScene],
  });
});
