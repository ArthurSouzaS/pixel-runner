import Phaser from 'phaser';
import { PALETTE } from './palette';
import { type PixelArt, drawArt } from './pixelArt';

/**
 * Pixel art das decorações das ilhas do mapa (árvores, casas, mansão, castelo de doces,
 * pirâmide, cristais...). Peças pequenas são desenhadas à mão; copas de árvore, nuvens,
 * prédios e a pirâmide são montados por código, com luz vindo de cima à esquerda, para ficarem
 * com volume em vez de formas chapadas.
 */

/** Paleta do jogo + algumas cores só do mapa. */
export const MAP_PALETTE: Record<string, string> = {
  ...PALETTE,
  P: '#ff9ecb', // rosa
  Q: '#ffc4e1', // rosa claro
  R: '#e07bb0', // rosa escuro
  L: '#d9a0ff', // lilás
  m: '#7b3f7b', // roxo claro
  s: '#e8b07a', // areia
  S: '#ffe2a0', // areia clara
  e: '#c99a5a', // areia escura
  i: '#c4cfdb', // gelo
  v: '#3d2418', // terra muito escura
  h: '#1d5560', // verde-petróleo escuro
  j: '#163a40', // verde quase preto
  x: '#c9bde6', // pedra da névoa clara
  z: '#8f80b8', // pedra da névoa
  Z: '#5e5384', // pedra da névoa escura
  E: '#ff3b3b', // runa acesa
};

/** Lado direito (na sombra) de cada cor ao espelhar um desenho. */
const SHADOW: Record<string, string> = { x: 'z', z: 'Z', w: 'g', g: 'G', G: 'd', y: 'o', o: 'r', r: 'p', l: 't', t: 'T', T: 'h', B: 'b', c: 'B', u: 'U', U: 'v', P: 'R', Q: 'P', S: 's', s: 'e', L: 'm', m: 'p', i: 'g' };

/** Espelha meia figura (a última coluna é o meio) escurecendo o lado direito. */
function sym(half: readonly string[], center = true): string[] {
  return half.map((row) => {
    const left = center ? row.slice(0, -1) : row;
    const right = [...left].reverse().map((ch) => SHADOW[ch] ?? ch).join('');
    return row + right;
  });
}

function blank(w: number, h: number): string[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
}

function toArt(grid: string[][]): string[] {
  return grid.map((r) => r.join(''));
}

/** Põe um desenho em cima de outro (o '.' é transparente). */
function overlay(dst: string[][], src: readonly string[], ox: number, oy: number): void {
  src.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const ty = oy + y;
      const tx = ox + x;
      if (ch !== '.' && ty >= 0 && ty < dst.length && tx >= 0 && tx < dst[0].length) dst[ty][tx] = ch;
    }
  });
}

function rand(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/**
 * Copa redonda/fofa feita de vários círculos, com contorno, luz em cima à esquerda, sombra
 * embaixo à direita e algumas "folhas" soltas de textura.
 */
function puff(w: number, h: number, circles: readonly [number, number, number][], [light, base, dark]: readonly [string, string, string], outline = 'k', seed = 1): string[][] {
  const g = blank(w, h);
  const inside = (x: number, y: number): boolean => circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  const r = rand(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      // Luz: quanto mais perto do topo-esquerda de algum círculo, mais claro.
      let lit = -1;
      for (const [cx, cy, rad] of circles) {
        const d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
        if (d2 > rad * rad) continue;
        const v = (cx - (x + 0.5)) * 0.7 + (cy - (y + 0.5)) * 0.9;
        lit = Math.max(lit, v / rad);
      }
      let ch = lit > 0.35 ? light : lit < -0.25 ? dark : base;
      const n = r();
      if (n < 0.07) ch = ch === light ? base : dark;
      else if (n > 0.95 && ch !== dark) ch = light;
      g[y][x] = ch;
    }
  }
  // Contorno
  const out = g.map((row) => row.slice());
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (g[y][x] !== '.') continue;
      const n = [g[y - 1]?.[x], g[y + 1]?.[x], g[y]?.[x - 1], g[y]?.[x + 1]];
      if (n.some((c) => c && c !== '.')) out[y][x] = outline;
    }
  }
  return out;
}

/** Árvore de copa redonda com tronco. */
function roundTree(seed: number, colors: readonly [string, string, string] = ['l', 't', 'T']): string[] {
  const r = rand(seed);
  const circles: [number, number, number][] = [
    [6.5, 6, 4.6],
    [4, 7.5, 3.2 + r() * 0.6],
    [9, 7.5, 3.2 + r() * 0.6],
    [6.5, 3.8, 3 + r() * 0.5],
  ];
  const g = puff(14, 16, circles, colors, 'k', seed);
  overlay(g, ['kuUk', 'kuUk', 'kuUk', 'kuuUk'], 5, 11);
  return toArt(g);
}

/** Casinha: telhado de telhas em degraus (claro à esquerda, escuro à direita), parede de tábuas, janelas acesas. */
function gable(w: number, wallH: number, o: { roof: string; wall: string; windows: number[]; door?: boolean; win?: string }): string[] {
  const roofH = Math.ceil(w / 2);
  const g = blank(w, roofH + wallH);
  const mid = (w - 1) / 2;
  for (let y = 0; y < roofH; y++) {
    const half = Math.round(((y + 1) / roofH) * mid);
    for (let x = Math.ceil(mid - half); x <= Math.floor(mid + half); x++) {
      const edge = x === Math.ceil(mid - half) || x === Math.floor(mid + half);
      let ch = edge ? 'k' : x < mid ? o.roof : SHADOW[o.roof] ?? o.roof;
      if (!edge && y % 2 === 1 && (x + y) % 3 === 0) ch = SHADOW[ch] ?? ch;
      g[y][x] = ch;
    }
  }
  for (let x = 0; x < w; x++) g[roofH - 1][x] = 'k';
  for (let y = roofH; y < roofH + wallH; y++) {
    for (let x = 1; x < w - 1; x++) {
      const ch = x === 1 || x === w - 2 || y === roofH + wallH - 1 ? 'k' : x > mid ? SHADOW[o.wall] ?? o.wall : o.wall;
      g[y][x] = ch;
    }
    if (y === roofH) for (let x = 2; x < w - 2; x++) g[y][x] = SHADOW[o.wall] ?? o.wall;
  }
  const win = o.win ?? 'y';
  for (const wx of o.windows) overlay(g, ['kkkk', `k${win}${win}k`, `k${win}${SHADOW[win] ?? win}k`, 'kkkk'], wx, roofH + 2);
  if (o.door) {
    const dx = Math.round(mid) - 1;
    overlay(g, ['kkkk', 'kuUk', 'kuUk', 'kuyk', 'kuUk'].slice(0, Math.min(5, wallH - 1)), dx, roofH + wallH - Math.min(5, wallH - 1) - 1 + 1);
  }
  return toArt(g);
}

/** Torre redonda com telhado em cone (castelo, mansão). */
function coneTower(w: number, h: number, wall: string, roof: string, window = true): string[] {
  const roofH = Math.ceil(w * 0.9);
  const g = blank(w, roofH + h);
  const mid = (w - 1) / 2;
  for (let y = 0; y < roofH; y++) {
    const half = ((y + 1) / roofH) * (mid + 0.5);
    for (let x = 0; x < w; x++) {
      if (Math.abs(x - mid) > half) continue;
      const edge = Math.abs(x - mid) > half - 1;
      g[y][x] = edge ? 'k' : x <= mid ? roof : SHADOW[roof] ?? roof;
    }
  }
  for (let y = roofH; y < roofH + h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || x === w - 1 || y === roofH + h - 1;
      // Parede curva: clara à esquerda, escura na beira direita.
      g[y][x] = edge ? 'k' : x >= w - 3 ? SHADOW[wall] ?? wall : x === 1 ? wall : wall;
    }
  }
  for (let x = 0; x < w; x++) g[roofH][x] = 'k';
  if (window) overlay(g, ['kk', 'yk', 'ok'].map((r) => `k${r}`), Math.round(mid) - 1, roofH + 3);
  return toArt(g);
}

/** Pirâmide de blocos: lado da luz amarelo, lado da sombra laranja, fiadas e porta. */
function pyramid(rows: number): string[] {
  const w = rows * 2 - 1;
  const g = blank(w, rows);
  const mid = rows - 1;
  for (let y = 0; y < rows; y++) {
    for (let x = mid - y; x <= mid + y; x++) {
      const edge = x === mid - y || x === mid + y || y === rows - 1;
      let ch = x <= mid ? 'y' : 'o';
      if (y % 3 === 2) ch = x <= mid ? 'o' : 'r';
      else if ((x + (Math.floor(y / 3) % 2) * 2) % 4 === 0) ch = x <= mid ? 'o' : 'r';
      g[y][x] = edge ? 'k' : ch;
    }
  }
  overlay(g, ['kkk', 'kvk', 'kvk'], mid - 1, rows - 3);
  return toArt(g);
}

// ---------------------------------------------------------------------------
// Peças desenhadas à mão
// ---------------------------------------------------------------------------

const PINE = sym(['......k', '.....kw', '....kwt', '....kTt', '...kkkT', '....kwt', '...kwTt', '..kwTTt', '..kTTTt', '.kkkkTT', '...kwTt', '..kwTTt', '.kwTTTt', 'kwTTTTt', 'kkkkkkk', '.....ku', '.....ku']);

const PALM = ['...tt.ll.....', '.ttTtlllll...', 'tT.ttullTtt..', 'T..t.uk.T.tt.', '.....uk...T..', '.....uk......', '....uk.......', '....uk.......', '....uk.......', '...kuuk......'];

const HOUSE = gable(13, 7, { roof: 'o', wall: 'w', windows: [2], door: true });
const HOUSE_BLUE = HOUSE.map((r) => r.replace(/o/g, 'B').replace(/r/g, 'b'));

const ROCK = ['..kkkk...', '.kggwgk..', '.kgggGGk.', 'kgGgGGGdk', 'kGGGddddk', '.kkkkkkk.'];
const ROCK_DARK = ROCK.map((r) => r.replace(/d/g, 'k').replace(/G/g, 'd').replace(/g/g, 'G').replace(/w/g, 'g'));

const CRYSTAL = sym(['...k', '..kc', '..kc', '.kwc', '.kwc', '.kwc', 'kcwc', 'kcwc', 'kccc', 'kccc', '.kcc', '..kk']);
const recolor = (art: readonly string[], map: Record<string, string>): string[] => art.map((r) => [...r].map((c) => map[c] ?? c).join(''));
const CRYSTAL_LILAC = recolor(CRYSTAL, { c: 'L', B: 'm', g: 'w' });
const OBSIDIAN = recolor(CRYSTAL, { c: 'm', B: 'p', w: 'L', g: 'm' });
const ICE_SPIKE = recolor(CRYSTAL, { c: 'i', B: 'g', g: 'c' });

const DEAD_TREE = ['..U.....U..', '..U..U.U...', '...U.U.U..U', 'U..UUU.U.U.', '.U..UU.UU..', '..U.UUUU...', '...UUUU....', '....UU.....', '....Uu.....', '....Uu.....', '...UUuU....'];

const BASALT = ['.....kkk.......', '....kgGGk......', '....kdGdk.kkk..', '..kkkdddkkgGGk.', '.kgGGkddkkdGdk.', '.kdGdkddkkdddk.', '.kdddkddkkdddk.', '.kdddkddkkdddk.', '.kdddkddkkddkk.', 'kkdddkddkkddkkk', 'kgGdkdddkddkgGk', 'kdddkdddkddkddk', 'kdddkdddkddkddk', 'kkkkkkkkkkkkkkk'];

const MUSHROOM = ['.kkkkk.', 'kbBbwbk', 'kbbBbbk', '.kkkkk.', '..kwk..', '..kwk..', '..kkk..'];

const CHIMNEY = ['.kkkkkk.', 'kGgggGGk', 'kkkkkkkk', '.kroorpk', '.krrrrpk', '.kwwwwgk', '.kroorpk', '.krrrrpk', '.kroorpk', '.krrrrpk', '.kwwwwgk', '.kroorpk', '.krrrrpk', '.kkkkkkk'];

const CACTUS = ['...kkk...', '..kltTk..', 'kkkltTk..', 'kltltTkkk', 'kltltTkTk', 'kkkltTkTk', '..kltTkTk', '..kltTkkk', '..kltTk..', '..kltTk..', '.kkkkkkk.'];

const TOMB = ['..kkk..', '.kgggk.', 'kggwgGk', 'kgwwwGk', 'kggwgGk', 'kggwgGk', 'kgggGGk', 'kGGGGdk', 'kkkkkkk'];

const LOLLIPOP = ['..kkkkk..', '.kwyyywk.', 'kwyywyywk', 'kyywwwyyk', 'kywyyywyk', 'kyywwwyyk', 'kwyyyyywk', '.kwyyywk.', '..kkwkk..', '....w....', '....w....', '....w....', '....g....', '....g....'];

const SATELLITE = ['kkkk.kkk.kkkk', 'kbBk.kgk.kbBk', 'kbBkkgwgkkbBk', 'kbBk.kgk.kbBk', 'kkkk.kkk.kkkk'];

const CAVE = ['.....kkkkkk.....', '...kkGgggGGkk...', '..kGgkkkkkkGGk..', '.kGgkkkkkkkkGdk.', '.kgkkkkkkkkkkdk.', 'kGgkkkkkkkkkkGdk', 'kgkkkkkkkkkkkkdk', 'kGkkkkkkkkkkkkGk', 'kddddddddddddddk'];

const SPHINX = [
  '....kkkk..............',
  '...kyyyyk.............',
  '..kyykkyyk............',
  '..kykyykyk............',
  '..kyyyyyyk............',
  '..koyyyyok............',
  '.kyokkkkoyk...........',
  '.kyyyyyyyyykkkkkkkkk..',
  'kyyyyyyyyyyyyyyyyyyyk.',
  'kyoyyyyyyyyyyyyyyyyook',
  'kyyokkyyyyyyyyyyyyyook',
  'kyyyyyyyykkkyyyyyyyyok',
  'kooooooooooooooooooook',
  'kkkkkkkkkkkkkkkkkkkkkk',
];

/** Torre do Titã: ameias, faixa de olho vermelho, rebites e base larga. */
const TOWER = sym(
  [
    '..kk.kk',
    '..kgkkg',
    '..kgggg',
    '..kkkkk',
    '...kggg',
    '...kgkr',
    '...kgkr',
    '...kggg',
    '...kgGg',
    '...kwgg',
    '...kggg',
    '...kggg',
    '...kgkc',
    '...kgkc',
    '...kggg',
    '...kwgg',
    '...kggg',
    '...kggg',
    '...kgGg',
    '...kggg',
    '..kkkkk',
    '..kgggg',
    '.kggggg',
    'kkkkkkk',
  ],
  false,
);

/** Mansão do Vale Assombrado: casa de telhado roxo com janelas acesas e torre do relógio. */
function mansion(): string[] {
  const g = blank(36, 34);
  overlay(g, gable(25, 13, { roof: 'm', wall: 'd', windows: [4, 9, 17], door: true }), 0, 8);
  const tower = coneTower(9, 24, 'd', 'p', false);
  overlay(g, tower, 25, 0);
  // Relógio na torre
  overlay(g, ['.kkk.', 'kwwwk', 'kwkwk', 'kwwkk', '.kkk.'], 27, 11);
  overlay(g, ['kkk', 'kyk', 'kok', 'kkk'], 28, 21);
  return toArt(g);
}

/** Castelo de doces: muralha branca com cobertura rosa escorrendo e torres de casquinha. */
function candyCastle(): string[] {
  const g = blank(34, 30);
  const wall = gable(20, 11, { roof: 'P', wall: 'w', windows: [4, 12], door: true, win: 'c' });
  overlay(g, wall, 7, 8);
  // Cobertura escorrendo na beira do telhado
  for (const [x, len] of [[9, 2], [12, 3], [16, 2], [20, 3], [23, 2]] as const) for (let k = 0; k < len; k++) g[17 + k][x] = 'P';
  const t = coneTower(8, 20, 'c', 's', true);
  overlay(g, t, 0, 3);
  overlay(g, t, 26, 3);
  return toArt(g);
}

/** Árvore Anciã: copa enorme em camadas e tronco grosso com raízes. */
function elderTree(): string[] {
  const g = puff(
    30,
    32,
    [
      [15, 9, 8],
      [8, 13, 6],
      [22, 13, 6],
      [11, 7, 5],
      [19, 6, 5],
      [15, 15, 6],
    ],
    ['t', 'T', 'h'],
    'k',
    7,
  );
  const top = puff(30, 32, [[13, 7, 4], [17, 5, 3]], ['l', 't', 'T'], 'k', 9);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 30; x++) if (top[y][x] !== '.' && top[y][x] !== 'k' && g[y][x] !== '.') g[y][x] = top[y][x];
  overlay(g, ['.kuuuuUk.', '.kuuuuUk.', '.kuUuuUk.', '.kuuuuUk.', '.kuuUuUk.', '.kuuuuUk.', 'kuuuuuuUk', 'kuukuukUk', 'kkk.k.kkk'], 11, 21);
  return toArt(g);
}

/** Nuvem fofa (branca, sombra azulada embaixo). */
function cloud(seed: number): string[] {
  const r = rand(seed);
  return toArt(
    puff(
      22,
      12,
      [
        [6, 7, 3.6 + r()],
        [11, 5.5, 4.6 + r() * 0.6],
        [16, 7, 3.6 + r()],
      ],
      ['w', 'w', 'i'],
      'g',
      seed,
    ),
  );
}

function bush(seed: number, colors: readonly [string, string, string]): string[] {
  return toArt(puff(10, 7, [[3.5, 4, 2.8], [6.5, 3.8, 3]], colors, 'k', seed));
}

export const MAP_ART: Record<string, PixelArt> = {
  'map-tree': roundTree(3),
  'map-tree-2': roundTree(8),
  'map-tree-dark': roundTree(5, ['t', 'T', 'h']),
  'map-tree-burnt': recolor(roundTree(4), { l: 'G', t: 'd', T: 'k' }),
  'map-pine': PINE,
  'map-palm': PALM,
  'map-house': HOUSE,
  'map-house-blue': HOUSE_BLUE,
  'map-rock': ROCK,
  'map-rock-dark': ROCK_DARK,
  'map-crystal': CRYSTAL,
  'map-crystal-lilac': CRYSTAL_LILAC,
  'map-obsidian': OBSIDIAN,
  'map-ice': ICE_SPIKE,
  'map-dead-tree': DEAD_TREE,
  'map-basalt': BASALT,
  'map-mushroom': MUSHROOM,
  'map-chimney': CHIMNEY,
  'map-cactus': CACTUS,
  'map-tomb': TOMB,
  'map-lollipop': LOLLIPOP,
  'map-lollipop-green': recolor(LOLLIPOP, { y: 'l', w: 'w' }),
  'map-lollipop-blue': recolor(LOLLIPOP, { y: 'c', w: 'w' }),
  'map-satellite': SATELLITE,
  'map-cave': CAVE,
  'map-sphinx': SPHINX,
  'map-tower': TOWER,
  'map-pyramid': pyramid(18),
  'map-mansion': mansion(),
  'map-castle': candyCastle(),
  'map-elder': elderTree(),
  'map-cloud': cloud(2),
  'map-cloud-2': cloud(6),
  'map-bush': bush(2, ['l', 't', 'T']),
  'map-bush-dark': bush(4, ['t', 'T', 'h']),
  'map-bush-candy': bush(5, ['Q', 'P', 'R']),
};

/** Menir da Ilha da Névoa (pedra alta com runa acesa). */
const MENHIR = ['..kkkk..', '.kxxzzk.', '.kxzzZk.', 'kxzzzzZk', 'kxzEzzZk', 'kxzEEzZk', 'kxzzEzZk', 'kxzzzzZk', 'kxzzzzZk', 'kxzzzZZk', 'kzzzzZZk', 'kkkkkkkk'];
/** Pico do cume do Sentinela: rocha lilás com neve. */
function summit(): string[] {
  const half: string[] = [];
  const h = 22;
  for (let y = 0; y < h; y++) {
    const w = Math.floor(2 + (y / h) * 13);
    const row = '.'.repeat(15 - w) + 'k' + (y < 6 ? 'w' : y < 8 ? 'x' : 'z').repeat(Math.max(0, w - 1));
    half.push(row);
  }
  half.push('k'.repeat(15));
  return sym(half);
}
MAP_ART['map-menhir'] = MENHIR;
MAP_ART['map-summit'] = summit();
MAP_ART['map-bush-mist'] = bush(3, ['x', 'z', 'Z']);

/** Cria (uma vez) as texturas das decorações do mapa. */
export function createMapArt(scene: Phaser.Scene): void {
  for (const [key, art] of Object.entries(MAP_ART)) {
    if (scene.textures.exists(key)) continue;
    const w = art.reduce((m, r) => Math.max(m, r.length), 0);
    const tex = scene.textures.createCanvas(key, w, art.length);
    if (!tex) continue;
    drawArt(tex.getContext(), art, 0, 0, 1, MAP_PALETTE);
    tex.refresh();
  }
}
