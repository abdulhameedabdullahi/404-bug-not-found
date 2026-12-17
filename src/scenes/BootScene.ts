import Phaser from 'phaser';
import { CONFIG } from '../config';

/**
 * Scaffold placeholder. M1 replaces this with the prototype Match scene;
 * later milestones add Attract, ModeSelect, Controls, Scorecard, etc.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const { width, height } = CONFIG.display;
    this.add
      .text(width / 2, height / 2 - 40, '404: Bug Not Found', {
        fontFamily: 'monospace',
        fontSize: '96px',
        color: '#' + CONFIG.colors.accent.toString(16).padStart(6, '0'),
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 60, '// scaffold ready: build M1 next', {
        fontFamily: 'monospace',
        fontSize: '36px',
        color: '#' + CONFIG.colors.lineNumber.toString(16).padStart(6, '0'),
      })
      .setOrigin(0.5);
  }
}
