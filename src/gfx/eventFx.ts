import Phaser from 'phaser';
import type { EventId } from '../logic/events';
import { GAME_HEIGHT, GAME_WIDTH } from './textures';

/** Desenha (uma vez) as texturinhas das partículas dos eventos. */
function ensureTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('ev-snow')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const make = (key: string, w: number, h: number, draw: () => void): void => {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  };
  make('ev-snow', 5, 5, () => {
    // Floco com contorno azul-escuro claro: aparece também no céu de dia.
    g.fillStyle(0x6d8ab0, 0.8).fillRect(2, 0, 1, 5).fillRect(0, 2, 5, 1).fillRect(1, 1, 3, 3);
    g.fillStyle(0xffffff).fillRect(2, 1, 1, 3).fillRect(1, 2, 3, 1);
  });
  make('ev-leaf', 4, 3, () => g.fillStyle(0xffffff).fillRect(1, 0, 3, 1).fillRect(0, 1, 4, 1).fillRect(0, 2, 2, 1));
  make('ev-confetti', 2, 3, () => g.fillStyle(0xffffff).fillRect(0, 0, 2, 3));
  make('ev-egg', 4, 5, () => g.fillStyle(0xffffff).fillRect(1, 0, 2, 1).fillRect(0, 1, 4, 3).fillRect(1, 4, 2, 1));
  make('ev-balloon', 6, 10, () => {
    g.fillStyle(0xffffff).fillRect(1, 0, 4, 1).fillRect(0, 1, 6, 4).fillRect(1, 5, 4, 1).fillRect(2, 6, 2, 1);
    g.fillStyle(0xcccccc).fillRect(3, 7, 1, 3);
  });
  g.destroy();
}

interface Style {
  texture: string;
  tints: number[];
  rise?: boolean;
  frequency: number;
  speed: [number, number];
}

const STYLES: Record<EventId, Style> = {
  natal: { texture: 'ev-snow', tints: [0xffffff, 0xf4f4f4, 0xc8e4ff], frequency: 70, speed: [14, 30] },
  halloween: { texture: 'ev-leaf', tints: [0xef7d57, 0xb13e53, 0xffcd75, 0x5d275d], frequency: 220, speed: [16, 32] },
  junina: { texture: 'ev-confetti', tints: [0xb13e53, 0xffcd75, 0x38b764, 0x41a6f6], frequency: 260, speed: [18, 30] },
  pascoa: { texture: 'ev-egg', tints: [0xffb3d9, 0xa7f070, 0x73eff7, 0xffeb99, 0xd9a0ff], frequency: 320, speed: [16, 26] },
  carnaval: { texture: 'ev-confetti', tints: [0xb13e53, 0xffcd75, 0x38b764, 0x41a6f6, 0xd9a0ff, 0xef7d57], frequency: 70, speed: [20, 40] },
  criancas: { texture: 'ev-balloon', tints: [0xb13e53, 0xffcd75, 0x38b764, 0x41a6f6, 0xd9a0ff], rise: true, frequency: 650, speed: [18, 28] },
};

/**
 * Enfeites do evento por cima da tela (fixos, não rolam com o mapa): partículas caindo (ou
 * balões subindo) e, na Festa Junina, um varal de bandeirinhas no alto.
 */
export function addEventFx(scene: Phaser.Scene, ev: EventId | null, depth = 25, topY = 0): void {
  if (!ev) return;
  ensureTextures(scene);
  const st = STYLES[ev];
  const p = scene.add.particles(0, 0, st.texture, {
    x: { min: -10, max: GAME_WIDTH + 10 },
    y: st.rise ? GAME_HEIGHT + 12 : topY - 6,
    speedY: st.rise ? { min: -st.speed[1], max: -st.speed[0] } : { min: st.speed[0], max: st.speed[1] },
    speedX: { min: -12, max: 12 },
    rotate: st.rise ? 0 : { min: 0, max: 360 },
    tint: st.tints,
    alpha: { start: 1, end: 0.7 },
    scale: { min: 1, max: 2 },
    lifespan: ((GAME_HEIGHT + 30) / st.speed[0]) * 1000,
    frequency: st.frequency,
  });
  p.setDepth(depth).setScrollFactor(0);
  // Começa com a tela já enfeitada (não vazia nos primeiros segundos).
  p.fastForward(((GAME_HEIGHT / st.speed[1]) * 1000) | 0);
  if (ev === 'junina') {
    const g = scene.add.graphics().setDepth(depth).setScrollFactor(0);
    const colors = [0xb13e53, 0xffcd75, 0x38b764, 0x41a6f6, 0xef7d57];
    const y0 = topY + 2;
    g.lineStyle(1, 0x5e3a28).lineBetween(0, y0, GAME_WIDTH, y0);
    for (let x = 4, i = 0; x < GAME_WIDTH; x += 12, i++) {
      const sag = Math.sin((x / GAME_WIDTH) * Math.PI * 4) * 1.5;
      g.fillStyle(colors[i % colors.length]).fillTriangle(x, y0 + sag, x + 8, y0 + sag, x + 4, y0 + 8 + sag);
    }
  }
}
