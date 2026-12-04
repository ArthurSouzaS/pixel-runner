import Phaser from 'phaser';

/**
 * Pinta as ilhas do mapa pixel a pixel: um relevo (altura) feito de ruído suave, com montanhas
 * em cone e cumes, lagos, luz vindo de cima à esquerda (encostas claras e escuras), praia,
 * borda iluminada e um penhasco em camadas embaixo da ilha. O resultado é uma textura que o
 * mapa só posiciona. Tudo determinístico (mesma semente = mesma ilha).
 */

/** Claro, base e escuro de uma faixa de terreno. */
export type Shade = readonly [number, number, number];

export interface Biome {
  /** Faixas de altura (da mais baixa para a mais alta). */
  bands: readonly { to: number; c: Shade }[];
  /** Praia na beira (opcional) e sua largura (em "altura da borda", 0..1). */
  beach?: Shade;
  beachWidth?: number;
  /** Camadas do penhasco, de cima para baixo. */
  cliff: readonly number[];
  cliffH?: number;
  /** Água rasa e espuma em volta (padrão: sim). */
  halo?: boolean;
  /** Textura extra do chão. */
  pattern?: 'metal' | 'dunes' | 'sprinkles' | 'grass' | 'nebula' | 'ash';
  /** Cor que escorre do alto do penhasco (cobertura de bolo, neve). */
  drips?: number;
  /** Cor da borda de cima (luz batendo na beira). */
  rim?: number;
  /** Transparência da ilha inteira (a ilha misteriosa fica apagada). */
  alpha?: number;
}

/** Montanha em cone (com cumes) ou vulcão (com cratera). Coordenadas do mapa. */
export interface Bump {
  x: number;
  y: number;
  r: number;
  h: number;
  ridges?: number;
  crater?: number;
}

export interface Lake {
  x: number;
  y: number;
  rx: number;
  ry: number;
  kind: 'water' | 'lava' | 'ice';
}

export interface IslandSpec {
  key: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  seed: number;
  biome: Biome;
  bumps?: readonly Bump[];
  lakes?: readonly Lake[];
}

// ---------------------------------------------------------------------------
// Ruído
// ---------------------------------------------------------------------------

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, s: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy, s);
  const b = hash(ix + 1, iy, s);
  const c = hash(ix, iy + 1, s);
  const d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(x: number, y: number, s: number): number {
  return valueNoise(x, y, s) * 0.55 + valueNoise(x * 2.1, y * 2.1, s + 7) * 0.3 + valueNoise(x * 4.3, y * 4.3, s + 13) * 0.15;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SPRINKLES = [0x73eff7, 0xa7f070, 0xffcd75, 0xf4f4f4, 0x41a6f6, 0xb13e53];

// ---------------------------------------------------------------------------
// Ilha
// ---------------------------------------------------------------------------

/** "Altura da borda": >0 dentro da ilha (1 no centro), <0 no mar. */
function baseAt(spec: IslandSpec, x: number, y: number): number {
  const { cx, cy, rx, ry, seed: s } = spec;
  const nx = (x - cx) / rx;
  const ny = (y - cy) / ry;
  const d = Math.hypot(nx, ny);
  const a = Math.atan2(ny, nx);
  const r = 1 + 0.08 * Math.sin(3 * a + s) + 0.05 * Math.sin(5 * a + 2.1 * s) + 0.035 * Math.sin(8 * a + 0.7 * s) + 0.18 * (fbm(x * 0.045, y * 0.045, s) - 0.5);
  return 1 - d / r;
}

function bumpAt(spec: IslandSpec, x: number, y: number): { h: number; crater: number } {
  let h = 0;
  let crater = 0;
  for (const b of spec.bumps ?? []) {
    const dx = x - b.x;
    const dy = (y - b.y) * 1.1;
    const dist = Math.hypot(dx, dy) / b.r;
    if (dist >= 1) continue;
    const a = Math.atan2(dy, dx);
    const ridge = b.ridges ? 0.72 + 0.28 * Math.abs(Math.sin(a * b.ridges + spec.seed)) + 0.08 * (fbm(x * 0.2, y * 0.2, spec.seed + 3) - 0.5) : 1;
    let v = b.h * Math.pow(1 - dist, 1.1) * ridge;
    if (b.crater && dist < b.crater) {
      const k = (b.crater - dist) / b.crater;
      v -= b.h * 0.5 * k;
      crater = Math.max(crater, k);
    }
    h += v;
  }
  return { h, crater };
}

function heightAt(spec: IslandSpec, base: number, x: number, y: number): number {
  const plain = Math.min(1, Math.max(0, base) * 1.6) * 0.42 + (fbm(x * 0.07, y * 0.07, spec.seed + 9) - 0.5) * 0.22 + 0.16;
  return plain + bumpAt(spec, x, y).h;
}

/** Distância normalizada ao centro do lago (com borda irregular): <1 dentro. */
function lakeAt(spec: IslandSpec, x: number, y: number): { lake: Lake; e: number } | null {
  for (const l of spec.lakes ?? []) {
    const nx = (x - l.x) / l.rx;
    const ny = (y - l.y) / l.ry;
    const a = Math.atan2(ny, nx);
    const e = Math.hypot(nx, ny) / (1 + 0.12 * Math.sin(3 * a + spec.seed) + 0.18 * (fbm(x * 0.12, y * 0.12, spec.seed + 21) - 0.5));
    if (e < 1) return { lake: l, e };
  }
  return null;
}

function lakeColor(l: Lake, e: number, x: number, y: number, s: number): number {
  const n = hash(x, y, s + 5);
  if (l.kind === 'lava') {
    if (e > 0.82) return 0x1a1c2c;
    if (e > 0.62) return 0xb13e53;
    const f = fbm(x * 0.25, y * 0.25, s + 31);
    return f > 0.62 ? 0xffcd75 : f > 0.42 ? 0xef7d57 : 0xb13e53;
  }
  if (l.kind === 'ice') {
    if (e > 0.86) return 0x94b0c2;
    if (n < 0.05) return 0xf4f4f4;
    return e < 0.5 ? 0x73eff7 : 0xa8f0f7;
  }
  if (e > 0.86) return 0x1a1c2c;
  if (e > 0.72) return 0x41a6f6;
  if (y % 3 === 0 && n < 0.18) return 0x73eff7;
  return e < 0.45 ? 0x3b5dc9 : 0x41a6f6;
}

/** Quantos pixels o relevo sobe na tela para cada 1 de altura das montanhas. */
const ELEV = 26;

/** Quanto um ponto do mapa sobe na tela por causa das montanhas (0 fora delas). */
export function elevationAt(spec: IslandSpec, x: number, y: number): number {
  if (baseAt(spec, x, y) <= 0) return 0;
  return Math.max(0, Math.round(bumpAt(spec, x, y).h * ELEV));
}

/** Desenha a ilha numa textura e devolve onde colocá-la no mapa. */
export function paintIsland(scene: Phaser.Scene, spec: IslandSpec): { key: string; x: number; y: number } {
  const { biome, cx, cy, rx, ry, seed: s } = spec;
  const C = biome.cliffH ?? 7;
  const pad = 14;
  const lift = Math.ceil(Math.max(0, ...(spec.bumps ?? []).map((b) => b.h)) * ELEV) + 2;
  const x0 = Math.floor(cx - rx * 1.3 - pad);
  const y0 = Math.floor(cy - ry * 1.3 - pad - lift);
  const w = Math.ceil(rx * 2.6 + pad * 2);
  const h = Math.ceil(ry * 2.6 + pad * 2 + C + lift);
  if (scene.textures.exists(spec.key)) return { key: spec.key, x: x0, y: y0 };

  // Grade de alturas com 1 pixel de folga para olhar os vizinhos.
  const W = w + 2;
  const H = h + 2;
  const base = new Float32Array(W * H);
  const height = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = x0 + i - 1;
      const y = y0 + j - 1;
      const b = baseAt(spec, x, y);
      base[j * W + i] = b;
      height[j * W + i] = b > 0 ? heightAt(spec, b, x, y) : 0;
    }
  }
  const B = (i: number, j: number): number => base[Math.max(0, Math.min(H - 1, j + 1)) * W + Math.max(0, Math.min(W - 1, i + 1))];
  const Ht = (i: number, j: number): number => height[Math.max(0, Math.min(H - 1, j + 1)) * W + Math.max(0, Math.min(W - 1, i + 1))];

  const tex = scene.textures.createCanvas(spec.key, w, h);
  if (!tex) return { key: spec.key, x: x0, y: y0 };
  const ctx = tex.getContext();
  const img = ctx.createImageData(w, h);
  const put = (i: number, j: number, color: number, alpha = 1): void => {
    const o = (j * w + i) * 4;
    img.data[o] = (color >> 16) & 255;
    img.data[o + 1] = (color >> 8) & 255;
    img.data[o + 2] = color & 255;
    img.data[o + 3] = Math.round(255 * alpha * (biome.alpha ?? 1));
  };

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = x0 + i;
      const y = y0 + j;
      const b = B(i, j);
      if (b > 0) continue;
      // Penhasco: pendurado embaixo da beira da ilha.
      let k = 0;
      for (let q = 1; q <= C; q++) {
        if (B(i, j - q) > 0) {
          k = q;
          break;
        }
      }
      if (k > 0) {
        const n = hash(x, 0, s + 41);
        let layer = Math.min(biome.cliff.length - 1, Math.floor(((k - 1 + (hash(x >> 1, y, s) < 0.25 ? 1 : 0)) / C) * biome.cliff.length));
        let color = biome.cliff[layer];
        if (biome.drips !== undefined) {
          const drip = 1 + Math.floor(hash(x >> 1, 7, s + 3) * 4);
          if (k <= drip) color = biome.drips;
        }
        // Rachaduras verticais e sombra do lado direito da ilha
        if (n < 0.1 && k > 1) color = biome.cliff[Math.min(biome.cliff.length - 1, layer + 1)];
        if (x > cx + rx * 0.45 && layer < biome.cliff.length - 1 && hash(x, y, s + 2) < 0.5) {
          layer++;
          color = biome.drips !== undefined && k <= 2 ? color : biome.cliff[layer];
        }
        put(i, j, color);
        continue;
      }
      // Mar: espuma colada no pé do penhasco e água rasa em volta.
      if (biome.halo === false) continue;
      const bs = Math.max(b, B(i, j - C));
      if (bs > -0.035) put(i, j, 0xf4f4f4, (BAYER[(j % 4) * 4 + (i % 4)] / 16) < 0.6 ? 0.85 : 0.4);
      else if (bs > -0.17) put(i, j, 0x73eff7, 0.32 * (1 + bs / 0.17) + 0.06);
      else if (bs > -0.26) put(i, j, 0x41a6f6, 0.22);
    }
  }
  // Terra por cima, de trás para a frente: o que é alto sobe na tela e mostra a face da
  // frente (mais escura), e as fileiras mais perto cobrem as de trás.
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = x0 + i;
      const y = y0 + j;
      const b = B(i, j);
      if (b <= 0) continue;
      const top = landColor(spec, i, j, x, y, b, B, Ht);
      const e = Math.max(0, Math.round(bumpAt(spec, x, y).h * ELEV));
      if (e === 0) {
        put(i, j, top);
        continue;
      }
      const band = biome.bands.find((bd) => Ht(i, j) < bd.to) ?? biome.bands[biome.bands.length - 1];
      for (let t = 1; t <= e; t++) {
        const sy = j - e + t;
        if (sy < 0 || sy >= h) continue;
        // Face da frente: escura, com veios; a parte de baixo ainda mais escura.
        // Encosta virada para a esquerda pega luz; para a direita fica na sombra.
        const eL = Math.round(bumpAt(spec, x - 1, y).h * ELEV);
        const eR = Math.round(bumpAt(spec, x + 1, y).h * ELEV);
        const face = eR > eL ? band.c[1] : band.c[2];
        put(i, sy, t === e && B(i, j + 1) <= 0 ? darker(face) : face);
      }
      // Encosta íngreme virada para a frente: o "topo" também é parede (sem listras).
      const eDown = Math.round(bumpAt(spec, x, y + 1).h * ELEV);
      const steep = eDown < e;
      if (j - e >= 0) {
        if (steep) {
          const eL = Math.round(bumpAt(spec, x - 1, y).h * ELEV);
          const eR = Math.round(bumpAt(spec, x + 1, y).h * ELEV);
          const band = biome.bands.find((bd) => Ht(i, j) < bd.to) ?? biome.bands[biome.bands.length - 1];
          put(i, j - e, eR > eL ? band.c[1] : band.c[2]);
        } else put(i, j - e, top);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
  return { key: spec.key, x: x0, y: y0 };
}

/** Mesma cor um pouco mais escura (sombra da face das montanhas). */
function darker(c: number): number {
  const r = Math.round(((c >> 16) & 255) * 0.72);
  const g = Math.round(((c >> 8) & 255) * 0.72);
  const b = Math.round((c & 255) * 0.78);
  return (r << 16) | (g << 8) | b;
}

function landColor(
  spec: IslandSpec,
  i: number,
  j: number,
  x: number,
  y: number,
  b: number,
  B: (i: number, j: number) => number,
  Ht: (i: number, j: number) => number,
): number {
  const { biome, seed: s } = spec;
  // Borda: luz em cima, sombra embaixo (vira a beira do penhasco).
  if (B(i, j - 1) <= 0) return biome.rim ?? biome.bands[0].c[0];
  if (B(i, j + 1) <= 0) return biome.bands[0].c[2];

  const lake = lakeAt(spec, x, y);
  if (lake) return lakeColor(lake.lake, lake.e, x, y, s);

  const hv = Ht(i, j);
  const bump = bumpAt(spec, x, y);
  if (bump.crater > 0.3) return bump.crater > 0.6 ? (fbm(x * 0.3, y * 0.3, s) > 0.5 ? 0xffcd75 : 0xef7d57) : 0xb13e53;
  const slope = Ht(i - 1, j - 1) - Ht(i + 1, j + 1);
  const dither = (BAYER[(j % 4) * 4 + (i % 4)] / 16 - 0.5) * 0.04;
  const shadeIdx = slope > 0.03 ? 0 : slope < -0.03 ? 2 : 1;
  const grain = hash(x, y, s + 17);

  // Praia
  if (biome.beach && bump.h < 0.05 && b < (biome.beachWidth ?? 0.08) + dither) {
    return grain < 0.06 ? biome.beach[2] : grain > 0.96 ? biome.beach[0] : biome.beach[1];
  }

  const band = biome.bands.find((bd) => hv + dither < bd.to) ?? biome.bands[biome.bands.length - 1];
  let c = band.c[shadeIdx];
  const flat = bump.h < 0.04;

  switch (biome.pattern) {
    case 'metal': {
      if (flat) {
        const px = ((x % 14) + 14) % 14;
        const py = ((y % 11) + 11) % 11;
        if (px === 0 || py === 0) c = band.c[2];
        else if ((px === 2 || px === 12) && (py === 2 || py === 9)) c = band.c[0];
        else if (hash(Math.floor(x / 14), Math.floor(y / 11), s) < 0.25) c = shadeIdx === 2 ? band.c[2] : band.c[0] === c ? c : band.c[1];
      }
      break;
    }
    case 'dunes': {
      const r = Math.sin(x * 0.22 + y * 0.75 + fbm(x * 0.05, y * 0.05, s + 4) * 9);
      if (r > 0.88) c = band.c[0];
      else if (r < -0.8) c = band.c[2];
      break;
    }
    case 'sprinkles':
      if (grain < 0.035) c = SPRINKLES[Math.floor(hash(x, y, s + 99) * SPRINKLES.length)];
      break;
    case 'grass':
      if (grain < 0.05) c = band.c[2];
      else if (grain > 0.965) c = band.c[0];
      break;
    case 'ash':
      if (fbm(x * 0.09, y * 0.09, s + 55) > 0.66 && flat) c = grain < 0.5 ? 0x566c86 : 0x333c57;
      else if (grain < 0.04) c = band.c[2];
      break;
    case 'nebula': {
      const n = fbm(x * 0.05, y * 0.05, s + 77);
      if (n > 0.64) c = grain < 0.5 ? 0x3b2a6b : 0x5d275d;
      else if (n < 0.3) c = 0x1f2550;
      if (grain < 0.012) c = 0xf4f4f4;
      else if (grain > 0.994) c = 0xffcd75;
      break;
    }
    default:
      if (grain < 0.035) c = band.c[2];
      else if (grain > 0.975) c = band.c[0];
  }
  return c;
}
