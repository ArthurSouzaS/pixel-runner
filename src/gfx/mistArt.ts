import Phaser from 'phaser';
import { type PixelArt, drawArt } from './pixelArt';
import { PALETTE } from './palette';

/**
 * Arte do Mundo 11 (Ilha da Névoa): blocos de névoa e o Sentinela da Névoa.
 * O chefe é montado por código (formas + contorno automático) com uma paleta de pedra
 * lilás, e desenhado em escala 2 como os outros chefes.
 */
const MIST_PALETTE: Record<string, string> = {
  ...PALETTE,
  m: '#c9bde6', // pedra clara
  v: '#8f80b8', // pedra
  V: '#5e5384', // pedra escura
  h: '#2e2648', // fenda
  e: '#ff3b3b', // olho aceso
  E: '#ffe0d0', // brilho do olho
  s: '#6fae8a', // musgo
};

type Grid = string[][];

const blank = (w: number, h: number): Grid => Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));

function set(g: Grid, x: number, y: number, c: string): void {
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c;
}

function rect(g: Grid, x: number, y: number, w: number, h: number, c: string): void {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(g, i, j, c);
}

function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, c: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(g, x, y, c);
    }
  }
}

/** Contorno de 1 px em volta de tudo o que foi pintado. */
function outline(g: Grid): Grid {
  const out = g.map((r) => [...r]);
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[0].length; x++) {
      if (g[y][x] !== '.') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (g[y + dy]?.[x + dx] ?? '.') !== '.');
      if (near) out[y][x] = 'k';
    }
  }
  return out;
}

/** Sombra embaixo e luz em cima, para a pedra ter volume. */
function shade(g: Grid, base: string, light: string, dark: string): void {
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[0].length; x++) {
      if (g[y][x] !== base) continue;
      if ((g[y - 1]?.[x] ?? '.') === '.') g[y][x] = light;
      else if ((g[y + 1]?.[x] ?? '.') === '.' || (g[y + 2]?.[x] ?? '.') === '.') g[y][x] = dark;
    }
  }
}

const toArt = (g: Grid): PixelArt => g.map((r) => r.join(''));

type HeadMood = 'calm' | 'glow' | 'hurt' | 'dazed';

/** Cabeça do Sentinela (34x28): máscara de pedra antiga com dois olhos. */
function sentinelHead(mood: HeadMood): PixelArt {
  const g = blank(34, 28);
  // Domo e queixo.
  ellipse(g, 16.5, 11, 15, 10.5, 'v');
  rect(g, 3, 11, 28, 11, 'v');
  ellipse(g, 16.5, 21, 12, 5.5, 'v');
  shade(g, 'v', 'm', 'V');
  // Sobrancelha de pedra e nariz.
  rect(g, 5, 9, 24, 2, 'V');
  rect(g, 6, 8, 22, 1, 'm');
  rect(g, 15, 12, 4, 6, 'V');
  rect(g, 15, 12, 1, 6, 'm');
  // Musgo no alto.
  for (const [x, y] of [[9, 2], [10, 2], [11, 1], [12, 1], [13, 2], [21, 1], [22, 1], [23, 2], [24, 3]]) set(g, x, y, 's');
  // Boca: fenda.
  rect(g, 11, 21, 12, 1, 'h');
  if (mood === 'glow') rect(g, 12, 22, 10, 1, 'e');
  // Olhos.
  for (const ex of [8, 21]) {
    rect(g, ex, 12, 5, 4, 'h');
    if (mood === 'calm') rect(g, ex + 1, 13, 3, 2, 'r');
    if (mood === 'glow') {
      rect(g, ex + 1, 13, 3, 2, 'e');
      set(g, ex + 2, 13, 'E');
    }
    if (mood === 'hurt') rect(g, ex, 14, 5, 1, 'w');
    if (mood === 'dazed') {
      rect(g, ex, 13, 5, 3, 'V');
      rect(g, ex + 1, 14, 3, 1, 'h');
    }
  }
  // Rachaduras (aparecem quando apanha ou fica tonto).
  if (mood === 'hurt' || mood === 'dazed') {
    for (const [x, y] of [[6, 4], [7, 5], [7, 6], [8, 7], [26, 17], [27, 18], [26, 19], [27, 20], [12, 18], [13, 19]]) set(g, x, y, 'h');
  }
  return toArt(outline(g));
}

type HandMood = 'open' | 'fist' | 'cracked' | 'broken';

/** Mão de pedra (18x14), virada para baixo para esmagar. */
function sentinelHand(mood: HandMood): PixelArt {
  const g = blank(18, 14);
  const base = mood === 'broken' ? 'V' : 'v';
  rect(g, 2, 1, 14, 7, base);
  if (mood === 'open') {
    for (let f = 0; f < 4; f++) rect(g, 3 + f * 3, 8, 2, 5, base);
  } else {
    rect(g, 2, 8, 14, 4, base);
    for (let f = 1; f < 4; f++) rect(g, 2 + f * 3.5, 9, 1, 3, 'V');
  }
  rect(g, 0, 3, 2, 4, base);
  if (mood !== 'broken') shade(g, 'v', 'm', 'V');
  // Runa no dorso: acende quando a mão está inteira.
  if (mood === 'open' || mood === 'fist') {
    set(g, 8, 3, 'e');
    set(g, 9, 3, 'e');
    set(g, 8, 4, 'e');
    set(g, 9, 5, 'e');
  }
  if (mood === 'cracked' || mood === 'broken') {
    for (const [x, y] of [[5, 2], [6, 3], [6, 4], [7, 5], [12, 6], [13, 7], [12, 8], [11, 9]]) set(g, x, y, 'h');
  }
  if (mood === 'broken') for (const [x, y] of [[3, 6], [4, 7], [14, 2], [15, 3], [9, 10], [9, 11]]) set(g, x, y, 'h');
  return toArt(outline(g));
}

/** Rosto do Sentinela para o mapa, o bestiário e a estante (12x12). */
const SENTINEL_ICON: PixelArt = [
  '...kkkkkk...',
  '..kmmmmmmk..',
  '.kvvvvvvvvk.',
  '.kVVVVVVVVk.',
  'kvhhvVVvhhvk',
  'kvhevVVvhevk',
  'kvvvvVVvvvvk',
  'kVvvvVVvvvVk',
  '.kvvvvvvvvk.',
  '.kvhhhhhhvk.',
  '..kVvvvvVk..',
  '...kkkkkk...',
];

const MIST_BLOCK: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kmmmmmmmmmmmmmvk',
  'kmvvvvvvvvvvvvVk',
  'kmvvvvmvvvvvvvVk',
  'kmvvvmvvvvvvmvVk',
  'kmvvvvvvvvvvvvVk',
  'kmvvvvvvVvvvvvVk',
  'kmvvvvvVvvvvvvVk',
  'kmvvvvvvvvvvvvVk',
  'kmvvmvvvvvvvvvVk',
  'kmvvvvvvvvvVvvVk',
  'kmvvvvvvvvVvvvVk',
  'kmvvvvvvvvvvvvVk',
  'kmvvvvvvvvvvvvVk',
  'kvVVVVVVVVVVVVVk',
  'kkkkkkkkkkkkkkkk',
];

/** Névoa (antes do pisão): só um contorno pontilhado com fiapos. */
const MIST_BLOCK_OFF: PixelArt = [
  'm.m.m.m.m.m.m.m.',
  '...............m',
  'm...............',
  '.......mm......m',
  'm....mm..m......',
  '...............m',
  'm...........mm..',
  '..mm..........m.',
  'm...m...........',
  '...............m',
  'm......mm.......',
  '.........m.....m',
  'm...............',
  '...............m',
  'm...............',
  '.m.m.m.m.m.m.m.m',
];

/** Caco de espelho do Reflexo (terceiro chefe secreto). */
const MIRROR_SHARD: PixelArt = ['..kk....', '.kwck...', 'kwcBkk..', '.kcBBck.', '..kkBcwk', '....kkk.'];

const MIST_ORB: PixelArt = ['..kk..', '.keek.', 'keEeek', 'keeeek', '.keek.', '..kk..'];

function sheet(scene: Phaser.Scene, key: string, frames: readonly PixelArt[], scale = 1): void {
  if (scene.textures.exists(key)) return;
  const fw = Math.max(...frames.map((f) => Math.max(...f.map((r) => r.length)))) * scale;
  const fh = Math.max(...frames.map((f) => f.length)) * scale;
  const tex = scene.textures.createCanvas(key, fw * frames.length, fh);
  if (!tex) return;
  const ctx = tex.getContext();
  frames.forEach((art, i) => {
    drawArt(ctx, art, i * fw, 0, scale, MIST_PALETTE);
    tex.add(i, 0, i * fw, 0, fw, fh);
  });
  tex.refresh();
}

/** Texturas do Mundo 11 (chamada uma vez, junto com as outras). */
export function createMistTextures(scene: Phaser.Scene): void {
  sheet(scene, 'mist-block', [MIST_BLOCK]);
  sheet(scene, 'mist-block-off', [MIST_BLOCK_OFF]);
  sheet(scene, 'mist-orb', [MIST_ORB]);
  sheet(scene, 'mirror-shard', [MIRROR_SHARD]);
  sheet(scene, 'sentinel', (['calm', 'glow', 'hurt', 'dazed'] as HeadMood[]).map(sentinelHead), 2);
  sheet(scene, 'sentinel-hand', (['open', 'fist', 'cracked', 'broken'] as HandMood[]).map(sentinelHand), 2);
  sheet(scene, 'boss-icon-sentinel', [SENTINEL_ICON]);
}
