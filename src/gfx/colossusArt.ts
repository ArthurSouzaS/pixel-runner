import type Phaser from 'phaser';

/**
 * Colosso de Cristal desenhado em pixels de verdade (60x46 por quadro, na mesma
 * densidade do Pix e dos blocos), em vez de pixel art 30x23 ampliada 2x.
 * Cada parte é uma máscara de pixels pintada com luz em cima/esquerda e sombra
 * embaixo/direita; o contorno escuro é tirado da silhueta no fim.
 *
 * Quadros: 0 parado, 1 andando, 2 dano (branco), 3 golpe (braços erguidos, brilho
 * quente), 4 bola de cristal.
 */
export const COLOSSUS_W = 60;
export const COLOSSUS_H = 46;

type Mask = boolean[][];
interface Tone {
  base: string;
  light: string;
  dark: string;
  rim?: string;
}

const INK = '#1a1c2c';
const STONE: Tone = { base: '#566c86', light: '#94b0c2', dark: '#333c57', rim: '#b8cad6' };
const STONE_DARK: Tone = { base: '#3d4a64', light: '#566c86', dark: '#262b3f' };
const CRYSTAL: Tone = { base: '#41a6f6', light: '#73eff7', dark: '#3b5dc9', rim: '#f4f4f4' };
const HOT: Tone = { base: '#ffcd75', light: '#fff3c4', dark: '#ef7d57', rim: '#ffffff' };

function mask(): Mask {
  return Array.from({ length: COLOSSUS_H }, () => new Array<boolean>(COLOSSUS_W).fill(false));
}

function inside(m: Mask, x: number, y: number): boolean {
  return y >= 0 && y < COLOSSUS_H && x >= 0 && x < COLOSSUS_W && m[y][x];
}

function ellipse(cx: number, cy: number, rx: number, ry: number): Mask {
  const m = mask();
  for (let y = 0; y < COLOSSUS_H; y++)
    for (let x = 0; x < COLOSSUS_W; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) m[y][x] = true;
    }
  return m;
}

/** Polígono convexo ou não (teste do centro do pixel). */
function poly(pts: [number, number][]): Mask {
  const m = mask();
  for (let y = 0; y < COLOSSUS_H; y++)
    for (let x = 0; x < COLOSSUS_W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let hit = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
      }
      if (hit) m[y][x] = true;
    }
  return m;
}

function rect(x: number, y: number, w: number, h: number): Mask {
  const m = mask();
  for (let yy = Math.max(0, y); yy < Math.min(COLOSSUS_H, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(COLOSSUS_W, x + w); xx++) m[yy][xx] = true;
  return m;
}

function union(...ms: Mask[]): Mask {
  const m = mask();
  for (const s of ms) for (let y = 0; y < COLOSSUS_H; y++) for (let x = 0; x < COLOSSUS_W; x++) if (s[y][x]) m[y][x] = true;
  return m;
}

class Painter {
  /** Cor de cada pixel ('' = vazio). */
  readonly px: string[][] = Array.from({ length: COLOSSUS_H }, () => new Array<string>(COLOSSUS_W).fill(''));

  set(x: number, y: number, c: string): void {
    if (y >= 0 && y < COLOSSUS_H && x >= 0 && x < COLOSSUS_W) this.px[y][x] = c;
  }

  /**
   * Pinta uma parte: face na cor base, 1 px de luz nas bordas de cima/esquerda (e um
   * brilho mais forte no canto), 1-2 px de sombra nas bordas de baixo/direita.
   * `sep` desenha uma linha escura onde a parte encosta no que já estava pintado embaixo.
   */
  part(m: Mask, tone: Tone, sep = true): void {
    for (let y = 0; y < COLOSSUS_H; y++)
      for (let x = 0; x < COLOSSUS_W; x++) {
        if (!m[y][x]) continue;
        const up = inside(m, x, y - 1);
        const left = inside(m, x - 1, y);
        const down = inside(m, x, y + 1);
        const right = inside(m, x + 1, y);
        let c = tone.base;
        if (!down || !right || !inside(m, x + 1, y + 1)) c = tone.dark;
        else if (!inside(m, x, y + 2) || !inside(m, x + 2, y)) c = tone.dark;
        if (!up || !left) c = tone.light;
        if (!up && !left && tone.rim) c = tone.rim;
        if (sep && (!up || !left || !down || !right)) {
          // Borda que encosta em outra parte já pintada: linha de separação.
          const n = [
            [x, y - 1, up],
            [x - 1, y, left],
            [x, y + 1, down],
            [x + 1, y, right],
          ] as const;
          if (n.some(([nx, ny, inn]) => !inn && ny >= 0 && ny < COLOSSUS_H && nx >= 0 && nx < COLOSSUS_W && this.px[ny][nx] !== '' && this.px[ny][nx] !== INK)) c = INK;
        }
        this.px[y][x] = c;
      }
  }

  /** Contorno escuro em volta da silhueta inteira. */
  outline(): void {
    const add: [number, number][] = [];
    for (let y = 0; y < COLOSSUS_H; y++)
      for (let x = 0; x < COLOSSUS_W; x++) {
        if (this.px[y][x] !== '') continue;
        const near = [
          [x, y - 1],
          [x - 1, y],
          [x + 1, y],
          [x, y + 1],
        ].some(([nx, ny]) => ny >= 0 && ny < COLOSSUS_H && nx >= 0 && nx < COLOSSUS_W && this.px[ny][nx] !== '' && this.px[ny][nx] !== INK);
        if (near) add.push([x, y]);
      }
    for (const [x, y] of add) this.px[y][x] = INK;
  }

  draw(ctx: CanvasRenderingContext2D, ox: number, flash = false): void {
    for (let y = 0; y < COLOSSUS_H; y++)
      for (let x = 0; x < COLOSSUS_W; x++) {
        const c = this.px[y][x];
        if (!c) continue;
        ctx.fillStyle = flash && c !== INK ? (c === STONE.dark || c === STONE_DARK.dark ? '#c8d6e0' : '#f4f4f4') : c;
        ctx.fillRect(ox + x, y, 1, 1);
      }
  }
}

/** Cristal pontudo da base (bx,by) até a ponta (tx,ty), com meia-largura w: face clara
 * (a que olha para cima/esquerda) e face escura, mais um filete de brilho no meio. */
function shard(p: Painter, bx: number, by: number, tx: number, ty: number, w: number, tone: Tone): void {
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const a: [number, number] = [bx + nx * w, by + ny * w];
  const c: [number, number] = [bx - nx * w, by - ny * w];
  const base: [number, number] = [bx - (dx / len) * 1.5, by - (dy / len) * 1.5];
  // Qual lado olha para cima/esquerda (luz).
  const aLit = nx + ny < 0;
  const faceA = poly([a, [tx, ty], base]);
  const faceC = poly([base, [tx, ty], c]);
  const lit: Tone = { base: tone.light, light: tone.rim ?? tone.light, dark: tone.base };
  const shade: Tone = { base: tone.base, light: tone.light, dark: tone.dark };
  p.part(aLit ? faceA : faceC, lit, false);
  p.part(aLit ? faceC : faceA, shade, false);
  // Brilho perto da ponta.
  p.set(Math.round(bx + dx * 0.7 + (aLit ? nx : -nx) * 0.6), Math.round(by + dy * 0.7 + (aLit ? ny : -ny) * 0.6), tone.rim ?? tone.light);
}

/** Linha de pixels (veios de cristal). */
function line(p: Painter, x0: number, y0: number, x1: number, y1: number, c: string): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) p.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
}

interface Pose {
  /** Deslocamento vertical de cada pé (andar). */
  legL: number;
  legR: number;
  /** Punhos: centro (x,y). */
  fistL: [number, number];
  fistR: [number, number];
  /** Golpe: olhos/núcleo quentes. */
  hot: boolean;
  /** Corpo abaixado (respirando / ajoelhando). */
  bob: number;
}

function drawGolem(pose: Pose): Painter {
  const p = new Painter();
  const glow = pose.hot ? HOT : CRYSTAL;
  const b = pose.bob;

  // Pernas grossas e pés largos.
  for (const [lx, dy] of [
    [18, pose.legL],
    [35, pose.legR],
  ] as const) {
    p.part(union(rect(lx, 34 + b - dy, 8, 9 - b), rect(lx - 1, 41 - dy, 10, 5)), STONE_DARK);
    p.part(rect(lx - 1, 43 - dy, 10, 3), STONE);
  }

  // Tronco: barril de pedra, mais largo em cima.
  const torso = poly([
    [14, 15 + b],
    [46, 15 + b],
    [49, 22 + b],
    [45, 37 + b],
    [15, 37 + b],
    [11, 22 + b],
  ]);
  p.part(torso, STONE);
  // Cinturão de rocha mais escura.
  p.part(poly([[15, 33 + b], [45, 33 + b], [44, 38 + b], [16, 38 + b]]), STONE_DARK);
  // Placas do peito.
  p.part(poly([[17, 18 + b], [26, 18 + b], [25, 25 + b], [16, 23 + b]]), STONE);
  p.part(poly([[34, 18 + b], [43, 18 + b], [44, 23 + b], [35, 25 + b]]), STONE);

  // Núcleo de cristal no peito (losango) com veias saindo dele.
  const cy = 27 + b;
  // Rachaduras que brilham saindo do núcleo.
  line(p, 26, cy - 3, 20, cy - 7, glow.base);
  line(p, 20, cy - 7, 18, cy - 6, glow.base);
  line(p, 34, cy - 3, 41, cy - 6, glow.base);
  line(p, 41, cy - 6, 43, cy - 8, glow.base);
  line(p, 27, cy + 4, 22, cy + 8, glow.base);
  line(p, 33, cy + 4, 38, cy + 9, glow.base);
  line(p, 38, cy + 9, 40, cy + 9, glow.base);
  p.part(poly([[30, cy - 8], [36, cy], [30, cy + 7], [24, cy]]), glow, false);
  p.set(29, cy - 3, glow.rim ?? '#fff');
  p.set(28, cy - 1, glow.rim ?? '#fff');

  // Cabeça afundada entre os ombros, testa pesada.
  p.part(poly([[23, 7 + b], [37, 7 + b], [39, 12 + b], [37, 18 + b], [23, 18 + b], [21, 12 + b]]), STONE);
  p.part(poly([[21, 10 + b], [39, 10 + b], [38, 13 + b], [22, 13 + b]]), STONE_DARK);
  // Olhos (fendas brilhantes) e boca.
  for (const ex of [24, 33]) {
    // Órbita escura em volta do olho, para ele saltar da pedra.
    for (let yy = 13; yy <= 16; yy++) for (let xx = ex - 1; xx <= ex + 3; xx++) p.set(xx, yy + b, INK);
    for (let k = 0; k < 3; k++) p.set(ex + k, 14 + b, k === 2 ? glow.base : glow.light);
    p.set(ex, 15 + b, glow.dark);
    p.set(ex + 1, 15 + b, glow.base);
    p.set(ex + 2, 15 + b, glow.dark);
  }
  for (let x = 27; x <= 33; x++) p.set(x, 17 + b, INK);

  // Coroa e ombros de cristal.
  shard(p, 30, 9 + b, 30, 0 + b, 2.6, CRYSTAL);
  shard(p, 26, 9 + b, 24, 3 + b, 1.8, CRYSTAL);
  shard(p, 34, 9 + b, 36, 3 + b, 1.8, CRYSTAL);
  // Aglomerados nos ombros (o maior atrás, os menores na frente).
  shard(p, 15, 17 + b, 10, 2 + b, 3.6, CRYSTAL);
  shard(p, 11, 19 + b, 4, 10 + b, 2.6, CRYSTAL);
  shard(p, 19, 16 + b, 18, 7 + b, 2.2, CRYSTAL);
  shard(p, 45, 17 + b, 50, 2 + b, 3.6, CRYSTAL);
  shard(p, 49, 19 + b, 56, 10 + b, 2.6, CRYSTAL);
  shard(p, 41, 16 + b, 42, 7 + b, 2.2, CRYSTAL);

  // Braços: ombro, antebraço e punho com nós de cristal.
  for (const side of [-1, 1] as const) {
    const [fx, fy] = side < 0 ? pose.fistL : pose.fistR;
    const sx = side < 0 ? 12 : 48;
    const sy = 19 + b;
    // Braço: polígono do ombro até o punho.
    const ax = (sx + fx) / 2;
    const ay = (sy + fy) / 2;
    p.part(ellipse(sx, sy, 5, 5), STONE);
    p.part(
      poly([
        [sx - 4, sy],
        [sx + 4, sy],
        [fx + 4, fy],
        [fx - 4, fy],
      ]),
      STONE_DARK,
    );
    p.part(ellipse(ax, ay, 4, 4), STONE);
    // Cristal crescendo no cotovelo, para fora.
    shard(p, ax + side * 3, ay - 1, ax + side * 7, ay - 6, 1.6, CRYSTAL);
    // Punho grande.
    p.part(ellipse(fx, fy, 6.5, 5.5), STONE);
    for (const k of [-3, 0, 3]) {
      p.set(Math.round(fx + k), Math.round(fy + 3), glow.base);
      p.set(Math.round(fx + k), Math.round(fy + 2), glow.light);
    }
  }

  p.outline();
  return p;
}

function drawBall(): Painter {
  const p = new Painter();
  p.part(ellipse(30, 25, 18, 18.5), STONE);
  // Placas de rocha e o núcleo aparecendo entre elas.
  p.part(poly([[15, 19], [26, 12], [29, 21], [19, 28]]), STONE_DARK);
  p.part(poly([[33, 31], [44, 26], [43, 37], [34, 39]]), STONE_DARK);
  p.part(poly([[17, 33], [25, 31], [27, 39], [20, 40]]), STONE_DARK);
  line(p, 30, 25, 22, 31, CRYSTAL.base);
  line(p, 30, 25, 40, 18, CRYSTAL.base);
  line(p, 30, 25, 31, 41, CRYSTAL.base);
  line(p, 30, 25, 18, 16, CRYSTAL.base);
  p.part(poly([[30, 19], [35, 25], [30, 31], [25, 25]]), CRYSTAL, false);
  // Cristais saindo da bola em volta toda.
  shard(p, 30, 9, 30, 0, 3.2, CRYSTAL);
  shard(p, 42, 13, 50, 5, 3.2, CRYSTAL);
  shard(p, 46, 27, 56, 29, 3, CRYSTAL);
  shard(p, 18, 13, 10, 5, 3.2, CRYSTAL);
  shard(p, 14, 28, 4, 30, 3, CRYSTAL);
  shard(p, 40, 39, 46, 45, 2.4, CRYSTAL);
  shard(p, 20, 39, 14, 45, 2.4, CRYSTAL);
  p.outline();
  return p;
}

/** Cria a folha 'colossus' (5 quadros de 60x46). */
export function createColossusSheet(scene: Phaser.Scene): void {
  if (scene.textures.exists('colossus')) return;
  const tex = scene.textures.createCanvas('colossus', COLOSSUS_W * 5, COLOSSUS_H);
  if (!tex) return;
  const ctx = tex.getContext();
  const idle: Pose = { legL: 0, legR: 0, fistL: [8, 36], fistR: [52, 36], hot: false, bob: 0 };
  const frames: [Painter, boolean][] = [
    [drawGolem(idle), false],
    [drawGolem({ ...idle, legL: 2, fistL: [7, 34], fistR: [53, 37], bob: 1 }), false],
    [drawGolem(idle), true],
    [drawGolem({ ...idle, fistL: [9, 7], fistR: [51, 7], hot: true, bob: 1 }), false],
    [drawBall(), false],
  ];
  frames.forEach(([painter, flash], i) => {
    painter.draw(ctx, i * COLOSSUS_W, flash);
    tex.add(i, 0, i * COLOSSUS_W, 0, COLOSSUS_W, COLOSSUS_H);
  });
  tex.refresh();
  // Brilho do núcleo (somado à cena, com a cor do quadro).
  const glow = scene.textures.createCanvas('colossus-glow', 32, 32);
  if (glow) {
    const g = glow.getContext();
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    glow.refresh();
  }
}
