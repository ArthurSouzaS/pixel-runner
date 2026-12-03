import type Phaser from 'phaser';

/**
 * Toque/clique completo no objeto: só dispara ao soltar se o dedo/mouse também foi
 * apertado nele, nesta tela. Sem isso, o "soltar" de um toque que abriu a tela (o botão
 * anterior responde ao apertar) caía no que estivesse embaixo — ex.: tocar em "Modos de
 * jogo" já abria o Desafio diário, que fica no mesmo lugar da tela seguinte.
 */
export function onTap(obj: Phaser.GameObjects.GameObject, cb: () => void): void {
  let pressed = false;
  obj.on('pointerdown', () => {
    pressed = true;
  });
  obj.on('pointerout', () => {
    pressed = false;
  });
  obj.on('pointerup', () => {
    if (!pressed) return;
    pressed = false;
    cb();
  });
}
