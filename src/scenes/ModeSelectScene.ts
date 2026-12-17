import Phaser from 'phaser';
import { CONFIG } from '../config';
import { keyName } from '../input/labels';
import { InputManager } from '../input/manager';
import { PALETTE, THEME, textStyle } from '../theme';

const M = THEME.menu;
const W = CONFIG.display.width;

/**
 * Temporary start screen until M3: press 1 for Duel, 2 for Versus (or press
 * Start / A on a gamepad for Versus). `?mode=duel|versus` skips it.
 */
export class ModeSelectScene extends Phaser.Scene {
  private controls!: InputManager;
  private padText!: Phaser.GameObjects.Text;

  constructor() {
    super('ModeSelect');
  }

  create(): void {
    this.input.setDefaultCursor('default');
    this.controls = new InputManager(this, 'menu');

    this.add
      .text(W / 2, M.titleY, '404: BUG NOT FOUND', textStyle(THEME.font.extraBold, M.titleSize, PALETTE.code))
      .setOrigin(0.5);
    this.add
      .text(W / 2, M.taglineY, 'Hide an invisible bug. Hunt the other one.', textStyle(THEME.font.regular, M.taglineSize, PALETTE.uiMuted))
      .setOrigin(0.5);

    const duelKey = keyName(CONFIG.controls.modeSelect.duel[0]);
    const versusKey = keyName(CONFIG.controls.modeSelect.versus[0]);
    this.option(0, duelKey, 'DUEL', 'Take turns: one hides on the keyboard, one hunts with the mouse', PALETTE.hider);
    this.option(1, versusKey, 'VERSUS', 'Both at once, two boards: gamepads or keyboard + mouse', PALETTE.p2);

    this.padText = this.add
      .text(W / 2, M.footerY, '', textStyle(THEME.font.regular, M.footerSize, PALETTE.uiMuted))
      .setOrigin(0.5);
  }

  update(): void {
    const frame = this.controls.poll();
    if (frame.menu.mode === 'duel') this.scene.start('Match');
    else if (frame.menu.mode === 'versus') this.scene.start('Versus');

    const pads = this.controls.devices.filter((d) => d.kind === 'gamepad').length;
    this.padText.setText(
      pads === 0
        ? 'No gamepads yet: press a button on a pad to connect it'
        : `${pads} gamepad${pads > 1 ? 's' : ''} connected  ·  Start / A: Versus`,
    );
  }

  private option(index: number, key: string, label: string, detail: string, color: number): void {
    const y = M.optionY + index * (M.optionHeight + M.optionGap);
    const left = W / 2 - M.optionWidth / 2;
    const g = this.add.graphics();
    g.fillStyle(PALETTE.gutter, 1).fillRoundedRect(left, y - M.optionHeight / 2, M.optionWidth, M.optionHeight, M.optionRadius);
    g.lineStyle(M.optionLineWidth, color, 1).strokeRoundedRect(left, y - M.optionHeight / 2, M.optionWidth, M.optionHeight, M.optionRadius);

    const keyText = this.add.text(left + M.padX, y, key, textStyle(THEME.font.extraBold, M.keySize, color)).setOrigin(0, 0.5);
    const labelX = keyText.x + keyText.width + M.padX;
    this.add.text(labelX, y - M.detailSize * 0.55, label, textStyle(THEME.font.extraBold, M.labelSize, PALETTE.code)).setOrigin(0, 0.5);
    this.add
      .text(labelX, y + M.labelSize * 0.6, detail, textStyle(THEME.font.regular, M.detailSize, PALETTE.uiMuted))
      .setOrigin(0, 0.5);
  }
}
