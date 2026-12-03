import Phaser from 'phaser';
import { COLORS } from '../gfx/palette';
import { createSheet } from '../gfx/pixelArt';
import { GAME_HEIGHT } from '../gfx/textures';
import { t } from '../i18n';
import { saveManager } from '../systems/saveManager';
import { pixelText } from './text';
import { onTap } from './tap';

/** Disquete (ícone dos saves). */
const SAVE_ICON = ['kkkkkkkk.', 'kgwwwwgkk', 'kgwwwwgGk', 'kgggggggk', 'kbbbbbbbk', 'kbwwwwwbk', 'kbwkkkwbk', 'kbwwwwwbk', 'kkkkkkkkk'];

/**
 * Atalho para os saves no canto inferior esquerdo da tela inicial (do lado oposto ao aviso
 * do controle): ícone de disquete e "Saves · 1" com o espaço em uso.
 */
export function addSaveNotice(scene: Phaser.Scene, onClick: () => void, y = GAME_HEIGHT - 10): Phaser.GameObjects.Container {
  createSheet(scene, 'save-icon', [SAVE_ICON]);
  const c = scene.add.container(0, 0).setDepth(50).setScrollFactor(0);
  const icon = scene.add.image(6, y, 'save-icon').setScale(2).setOrigin(0, 0.5);
  const text = pixelText(scene, icon.x + icon.displayWidth + 4, y, t('menu.saves', { n: saveManager.activeSlot + 1 }), { size: 8, color: COLORS.gray }).setOrigin(0, 0.5);
  c.add([icon, text]);
  // Área de toque maior que o desenho (canto da tela, fácil de errar no celular).
  const hit = scene.add.zone(0, y - 12, text.x + text.width + 8, 24).setOrigin(0).setInteractive({ useHandCursor: true });
  hit.on('pointerover', () => text.setColor('#f4f4f4'));
  hit.on('pointerout', () => text.setColor('#94b0c2'));
  onTap(hit, onClick);
  c.add(hit);
  return c;
}
