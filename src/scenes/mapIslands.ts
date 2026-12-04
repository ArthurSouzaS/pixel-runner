import type { Biome, IslandSpec } from '../gfx/islandPainter';

/** Terrenos de cada ilha do mapa (cores por altura, penhasco e textura do chão). */
const EARTH_CLIFF = [0x8b5a3c, 0x8b5a3c, 0x5e3a28, 0x3d2418];
const DARK_CLIFF = [0x333c57, 0x262b40, 0x1a1c2c];

const MEADOW: Biome = {
  beach: [0xffe2a0, 0xffcd75, 0xe8b07a],
  beachWidth: 0.09,
  bands: [
    { to: 0.36, c: [0xb8f080, 0x7bd060, 0x38b764] },
    { to: 0.66, c: [0x7bd060, 0x38b764, 0x257179] },
    { to: 0.95, c: [0x94b0c2, 0x566c86, 0x333c57] },
    { to: 9, c: [0xf4f4f4, 0xf4f4f4, 0xc4cfdb] },
  ],
  cliff: EARTH_CLIFF,
  pattern: 'grass',
  rim: 0xffe2a0,
};

const SKY: Biome = {
  bands: [
    { to: 0.45, c: [0xf4f4f4, 0xe4ecf2, 0xc4cfdb] },
    { to: 0.62, c: [0xe4ecf2, 0xc4cfdb, 0x94b0c2] },
    { to: 0.92, c: [0x9a5a9a, 0x7b3f7b, 0x5d275d] },
    { to: 9, c: [0xf4f4f4, 0xe4ecf2, 0xc4cfdb] },
  ],
  cliff: [0x94b0c2, 0x566c86, 0x333c57, 0x29366f],
  drips: 0xf4f4f4,
  rim: 0xf4f4f4,
};

const SPACE: Biome = {
  bands: [{ to: 9, c: [0x333c57, 0x29366f, 0x1a1c2c] }],
  cliff: [],
  cliffH: 0,
  halo: false,
  pattern: 'nebula',
  rim: 0x73eff7,
};

const VOLCANO: Biome = {
  bands: [
    { to: 0.4, c: [0x8b5a3c, 0x5e3a28, 0x3d2418] },
    { to: 0.7, c: [0x6b4a3a, 0x4a2e20, 0x2a1a12] },
    { to: 1.05, c: [0x566c86, 0x333c57, 0x1a1c2c] },
    { to: 9, c: [0x94b0c2, 0x566c86, 0x333c57] },
  ],
  cliff: [0x3d2418, 0x2a1a12, 0x2a1a12, 0x1a1c2c],
  pattern: 'ash',
  rim: 0x8b5a3c,
};

const CRYSTAL: Biome = {
  bands: [
    { to: 0.42, c: [0x7b3f7b, 0x5d275d, 0x3d1f45] },
    { to: 9, c: [0x5d275d, 0x3d1f45, 0x29193a] },
  ],
  cliff: [0x29366f, 0x29366f, 0x1f2550, 0x1a1c2c],
  pattern: 'grass',
  rim: 0xd9a0ff,
};

const FOREST: Biome = {
  bands: [
    { to: 0.4, c: [0x38b764, 0x2a9a5a, 0x257179] },
    { to: 9, c: [0x2a9a5a, 0x257179, 0x1d5560] },
  ],
  cliff: EARTH_CLIFF,
  pattern: 'grass',
  rim: 0xa7f070,
};

const FORTRESS: Biome = {
  bands: [{ to: 9, c: [0x94b0c2, 0x566c86, 0x333c57] }],
  cliff: DARK_CLIFF,
  pattern: 'metal',
  rim: 0xc4cfdb,
};

const DESERT: Biome = {
  bands: [
    { to: 0.42, c: [0xffe2a0, 0xffcd75, 0xe8b07a] },
    { to: 9, c: [0xffcd75, 0xe8b07a, 0xc99a5a] },
  ],
  cliff: [0xe8b07a, 0xc99a5a, 0xe8b07a, 0xc99a5a, 0x8b5a3c],
  cliffH: 8,
  pattern: 'dunes',
  rim: 0xfff0c0,
};

const HAUNTED: Biome = {
  bands: [
    { to: 0.4, c: [0x2f8a8a, 0x257179, 0x1d4a50] },
    { to: 9, c: [0x257179, 0x1d4a50, 0x163a40] },
  ],
  cliff: DARK_CLIFF,
  pattern: 'grass',
  rim: 0x5aa0a0,
};

const SWEETS: Biome = {
  bands: [{ to: 9, c: [0xffc4e1, 0xff9ecb, 0xe07bb0] }],
  cliff: [0xe8b07a, 0x8b5a3c, 0xf4f4f4, 0x8b5a3c, 0xe8b07a],
  cliffH: 9,
  drips: 0xff9ecb,
  pattern: 'sprinkles',
  rim: 0xffe0f0,
};

const MIST: Biome = {
  beach: [0xe4ecf2, 0xc4cfdb, 0x94b0c2],
  beachWidth: 0.08,
  bands: [
    { to: 0.4, c: [0x8fbf9a, 0x6fae8a, 0x4f8a6e] },
    { to: 0.75, c: [0xc9bde6, 0x8f80b8, 0x5e5384] },
    { to: 9, c: [0xf4f4f4, 0xe4ecf2, 0xc9bde6] },
  ],
  cliff: [0x8f80b8, 0x5e5384, 0x5e5384, 0x2e2648],
  pattern: 'grass',
  rim: 0xe4ecf2,
};

const MYSTERY: Biome = {
  bands: [{ to: 9, c: [0x566c86, 0x333c57, 0x29366f] }],
  cliff: [0x333c57, 0x1a1c2c],
  alpha: 0.55,
};

export const ISLANDS: readonly IslandSpec[] = [
  { key: 'isle-1', cx: 90, cy: 140, rx: 78, ry: 60, seed: 1, biome: MEADOW, bumps: [{ x: 131, y: 106, r: 30, h: 1.1, ridges: 5 }, { x: 52, y: 128, r: 18, h: 0.18 }] },
  { key: 'isle-2', cx: 250, cy: 114, rx: 68, ry: 50, seed: 2, biome: SKY, bumps: [{ x: 296, y: 106, r: 22, h: 1.0, ridges: 4 }], lakes: [{ x: 240, y: 121, rx: 18, ry: 9, kind: 'ice' }] },
  { key: 'isle-3', cx: 404, cy: 128, rx: 62, ry: 74, seed: 3, biome: SPACE },
  { key: 'isle-4', cx: 556, cy: 136, rx: 62, ry: 70, seed: 6, biome: VOLCANO, bumps: [{ x: 590, y: 102, r: 32, h: 1.2, ridges: 6, crater: 0.2 }], lakes: [{ x: 522, y: 112, rx: 17, ry: 9, kind: 'lava' }] },
  { key: 'isle-5', cx: 712, cy: 142, rx: 60, ry: 64, seed: 4, biome: CRYSTAL, bumps: [{ x: 752, y: 108, r: 22, h: 0.5, ridges: 5 }] },
  { key: 'isle-6', cx: 868, cy: 140, rx: 58, ry: 64, seed: 5, biome: FOREST, bumps: [{ x: 904, y: 108, r: 22, h: 0.3 }], lakes: [{ x: 842, y: 112, rx: 13, ry: 7, kind: 'water' }] },
  { key: 'isle-7', cx: 1028, cy: 140, rx: 58, ry: 64, seed: 3, biome: FORTRESS },
  { key: 'isle-8', cx: 1188, cy: 140, rx: 58, ry: 64, seed: 2, biome: DESERT, lakes: [{ x: 1206, y: 113, rx: 10, ry: 5, kind: 'water' }] },
  { key: 'isle-9', cx: 1348, cy: 140, rx: 58, ry: 64, seed: 4, biome: HAUNTED },
  { key: 'isle-10', cx: 1508, cy: 140, rx: 58, ry: 64, seed: 6, biome: SWEETS },
  { key: 'isle-11', cx: 1668, cy: 140, rx: 58, ry: 64, seed: 8, biome: MIST, bumps: [{ x: 1700, y: 104, r: 26, h: 1.0, ridges: 5 }] },
  { key: 'isle-mystery', cx: 1824, cy: 140, rx: 56, ry: 62, seed: 7, biome: MYSTERY },
];
