/**
 * Sprites originais do Pixel Runner, desenhados como pixel art em texto.
 * Cada letra é uma cor de `PALETTE` e `.` é transparente.
 *
 * Protagonista: "Pix", um pequeno robô corredor de capacete verde e cachecol laranja.
 */
import type { PixelArt } from './pixelArt';

// ---------------------------------------------------------------------------
// Pix (16x16) — corpo (12 linhas) + pernas (4 linhas)
// ---------------------------------------------------------------------------

const PIX_HEAD = [
  '......kkkkk.....',
  '.....kttttlk....',
  '....ktttttttk...',
  '....ktkkkkkkk...',
  '....ktkBwBBwk...',
  '....ktkkkkkkk...',
  '...okttttttTk...',
  '.oookooooooook..',
  'oo..kttttttTk...',
  '....kTtttttTk...',
  '....kTTtttTTk...',
  '.....kkkkkkk....',
];

const PIX_HEAD_BLINK = PIX_HEAD.map((row, i) => (i === 4 ? '....ktkBkBBkk...' : row));
const PIX_HEAD_HURT = PIX_HEAD.map((row, i) => (i === 4 ? '....ktkrwrrwk...' : row));
const PIX_HEAD_DASH = PIX_HEAD.map((row, i) => {
  if (i === 6) return 'ooookttttttTk...';
  if (i === 7) return 'ooookooooooook..';
  if (i === 8) return '....kttttttTk...';
  return row;
});

const LEGS = {
  idle: ['......kGk.kGk...', '......kGk.kGk...', '.....kGGk.kGGk..', '.....kkkk.kkkk..'],
  runA: ['......kGk..kGk..', '.....kGk....kGk.', '....kGGk....kGGk', '....kkkk....kkkk'],
  runB: ['......kGkkGk....', '......kGGGk.....', '.....kGGGk......', '.....kkkkk......'],
  runC: ['......kGk.kGk...', '.....kGk...kGk..', '....kGGk...kGGk.', '....kkkk...kkkk.'],
  runD: ['.......kGkGk....', '.......kGGGk....', '......kGGGk.....', '......kkkkk.....'],
  jump: ['......kGkkGk....', '......kGGGGk....', '......kkkkkk....', '................'],
  fall: ['......kGk.kGk...', '......kGk.kGk...', '......kkk.kkk...', '................'],
};

const PIX_HEAD_GLIDE = PIX_HEAD.map((row, i) => {
  if (i === 5) return 'o...ktkkkkkkk..o';
  if (i === 6) return 'oo.okttttttTk.oo';
  if (i === 7) return 'oooookooooooooko';
  if (i === 8) return '....kttttttTk...';
  return row;
});

const frame = (head: string[], legs: string[]): PixelArt => [...head, ...legs];

/** Frames: 0-1 parado, 2-5 correndo, 6 pulo, 7 queda, 8 dash, 9 dano, 10 planando, 11 escalando. */
export const PIX_FRAMES: PixelArt[] = [
  frame(PIX_HEAD, LEGS.idle),
  frame(PIX_HEAD_BLINK, LEGS.idle),
  frame(PIX_HEAD, LEGS.runA),
  frame(PIX_HEAD, LEGS.runB),
  frame(PIX_HEAD, LEGS.runC),
  frame(PIX_HEAD, LEGS.runD),
  frame(PIX_HEAD, LEGS.jump),
  frame(PIX_HEAD, LEGS.fall),
  frame(PIX_HEAD_DASH, LEGS.jump),
  frame(PIX_HEAD_HURT, LEGS.fall),
  frame(PIX_HEAD_GLIDE, LEGS.fall),
  frame(PIX_HEAD, ['......kGkkGk....', '.......kGGk.....', '......kGk.......', '......kkk.......']),
];

// ---------------------------------------------------------------------------
// Inimigos (16x16)
// ---------------------------------------------------------------------------

/** Gosma: anda de um lado para o outro e vira nas beiradas. */
export const WALKER_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '....kkrrrrkk....',
    '...krrrrrrrork..',
    '..krrwkrrwkrrrk.',
    '..krrwkrrwkrrrk.',
    '..krrrrrrrrrrrk.',
    '.krrrrkkkkrrrrrk',
    '.krpprrrrrrrpprk',
    '.krrpppppppppprk',
    '..kkkkkkkkkkkkk.',
  ],
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkrrrrrrkk...',
    '..krrrrrrrrrork.',
    '.krrwkrrrwkrrrk.',
    '.krrwkrrrwkrrrrk',
    'krrrrrkkkkrrrrrk',
    'krpprrrrrrrrpprk',
    'krrppppppppppprk',
    '.kkkkkkkkkkkkkk.',
  ],
];

/** Saltador: robô-mola que pula na direção do jogador. */
export const HOPPER_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '....kbbbbbBk....',
    '...kbbbbbbbBk...',
    '...kbkwkbkwbk...',
    '...kbkwkbkwbk...',
    '...kbbbbbbbbk...',
    '....kkkkkkkk....',
    '.....kgkkgk.....',
    '....kgkggkgk....',
    '...kGGk..kGGk...',
    '...kkkk..kkkk...',
  ],
  [
    '................',
    '.....kkkkkk.....',
    '....kbbbbbBk....',
    '...kbbbbbbbBk...',
    '...kbkwkbkwbk...',
    '...kbkwkbkwbk...',
    '...kbbbbbbbbk...',
    '....kkkkkkkk....',
    '......kgk.......',
    '.....kgk........',
    '......kgk.......',
    '.....kgk........',
    '......kgk.......',
    '.....kGGk.......',
    '....kGGGGk......',
    '....kkkkkk......',
  ],
];

/** Morcego: voa em ondas. */
export const BAT_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    'kk............kk',
    'kpk..........kpk',
    'kppk..k..k..kppk',
    '.kppkkpkkpkkppk.',
    '.kpppppppppppk..',
    '..kppkwppwkppk..',
    '...kkpwppwpkk...',
    '.....kpppk......',
    '......kyyk......',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
  ],
  [
    '................',
    '................',
    '................',
    '................',
    '......k..k......',
    '.....kpkkpk.....',
    '....kpppppk.....',
    '..kkkpwppwpkkk..',
    '.kpppkwppwkpppk.',
    'kppkkpppppkkppk.',
    'kpk..kpyypk..kpk',
    'kk....kkkk....kk',
    '................',
    '................',
    '................',
    '................',
  ],
];

/** Torreta: atira projéteis quando o jogador está perto. */
export const TURRET_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '....kGggggGk....',
    '...kGgkkkkgGk...',
    '...kGkrrrrkGk...',
    'kkkkGkrwrrkGk...',
    'kddddkrrrrkGk...',
    'kkkkGgkkkkgGk...',
    '...kGGggggGGk...',
    '...kkkkkkkkkk...',
    '..kdGGGGGGGGdk..',
    '..kdddddddddk...',
    '.kGGGGGGGGGGGGk.',
    '.kkkkkkkkkkkkkk.',
  ],
  [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '....kGggggGk....',
    '...kGgkkkkgGk...',
    '...kGkyyyykGk...',
    'kkkkGkywyykGk...',
    'kyyykkyyyykGk...',
    'kkkkGgkkkkgGk...',
    '...kGGggggGGk...',
    '...kkkkkkkkkk...',
    '..kdGGGGGGGGdk..',
    '..kdddddddddk...',
    '.kGGGGGGGGGGGGk.',
    '.kkkkkkkkkkkkkk.',
  ],
];

/** Chefe "Núcleo Ancestral" (16x16, desenhado em escala 2x = 32x32). */
const BOSS_BASE = [
  '...kkkkkkkkkk...',
  '..kGggggggggGk..',
  '.kGgkkkkkkkkgGk.',
  'kGgkdddddddddgGk',
  'kGkdkkkkkkkkdkGk',
  'kGkdkrrrrrrkdkGk',
  'kGkdkrryyrrkdkGk',
  'kGkdkrywwyrkdkGk',
  'kGkdkrrwwrrkdkGk',
  'kGkdkrrrrrrkdkGk',
  'kGkdkkkkkkkkdkGk',
  'kGgkdddddddddgGk',
  '.kGgkkkkkkkkgGk.',
  'kkGGggggggggGGkk',
  'kGGkkGGkkGGkkGGk',
  'kkkk.kkkkkk.kkkk',
];

export const BOSS_FRAMES: PixelArt[] = [
  BOSS_BASE,
  BOSS_BASE.map((row) => row.replace(/r/g, 'o').replace(/y/g, 'w')),
  BOSS_BASE.map((row) => row.replace(/[rGgd]/g, 'w')),
];

// ---------------------------------------------------------------------------
// Itens e objetos
// ---------------------------------------------------------------------------

export const COIN_FRAMES: PixelArt[] = [
  ['..kkkk..', '.kyyyyk.', 'kyywyyyk', 'kywyyyok', 'kyyyyook', 'kyyyoook', '.kooook.', '..kkkk..'],
  ['...kk...', '..kyyk..', '.kywyyk.', '.kwyyok.', '.kyyook.', '.kyoook.', '..kook..', '...kk...'],
  ['...kk...', '...kyk..', '...kwk..', '...kyk..', '...kyk..', '...kok..', '...kok..', '...kk...'],
  ['...kk...', '..kyyk..', '.kyywyk.', '.kyyywk.', '.koyyyk.', '.kooyyk.', '..kook..', '...kk...'],
];

export const SPIKE_ART: PixelArt = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '...k.......k....',
  '..kwk.....kwk...',
  '..kgk..k..kgk..k',
  '.kwggk.kk.kwggkk',
  '.kggGkkwk.kggGkw',
  'kwgGGkkgGkwgGGkg',
  'kgGGGGkgGkgGGGGk',
  'kkkkkkkkkkkkkkkk',
];

/** Checkpoint: 0 inativo, 1 e 2 ativo (bandeira tremulando). */
export const CHECKPOINT_FRAMES: PixelArt[] = [
  [
    '..k.............',
    '.kgk............',
    '.kgkkkkk........',
    '.kgkGGGGkk......',
    '.kgkGGGGGGk.....',
    '.kgkGGGGkk......',
    '.kgkkkkk........',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    'kdddk...........',
    'kGGGk...........',
    'kkkkk...........',
  ],
  [
    '..k.............',
    '.kyk............',
    '.kgkkkkk........',
    '.kgkltttkk......',
    '.kgklttttTk.....',
    '.kgkltttkk......',
    '.kgkkkkk........',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    'kdddk...........',
    'kGGGk...........',
    'kkkkk...........',
  ],
  [
    '..k.............',
    '.kyk............',
    '.kgkkkk.........',
    '.kgklttkkk......',
    '.kgkltttTTk.....',
    '.kgklttkkk......',
    '.kgkkkk.........',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    '.kgk............',
    'kdddk...........',
    'kGGGk...........',
    'kkkkk...........',
  ],
];

/** Portal de chegada (16x32), 2 frames. */
const PORTAL_A = [
  '.....kkkkkk.....',
  '...kkyyyyyykk...',
  '..kyyokkkkoyyk..',
  '.kyokcccccckoyk.',
  '.kykccBBBBcckyk.',
  'kyokcBBwwBBckoyk',
  'kykcBBwccwBBckyk',
  'kykcBwcBBcwBckyk',
  'kykcBwcBBcwBckyk',
  'kykcBBwccwBBckyk',
  'kykcBBBwwBBBckyk',
  'kykcBBBBBBBBckyk',
  'kykcBBwBBBBBckyk',
  'kykcBBBBBBwBckyk',
  'kykcBBBBBBBBckyk',
  'kykcBwBBBBBBckyk',
  'kykcBBBBBwBBckyk',
  'kykcBBBBBBBBckyk',
  'kykcBBBwBBBBckyk',
  'kykcBBBBBBBBckyk',
  'kykcBBBBBBBwckyk',
  'kykcBwBBBBBBckyk',
  'kykcBBBBBBBBckyk',
  'kykcBBBBwBBBckyk',
  'kykcBBBBBBBBckyk',
  'kykcBBBBBBBBckyk',
  'kyokccccccccokyk',
  'kyyokkkkkkkkoyyk',
  'kGyyyyyyyyyyyyGk',
  'kGGGGGGGGGGGGGGk',
  'kddddddddddddddk',
  'kkkkkkkkkkkkkkkk',
];
/** O segundo frame desloca o brilho interno do portal para cima, criando a animação. */
const shiftPortal = (art: string[], offset: number): string[] =>
  art.map((row, i) => {
    if (i < 11 || i > 25) return row;
    const source = art[((i - 11 + offset) % 15) + 11];
    return row.slice(0, 4) + source.slice(4, 12) + row.slice(12);
  });
export const PORTAL_FRAMES: PixelArt[] = [PORTAL_A, shiftPortal(PORTAL_A, 3), shiftPortal(PORTAL_A, 7)];

export const BULLET_ART: PixelArt = ['.kkkk.', 'kyyyok', 'kywyok', 'kyyyok', 'kooook', '.kkkk.'];

export const HEART_ART: PixelArt = [
  '.kk.kk..',
  'krrkrrk.',
  'krwrrrk.',
  'krrrrrk.',
  '.krrrk..',
  '..krk...',
  '...k....',
  '........',
];

/** Ícones dos itens comprados no mapa antes da fase (12x12). */
export const PREITEM_SHIELD_ART: PixelArt = [
  '.kkkkkkkkkk.',
  'kyyyyyyyyyyk',
  'kyBBBBBbbbyk',
  'kyBwwBBbbbyk',
  'kyBwBBBbbbyk',
  'kyBBBBBbbbyk',
  'kyBBBBbbbbyk',
  '.kyBBBbbbyk.',
  '.kyBBBbbbyk.',
  '..kyBbbbyk..',
  '...kybbyk...',
  '....kkkk....',
];
export const PREITEM_MAGNET_ART: PixelArt = [
  '.kkkk..kkkk.',
  'kwggk..kwggk',
  'kgggk..kgggk',
  'kkkkk..kkkkk',
  'korrk..korrk',
  'korrk..korrk',
  'korrk..korrk',
  'korrrkkrrrrk',
  'korrrrrrrrrk',
  '.korrrrrrrk.',
  '..kkrrrrkk..',
  '....kkkk....',
];
export const PREITEM_LIFE_ART: PixelArt = [
  '..kkk..kkk..',
  '.kowrkkrrrk.',
  'kowrrrrrrrrk',
  'korrrrwrrrrk',
  'korrrwwwrrrk',
  'korrrrwrrrrk',
  '.krrrrrrrrk.',
  '..krrrrrrk..',
  '...krrrrk...',
  '....krrk....',
  '.....kk.....',
  '............',
];

export const COIN_ICON_ART: PixelArt = COIN_FRAMES[0];

export const LOCK_ART: PixelArt = [
  '...kkkk...',
  '..kgkkgk..',
  '..kk..kk..',
  '..kk..kk..',
  '.kkkkkkkk.',
  '.kyyyyyyk.',
  '.kyyokyyk.',
  '.kyyokyyk.',
  '.kooooook.',
  '.kkkkkkkk.',
];

export const STAR_ART: PixelArt = ['..k..', '.kyk.', 'kyyyk', '.kyk.', '..k..'];

/** Estrela grande das notas de fase (cheia e vazia). */
export const STAR_BIG_ART: PixelArt = [
  '.....k.....',
  '....kyk....',
  '...kyyyk...',
  'kkkkywyykkk',
  'kyyyywyyyyk',
  '.kyyyyyyyk.',
  '..kyyyyyk..',
  '.kyyykyyyk.',
  '.kyyk.kyyk.',
  '.kkk...kkk.',
];
export const STAR_EMPTY_ART: PixelArt = STAR_BIG_ART.map((row) => row.replace(/[yw]/g, 'd'));
/** Estrelinha das fases no mapa (cheia e vazia). */
export const STAR_MINI_ART: PixelArt = ['..k..', '.kyk.', 'kyyyk', '.kkk.'];
export const STAR_MINI_EMPTY_ART: PixelArt = ['..k..', '.kdk.', 'kdddk', '.kkk.'];

// ---------------------------------------------------------------------------
// Mundo 2
// ---------------------------------------------------------------------------

/** Mola: 0 parada, 1 comprimida. */
export const SPRING_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '..krrrrrrrrrrk..',
    '..kkkkkkkkkkkk..',
    '....kgk..kgk....',
    '.....kgkkgk.....',
    '....kgk..kgk....',
    '.....kgkkgk.....',
    '....kgk..kgk....',
    '..kGGGGGGGGGGk..',
    '..kkkkkkkkkkkk..',
  ],
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '..koooooooooork.',
    '..kkkkkkkkkkkk..',
    '....kgkkkkgk....',
    '....kgkggkgk....',
    '..kGGGGGGGGGGk..',
    '..kkkkkkkkkkkk..',
  ],
];

/** Plataforma que desmorona (16x8). */
export const FALLER_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kyyyoyyyykyyoyyk',
  'kouuuouuukuouuuk',
  'kuUuukuuUkuuuUuk',
  'kkuUkkkuUkkuUkkk',
  '.kkk..kkk..kkk..',
  '..k....k....k...',
  '................',
];

/** Peixe-espinho: nada de um lado para o outro na água. */
export const FISH_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '........k.k.....',
    '.......kok.k....',
    '.kk...koooook...',
    'kook.kooooowkk..',
    'koookoooooookwk.',
    '.kooooooooooooky',
    'koookoooooookkk.',
    'kook.kyoooyokk..',
    '.kk...kkyyykk...',
    '........kkk.....',
    '................',
    '................',
    '................',
  ],
  [
    '................',
    '................',
    '................',
    '........k.k.....',
    '.......kok.k....',
    '......koooook...',
    '.kk..kooooowkk..',
    'kookkoooooookwk.',
    'koooooooooooooky',
    'kookkoooooookkk.',
    '.kk..kyoooyokk..',
    '......kkyyykk...',
    '........kkk.....',
    '................',
    '................',
    '................',
  ],
];

/** Chefe "Tempestade Rubra" (16x16 em escala 2x): 0 normal, 1 furioso, 2 atingido. */
const STORM_BASE = [
  '....kkkkkkkk....',
  '..kkggwwwwggkk..',
  '.kgwwwggggwwwgk.',
  'kgwwgkkkkkkgwwgk',
  'kgwgkrrrrrrkgwgk',
  'kwwkrryyyyrrkwwk',
  'kwgkryywwyyrkgwk',
  'kwgkryywkyyrkgwk',
  'kwgkrryyyyrrkgwk',
  'kgwgkrrrrrrkgwgk',
  'kgwwgkkkkkkgwwgk',
  '.kgwwwggggwwwgk.',
  '..kkgwwgwwgkk...',
  '...k.kyk.kyk....',
  '.....kyk..kyk...',
  '......k....k....',
];

export const STORM_FRAMES: PixelArt[] = [
  STORM_BASE,
  STORM_BASE.map((row) => row.replace(/g/g, 'G').replace(/w/g, 'g').replace(/y/g, 'o')),
  STORM_BASE.map((row) => row.replace(/[rGgyo]/g, 'w')),
];

/** Fragmento de gelo (projétil do chefe do Mundo 2). */
export const SHARD_ART: PixelArt = ['..kk..', '.kwck.', '.kcBk.', 'kcBBbk', '.kBbk.', '..kk..'];

/** Gosma blindada: só a investida consegue derrotá-la. */
export const ARMORED_FRAMES: PixelArt[] = WALKER_FRAMES.map((art) =>
  art.map((row, i) => {
    if (i === 4) return '....k..k..k.....';
    if (i === 5) return '...kgkkgkkgk....';
    if (i === 6) return '..kgggggggggk...';
    if (i === 7) return '..kGGGGGGGGGGk..';
    return row.replace(/r/g, 'G').replace(/p/g, 'd').replace(/o/g, 'g');
  }),
);

/** Orbe de habilidade (a cor é aplicada com tint). */
export const ORB_FRAMES: PixelArt[] = [
  [
    '.....kkkkkk.....',
    '...kkwwwwwwkk...',
    '..kwwwggggwwwk..',
    '.kwwgggggggwwgk.',
    '.kwggwwgggggggk.',
    'kwgggwwggggggggk',
    'kwgggggggggggggk',
    'kwgggggggggggggk',
    'kwgggggggggggGgk',
    'kwgggggggggggGgk',
    'kwggggggggggGGgk',
    '.kgggggggggGGgk.',
    '.kggggggggGGggk.',
    '..kgggGGGGGggk..',
    '...kkggggggkk...',
    '.....kkkkkk.....',
  ],
];

// ---------------------------------------------------------------------------
// Mundo 3 (espaço)
// ---------------------------------------------------------------------------

/** Inversor de gravidade: orbe com setas (0 = para cima, 1 = brilho). */
export const FLIPPER_FRAMES: PixelArt[] = [
  [
    '.....kkkkkk.....',
    '...kkppppppkk...',
    '..kpppcwcpppk...',
    '.kppppwwwppppk..',
    '.kpppwwcwwpppk..',
    'kppppppcppppppk.',
    'kppppppcppppppk.',
    'kppppppppppppppk',
    'kppppppcppppppk.',
    'kppppppcppppppk.',
    '.kpppwwcwwpppk..',
    '.kppppwwwppppk..',
    '..kpppcwcpppk...',
    '...kkppppppkk...',
    '.....kkkkkk.....',
    '................',
  ],
  [
    '.....kkkkkk.....',
    '...kkcccccckk...',
    '..kcccwwwccck...',
    '.kccccwwwccccck.',
    '.kcccwwwwwccck..',
    'kccccccwcccccck.',
    'kccccccwcccccck.',
    'kcccccccccccccck',
    'kccccccwcccccck.',
    'kccccccwcccccck.',
    '.kcccwwwwwccck..',
    '.kccccwwwccccck.',
    '..kcccwwwccck...',
    '...kkcccccckk...',
    '.....kkkkkk.....',
    '................',
  ],
];

/** Portal de teletransporte (16x32), 3 frames de brilho. */
const WARP_BASE = [
  '.....kkkkkk.....',
  '...kkppppppkk...',
  '..kppkkkkkkppk..',
  '.kpkkbbbbbbkkpk.',
  '.kpkbbBBBBbbkpk.',
  'kpkbbBcccBBbbkpk',
  'kpkbBccwwccBbkpk',
  'kpkbBcwwwwcBbkpk',
  'kpkbBccwwccBbkpk',
  'kpkbBBccccBBbkpk',
  'kpkbbBBBBBBbbkpk',
  'kpkbbbBBBBbbbkpk',
  'kpkbbBBccBBbbkpk',
  'kpkbBBcwwcBBbkpk',
  'kpkbBBcwwcBBbkpk',
  'kpkbbBBccBBbbkpk',
  'kpkbbbBBBBbbbkpk',
  'kpkbbBBBBBBbbkpk',
  'kpkbBBccccBBbkpk',
  'kpkbBccwwccBbkpk',
  'kpkbBcwwwwcBbkpk',
  'kpkbBccwwccBbkpk',
  'kpkbbBBccBBbbkpk',
  'kpkbbbBBBBbbbkpk',
  '.kpkbbbbbbbbkpk.',
  '.kpkkbbbbbbkkpk.',
  '..kppkkkkkkppk..',
  '...kkppppppkk...',
  '..kGGGGGGGGGGk..',
  '.kGggggggggggGk.',
  '.kddddddddddddk.',
  '.kkkkkkkkkkkkkk.',
];
const shiftWarp = (art: string[], offset: number): string[] =>
  art.map((row, i) => {
    if (i < 4 || i > 23) return row;
    const src = art[((i - 4 + offset) % 20) + 4];
    return row.slice(0, 4) + src.slice(4, 12) + row.slice(12);
  });
export const WARP_FRAMES: PixelArt[] = [WARP_BASE, shiftWarp(WARP_BASE, 4), shiftWarp(WARP_BASE, 9)];

export const ASTEROID_ART: PixelArt = [
  '.....kkkkkk.....',
  '...kkGGgGGGkk...',
  '..kGGgggGGdGGk..',
  '.kGgggGGGdddGGk.',
  '.kGgGGdGGGdGGGk.',
  'kGGGGdddGGGGgGGk',
  'kGgGGGdGGGGgggGk',
  'kGggGGGGGdGGgGGk',
  'kGGgGGGGdddGGGGk',
  'kGGGGdGGGdGGGdGk',
  'kdGGdddGGGGGdddk',
  '.kdGGdGGgGGGGdk.',
  '.kddGGGgggGGddk.',
  '..kddGGGgGGddk..',
  '...kkdddddddk...',
  '.....kkkkkk.....',
];

/** Drone: flutua e persegue o jogador devagar. */
export const DRONE_FRAMES: PixelArt[] = [
  [
    'kkk..........kkk',
    'kgk...kkkk...kgk',
    '.kk..kGGGGk..kk.',
    '..kkkGggggGkkk..',
    '....kGkkkkGk....',
    '...kGkrrrrkGk...',
    '...kGkrwyrkGk...',
    '...kGkrrrrkGk...',
    '....kGkkkkGk....',
    '.....kGGGGk.....',
    '......kddk......',
    '.....kc..ck.....',
    '................',
    '................',
    '................',
    '................',
  ],
  [
    '................',
    'kkk...kkkk...kkk',
    'kgk.kkGGGGkk.kgk',
    '.kkkGGggggGGkkk.',
    '....kGkkkkGk....',
    '...kGkrrrrkGk...',
    '...kGkrywrkGk...',
    '...kGkrrrrkGk...',
    '....kGkkkkGk....',
    '.....kGGGGk.....',
    '......kddk......',
    '......c..c......',
    '.....c....c.....',
    '................',
    '................',
    '................',
  ],
];

/** Emissor de laser (8x8). */
export const LASER_EMITTER_ART: PixelArt = ['kkkkkkkk', 'kGGGGGGk', 'kGrrrrGk', 'kGrwwrGk', 'kGrwwrGk', 'kGrrrrGk', 'kGGGGGGk', 'kkkkkkkk'];

/** Chefe final "Eclipse" (16x16 em escala 2x): 0 normal, 1 furioso, 2 atingido. */
const ECLIPSE_BASE = [
  '.....kkkkkk.....',
  '...kkddddddkk...',
  '..kddpppppppdk..',
  '.kdpppkkkkpppdk.',
  '.kdppkyyyykppdk.',
  'kdppkyoooookppdk',
  'kdppkyokkoykppdk',
  'kdppkyokkoykppdk',
  'kdppkyoooookppdk',
  'kdppkyyyyyykppdk',
  '.kdppkkkkkkppdk.',
  '.kdpppppppppddk.',
  '..kddppppppddk..',
  '.k.kkddddddkk.k.',
  'kpk..kkkkkk..kpk',
  '.k............k.',
];
export const ECLIPSE_FRAMES: PixelArt[] = [
  ECLIPSE_BASE,
  ECLIPSE_BASE.map((row) => row.replace(/p/g, 'r').replace(/y/g, 'w')),
  ECLIPSE_BASE.map((row) => row.replace(/[pdyor]/g, 'w')),
];

/** Rajada estelar (projétil do chefe final). */
export const STARBOLT_ART: PixelArt = ['..kk..', '.kpck.', 'kpwwck', 'kcwwpk', '.kcpk.', '..kk..'];

// ---------------------------------------------------------------------------
// NPCs (personagens originais da vila)
// ---------------------------------------------------------------------------

/** Vovó Bolt: robô inventora, de óculos e avental. */
export const NPC_ELDER_FRAMES: PixelArt[] = [
  [
    '.....kkkkkk.....',
    '....kggggggk....',
    '...kgwkggkwgk...',
    '...kgkBkkBkgk...',
    '...kggggggggk...',
    '....kgkkkkgk....',
    '.....kggggk.....',
    '....kuuuuuuk....',
    '...kuyuuuuyuk...',
    '...kuuuyyuuuk...',
    '...kuuuuuuuuk...',
    '....kuuuuuuk....',
    '.....kGkkGk.....',
    '.....kGk.kGk....',
    '....kGGk.kGGk...',
    '....kkkk.kkkk...',
  ],
  [
    '.....kkkkkk.....',
    '....kggggggk....',
    '...kgwkggkwgk...',
    '...kgkBkkBkgk...',
    '...kggggggggk...',
    '....kgkwwkgk....',
    '.....kggggk.....',
    '....kuuuuuuk....',
    '...kuyuuuuyuk...',
    '...kuuuyyuuuk...',
    '...kuuuuuuuuk...',
    '....kuuuuuuk....',
    '.....kGkkGk.....',
    '.....kGk.kGk....',
    '....kGGk.kGGk...',
    '....kkkk.kkkk...',
  ],
];

/** Lumi: pequena robô-lanterna, guia da vila. */
export const NPC_LUMI_FRAMES: PixelArt[] = [
  [
    '................',
    '......kkkk......',
    '.....kyyyyk.....',
    '....kywwwyyk....',
    '....kyyyyyyk....',
    '.....kkkkkk.....',
    '....kBBBBBBk....',
    '...kBkwBBkwBk...',
    '...kBkkBBkkBk...',
    '...kBBBBBBBBk...',
    '....kBBrrBBk....',
    '.....kBBBBk.....',
    '....kkbbbbkk....',
    '....kb.kk.bk....',
    '....kk....kk....',
    '................',
  ],
  [
    '......kkkk......',
    '.....kyyyyk.....',
    '....kywwwyyk....',
    '....kyyyyyyk....',
    '.....kkkkkk.....',
    '....kBBBBBBk....',
    '...kBkwBBkwBk...',
    '...kBkkBBkkBk...',
    '...kBBBBBBBBk...',
    '....kBBrrBBk....',
    '.....kBBBBk.....',
    '....kkbbbbkk....',
    '....kb.kk.bk....',
    '....kk....kk....',
    '................',
    '................',
  ],
];

/** Capitão Brisa: piloto de dirigível, de óculos e cachecol azul. */
export const NPC_CAPTAIN_FRAMES: PixelArt[] = [
  [
    '.....kkkkkk.....',
    '....kuuuuuuk....',
    '...kuuuuuuuuk...',
    '..kkkkkkkkkkkk..',
    '...kcBkoookBck..',
    '...kkkkooookk...',
    '....kooooook....',
    '..kkbbbbbbbbkk..',
    '.kBBBbbbbbbBBBk.',
    '...kuuuuuuuuk...',
    '...kuyuuuuyuk...',
    '...kuuuuuuuuk...',
    '....kUUkkUUk....',
    '....kUUk.kUUk...',
    '...kkkkk.kkkkk..',
    '................',
  ],
  [
    '.....kkkkkk.....',
    '....kuuuuuuk....',
    '...kuuuuuuuuk...',
    '..kkkkkkkkkkkk..',
    '...kcBkookBck...',
    '...kkkkooookk...',
    '....kookkook....',
    '..kkbbbbbbbbkk..',
    '.kBBBbbbbbbBBBk.',
    'BB.kuuuuuuuuk...',
    '...kuyuuuuyuk...',
    '...kuuuuuuuuk...',
    '....kUUkkUUk....',
    '....kUUk.kUUk...',
    '...kkkkk.kkkkk..',
    '................',
  ],
];

/** Dra. Órbita: astrônoma com capacete de vidro. */
export const NPC_ASTRO_FRAMES: PixelArt[] = [
  [
    '....kkkkkkk.....',
    '...kcwwcccck....',
    '..kcwccccccck...',
    '..kcckkkkkcck...',
    '..kcckwkwkcck...',
    '..kccckkkccck...',
    '...kccccccck....',
    '....kkkkkkk.....',
    '...kpppppppk....',
    '..kpwpppppwpk...',
    '..kpppyyypppk...',
    '..kppppppppk....',
    '...kpppppppk....',
    '....kGk.kGk.....',
    '...kGGk.kGGk....',
    '...kkkk.kkkk....',
  ],
  [
    '....kkkkkkk.....',
    '...kcwwcccck....',
    '..kcwccccccck...',
    '..kcckkkkkcck...',
    '..kcckkkkkcck...',
    '..kccckkkccck...',
    '...kccccccck....',
    '....kkkkkkk.....',
    '...kpppppppk....',
    '..kpwpppppwpk...',
    '..kpppyyypppk...',
    '..kppppppppk....',
    '...kpppppppk....',
    '....kGk.kGk.....',
    '...kGGk.kGGk....',
    '...kkkk.kkkk....',
  ],
];

// ---------------------------------------------------------------------------
// Itens de missão (12x12)
// ---------------------------------------------------------------------------

/** Orbe de energia das lutas de chefe (10x10). */
export const BOSS_ORB_ART: PixelArt = [
  '...kkkk...',
  '..kcwwck..',
  '.kcwwwcBk.',
  'kcwwcccBBk',
  'kcwcccBBBk',
  'kccccBBBbk',
  'kcccBBBbbk',
  '.kcBBBbbk.',
  '..kBbbbk..',
  '...kkkk...',
];

/** Engrenagem dourada (antes era cinza, girava e parecia uma serra). Quatro dentes largos. */
export const GEAR_ART: PixelArt = [
  '....kkkk....',
  '....kwyk....',
  '..kkkyykkk..',
  '.kwyyyyyyok.',
  'kkwyykkyyokk',
  'kwyyk..kyyok',
  'kyyyk..kyook',
  'kkyyykkyyokk',
  '.kyyyyyyook.',
  '..kkkyokkk..',
  '....kook....',
  '....kkkk....',
];

export const SHELL_ART: PixelArt = [
  '............',
  '.....kk.....',
  '...kkookk...',
  '..kowoowok..',
  '.kowooowook.',
  '.koowoowook.',
  'kooowowowook',
  'kooooooooook',
  '.kkoooooookk',
  '...kkkkkk...',
  '............',
  '............',
];

export const SHARD_ITEM_ART: PixelArt = [
  '.....kk.....',
  '....kcck....',
  '....kcwk....',
  '...kcwwck...',
  '...kcwBck...',
  '..kcwBBcck..',
  '..kcBBbBck..',
  '..kcBbbBck..',
  '...kcBBck...',
  '...kcbBck...',
  '....kcck....',
  '.....kk.....',
];

// ---------------------------------------------------------------------------
// Mundo 4: Vale Vulcânico
// ---------------------------------------------------------------------------

/** Brasa (16x16, 2 quadros): bola de fogo que salta da lava. */
export const EMBER_FRAMES: PixelArt[] = [
  [
    '................',
    '......y.........',
    '.....yoy....y...',
    '....yooy........',
    '...yoowwoy......',
    '..yoowwwwoy.....',
    '..yowwwwwwoy....',
    '.yoowwwwwwooy...',
    '.yorwwwwwwroy...',
    '.yorrwwwwrroy...',
    '..yorrrrrroy....',
    '...yorrrroy.....',
    '....yyrryy......',
    '......yy........',
    '................',
    '................',
  ],
  [
    '................',
    '........y.......',
    '...y...yoy......',
    '.......yooy.....',
    '....yowwooy.....',
    '...yowwwwooy....',
    '..yowwwwwwoy....',
    '.yoowwwwwwooy...',
    '.yorwwwwwwroy...',
    '.yorrwwwwrroy...',
    '..yorrrrrroy....',
    '...yorrrroy.....',
    '....yyrryy......',
    '.....yyyy.......',
    '................',
    '................',
  ],
];

/** Lava (16x16), repetida em faixas animadas. O topo ondulado fica transparente. */
export const LAVA_ART: PixelArt = [
  '..yy.....yyy....',
  '.yyyy...yyyyy..y',
  'yyooyyyyyooyyyyy',
  'oooooyyoooooyooo',
  'oooroooooooroooo',
  'oorroooyoooorroo',
  'orrrooooooooorro',
  'rrrrrooooyoooorr',
  'rrorrrooooooorrr',
  'rrrrrrrooorrrrrr',
  'rrrrrrrrrrrrorrr',
  'rrUrrrrrrrrrrrrr',
  'rrrrrrrUrrrrrrUr',
  'rUrrrrrrrrrUrrrr',
  'rrrrUrrrrrrrrrrr',
  'rrrrrrrrrUrrrrrr',
];

/** Lava funda (16x16): o miolo de um poço, sem a borda de cima; emenda em todas as direções. */
export const LAVA_DEEP_ART: PixelArt = [
  'rrrrrrrrrrrrrUrr',
  'rrUrrrrorrrrrrrr',
  'rrrrrrooorrrrrrr',
  'rrrrrrrorrrrrrUr',
  'rrrrrrrrrrrrrrrr',
  'rUrrrrrrrrUrrrrr',
  'rrrrrrrrrrrrrrrr',
  'rrrrorrrrrrrrrrr',
  'rrrooorrrrrrrorr',
  'rrrrorrrUrrrrrrr',
  'rrrrrrrrrrrrrrrr',
  'rrrrrrrrrrrrrrrr',
  'Urrrrrrrrrrorrrr',
  'rrrrrrUrrrooorrr',
  'rrrrrrrrrrrorrrr',
  'rrrrrrrrrrrrrrrr',
];

/** Bico do gêiser (16x8). */
export const VENT_ART: PixelArt = [
  '..kkkkkkkkkkkk..',
  '.kGGGGGGGGGGGGk.',
  '.kGkkkkkkkkkkGk.',
  'kGGkUUUUUUUUkGGk',
  'kGGkUrrrrrrUkGGk',
  'kGGGkkkkkkkkGGGk',
  'kGGGGGGGGGGGGGGk',
  'kkkkkkkkkkkkkkkk',
];

/** Esteira (16x8), repetida e rolada conforme a velocidade. */
export const CONVEYOR_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'yGGGyGGGyGGGyGGG',
  'GyGGGyGGGyGGGyGG',
  'kkkkkkkkkkkkkkkk',
  'dGdGdGdGdGdGdGdG',
  'GdGdGdGdGdGdGdGd',
  'dddddddddddddddd',
  'kkkkkkkkkkkkkkkk',
];

// ---------------------------------------------------------------------------
// Ícones pequenos (desenhados no tamanho certo em vez de encolher sprites grandes)
// ---------------------------------------------------------------------------

/** Chegada (10x12): mini portal para a paleta do editor e a barra da corrida. */
export const GOAL_ICON_ART: PixelArt = [
  '..kkkkkk..',
  '.kyyyyyyk.',
  'kykcccckyk',
  'kykcBBckyk',
  'kykcwBckyk',
  'kykcBBckyk',
  'kykcBwckyk',
  'kykcBBckyk',
  'kykcccckyk',
  'kyyyyyyyyk',
  'kGGGGGGGGk',
  'kkkkkkkkkk',
];

/** Rostos dos chefes (12x12) para o mapa dos mundos. */
export const BOSS_ICON_CORE: PixelArt = [
  '...kkkkkk...',
  '..kGGGGGGk..',
  '.kGggggggGk.',
  'kGgkkggkkgGk',
  'kGgkrggkrgGk',
  'kGggggggggGk',
  'kGggkkkkggGk',
  'kGgkyyyykgGk',
  'kGggkkkkggGk',
  '.kGggggggGk.',
  '..kGGGGGGk..',
  '...kkkkkk...',
];

export const BOSS_ICON_STORM: PixelArt = [
  '....kkkk....',
  '..kkrrrrkk..',
  '.krrrrrrrrk.',
  'krrwkrrwkrrk',
  'krrkkrrkkrrk',
  'krrrrrrrrrrk',
  '.krrkkkkrrk.',
  '.kkrrrrrrkk.',
  '...ky....ky.',
  '....ky....ky',
  '...ky....ky.',
  '............',
];

export const BOSS_ICON_ECLIPSE: PixelArt = [
  '...yyyyyy...',
  '..ykkkkkky..',
  '.ykppppppky.',
  'ykppwppwppky',
  'ykppppppppky',
  'ykpppkkpppky',
  'ykppkppkppky',
  'ykppppppppky',
  '.ykppppppky.',
  '..ykkkkkky..',
  '...yyyyyy...',
  '............',
];

// ---------------------------------------------------------------------------
// Chefes secretos (planeta secreto)
// ---------------------------------------------------------------------------

/** Orelha, o Guardião: cachorrão preto e caramelo (32x22, desenhado 2x). 0 parado, 1 andando, 2 dano, 3 latindo. */
export const ORELHA_FRAMES: PixelArt[] = [
  [
    '....................kk...kk.....',
    '...................kdk..kdk.....',
    '...................kddkkddk.....',
    '..................kddddddddk....',
    '..................kdwkddddddk...',
    '..................kddddduuuuk...',
    '..kk..............kddduuuuuukk..',
    '.kdk.............kddduuuuuukkkk.',
    '.kdk.....kkkkkkkkkddduuuuuuuuk..',
    '..kdk..kkdddddddddddduuuurrrk...',
    '...kdkkddddddddddddddduuukrk....',
    '....kdddddddddddddddddduuk......',
    '....kddddddddddddddddddduk......',
    '....kudddddddddddddddddduk......',
    '....kuuddddddddddddddduuuk......',
    '....kuuudddddddddddddduuuk......',
    '.....kuuukkkkkkkkkkkkuuuk.......',
    '.....kuuk...........kuuk........',
    '.....kuuk...........kuuk........',
    '.....kuuk...........kuuk........',
    '.....kuuuk..........kuuuk.......',
    '.....kkkkk..........kkkkk.......',
  ],
  [
    '....................kk...kk.....',
    '...................kdk..kdk.....',
    '...................kddkkddk.....',
    '..................kddddddddk....',
    '..................kdwkddddddk...',
    '..................kddddduuuuk...',
    '..kk..............kddduuuuuukk..',
    '.kdk.............kddduuuuuukkkk.',
    '.kdk.....kkkkkkkkkddduuuuuuuuk..',
    '..kdk..kkdddddddddddduuuurrrk...',
    '...kdkkddddddddddddddduuukrk....',
    '....kdddddddddddddddddduuk......',
    '....kddddddddddddddddddduk......',
    '....kudddddddddddddddddduk......',
    '....kuuddddddddddddddduuuk......',
    '....kuuudddddddddddddduuuk......',
    '.....kuuukkkkkkkkkkkkuuuk.......',
    '....kuuk.............kuuk.......',
    '...kuuk...............kuuk......',
    '..kuuk.................kuuk.....',
    '..kuuuk.................kuuuk...',
    '..kkkkk.................kkkkk...',
  ],
  [
    '....................kk...kk.....',
    '...................kwk..kwk.....',
    '...................kwwkkwwk.....',
    '..................kwwwwwwwwk....',
    '..................kwwkwwwwwwk...',
    '..................kwwwwwwwwwk...',
    '..kk..............kwwwwwwwwwkk..',
    '.kwk.............kwwwwwwwwwkkkk.',
    '.kwk.....kkkkkkkkkwwwwwwwwwwwk..',
    '..kwk..kkwwwwwwwwwwwwwwwwrrrk...',
    '...kwkkwwwwwwwwwwwwwwwwwwkrk....',
    '....kwwwwwwwwwwwwwwwwwwwwk......',
    '....kwwwwwwwwwwwwwwwwwwwwk......',
    '....kwwwwwwwwwwwwwwwwwwwwk......',
    '....kwwwwwwwwwwwwwwwwwwwwk......',
    '....kwwwwwwwwwwwwwwwwwwwwk......',
    '.....kwwwkkkkkkkkkkkkwwwk.......',
    '.....kwwk...........kwwk........',
    '.....kwwk...........kwwk........',
    '.....kwwk...........kwwk........',
    '.....kwwwk..........kwwwk.......',
    '.....kkkkk..........kkkkk.......',
  ],
  [
    '....................kk...kk.....',
    '...................kdk..kdk.....',
    '...................kddkkddk.....',
    '..................kddddddddk....',
    '..................kdwkddddddk...',
    '..................kddddduuuuk...',
    '..kk..............kddduuuuuukk..',
    '.kdk.............kddduuuuuukkkk.',
    '.kdk.....kkkkkkkkkddduuuuuuuuk..',
    '..kdk..kkdddddddddddduuuukk.....',
    '...kdkkddddddddddddddduuurrrk...',
    '....kdddddddddddddddddduukrrk...',
    '....kddddddddddddddddddduukk....',
    '....kudddddddddddddddddduk......',
    '....kuuddddddddddddddduuuk......',
    '....kuuudddddddddddddduuuk......',
    '.....kuuukkkkkkkkkkkkuuuk.......',
    '.....kuuk...........kuuk........',
    '.....kuuk...........kuuk........',
    '.....kuuk...........kuuk........',
    '.....kuuuk..........kuuuk.......',
    '.....kkkkk..........kkkkk.......',
  ],
];

/** Capitão Vulto: o "pai" do Pix, com o mesmo formato de capacete (24x22, desenhado 2x). 0 parado, 1 andando, 2 dano, 3 mirando. */
export const VULTO_FRAMES: PixelArt[] = [
  [
    '........kkkkkkk.........',
    '......kkTTTTTTgkk.......',
    '.....kTTTTTTTTTTgk......',
    '....kTTTTTTTTTTTTTk.....',
    '....kTTkkkkkkkkkkkk.....',
    '....kTkrrorrrrorrrk.....',
    '....kTkrrrrrrrrrrrk.....',
    '....kTkkkkkkkkkkkkk.....',
    '...ykTTTTTTTTTTTTTk.....',
    '..yykTTTTTTTTTTTTdk.....',
    '.pppkpppppppppppppppk...',
    'pp.ppppppppppppppppppk..',
    'p..pkTTTTTTTTTTTTdkpk...',
    'p...kTTTyyTTTTTTTdk.....',
    '....kTTTyyTTTTTTTdk.....',
    '....kdTTTTTTTTTTddk.....',
    '....kddTTTTTTTTdddk.....',
    '.....kkkkkkkkkkkkk......',
    '.......kdddk.kdddk......',
    '.......kdddk.kdddk......',
    '......kddddk.kddddk.....',
    '......kkkkkk.kkkkkk.....',
  ],
  [
    '........kkkkkkk.........',
    '......kkTTTTTTgkk.......',
    '.....kTTTTTTTTTTgk......',
    '....kTTTTTTTTTTTTTk.....',
    '....kTTkkkkkkkkkkkk.....',
    '....kTkrrorrrrorrrk.....',
    '....kTkrrrrrrrrrrrk.....',
    '....kTkkkkkkkkkkkkk.....',
    '...ykTTTTTTTTTTTTTk.....',
    '..yykTTTTTTTTTTTTdk.....',
    '.pppkpppppppppppppppk...',
    'pp.ppppppppppppppppppk..',
    'p..pkTTTTTTTTTTTTdkpk...',
    'p...kTTTyyTTTTTTTdk.....',
    '....kTTTyyTTTTTTTdk.....',
    '....kdTTTTTTTTTTddk.....',
    '....kddTTTTTTTTdddk.....',
    '.....kkkkkkkkkkkkk......',
    '......kdddk...kdddk.....',
    '.....kdddk.....kdddk....',
    '....kddddk.....kddddk...',
    '....kkkkkk.....kkkkkk...',
  ],
  [
    '........kkkkkkk.........',
    '......kkwwwwwwwkk.......',
    '.....kwwwwwwwwwwwk......',
    '....kwwwwwwwwwwwwwk.....',
    '....kwwkkkkkkkkkkkk.....',
    '....kwkrrorrrrorrrk.....',
    '....kwkrrrrrrrrrrrk.....',
    '....kwkkkkkkkkkkkkk.....',
    '...ykwwwwwwwwwwwwwk.....',
    '..yykwwwwwwwwwwwwwk.....',
    '.wwwkwwwwwwwwwwwwwwwk...',
    'ww.wwwwwwwwwwwwwwwwwwk..',
    'w..wkwwwwwwwwwwwwwkwk...',
    'w...kwwwyywwwwwwwwk.....',
    '....kwwwyywwwwwwwwk.....',
    '....kwwwwwwwwwwwwwk.....',
    '....kwwwwwwwwwwwwwk.....',
    '.....kkkkkkkkkkkkk......',
    '.......kwwwk.kwwwk......',
    '.......kwwwk.kwwwk......',
    '......kwwwwk.kwwwwk.....',
    '......kkkkkk.kkkkkk.....',
  ],
  [
    '........kkkkkkk.........',
    '......kkTTTTTTgkk.......',
    '.....kTTTTTTTTTTgk......',
    '....kTTTTTTTTTTTTTk.....',
    '....kTTkkkkkkkkkkkk.....',
    '....kTkyyoyyyyorrrk.....',
    '....kTkyyyyyyyyrrrk.....',
    '....kTkkkkkkkkkkkkk.....',
    '...ykTTTTTTTTTTTTTk.....',
    '..yykTTTTTTTTTTTTdk.....',
    '.pppkpppppppppppppppk...',
    'pp.ppppppppppppppppppk..',
    'p..pkTTTTTTTTTTTTdkpk...',
    'p...kTTTyyTTTTTTTdk.....',
    '....kTTTyyTTTTTTTdk.....',
    '....kdTTTTTTTTTTddk.....',
    '....kddTTTTTTTTdddk.....',
    '.....kkkkkkkkkkkkk......',
    '.......kdddk.kdddk......',
    '.......kdddk.kdddk......',
    '......kddddk.kddddk.....',
    '......kkkkkk.kkkkkk.....',
  ],
];

/** Osso (bumerangue do Orelha). */
export const BONE_ART: PixelArt = ['kk....kk', 'kwk..kwk', '.kwwwwk.', 'kwk..kwk', 'kk....kk'];
/** Onda de som do latido. */
export const BARK_ART: PixelArt = ['..ww..', '.w..w.', 'w.ww.w', 'w.ww.w', '.w..w.', '..ww..'];
/** Faca do Capitão Vulto. */
export const KNIFE_ART: PixelArt = ['kk......', 'kgkkkkk.', 'kUkwwwwk', 'kgkkkkk.', 'kk......'];
/** Tubulação no chão da nave (por onde o Capitão Vulto some e reaparece). */
export const SHIP_VENT_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kgggggggggggggGk',
  'kGkdkdkdkdkdkdGk',
  'kGdkdkdkdkdkdkGk',
  'kGkdkdkdkdkdkdGk',
  'kkkkkkkkkkkkkkkk',
];
/** Coração (o Orelha fica feliz depois da luta). */
export const LOVE_ART: PixelArt = ['.kk.kk.', 'krrkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'];

/** Topo da cabeça das skins de formato próprio (substitui as 6 primeiras linhas do Pix). */
export const SKIN_TOPS: Record<string, PixelArt> = {
  orelha: ['....kk....kk....', '....kdkkkkdk....', '....kddddddk....', '....kdwkddwkkk..', '....kddduuuukk..', '....kdddduukk...'],
  voidking: ['.....y.y.y......', '.....kyyyyk.....', '....kTTTTTTk....', '....kTkkkkkkk...', '....kTkrorrok...', '....kTkkkkkkk...'],
  /** Retrato do Capitão Vulto nos diálogos (sem a coroa). */
  vulto: ['......kkkkk.....', '.....kTTTTgk....', '....kTTTTTTTk...', '....kTkkkkkkk...', '....kTkrorrok...', '....kTkkkkkkk...'],
};

// ---------------------------------------------------------------------------
// Mundo 5: Abismo de Cristal
// ---------------------------------------------------------------------------

/** Plataforma de cristal que acende e apaga (16x8). */
export const CRYSTAL_PLATFORM_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kwccccBcccwcccBk',
  'kcwccBBcccccccBk',
  'kcccBBcccBccccck',
  'kccBBcccBBcccwck',
  'kcBBcccBBcccwcck',
  'kBBbbbBBbbbbbBBk',
  'kkkkkkkkkkkkkkkk',
];

/** Estalactite de cristal: cai quando alguém passa embaixo (10x16). */
export const STALACTITE_ART: PixelArt = [
  'kkkkkkkkkk',
  'kGgcwcgGGk',
  '.kGcBcgGk.',
  '.kGcBcgGk.',
  '..kcBcGk..',
  '..kcBcGk..',
  '..kcBBGk..',
  '..kcBBGk..',
  '...kcBk...',
  '...kcBk...',
  '...kcBk...',
  '...kcBk...',
  '....kck...',
  '....kck...',
  '....kk....',
  '....k.....',
];

/** Rosto do Colosso para o mapa (12x12). */
export const BOSS_ICON_COLOSSUS: PixelArt = [
  'kk...kk...kk',
  'kck.kcck.kck',
  'kBckkBBkkcBk',
  '.kGgggggggk.',
  'kGgdddddddGk',
  'kGkcBkkBckGk',
  'kGkkkkkkkkGk',
  'kGGGgcBgGGdk',
  'kGGgcwBBgGdk',
  'kdGGGBBGGddk',
  '.kddddddddk.',
  '..kkkkkkkk..',
];

/** Controle (gamepad) para o aviso "dá para jogar com controle" (14x9). */
export const GAMEPAD_ICON_ART: PixelArt = [
  '..kkkkkkkkkk..',
  '.kggggggggggk.',
  'kgdgggggggrgk',
  'kdddgggggrgyk',
  'kgdgggggggbgk',
  'kggggkkkkggggk',
  'kgggk....kgggk',
  '.kgk......kgk.',
  '..k........k..',
].map((r) => r.padEnd(14, '.'));

// ---------------------------------------------------------------------------
// Mundo 6: Floresta Encantada
// ---------------------------------------------------------------------------

/** Cogumelo saltitante (faz o papel da mola nas fases da floresta). 0 normal, 1 amassado. */
export const MUSHROOM_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkbbcbbbkk...',
    '..kbbbbbbccbbk..',
    '.kbccbbbbbbbbbk.',
    '.kbbbbbcbbbbcbk.',
    'kkkkkkkkkkkkkkkk',
    '....kwwwwwwk....',
    '....kwwgwwwk....',
    '....kwwwwwgk....',
    '...kGGGGGGGGk...',
    '...kkkkkkkkkk...',
  ],
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '..kkkbbcbbbkkk..',
    '.kbcbbbbbbccbbk.',
    'kkkkkkkkkkkkkkkk',
    '....kwwwwwwk....',
    '....kwwwwwgk....',
    '...kGGGGGGGGk...',
    '...kkkkkkkkkk...',
  ],
];

/** Planta papa-moscas: 0 fechada (dá para pisar), 1 aberta mordendo (machuca). */
export const PLANT_FRAMES: PixelArt[] = [
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '.....kppppk.....',
    '....kpplpppk....',
    '....kppppppk....',
    '.....kppppk.....',
    '..kk..kttk..kk..',
    '.ktlk.ktlk.kltk.',
    '..ktlkkttkkltk..',
    '...kkttttttkk...',
  ],
  [
    '....kkk..kkk....',
    '...ktttkktttk...',
    '..kttrrrrrrttk..',
    '..ktwrwrrwrwtk..',
    '..ktk......ktk..',
    '..ktwrwrrwrwtk..',
    '..kttrrrrrrttk..',
    '...ktttkktttk...',
    '....kkkttkkk....',
    '.......kk.......',
    '......kttk......',
    '......kttk......',
    '..kk..kttk..kk..',
    '.ktlk.ktlk.kltk.',
    '..ktlkkttkkltk..',
    '...kkttttttkk...',
  ],
];

/** Flor-plataforma que abre e fecha (16x8). */
export const BLOOM_PLATFORM_ART: PixelArt = [
  '.kkkkkkkkkkkkkk.',
  'krrwrrkookrrwrrk',
  'kwrrwrkyykrwrrwk',
  'krrrrrkookrrrrrk',
  '.kkttkkkkkkkttk.',
  '..kttttttttttk..',
  '...kkkkkkkkkk...',
  '................',
];

/** Espinho de raiz (brota do chão no ataque da Árvore Anciã). */
export const THORN_ART: PixelArt = [
  '...k...',
  '..klk..',
  '..ktk..',
  '.kltk..',
  '.ktttk.',
  'kttTttk',
];
/** Bolota arremessada pela Árvore Anciã. */
export const ACORN_ART: PixelArt = [
  '..kk..',
  '.kUUk.',
  'kuuuuk',
  'kuuuuk',
  '.kuuk.',
  '..kk..',
];
/** Folha cortante do vendaval de folhas. */
export const LEAF_ART: PixelArt = [
  '...kk',
  '.kltk',
  'kltk.',
  'ktk..',
  'kk...',
];

/** Árvore Anciã, chefe do Mundo 6 (38x27, desenhada 2x). 0 parada, 1 andando, 2 dano, 3 furiosa. */
export const TREE_FRAMES: PixelArt[] = [
  [
    '.........kkkk...kk..kk...kkkk.........',
    '.......kkttttk.kkttttkk.kttttkk.......',
    '.....kkttllttkkttlttlttkkttllttkk.....',
    '....kttlltttttttlttttltttttttllttk....',
    '...kttttttltttttttTTtttttttlttttttk...',
    '..ktttlltttttlttTTTTTTttltttttlltttk..',
    '.kttttttttttttTTTTTTTTTTttttttttttttk.',
    '.kttlttttttTTTTTTkkkkTTTTTTttttttlttk.',
    '..kTTTTTTTTTTTkkuuuuuukkTTTTTTTTTTTk..',
    '...kkkkkkkkkkkuuuuuuuuuukkkkkkkkkkk...',
    '........kuuuuukkkuuuukkkuuuuuk........',
    '........kuuuukyykuuuukyykuuuuk........',
    '........kuuuukyykuuuukyykuuuuk........',
    '........kuuuuukkkuuuukkkuuuuuk........',
    '........kuuUuuuuuuuuuuuuuuUuuk........',
    '........kuuuuUkkkkkkkkkkUuuuuk........',
    '........kuuuuukkkkkkkkkkuuuuuk........',
    '.......kuuuuuuuuuuuuuuuuuuuuuuk.......',
    '......kuuUuuuuuuuuuuuuuuuuuuUuuk......',
    '.....kuuuuuuuuUuuuuuuuuUuuuuuuuuk.....',
    '....kuuukkuuuuuuuuuuuuuuuuuukkuuuk....',
    '...kUuk..kuuuuuuuuuuuuuuuuuuk..kuUk...',
    '..kUUk...kuuuuUUuuuuuuUUuuuuk...kUUk..',
    '..kkk...kuuuuuuuuuuuuuuuuuuuuk...kkk..',
    '.......kUUUuuuuUUUkkUUUuuuuUUUk.......',
    '......kUUkkUUUUkkkkkkkkUUUUkkUUk......',
    '......kkk..kkkk........kkkk..kkk......',
  ],
  [
    '.........kkkk...kk..kk...kkkk.........',
    '.......kkttttk.kkttttkk.kttttkk.......',
    '.....kkttllttkkttlttlttkkttllttkk.....',
    '....kttlltttttttlttttltttttttllttk....',
    '...kttttttltttttttTTtttttttlttttttk...',
    '..ktttlltttttlttTTTTTTttltttttlltttk..',
    '.kttttttttttttTTTTTTTTTTttttttttttttk.',
    '.kttlttttttTTTTTTkkkkTTTTTTttttttlttk.',
    '..kTTTTTTTTTTTkkuuuuuukkTTTTTTTTTTTk..',
    '...kkkkkkkkkkkuuuuuuuuuukkkkkkkkkkk...',
    '........kuuuuukkkuuuukkkuuuuuk........',
    '........kuuuukyykuuuukyykuuuuk........',
    '........kuuuukyykuuuukyykuuuuk........',
    '........kuuuuukkkuuuukkkuuuuuk........',
    '........kuuUuuuuuuuuuuuuuuUuuk........',
    '........kuuuuUkkkkkkkkkkUuuuuk........',
    '........kuuuuukkkkkkkkkkuuuuuk........',
    '.......kuuuuuuuuuuuuuuuuuuuuuuk.......',
    '......kuuUuuuuuuuuuuuuuuuuuuUuuk......',
    '.....kuuuuuuuuUuuuuuuuuUuuuuuuuuk.....',
    '....kuuukkuuuuuuuuuuuuuuuuuukkuuuk....',
    '..kUuk...kuuuuuuuuuuuuuuuuuuk...kuUk..',
    '.kUUk....kuuuuUUuuuuuuUUuuuuk....kUUk.',
    '.kkk....kuuuuuuuuuuuuuuuuuuuuk....kkk.',
    '.......kUUUuuuuUUUkkUUUuuuuUUUk.......',
    '......kUUkkUUUUkkkkkkkkUUUUkkUUk......',
    '......kkk..kkkk........kkkk..kkk......',
  ],
  [
    '.........kkkk...kk..kk...kkkk.........',
    '.......kkwwwwk.kkwwwwkk.kwwwwkk.......',
    '.....kkwwwwwwkkwwwwwwwwkkwwwwwwkk.....',
    '....kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk....',
    '...kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk...',
    '..kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk..',
    '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.',
    '.kwwwwwwwwwwwwwwwkkkkwwwwwwwwwwwwwwwk.',
    '..kwwwwwwwwwwwkkwwwwwwkkwwwwwwwwwwwk..',
    '...kkkkkkkkkkkwwwwwwwwwwkkkkkkkkkkk...',
    '........kwwwwwkkkwwwwkkkwwwwwk........',
    '........kwwwwkyykwwwwkyykwwwwk........',
    '........kwwwwkyykwwwwkyykwwwwk........',
    '........kwwwwwkkkwwwwkkkwwwwwk........',
    '........kwwwwwwwwwwwwwwwwwwwwk........',
    '........kwwwwwkkkkkkkkkkwwwwwk........',
    '........kwwwwwkkkkkkkkkkwwwwwk........',
    '.......kwwwwwwwwwwwwwwwwwwwwwwk.......',
    '......kwwwwwwwwwwwwwwwwwwwwwwwwk......',
    '.....kwwwwwwwwwwwwwwwwwwwwwwwwwwk.....',
    '....kwwwkkwwwwwwwwwwwwwwwwwwkkwwwk....',
    '...kwwk..kwwwwwwwwwwwwwwwwwwk..kwwk...',
    '..kwwk...kwwwwwwwwwwwwwwwwwwk...kwwk..',
    '..kkk...kwwwwwwwwwwwwwwwwwwwwk...kkk..',
    '.......kwwwwwwwwwwkkwwwwwwwwwwk.......',
    '......kwwkkwwwwkkkkkkkkwwwwkkwwk......',
    '......kkk..kkkk........kkkk..kkk......',
  ],
  [
    '.........kkkk...kk..kk...kkkk.........',
    '.......kkttttk.kkttttkk.kttttkk.......',
    '.....kkttllttkkttlttlttkkttllttkk.....',
    '....kttlltttttttlttttltttttttllttk....',
    '...kttttttltttttttTTtttttttlttttttk...',
    '..ktttlltttttlttTTTTTTttltttttlltttk..',
    '.kttttttttttttTTTTTTTTTTttttttttttttk.',
    '.kttlttttttTTTTTTkkkkTTTTTTttttttlttk.',
    '..kTTTTTTTTTTTkkuuuuuukkTTTTTTTTTTTk..',
    '...kkkkkkkkkkkuuuuuuuuuukkkkkkkkkkk...',
    '........kuuuuukkkuuuukkkuuuuuk........',
    '........kuuuukrrkuuuukrrkuuuuk........',
    '........kuuuukrrkuuuukrrkuuuuk........',
    '........kuuuuukkkuuuukkkuuuuuk........',
    '........kuuUuuuuuuuuuuuuuuUuuk........',
    '........kuuuuUkkkkkkkkkkUuuuuk........',
    '........kuuuuukkkkkkkkkkuuuuuk........',
    '.......kuuuuuuuuuuuuuuuuuuuuuuk.......',
    '......kuuUuuuuuuuuuuuuuuuuuuUuuk......',
    '.....kuuuuuuuuUuuuuuuuuUuuuuuuuuk.....',
    '....kuuukkuuuuuuuuuuuuuuuuuukkuuuk....',
    '...kUuk..kuuuuuuuuuuuuuuuuuuk..kuUk...',
    '..kUUk...kuuuuUUuuuuuuUUuuuuk...kUUk..',
    '..kkk...kuuuuuuuuuuuuuuuuuuuuk...kkk..',
    '.......kUUUuuuuUUUkkUUUuuuuUUUk.......',
    '......kUUkkUUUUkkkkkkkkUUUUkkUUk......',
    '......kkk..kkkk........kkkk..kkk......',
  ],
];

/** Rosto da Árvore Anciã para o mapa (12x12). */
export const BOSS_ICON_TREE: PixelArt = [
  '.kkk..kkkk..',
  'kttlkkttltk.',
  'kltttttttttk',
  'kTTTTTTTTTTk',
  '.kkkuuuukkk.',
  '..kuyyuyyuk.',
  '..kuuuuuuuk.',
  '..kuukkkuuk.',
  '..kuuuuuuuk.',
  '.kuuuuuuuuuk',
  'kuk.kuuk.kuk',
  'kk..kkkk..kk',
].map((r) => r.padEnd(12, '.'));

// ---------------------------------------------------------------------------
// Mundo 7: Fortaleza Mecânica
// ---------------------------------------------------------------------------

/** Serra circular (vai e volta como os asteroides; encostar machuca). */
export const SAW_ART: PixelArt = [
  '.......w........',
  '....wwwwkkk.....',
  '....kGGggGGww...',
  '...GGggggggGGw..',
  '.wkGggggggggGw..',
  '.wGgggkkkkgggGk.',
  '.wGggkkddkkggGk.',
  'wwgggkddddkgggk.',
  '.kgggkddddkgggww',
  '.kGggkkddkkggGw.',
  '.kGgggkkkkgggGw.',
  '..wGggggggggGkw.',
  '..wGGggggggGG...',
  '...wwGGggGGk....',
  '.....kkkwwww....',
  '........w.......',
];
/** Bloco da prensa que desce do teto. */
export const CRUSHER_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kgggggggggggggGk',
  'kgGGGGGGGGGGGGGk',
  'kgGkkGGGGGGkkGGk',
  'kgGkkGGGGGGkkGGk',
  'kgGGGGGGGGGGGGGk',
  'kGGGGGGGGGGGGGdk',
  'kkkkkkkkkkkkkkkk',
  'kykkyykkyykkyykk',
  'kkyykkyykkyykkyk',
  'kkkkkkkkkkkkkkkk',
  '.kgk.kgk.kgk.kgk',
  '.kgk.kgk.kgk.kgk',
  '..k...k...k...k.',
];
/** Míssil do Titã de Aço. */
export const MISSILE_ART: PixelArt = [
  '..kk....',
  '.krrkkk.',
  'kwrrrrok',
  '.krrkkk.',
  '..kk....',
];
/** Titã de Aço, chefe do Mundo 7, pilotado pelo Capitão Vulto (40x25, desenhado 2x). 0 parado, 1 andando, 2 dano, 3 superaquecido. */
export const TITAN_FRAMES: PixelArt[] = [
  [
    '........kkkkkkkkkkkkkkkkkkkkkkkk........',
    '.......kggggggggggggggggggggggggk.......',
    '......kgGkkkkkkkkkkkkkkkkkkkkkkGgk......',
    '......kgGkcccccccccccccccccccckGgk......',
    '......kgGkcckkkkkkkcckkkkkkkcckGgk......',
    '......kgGkckrrorrrrrrrrrrorrkckGgk......',
    '......kgGkcckkkkkkkcckkkkkkkcckGgk......',
    '......kgGkcccccccccccccccccccckGgk......',
    '..kkkkkgGkkkkkkkkkkkkkkkkkkkkkkGgkkkkk..',
    '.kgggggggGGGGGGGGGGGGGGGGGGGGGGgggggggk.',
    'kgGGGGGGgGGyyGGGGGGGGGGGGGGyyGGgGGGGGGgk',
    'kgGkkkGGgGGyyGGGGGGGGGGGGGGyyGGgGGkkkGgk',
    'kgGkrkGGgGGGGGGGGGGGGGGGGGGGGGGgGGkrkGgk',
    'kgGkkkGGgGGGGGGkkkkkkkkkkGGGGGGgGGkkkGgk',
    'kgGGGGGGgGGGGGGkddkkkkddkGGGGGGgGGGGGGgk',
    'kdGGGGGGgGGGGGGkddkddkddkGGGGGGgGGGGGGdk',
    '.kddddddgGGGGGGkkkkkkkkkkGGGGGGgddddddk.',
    '..kkkkkkdGGGGGGGGGGGGGGGGGGGGGGdkkkkkk..',
    '.......kddddddddddddddddddddddddk.......',
    '.......kkkkkkkkkkkkkkkkkkkkkkkkkk.......',
    '........kgGGk..............kGGgk........',
    '........kgGGk..............kGGgk........',
    '.......kgGGGGk............kGGGGgk.......',
    '......kgGGGGGGk..........kGGGGGGgk......',
    '......kkkkkkkkk..........kkkkkkkkk......',
  ],
  [
    '........kkkkkkkkkkkkkkkkkkkkkkkk........',
    '.......kggggggggggggggggggggggggk.......',
    '......kgGkkkkkkkkkkkkkkkkkkkkkkGgk......',
    '......kgGkcccccccccccccccccccckGgk......',
    '......kgGkcckkkkkkkcckkkkkkkcckGgk......',
    '......kgGkckrrorrrrrrrrrrorrkckGgk......',
    '......kgGkcckkkkkkkcckkkkkkkcckGgk......',
    '......kgGkcccccccccccccccccccckGgk......',
    '..kkkkkgGkkkkkkkkkkkkkkkkkkkkkkGgkkkkk..',
    '.kgggggggGGGGGGGGGGGGGGGGGGGGGGgggggggk.',
    'kgGGGGGGgGGyyGGGGGGGGGGGGGGyyGGgGGGGGGgk',
    'kgGkkkGGgGGyyGGGGGGGGGGGGGGyyGGgGGkkkGgk',
    'kgGkrkGGgGGGGGGGGGGGGGGGGGGGGGGgGGkrkGgk',
    'kgGkkkGGgGGGGGGkkkkkkkkkkGGGGGGgGGkkkGgk',
    'kgGGGGGGgGGGGGGkddkkkkddkGGGGGGgGGGGGGgk',
    'kdGGGGGGgGGGGGGkddkddkddkGGGGGGgGGGGGGdk',
    '.kddddddgGGGGGGkkkkkkkkkkGGGGGGgddddddk.',
    '..kkkkkkdGGGGGGGGGGGGGGGGGGGGGGdkkkkkk..',
    '.......kddddddddddddddddddddddddk.......',
    '.......kkkkkkkkkkkkkkkkkkkkkkkkkk.......',
    '.......kgGGk................kGGgk.......',
    '.......kgGGk................kGGgk.......',
    '......kgGGGGk..............kGGGGgk......',
    '.....kgGGGGGGk............kGGGGGGgk.....',
    '.....kkkkkkkkk............kkkkkkkkk.....',
  ],
  [
    '........kkkkkkkkkkkkkkkkkkkkkkkk........',
    '.......kwwwwwwwwwwwwwwwwwwwwwwwwk.......',
    '......kwwkkkkkkkkkkkkkkkkkkkkkkwwk......',
    '......kwwkcccccccccccccccccccckwwk......',
    '......kwwkcckkkkkkkcckkkkkkkcckwwk......',
    '......kwwkckrrorrrrrrrrrrorrkckwwk......',
    '......kwwkcckkkkkkkcckkkkkkkcckwwk......',
    '......kwwkcccccccccccccccccccckwwk......',
    '..kkkkkwwkkkkkkkkkkkkkkkkkkkkkkwwkkkkk..',
    '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwyywwwwwwwwwwwwwwyywwwwwwwwwwk',
    'kwwkkkwwwwwyywwwwwwwwwwwwwwyywwwwwkkkwwk',
    'kwwkrkwwwwwwwwwwwwwwwwwwwwwwwwwwwwkrkwwk',
    'kwwkkkwwwwwwwwwkkkkkkkkkkwwwwwwwwwkkkwwk',
    'kwwwwwwwwwwwwwwkwwkkkkwwkwwwwwwwwwwwwwwk',
    'kwwwwwwwwwwwwwwkwwkwwkwwkwwwwwwwwwwwwwwk',
    '.kwwwwwwwwwwwwwkkkkkkkkkkwwwwwwwwwwwwwk.',
    '..kkkkkkwwwwwwwwwwwwwwwwwwwwwwwwkkkkkk..',
    '.......kwwwwwwwwwwwwwwwwwwwwwwwwk.......',
    '.......kkkkkkkkkkkkkkkkkkkkkkkkkk.......',
    '........kwwwk..............kwwwk........',
    '........kwwwk..............kwwwk........',
    '.......kwwwwwk............kwwwwwk.......',
    '......kwwwwwwwk..........kwwwwwwwk......',
    '......kkkkkkkkk..........kkkkkkkkk......',
  ],
  [
    '........kkkkkkkkkkkkkkkkkkkkkkkk........',
    '.......kggggggggggggggggggggggggk.......',
    '......kgGkkkkkkkkkkkkkkkkkkkkkkGgk......',
    '......kgGkooooooooooooooooooookGgk......',
    '......kgGkookkkkkkkookkkkkkkookGgk......',
    '......kgGkokrrorrrrrrrrrrorrkokGgk......',
    '......kgGkookkkkkkkookkkkkkkookGgk......',
    '......kgGkooooooooooooooooooookGgk......',
    '..kkkkkgGkkkkkkkkkkkkkkkkkkkkkkGgkkkkk..',
    '.kgggggggGGGGGGGGGGGGGGGGGGGGGGgggggggk.',
    'kgGGGGGGgGGrrGGGGGGGGGGGGGGrrGGgGGGGGGgk',
    'kgGkkkGGgGGrrGGGGGGGGGGGGGGrrGGgGGkkkGgk',
    'kgGkrkGGgGGGGGGGGGGGGGGGGGGGGGGgGGkrkGgk',
    'kgGkkkGGgGGGGGGkkkkkkkkkkGGGGGGgGGkkkGgk',
    'kgGGGGGGgGGGGGGkddkkkkddkGGGGGGgGGGGGGgk',
    'kdGGGGGGgGGGGGGkddkddkddkGGGGGGgGGGGGGdk',
    '.kddddddgGGGGGGkkkkkkkkkkGGGGGGgddddddk.',
    '..kkkkkkdGGGGGGGGGGGGGGGGGGGGGGdkkkkkk..',
    '.......kddddddddddddddddddddddddk.......',
    '.......kkkkkkkkkkkkkkkkkkkkkkkkkk.......',
    '........kgGGk..............kGGgk........',
    '........kgGGk..............kGGgk........',
    '.......kgGGGGk............kGGGGgk.......',
    '......kgGGGGGGk..........kGGGGGGgk......',
    '......kkkkkkkkk..........kkkkkkkkk......',
  ],
];
/** Rosto do Titã de Aço para o mapa (12x12). */
export const BOSS_ICON_TITAN: PixelArt = [
  '..kkkkkkkk..',
  '.kggggggggk.',
  '.kgkkkkkkgk.',
  '.kgkrorrrgk.',
  '.kgkkkkkkgk.',
  'kkggggggggkk',
  'kgkkGGGGkkgk',
  'kgkrGyyGrkgk',
  'kgkkGGGGkkgk',
  'kdGGGGGGGGdk',
  '.kkkddddkkk.',
  '..kk....kk..',
];

// ---------------------------------------------------------------------------
// Mundo 8: Areias Douradas
// ---------------------------------------------------------------------------

/** Areia movediça (repete em faixa e ondula devagar). */
export const QUICKSAND_ART: PixelArt = [
  'yyoyyyyyyoyyyyyy',
  'yyyyyoyyyyyyyoyy',
  'oyyyyyyyoyyyyyyy',
  'yyyuyyyyyyyyuyyy',
  'yyyyyyoyyyyyyyyo',
  'yuyyyyyyyyuyyyyy',
  'yyyyyyyyyyyyyyoy',
  'yyyoyyyuyyyyyyyy',
  'uyyyyyyyyyyyoyyy',
  'yyyyyoyyyyyyyyyy',
  'yyyyyyyyyuyyyyyu',
  'yoyyyyyyyyyyoyyy',
  'yyyyyyyuyyyyyyyy',
  'yyyuyyyyyyoyyyyy',
  'yyyyyyyyyyyyyyyy',
  'oyyyyoyyyyyyyuyy',
];
/** Cacto: faz o papel dos espinhos nas fases do deserto. */
export const CACTUS_ART: PixelArt = [
  '................',
  '......kkk.......',
  '.....ktttk......',
  '.....ktltk..kk..',
  '..kk.ktttk.ktk..',
  '.ktk.ktltk.ktk..',
  '.ktk.ktttkktlk..',
  '.ktkkktltktttk..',
  '.kltttttttttk...',
  '..kkktltttkk....',
  '.....ktttk......',
  '.....ktltk......',
  '.....ktttk......',
  '....kUuuuUk.....',
  '....kuuuuuk.....',
  '.....kkkkk......',
];
/** Rocha que o Escaravelho Dourado faz rolar. */
export const BOULDER_ART: PixelArt = [
  '...kkkkkk...',
  '..kuuuuuuk..',
  '.kuyuuuuuuk.',
  'kuuuuuUuuuuk',
  'kuyuuuuuuUuk',
  'kuuuuUuuuuuk',
  'kuuuuuuuyuuk',
  'kuUuuuuuuuuk',
  '.kuuuuuUuuk.',
  '..kuuuuuuk..',
  '...kkkkkk...',
  '............',
];
/** Escaravelho Dourado, chefe do Mundo 8, visto de lado e virado para a esquerda (36x23, desenhado 2x):
 * carapaça em cúpula com sulcos e faixa azul de amuleto, cabeça em pá serrilhada e seis patas.
 * 0 parado, 1 andando, 2 dano, 3 furioso. */
export const SCARAB_FRAMES: PixelArt[] = [
  [
    '....................kkkkkkk.........',
    '..................kkyyyyyyykk.......',
    '.................kyywwyyyyyyykk.....',
    '................kywwwwyyyyyyyyyk....',
    '..........kkk..kywwwooyyyoooyyyyk...',
    '........kkyyykkywwooyyyyyyyyoyyyyk..',
    '.......kyyyyyyykwoyyyyyyyyyyyoyyyk..',
    '......kywwwwwyyykyyyyoooooyyyyoyyyk.',
    '......kywwwwwyyyokyyoyyyyyooyyyoyyk.',
    '.....kyyyyyyyyyyykyoyyyyyyyooyyoyyyk',
    '.....kyyyyyyyyyyyykyyyyyyyyyoyyoyyyk',
    '...kkkyyyyyyyyyyyykyyyyyyyyyoyyyyyyk',
    '.kkywkyyyyyyyyyyyykyyyyyyyyyyyyyyyyk',
    'kyyywryyyyyyyyyyykyyyyyyyyyyyyyyyyyk',
    'kyyyyyyooooooooookoooooooooooooooook',
    'koyoyoyoooooooookBBBBBBBBBBBBBBBBBBk',
    '.kkkkkkkoooooookooooooooooooooooook.',
    '........kUkkkukkkUkkkkkkkkkkkUkkkk..',
    '.......kUk.kuk..kUk..........kUk....',
    '......kUUk.kuk.kUUk..........kUUk...',
    '....kkUkk.kuk.kkUk............kkUkk.',
    '...kUUk...kukkUUk...............kUUk',
    '....kk.....k..kk.................kk.',
  ],
  [
    '....................kkkkkkk.........',
    '..................kkyyyyyyykk.......',
    '.................kyywwyyyyyyykk.....',
    '................kywwwwyyyyyyyyyk....',
    '..........kkk..kywwwooyyyoooyyyyk...',
    '........kkyyykkywwooyyyyyyyyoyyyyk..',
    '.......kyyyyyyykwoyyyyyyyyyyyoyyyk..',
    '......kywwwwwyyykyyyyoooooyyyyoyyyk.',
    '......kywwwwwyyyokyyoyyyyyooyyyoyyk.',
    '.....kyyyyyyyyyyykyoyyyyyyyooyyoyyyk',
    '.....kyyyyyyyyyyyykyyyyyyyyyoyyoyyyk',
    '...kkkyyyyyyyyyyyykyyyyyyyyyoyyyyyyk',
    '.kkywkyyyyyyyyyyyykyyyyyyyyyyyyyyyyk',
    'kyyywryyyyyyyyyyykyyyyyyyyyyyyyyyyyk',
    'kyyyyyyooooooooookoooooooooooooooook',
    'koyoyoyoooooooookBBBBBBBBBBBBBBBBBBk',
    '.kkkkkkkoooooookooooooooooooooooook.',
    '........kUkkkkkkkUkkkkkukkkkkUkkkk..',
    '........kUk......kUk..kuk...kUk.....',
    '.......kUUk......kUUk..kuk..kUUk....',
    '......kkUk........kUk..kuk...kUkk...',
    '.....kUUk.........kUUk..kuk...kUUk..',
    '......kk...........kk....k.....kk...',
  ],
  [
    '....................kkkkkkk.........',
    '..................kkwwwwwwwkk.......',
    '.................kwwwwwwwwwwwkk.....',
    '................kwwwwwwwwwwwwwwk....',
    '..........kkk..kwwwwwwwwwwwwwwwwk...',
    '........kkwwwkkwwwwwwwwwwwwwwwwwwk..',
    '.......kwwwwwwwkwwwwwwwwwwwwwwwwwk..',
    '......kwwwwwwwwwkwwwwwwwwwwwwwwwwwk.',
    '......kwwwwwwwwwwkwwwwwwwwwwwwwwwwk.',
    '.....kwwwwwwwwwwwkwwwwwwwwwwwwwwwwwk',
    '.....kwwwwwwwwwwwwkwwwwwwwwwwwwwwwwk',
    '...kkkwwwwwwwwwwwwkwwwwwwwwwwwwwwwwk',
    '.kkwwkwwwwwwwwwwwwkwwwwwwwwwwwwwwwwk',
    'kwwwwwwwwwwwwwwwwkwwwwwwwwwwwwwwwwwk',
    'kwwwwwwwwwwwwwwwwkwwwwwwwwwwwwwwwwwk',
    'kwwwwwwwwwwwwwwwkwwwwwwwwwwwwwwwwwwk',
    '.kkkkkkkwwwwwwwkwwwwwwwwwwwwwwwwwwk.',
    '........kwkkkwkkkwkkkkkkkkkkkwkkkk..',
    '.......kwk.kwk..kwk..........kwk....',
    '......kwwk.kwk.kwwk..........kwwk...',
    '....kkwkk.kwk.kkwk............kkwkk.',
    '...kwwk...kwkkwwk...............kwwk',
    '....kk.....k..kk.................kk.',
  ],
  [
    '....................kkkkkkk.........',
    '..................kkyyyyyyykk.......',
    '.................kyyooyyyyyyykk.....',
    '................kyooooyyyyyyyyyk....',
    '..........kkk..kyoooooyyyoooyyyyk...',
    '........kkyyykkyooooyyyyyyyyoyyyyk..',
    '.......kyyyyyyykooyyyyyyyyyyyoyyyk..',
    '......kyoooooyyykyyyyoooooyyyyoyyyk.',
    '......kyoooooyyyokyyoyyyyyooyyyoyyk.',
    '.....kyyyyyyyyyyykyoyyyyyyyooyyoyyyk',
    '.....kyyyyyyyyyyyykyyyyyyyyyoyyoyyyk',
    '...kkkyyyyyyyyyyyykyyyyyyyyyoyyyyyyk',
    '.kkyrkyyyyyyyyyyyykyyyyyyyyyyyyyyyyk',
    'kyyyrryyyyyyyyyyykyyyyyyyyyyyyyyyyyk',
    'kyyyyyyooooooooookoooooooooooooooook',
    'koyoyoyoooooooookBBBBBBBBBBBBBBBBBBk',
    '.kkkkkkkoooooookooooooooooooooooook.',
    '........kUkkkukkkUkkkkkkkkkkkUkkkk..',
    '.......kUk.kuk..kUk..........kUk....',
    '......kUUk.kuk.kUUk..........kUUk...',
    '....kkUkk.kuk.kkUk............kkUkk.',
    '...kUUk...kukkUUk...............kUUk',
    '....kk.....k..kk.................kk.',
  ],
];
/** Escaravelho Dourado de lado para o mapa (12x12). */
export const BOSS_ICON_SCARAB: PixelArt = [
  '............',
  '.....kkkkk..',
  '...kkyywyyk.',
  '..kyywyyyyyk',
  '.kkkyyyyoyyk',
  'kyykyyyoyyyk',
  'kwykyyoyyyyk',
  'kyyykyyyyyok',
  'koyokBBBBBBk',
  '.kkkkkkkkkk.',
  '..kU.kU..kU.',
  '.kU..kU...kU',
];

// ---------------------------------------------------------------------------
// Mundo 9: Vale Assombrado
// ---------------------------------------------------------------------------
/** Bloco azul da lua (fase 0): sólido com número par de pulos. */
export const SWITCH_BLUE_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kBBBBBBBBBBBBBBk',
  'kBbbbbbbbbbbbbnk',
  'kBbnbbbbbbbbnbnk',
  'kBbbbbbcccbbbbnk',
  'kBbbbbccbbbbbbnk',
  'kBbbbccbbbbbbbnk',
  'kBbbbccbbbbbbbnk',
  'kBbbbccbbbbbbbnk',
  'kBbbbccbbbbbbbnk',
  'kBbbbbccbbbbbbnk',
  'kBbbbbbcccbbbbnk',
  'kBbnbbbbbbbbnbnk',
  'kBbbbbbbbbbbbbnk',
  'kBnnnnnnnnnnnnnk',
  'kkkkkkkkkkkkkkkk',
];
/** Bloco laranja da chama (fase 1): sólido com número ímpar de pulos. */
export const SWITCH_ORANGE_ART: PixelArt = [
  'kkkkkkkkkkkkkkkk',
  'kyyyyyyyyyyyyyyk',
  'kyoooooooooooork',
  'kyoroooooooorork',
  'kyoooooowooooork',
  'kyooooowwooooork',
  'kyooooowwwoooork',
  'kyoooowwwwoooork',
  'kyoooowwowwooork',
  'kyoooowooowooork',
  'kyoooowwowwooork',
  'kyooooowwwoooork',
  'kyoroooooooorork',
  'kyoooooooooooork',
  'kyrrrrrrrrrrrrrk',
  'kkkkkkkkkkkkkkkk',
];
/** Contorno tracejado de um bloco vazado. */
export const SWITCH_BLUE_OFF_ART: PixelArt = [
  'BB..BB..BB..BB.B',
  'B..............B',
  '................',
  '................',
  'B..............B',
  'B..............B',
  '................',
  '................',
  'B..............B',
  'B..............B',
  '................',
  '................',
  'B..............B',
  'B..............B',
  '................',
  'BB..BB..BB..BB..',
];
export const SWITCH_ORANGE_OFF_ART: PixelArt = [
  'yy..yy..yy..yy.y',
  'y..............y',
  '................',
  '................',
  'y..............y',
  'y..............y',
  '................',
  '................',
  'y..............y',
  'y..............y',
  '................',
  '................',
  'y..............y',
  'y..............y',
  '................',
  'yy..yy..yy..yy..',
];
/** Fantasminha que atravessa paredes (2 quadros). */
export const WISP_FRAMES: PixelArt[] = [
  [
    '....cccc....',
    '..ccwwwwcc..',
    '.cwwwwwwwwc.',
    '.cwkkwwkkwc.',
    'cwwkkwwkkwwc',
    'cwwwwwwwwwwc',
    'cwwwwkkwwwwc',
    'cwwwwwwwwwwc',
    'cwwwwwwwwwwc',
    'cwcwwcwwcwwc',
    'c..cc.cc.cc.',
    '............',
  ],
  [
    '....cccc....',
    '..ccwwwwcc..',
    '.cwwwwwwwwc.',
    '.cwkkwwkkwc.',
    'cwwkkwwkkwwc',
    'cwwwwwwwwwwc',
    'cwwwwkkwwwwc',
    'cwwwwwwwwwwc',
    'cwwwwwwwwwwc',
    'cwwcwwcwwcwc',
    '.cc.cc.cc..c',
    '............',
  ],
];
/** Chama fantasma lançada pelo Barão Espectral. */
export const GHOSTFIRE_ART: PixelArt = [
  '...c....',
  '..cwc...',
  '..cwwc..',
  '.cwwwwc.',
  '.cwBBwc.',
  'cwBBBBwc',
  '.cwBBwc.',
  '..cccc..',
];
/** Barão Espectral, chefe do Mundo 9 (26x30, desenhado 2x). 0 parado, 1 flutuando, 2 dano, 3 furioso. */
export const BARON_FRAMES: PixelArt[] = [
  [
    '..........kkkkkk..........',
    '..........kddddk..........',
    '..........kddddk..........',
    '..........kddddk..........',
    '..........krrrrk..........',
    '.......kkkkkkkkkkkk.......',
    '.........kwwwwwwk.........',
    '........kwwwwwwwwk........',
    '.......kwwkkwwkkwwk.......',
    '.......kwwkcwwkcwwk.......',
    '.......kwwwwwwwwwwk.......',
    '.......kwkkkwwkkkwk.......',
    '.......kwwwkkkkwwwk.......',
    '........kwwwwwwwwk........',
    '.......kppkwwwwkppk.......',
    '......kpppnkkkkpppnk......',
    '.....kpppppppppppppnk.....',
    '....kpppprpppppppppnk..kk.',
    '....kppprrrppppppppnkkkyk.',
    '...kpppprppppppppppnkkywyk',
    '...kppppppppppppppppnkywyk',
    '...kpppppppppppppppppnkyk.',
    '..kppppppppppppppppppnkk..',
    '..kpppppppppppppppppppnk..',
    '..kppppppppppppppppppppnk.',
    '.kpppppppppppppppppppppnk.',
    '.kppppppppppppppppppppppnk',
    '.kpp.kppk.kppk.kppk.kppk.k',
    '.kk...kk...kk...kk...kk...',
    '..........................',
  ],
  [
    '..........kkkkkk..........',
    '..........kddddk..........',
    '..........kddddk..........',
    '..........kddddk..........',
    '..........krrrrk..........',
    '.......kkkkkkkkkkkk.......',
    '.........kwwwwwwk.........',
    '........kwwwwwwwwk........',
    '.......kwwkkwwkkwwk.......',
    '.......kwwkcwwkcwwk.......',
    '.......kwwwwwwwwwwk.......',
    '.......kwkkkwwkkkwk.......',
    '.......kwwwkkkkwwwk.......',
    '........kwwwwwwwwk........',
    '.......kppkwwwwkppk.......',
    '......kpppnkkkkpppnk......',
    '.....kpppppppppppppnk.....',
    '....kpppprpppppppppnk..kk.',
    '....kppprrrppppppppnkkkyk.',
    '...kpppprppppppppppnkkywyk',
    '...kppppppppppppppppnkywyk',
    '...kpppppppppppppppppnkyk.',
    '..kppppppppppppppppppnkk..',
    '..kpppppppppppppppppppnk..',
    '..kppppppppppppppppppppnk.',
    '.kpppppppppppppppppppppnk.',
    '.kppppppppppppppppppppppnk',
    '.kp.kppk.kppk.kppk.kppk.kk',
    '.k...kk...kk...kk...kk....',
    '..........................',
  ],
  [
    '..........kkkkkk..........',
    '..........kwwwwk..........',
    '..........kwwwwk..........',
    '..........kwwwwk..........',
    '..........kwwwwk..........',
    '.......kkkkkkkkkkkk.......',
    '.........kwwwwwwk.........',
    '........kwwwwwwwwk........',
    '.......kwwkkwwkkwwk.......',
    '.......kwwkwwwkwwwk.......',
    '.......kwwwwwwwwwwk.......',
    '.......kwkkkwwkkkwk.......',
    '.......kwwwkkkkwwwk.......',
    '........kwwwwwwwwk........',
    '.......kwwkwwwwkwwk.......',
    '......kwwwwkkkkwwwwk......',
    '.....kwwwwwwwwwwwwwwk.....',
    '....kwwwwwwwwwwwwwwwk..kk.',
    '....kwwwwwwwwwwwwwwwkkkwk.',
    '...kwwwwwwwwwwwwwwwwkkwwwk',
    '...kwwwwwwwwwwwwwwwwwkwwwk',
    '...kwwwwwwwwwwwwwwwwwwkwk.',
    '..kwwwwwwwwwwwwwwwwwwwkk..',
    '..kwwwwwwwwwwwwwwwwwwwwk..',
    '..kwwwwwwwwwwwwwwwwwwwwwk.',
    '.kwwwwwwwwwwwwwwwwwwwwwwk.',
    '.kwwwwwwwwwwwwwwwwwwwwwwwk',
    '.kww.kwwk.kwwk.kwwk.kwwk.k',
    '.kk...kk...kk...kk...kk...',
    '..........................',
  ],
  [
    '..........kkkkkk..........',
    '..........kddddk..........',
    '..........kddddk..........',
    '..........kddddk..........',
    '..........krrrrk..........',
    '.......kkkkkkkkkkkk.......',
    '.........kwwwwwwk.........',
    '........kwwwwwwwwk........',
    '.......kwwkkwwkkwwk.......',
    '.......kwwkrwwkrwwk.......',
    '.......kwwwwwwwwwwk.......',
    '.......kwkkkwwkkkwk.......',
    '.......kwwwkkkkwwwk.......',
    '........kwwwwwwwwk........',
    '.......kppkwwwwkppk.......',
    '......kpppnkkkkpppnk......',
    '.....kpppppppppppppnk.....',
    '....kpppprpppppppppnk..kk.',
    '....kppprrrppppppppnkkkyk.',
    '...kpppprppppppppppnkkywyk',
    '...kppppppppppppppppnkywyk',
    '...kpppppppppppppppppnkyk.',
    '..kppppppppppppppppppnkk..',
    '..kpppppppppppppppppppnk..',
    '..kppppppppppppppppppppnk.',
    '.kpppppppppppppppppppppnk.',
    '.kppppppppppppppppppppppnk',
    '.kpp.kppk.kppk.kppk.kppk.k',
    '.kk...kk...kk...kk...kk...',
    '..........................',
  ],
];
/** Rosto do Barão Espectral para o mapa (12x12). */
export const BOSS_ICON_BARON: PixelArt = [
  '..kkkkkk....',
  '..kddddk....',
  '..krrrrk....',
  'kkkkkkkkkk..',
  '.kwwwwwwk...',
  'kwkcwwkcwk..',
  'kwwwwwwwwk..',
  'kwkkkkkkwk..',
  '.kwwwwwwk...',
  'kpppppppppk.',
  'kppppppppppk',
  'kpkpkpkpkpk.',
];

// ---------------------------------------------------------------------------
// Mundo 10: Reino Doce
// ---------------------------------------------------------------------------
/** Bloco de gelatina: quem cai em cima quica. */
export const JELLY_ART: PixelArt = [
  '.kkkkkkkkkkkkkk.',
  'kwwlllllllllllTk',
  'kwllllllllllllTk',
  'klllwlllllllllTk',
  'kllwlllllllllltk',
  'klllllllllllltTk',
  'klllllllllllltTk',
  'kllllllllllllttk',
  'klllllllllllltTk',
  'kllllllllllltttk',
  'klllllllllllttTk',
  'kllllllllllltTTk',
  'klllllllllltttTk',
  'kltlllllltttttTk',
  'kTttttttttttTTTk',
  '.kkkkkkkkkkkkkk.',
];
/** Nuvem de algodão-doce (16x8, repetida na largura da plataforma). */
export const COTTON_ART: PixelArt = [
  '..ww....ww..ww..',
  '.wwwwwwwwwwwwww.',
  'wwwwwwwwwwwwwwww',
  'wwwwwwgwwwwwwgww',
  'wwgwwwwwwwgwwwww',
  '.wwwwwwwwwwwwww.',
  '..gg.gggg..ggg..',
  '................',
];
/** Bala de goma cuspida pelo Rei Pudim. */
export const GUMDROP_ART: PixelArt = [
  '..kk..',
  '.kryk.',
  'krrrrk',
  'krrrrk',
  '.kkkk.',
  '......',
];
/** Rei Pudim, chefe do Mundo 10 (30x26, desenhado 2x). 0 parado, 1 esmagado (pousando), 2 dano, 3 furioso. */
export const PUDDING_FRAMES: PixelArt[] = [
  [
    '.................t............',
    '..............kkt.............',
    '.............krrk.............',
    '............krwrk.............',
    '............krrrk.............',
    '.........kkkkkkkkkkkk.........',
    '........kuuoouuuuuuuuk........',
    '........kuuuuuuuuuuuuk........',
    '.......kuuuuuuuuuuuuuuk.......',
    '.......kyuyyuyyuyyuyouk.......',
    '......kyyuyyuyyuyyuoyuok......',
    '......kyyuyyuyyyyyuoyuok......',
    '......kyyoykuyyyyykoyook......',
    '.....kyyoyykwyyyyykwyyook.....',
    '.....kywoyyyyyyyyyoyyyook.....',
    '....kywoyyoyyyyyyoyyoyyook....',
    '....kywoyyyyykkkkkyyyyyook....',
    '....kyyoyyyyyyrryoyyyyyook....',
    '...kyyoyyyyyyyyyoyyyyyyyook...',
    '...kyyoyyyyyyyyyoyyyyyyyook...',
    '..kyyoyyyyyyyyyoyyyyyyyyyook..',
    '..kyyoyyyyyyyyyoyyyyyyyyyook..',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
    '.kggggggggggggggggggggggggggk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '..............................',
  ],
  [
    '..............................',
    '..............................',
    '.................t............',
    '..............kkt.............',
    '.............krrk.............',
    '............krwrk.............',
    '............krrrk.............',
    '.........kkkkkkkkkkkk.........',
    '........kuuoouuuuuuuuk........',
    '........kuuuuuuuuuuuuk........',
    '.......kuuuuuuuuuuuuuuk.......',
    '.......kyuyyuyyuyyuyouk.......',
    '......kyyuyyuyyuyyuoyuok......',
    '......kyyuyyuyyyyyuoyuok......',
    '......kyyoykuyyyyykoyook......',
    '.....kyyoyykwyyyyykwyyook.....',
    '.....kywoyyyyyyyyyoyyyook.....',
    '....kywoyyoyyyyyyoyyoyyook....',
    '....kywoyyyyykkkkkyyyyyook....',
    '....kyyoyyyyyyrryoyyyyyook....',
    '...kyyoyyyyyyyyyoyyyyyyyook...',
    '...kyyoyyyyyyyyyoyyyyyyyook...',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
    '.kggggggggggggggggggggggggggk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '..............................',
  ],
  [
    '.................t............',
    '..............kkt.............',
    '.............krrk.............',
    '............krwrk.............',
    '............krrrk.............',
    '.........kkkkkkkkkkkk.........',
    '........kwwwwwwwwwwwwk........',
    '........kwwwwwwwwwwwwk........',
    '.......kwwwwwwwwwwwwwwk.......',
    '.......kwwwwwwwwwwwwwwk.......',
    '......kwwwwwwwwwwwwwwwwk......',
    '......kwwwwwwwwwwwwwwwwk......',
    '......kwwwwkwwwwwwkwwwwk......',
    '.....kwwwwwkwwwwwwkwwwwwk.....',
    '.....kwwwwwwwwwwwwwwwwwwk.....',
    '....kwwwwwwwwwwwwwwwwwwwwk....',
    '....kwwwwwwwwkkkkkwwwwwwwk....',
    '....kwwwwwwwwwrrwwwwwwwwwk....',
    '...kwwwwwwwwwwwwwwwwwwwwwwk...',
    '...kwwwwwwwwwwwwwwwwwwwwwwk...',
    '..kwwwwwwwwwwwwwwwwwwwwwwwwk..',
    '..kwwwwwwwwwwwwwwwwwwwwwwwwk..',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
    '.kggggggggggggggggggggggggggk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '..............................',
  ],
  [
    '.................t............',
    '..............kkt.............',
    '.............krrk.............',
    '............krwrk.............',
    '............krrrk.............',
    '.........kkkkkkkkkkkk.........',
    '........kuuoouuuuuuuuk........',
    '........kuuuuuuuuuuuuk........',
    '.......kuuuuuuuuuuuuuuk.......',
    '.......kouoouoouoouoruk.......',
    '......koouoouoouoourourk......',
    '......koouoouooooourourk......',
    '......koorokuoooookrorrk......',
    '.....koorookroooookroorrk.....',
    '.....koyrooooooooorooorrk.....',
    '....koyrooooooooorooooorrk....',
    '....koyroooookkkkkooooorrk....',
    '....kooroooooorrorooooorrk....',
    '...koorooooooooorooooooorrk...',
    '...koorooooooooorooooooorrk...',
    '..koorooooooooorooooooooorrk..',
    '..koorooooooooorooooooooorrk..',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
    '.kggggggggggggggggggggggggggk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '..............................',
  ],
];
/** Rosto do Rei Pudim para o mapa (12x12). */
export const BOSS_ICON_PUDDING: PixelArt = [
  '.....kkt....',
  '....krwk....',
  '....krrk....',
  '...kuuuuk...',
  '..kuyuyuuk..',
  '..kykyykyok.',
  '.kyyyyyyyok.',
  '.kyykkkyyok.',
  'kyyyyyyyyook',
  'kkkkkkkkkkkk',
  '.kgggggggggk',
  '..kkkkkkkkk.',
];

// ---------------------------------------------------------------------------
// Chefe opcional do Vale Vulcânico: Salamandra de Magma
// ---------------------------------------------------------------------------

/** Salamandra de Magma (32x16, desenhada em escala 2): andando (2), rugido, esfriada e virada. */
export const MAGMA_FRAMES: PixelArt[] = [
  [
    '................................',
    '................................',
    '................................',
    '......................kkkkk.....',
    '.....................kyrrrrkk...',
    '..............kkkkkkkrrrrwwkrk..',
    '...........kkkrryrrrrrrrrwkkrrk.',
    'kkk......kkrrrrrrrryrrrrrrrrrrk.',
    'kyrk...kkryrrrrrrrrrrrrrrrrrrrk.',
    '.kyrkkkrrrrrrryrrrrrrrrrrkkkkk..',
    '..kkrrrrrrrrrrrrrrrrrrrrooooook.',
    '....kkkooooooooooooooooookkkkk..',
    '......kkoooooooooooooookk.......',
    '.......kkrkkkkkkkkkkrkkk........',
    '......krrk.........krrk.........',
    '......kkkk.........kkkk.........',
  ],
  [
    '................................',
    '................................',
    '................................',
    '......................kkkkk.....',
    '.....................kyrrrrkk...',
    '..............kkkkkkkrrrrwwkrk..',
    '...........kkkrryrrrrrrrrwkkrrk.',
    'kkk......kkrrrrrrrryrrrrrrrrrrk.',
    'kyrk...kkryrrrrrrrrrrrrrrrrrrrk.',
    '.kyrkkkrrrrrrryrrrrrrrrrrkkkkk..',
    '..kkrrrrrrrrrrrrrrrrrrrrooooook.',
    '....kkkooooooooooooooooookkkkk..',
    '......kkoooooooooooooookk.......',
    '.........kkrkkkkkkkkkkkrk.......',
    '........krrk..........krrk......',
    '........kkkk..........kkkk......',
  ],
  [
    '................................',
    '................................',
    '......................kkkkk.....',
    '.....................kyrrrrkk...',
    '..............kkkkkkkrrrrwwkrk..',
    '...........kkkrryrrrrrrrrwkkrrk.',
    'kkk......kkrrrrrrrryrrrrrrkkkkk.',
    'kyrk...kkryrrrrrrrrrrrrrrkwkwk..',
    '.kyrkkkrrrrrrryrrrrrrrrrrkrrrrk.',
    '..kkrrrrrrrrrrrrrrrrrrrrkrrrrrk.',
    '....kkkoooooooooooooooookwkwkk..',
    '......kkoooooooooooooookkoooook.',
    '.......kkrkkkkkkkkkkrkk.kkkkk...',
    '......krrk.........krrk.........',
    '......krrk.........krrk.........',
    '......kkkk.........kkkk.........',
  ],
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '......................kkkkk.....',
    '..............kkkkkkkkGddddkk...',
    '...........kkkdGddddddddkwkkdk..',
    'kkk......kkddddddddGddddwkwddk..',
    'kGdk...kkdGddddddddddddddddddk..',
    '.kGdkkkddddddGddddddddddkkkkk...',
    '..kkddddddddddddddddddddugrrk...',
    '....kkkuuuuuuuuuuuuuuuuukkrk....',
    '......kkuuuuuuuuuuuuuuukk.k.....',
    '.....kkdkkkkkkkkkkkkkdkk........',
    '....kddk...........kddk.........',
  ],
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '.......krk.krk......krk.krk.....',
    '........kk.kk........kk.kk......',
    '......kkoooooooooooooookk.......',
    '....kkkoooooooooooooooookkkkk...',
    '..kkrrrrrrrrrrrrrrrrrrrrooooook.',
    '.kyrkkkrrrrrrryrrrrrrrrrrrwkwrk.',
    'kyrk...kkryrrrrrrrrrrrrrrkwkwrk.',
    'kkk......kkrrrrrrrryrrrrrrrrrrk.',
    '...........kkkrryrrrrrrrrrkkkk..',
    '..............kkkkkkkkkkkk......',
  ],
];

/** Poça de lava deixada no rastro da salamandra (16x6). */
export const MAGMA_POOL_ART: PixelArt = [
  '....kkkkkkkk....',
  '..kkryyoyyork...',
  '.krooyyyyooork..',
  'kroooooyoooooork',
  'krrrooooooorrrrk',
  '.kkkkkkkkkkkkkk.',
];

/** Bolha de lava cuspida durante a maré (6x6). */
export const MAGMA_BALL_ART: PixelArt = ['.kkkk.', 'kyyork', 'kyoork', 'koorrk', 'korrrk', '.kkkk.'];

/** Gota de lava que pinga do teto (4x6). */
export const MAGMA_DRIP_ART: PixelArt = ['.kk.', '.ok.', 'koyk', 'koyk', 'kork', '.kk.'];

/** Ícone da salamandra (troféu, arena dos chefes). */
export const BOSS_ICON_MAGMA: PixelArt = [
  '............',
  '....kkkkk...',
  '...kyrrrrkk.',
  '..krrrrwwkrk',
  '.krrrrrwkkrk',
  'krryrrrrrrrk',
  'krrrrrrkkkk.',
  'krrrrrooook.',
  '.kooookkkk..',
  '..kkkkk.....',
  '............',
  '............',
];
