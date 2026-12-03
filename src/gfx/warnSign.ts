import type Phaser from 'phaser';
import { createSheet } from './pixelArt';

/**
 * Placa de aviso ⚠ (triângulo amarelo com "!" e borda vermelha) mostrada no chão onde um
 * ataque dos chefes vai cair ou sair (cristais do teto, raízes, chuva de chamas, o chefe
 * descendo ou saindo da areia...). Mesmo desenho em todos os chefes.
 */
export const WARN_ICON = 'warn-icon';

const ART = [
  '......r......',
  '.....ryr.....',
  '.....ryr.....',
  '....rykyr....',
  '....rykyr....',
  '...ryykyyr...',
  '...ryykyyr...',
  '..ryyyyyyyr..',
  '..ryyykyyyr..',
  '.ryyyyyyyyyr.',
  'rrrrrrrrrrrrr',
];

/**
 * Mostra a placa um pouco acima do piso `floorY`, piscando e balançando. Some sozinha
 * depois de `ms` (se dado); quem chamou também pode mover (setX) ou destruir antes.
 */
export function warnSign(scene: Phaser.Scene, x: number, floorY: number, ms?: number): Phaser.GameObjects.Image {
  createSheet(scene, WARN_ICON, [ART]);
  const sign = scene.add.image(x, floorY - 10, WARN_ICON).setOrigin(0.5, 1).setDepth(20).setScale(0);
  scene.tweens.add({ targets: sign, scale: 2, duration: 160, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: sign, alpha: 0.6, y: floorY - 14, duration: 180, delay: 160, yoyo: true, repeat: -1 });
  if (ms !== undefined) scene.time.delayedCall(ms, () => sign.destroy());
  return sign;
}
