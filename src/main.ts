import Phaser from 'phaser';
import { CONFIG } from './config';
import { MatchScene } from './scenes/MatchScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: CONFIG.display.width,
  height: CONFIG.display.height,
  backgroundColor: CONFIG.colors.background,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [MatchScene],
});
