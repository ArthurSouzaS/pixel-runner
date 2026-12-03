import Phaser from 'phaser';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { gamepads } from '../input/gamepad';
import { pixelText } from './text';
import { onTap } from './tap';

/**
 * Aviso no canto inferior direito: um controle desenhado e um texto curto dizendo que dá
 * para jogar com controle (gamepad). Quando um controle é conectado, vira "Controle conectado".
 */
export function addPadNotice(scene: Phaser.Scene, y = GAME_HEIGHT - 10, onClick?: () => void): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(50).setScrollFactor(0);
  const text = pixelText(scene, GAME_WIDTH - 6, y, '', { size: 8, color: COLORS.gray }).setOrigin(1, 0.5);
  const icon = scene.add.image(0, y, 'gamepad-icon').setScale(2).setOrigin(1, 0.5);
  c.add([icon, text]);
  const refresh = (): void => {
    const on = gamepads.connectedCount > 0;
    text.setText(on ? t('pad.connected') : t('pad.hint')).setColor(hex(on ? COLORS.lightGreen : COLORS.gray));
    icon.setX(text.x - text.width - 4).setAlpha(on ? 1 : 0.8);
  };
  refresh();
  // Tocar no aviso abre a tela de conexão do controle.
  if (onClick) {
    onTap(text.setInteractive({ useHandCursor: true }), onClick);
    onTap(icon.setInteractive({ useHandCursor: true }), onClick);
  }
  scene.time.addEvent({ delay: 500, loop: true, callback: refresh });
  return c;
}
