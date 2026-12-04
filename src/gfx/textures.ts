import { createColossusSheet } from './colossusArt';
import { ensurePixSkin } from './skins';
import { REFLEXO_COLORS } from '../story/story';
import { BASE_HEIGHT, BASE_WIDTH, gameSizeFor } from '../logic/viewport';
import { createMistTextures } from './mistArt';
import { isTouchDevice } from '../input/touchState';
import Phaser from 'phaser';
import type { LevelTheme, ThemeKey } from '../levels/types';
import { TILE_SIZE } from '../logic/levelParser';
import { hex, PALETTE } from './palette';
import { createCanvasTexture, createSheet, drawArt, seededRandom } from './pixelArt';
import {
  BAT_FRAMES,
  BOSS_FRAMES,
  BULLET_ART,
  CHECKPOINT_FRAMES,
  COIN_FRAMES,
  HEART_ART,
  PREITEM_LIFE_ART,
  PREITEM_MAGNET_ART,
  PREITEM_SHIELD_ART,
  HOPPER_FRAMES,
  LOCK_ART,
  PIX_FRAMES,
  PORTAL_FRAMES,
  SPIKE_ART,
  STAR_ART,
  STAR_BIG_ART,
  STAR_EMPTY_ART,
  STAR_MINI_ART,
  STAR_MINI_EMPTY_ART,
  TURRET_FRAMES,
  WALKER_FRAMES,
  SPRING_FRAMES,
  FALLER_ART,
  FISH_FRAMES,
  STORM_FRAMES,
  SHARD_ART,
  ARMORED_FRAMES,
  ORB_FRAMES,
  FLIPPER_FRAMES,
  WARP_FRAMES,
  ASTEROID_ART,
  DRONE_FRAMES,
  LASER_EMITTER_ART,
  ECLIPSE_FRAMES,
  STARBOLT_ART,
  NPC_ELDER_FRAMES,
  NPC_LUMI_FRAMES,
  NPC_CAPTAIN_FRAMES,
  NPC_ASTRO_FRAMES,
  GEAR_ART,
  BOSS_ORB_ART,
  EMBER_FRAMES,
  LAVA_ART,
  LAVA_DEEP_ART,
  VENT_ART,
  CONVEYOR_ART,
  GOAL_ICON_ART,
  ORELHA_FRAMES,
  QUICKSAND_ART,
  CACTUS_ART,
  BOULDER_ART,
  SCARAB_FRAMES,
  SWITCH_BLUE_ART,
  SWITCH_ORANGE_ART,
  SWITCH_BLUE_OFF_ART,
  SWITCH_ORANGE_OFF_ART,
  WISP_FRAMES,
  GHOSTFIRE_ART,
  BARON_FRAMES,
  BOSS_ICON_BARON,
  JELLY_ART,
  COTTON_ART,
  GUMDROP_ART,
  PUDDING_FRAMES,
  BOSS_ICON_PUDDING,
  BOSS_ICON_SCARAB,
  SAW_ART,
  CRUSHER_ART,
  MISSILE_ART,
  TITAN_FRAMES,
  BOSS_ICON_TITAN,
  MUSHROOM_FRAMES,
  PLANT_FRAMES,
  BLOOM_PLATFORM_ART,
  THORN_ART,
  ACORN_ART,
  LEAF_ART,
  TREE_FRAMES,
  BOSS_ICON_TREE,
  GAMEPAD_ICON_ART,
  CRYSTAL_PLATFORM_ART,
  STALACTITE_ART,
  BOSS_ICON_COLOSSUS,
  VULTO_FRAMES,
  BONE_ART,
  BARK_ART,
  KNIFE_ART,
  SHIP_VENT_ART,
  LOVE_ART,
  BOSS_ICON_CORE,
  BOSS_ICON_STORM,
  BOSS_ICON_ECLIPSE,
  SHELL_ART,
  SHARD_ITEM_ART,
  MAGMA_FRAMES,
  MAGMA_POOL_ART,
  MAGMA_BALL_ART,
  MAGMA_DRIP_ART,
  BOSS_ICON_MAGMA,
} from './sprites';

/** Largura do jogo: 480 no PC; no celular cresce até preencher a tela (ver logic/viewport). */
const INITIAL_SIZE = typeof window === 'undefined' ? { width: BASE_WIDTH, height: BASE_HEIGHT } : gameSizeFor(window.innerWidth, window.innerHeight, isTouchDevice());
/**
 * Tamanho da tela do jogo em pixels lógicos. Muda quando a tela do celular muda de formato
 * (girar, barra do navegador aparecer/sumir): as cenas usam sempre o valor atual.
 */
export let GAME_WIDTH = INITIAL_SIZE.width;
export let GAME_HEIGHT = INITIAL_SIZE.height;
/** Deslocamento para centralizar telas desenhadas para 480 de largura quando o jogo é mais largo. */
export let CENTER_X = (GAME_WIDTH - BASE_WIDTH) / 2;

/** Atualiza o tamanho lógico da tela (chamado pelo ajuste de tela em main.ts). */
export function setGameSize(width: number, height: number): void {
  GAME_WIDTH = width;
  GAME_HEIGHT = height;
  CENTER_X = (width - BASE_WIDTH) / 2;
}
/** Gravidade padrão do mundo (px/s²); cada fase pode multiplicar. */
export const BASE_GRAVITY = 950;

/** Gera todas as texturas fixas do jogo (sprites e ícones). */
export function createSpriteTextures(scene: Phaser.Scene): void {
  createMistTextures(scene);
  // Reflexo (terceiro chefe secreto): usado no bestiário e no retrato antes da luta.
  ensurePixSkin(scene, 'reflexo', REFLEXO_COLORS);
  createSheet(scene, 'pix', PIX_FRAMES);
  createSheet(scene, 'walker', WALKER_FRAMES);
  createSheet(scene, 'hopper', HOPPER_FRAMES);
  createSheet(scene, 'bat', BAT_FRAMES);
  createSheet(scene, 'turret', TURRET_FRAMES);
  createSheet(scene, 'boss', BOSS_FRAMES, 2);
  createSheet(scene, 'coin', COIN_FRAMES);
  createSheet(scene, 'spike', [SPIKE_ART]);
  createSheet(scene, 'checkpoint', CHECKPOINT_FRAMES);
  createSheet(scene, 'portal', PORTAL_FRAMES);
  createSheet(scene, 'bullet', [BULLET_ART]);
  createSheet(scene, 'heart', [HEART_ART]);
  createSheet(scene, 'preitem-shield', [PREITEM_SHIELD_ART]);
  createSheet(scene, 'preitem-magnet', [PREITEM_MAGNET_ART]);
  createSheet(scene, 'preitem-life', [PREITEM_LIFE_ART]);
  createSheet(scene, 'lock', [LOCK_ART]);
  createSheet(scene, 'star', [STAR_ART]);
  createSheet(scene, 'star-big', [STAR_BIG_ART, STAR_EMPTY_ART]);
  createSheet(scene, 'star-mini', [STAR_MINI_ART, STAR_MINI_EMPTY_ART]);
  createSheet(scene, 'spring', SPRING_FRAMES);
  createSheet(scene, 'faller', [FALLER_ART]);
  createSheet(scene, 'fish', FISH_FRAMES);
  createSheet(scene, 'storm', STORM_FRAMES, 2);
  createSheet(scene, 'shard', [SHARD_ART]);
  createSheet(scene, 'armored', ARMORED_FRAMES);
  createSheet(scene, 'orb', ORB_FRAMES);
  createSheet(scene, 'flipper', FLIPPER_FRAMES);
  createSheet(scene, 'warp', WARP_FRAMES);
  createSheet(scene, 'asteroid', [ASTEROID_ART]);
  createSheet(scene, 'drone', DRONE_FRAMES);
  createSheet(scene, 'laser-emitter', [LASER_EMITTER_ART]);
  createSheet(scene, 'eclipse', ECLIPSE_FRAMES, 2);
  createSheet(scene, 'starbolt', [STARBOLT_ART]);
  createSheet(scene, 'npc-elder', NPC_ELDER_FRAMES);
  createSheet(scene, 'npc-lumi', NPC_LUMI_FRAMES);
  createSheet(scene, 'npc-captain', NPC_CAPTAIN_FRAMES);
  createSheet(scene, 'npc-astro', NPC_ASTRO_FRAMES);
  createSheet(scene, 'item-gear', [GEAR_ART]);
  createSheet(scene, 'boss-orb', [BOSS_ORB_ART]);
  createSheet(scene, 'ember', EMBER_FRAMES);
  createSheet(scene, 'lava', [LAVA_ART]);
  createSheet(scene, 'lava-deep', [LAVA_DEEP_ART]);
  // Maré de lava: borda ondulada em cima e lava funda embaixo (alta o bastante para não repetir a borda).
  createCanvasTexture(scene, 'lava-tide', 16, 512, (ctx) => {
    for (let y = 16; y < 512; y += 16) drawArt(ctx, LAVA_DEEP_ART, 0, y);
    drawArt(ctx, LAVA_ART, 0, 0);
  });
  createSheet(scene, 'vent', [VENT_ART]);
  createSheet(scene, 'conveyor', [CONVEYOR_ART]);
  createSheet(scene, 'goal-icon', [GOAL_ICON_ART]);
  createSheet(scene, 'orelha', ORELHA_FRAMES, 2);
  createSheet(scene, 'quicksand', [QUICKSAND_ART]);
  createSheet(scene, 'cactus', [CACTUS_ART]);
  createSheet(scene, 'boulder', [BOULDER_ART]);
  createSheet(scene, 'scarab', SCARAB_FRAMES, 2);
  createSheet(scene, 'boss-icon-scarab', [BOSS_ICON_SCARAB]);
  createSheet(scene, 'switch-blue', [SWITCH_BLUE_ART]);
  createSheet(scene, 'switch-orange', [SWITCH_ORANGE_ART]);
  createSheet(scene, 'switch-blue-off', [SWITCH_BLUE_OFF_ART]);
  createSheet(scene, 'switch-orange-off', [SWITCH_ORANGE_OFF_ART]);
  createSheet(scene, 'wisp', WISP_FRAMES);
  createSheet(scene, 'ghostfire', [GHOSTFIRE_ART]);
  createSheet(scene, 'baron', BARON_FRAMES, 2);
  createSheet(scene, 'boss-icon-baron', [BOSS_ICON_BARON]);
  createSheet(scene, 'jelly-block', [JELLY_ART]);
  createSheet(scene, 'cotton', [COTTON_ART]);
  createSheet(scene, 'gumdrop', [GUMDROP_ART]);
  createSheet(scene, 'pudding', PUDDING_FRAMES, 2);
  createSheet(scene, 'boss-icon-pudding', [BOSS_ICON_PUDDING]);
  createSheet(scene, 'saw', [SAW_ART]);
  createSheet(scene, 'crusher', [CRUSHER_ART]);
  createSheet(scene, 'missile', [MISSILE_ART]);
  createSheet(scene, 'titan', TITAN_FRAMES, 2);
  createSheet(scene, 'boss-icon-titan', [BOSS_ICON_TITAN]);
  createSheet(scene, 'mushroom', MUSHROOM_FRAMES);
  createSheet(scene, 'plant', PLANT_FRAMES);
  createSheet(scene, 'bloom-platform', [BLOOM_PLATFORM_ART]);
  createSheet(scene, 'thorn', [THORN_ART]);
  createSheet(scene, 'acorn', [ACORN_ART]);
  createSheet(scene, 'leaf', [LEAF_ART]);
  createSheet(scene, 'tree', TREE_FRAMES, 2);
  createSheet(scene, 'boss-icon-tree', [BOSS_ICON_TREE]);
  createSheet(scene, 'gamepad-icon', [GAMEPAD_ICON_ART]);
  createSheet(scene, 'crystal-platform', [CRYSTAL_PLATFORM_ART]);
  createSheet(scene, 'stalactite', [STALACTITE_ART]);
  createColossusSheet(scene);
  createSheet(scene, 'boss-icon-colossus', [BOSS_ICON_COLOSSUS]);
  createSheet(scene, 'vulto', VULTO_FRAMES, 2);
  createSheet(scene, 'bone', [BONE_ART]);
  createSheet(scene, 'bark-wave', [BARK_ART]);
  createSheet(scene, 'knife', [KNIFE_ART]);
  createSheet(scene, 'ship-vent', [SHIP_VENT_ART]);
  createSheet(scene, 'love', [LOVE_ART]);
  createSheet(scene, 'boss-icon-core', [BOSS_ICON_CORE]);
  createSheet(scene, 'boss-icon-storm', [BOSS_ICON_STORM]);
  createSheet(scene, 'boss-icon-eclipse', [BOSS_ICON_ECLIPSE]);
  createSheet(scene, 'item-shell', [SHELL_ART]);
  createSheet(scene, 'item-shard', [SHARD_ITEM_ART]);
  createSheet(scene, 'magma', MAGMA_FRAMES, 2);
  createSheet(scene, 'magma-pool', [MAGMA_POOL_ART]);
  createSheet(scene, 'magma-ball', [MAGMA_BALL_ART]);
  createSheet(scene, 'magma-drip', [MAGMA_DRIP_ART]);
  createSheet(scene, 'boss-icon-magma', [BOSS_ICON_MAGMA]);

  // Partícula: quadradinho branco que é colorido com tint.
  createCanvasTexture(scene, 'px', 2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });
  createCanvasTexture(scene, 'px4', 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
  });

  // Gradiente escuro que marca os abismos no fundo da tela.
  createCanvasTexture(scene, 'void', 4, 40, (ctx) => {
    for (let y = 0; y < 40; y++) {
      ctx.fillStyle = `rgba(26, 28, 44, ${Math.min(1, (y / 30) ** 1.5).toFixed(2)})`;
      ctx.fillRect(0, y, 4, 1);
    }
  });

  createCanvasTexture(scene, 'cloud', 48, 20, (ctx) => {
    const art = [
      '..........wwwww.................................',
      '.......wwwwwwwwww...............................',
      '......wwwwwwwwwwwww.......wwwwww................',
      '....wwwwwwwwwwwwwwwww...wwwwwwwwwww.............',
      '...wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww..........',
      '..wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww.......',
      '.wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww....',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww.',
      'gggwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwgggg',
      '..ggggggggwwwwwwwwwwggggggggwwwwwwwwwggggggg....',
      '.......ggggggggggggg......ggggggggggg...........',
    ];
    drawArt(ctx, art, 0, 4);
  });

  createSheet(scene, 'button-arrow', [
    [
      '....kk....',
      '...kwwk...',
      '..kwwwwk..',
      '.kwwwwwwk.',
      'kwwwwwwwwk',
      'kkkwwwwkkk',
      '..kwwwwk..',
      '..kwwwwk..',
      '..kwwwwk..',
      '..kkkkkk..',
    ],
  ]);
}

// ---------------------------------------------------------------------------
// Tiles por tema
// ---------------------------------------------------------------------------

interface TileColors {
  top: string;
  topLight: string;
  topDark: string;
  fill: string;
  fillDark: string;
  fillLight: string;
  block: string;
  blockLight: string;
  blockDark: string;
}

const TILE_COLORS: Record<ThemeKey, TileColors> = {
  grass: {
    top: PALETTE.t, topLight: PALETTE.l, topDark: PALETTE.T,
    fill: PALETTE.u, fillDark: PALETTE.U, fillLight: '#a8714a',
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.d,
  },
  cave: {
    top: PALETTE.B, topLight: PALETTE.c, topDark: PALETTE.b,
    fill: PALETTE.d, fillDark: PALETTE.n, fillLight: PALETTE.G,
    block: PALETTE.n, blockLight: PALETTE.b, blockDark: PALETTE.k,
  },
  factory: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: PALETTE.G, fillDark: PALETTE.d, fillLight: PALETTE.g,
    block: PALETTE.r, blockLight: PALETTE.o, blockDark: PALETTE.p,
  },
  ice: {
    top: PALETTE.w, topLight: '#ffffff', topDark: PALETTE.g,
    fill: PALETTE.B, fillDark: PALETTE.b, fillLight: PALETTE.c,
    block: PALETTE.c, blockLight: PALETTE.w, blockDark: PALETTE.B,
  },
  castle: {
    top: PALETTE.g, topLight: PALETTE.w, topDark: PALETTE.G,
    fill: PALETTE.p, fillDark: PALETTE.k, fillLight: PALETTE.r,
    block: PALETTE.d, blockLight: PALETTE.G, blockDark: PALETTE.k,
  },
  frost: {
    top: PALETTE.w, topLight: '#ffffff', topDark: PALETTE.c,
    fill: PALETTE.n, fillDark: PALETTE.k, fillLight: PALETTE.b,
    block: PALETTE.b, blockLight: PALETTE.B, blockDark: PALETTE.n,
  },
  reef: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: '#c9a26b', fillDark: PALETTE.u, fillLight: PALETTE.y,
    block: PALETTE.r, blockLight: PALETTE.o, blockDark: PALETTE.p,
  },
  ruins: {
    top: PALETTE.l, topLight: '#d8ffb0', topDark: PALETTE.t,
    fill: PALETTE.g, fillDark: PALETTE.G, fillLight: PALETTE.w,
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.d,
  },
  sky: {
    top: PALETTE.w, topLight: '#ffffff', topDark: PALETTE.g,
    fill: PALETTE.c, fillDark: PALETTE.B, fillLight: PALETTE.w,
    block: PALETTE.y, blockLight: PALETTE.w, blockDark: PALETTE.o,
  },
  storm: {
    top: PALETTE.B, topLight: PALETTE.c, topDark: PALETTE.b,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.p, blockLight: PALETTE.r, blockDark: PALETTE.k,
  },
  moon: {
    top: PALETTE.g, topLight: PALETTE.w, topDark: PALETTE.G,
    fill: PALETTE.G, fillDark: PALETTE.d, fillLight: PALETTE.g,
    block: PALETTE.d, blockLight: PALETTE.G, blockDark: PALETTE.k,
  },
  station: {
    top: PALETTE.c, topLight: PALETTE.w, topDark: PALETTE.B,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.n,
  },
  nebula: {
    top: PALETTE.r, topLight: PALETTE.o, topDark: PALETTE.p,
    fill: PALETTE.p, fillDark: PALETTE.k, fillLight: PALETTE.r,
    block: PALETTE.n, blockLight: PALETTE.b, blockDark: PALETTE.k,
  },
  belt: {
    top: PALETTE.o, topLight: PALETTE.y, topDark: PALETTE.U,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.d,
  },
  citadel: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: PALETTE.k, fillDark: PALETTE.n, fillLight: PALETTE.p,
    block: PALETTE.p, blockLight: PALETTE.r, blockDark: PALETTE.k,
  },
  // ---- Mundo 4: Vale Vulcânico ----
  ash: {
    top: PALETTE.g, topLight: PALETTE.w, topDark: PALETTE.G,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.U, blockLight: PALETTE.u, blockDark: PALETTE.k,
  },
  forge: {
    top: PALETTE.o, topLight: PALETTE.y, topDark: PALETTE.r,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.d,
  },
  magma: {
    top: PALETTE.r, topLight: PALETTE.o, topDark: PALETTE.p,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.r,
    block: PALETTE.U, blockLight: PALETTE.u, blockDark: PALETTE.k,
  },
  obsidian: {
    top: PALETTE.p, topLight: PALETTE.c, topDark: PALETTE.k,
    fill: PALETTE.k, fillDark: PALETTE.n, fillLight: PALETTE.p,
    block: PALETTE.n, blockLight: PALETTE.b, blockDark: PALETTE.k,
  },
  caldera: {
    top: PALETTE.o, topLight: PALETTE.y, topDark: PALETTE.r,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: PALETTE.r, blockLight: PALETTE.o, blockDark: PALETTE.U,
  },
  // Quintal do Orelha: grama ao entardecer e cerca de madeira.
  yard: {
    top: PALETTE.t, topLight: PALETTE.l, topDark: PALETTE.T,
    fill: PALETTE.u, fillDark: PALETTE.U, fillLight: '#a8714a',
    block: '#a8714a', blockLight: PALETTE.y, blockDark: PALETTE.U,
  },
  // Sala de máquinas da nave do Capitão Vulto.
  ship: {
    top: PALETTE.g, topLight: PALETTE.c, topDark: PALETTE.G,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.n, blockLight: PALETTE.r, blockDark: PALETTE.k,
  },
  // Mundo 5: Abismo de Cristal
  geode: {
    top: PALETTE.c, topLight: PALETTE.w, topDark: PALETTE.B,
    fill: PALETTE.p, fillDark: PALETTE.k, fillLight: '#7b3f7b',
    block: PALETTE.b, blockLight: PALETTE.c, blockDark: PALETTE.n,
  },
  lake: {
    top: PALETTE.B, topLight: PALETTE.c, topDark: PALETTE.b,
    fill: PALETTE.n, fillDark: PALETTE.k, fillLight: PALETTE.b,
    block: PALETTE.T, blockLight: PALETTE.c, blockDark: PALETTE.n,
  },
  mine: {
    top: PALETTE.u, topLight: PALETTE.y, topDark: PALETTE.U,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.U, blockLight: PALETTE.u, blockDark: PALETTE.k,
  },
  prism: {
    top: PALETTE.w, topLight: '#ffffff', topDark: PALETTE.c,
    fill: PALETTE.b, fillDark: PALETTE.n, fillLight: PALETTE.B,
    block: PALETTE.p, blockLight: PALETTE.r, blockDark: PALETTE.k,
  },
  abyss: {
    top: PALETTE.p, topLight: PALETTE.c, topDark: PALETTE.k,
    fill: PALETTE.k, fillDark: PALETTE.k, fillLight: PALETTE.n,
    block: PALETTE.n, blockLight: PALETTE.p, blockDark: PALETTE.k,
  },
  // Mundo 6: Floresta Encantada
  forest: {
    top: PALETTE.l, topLight: '#ffffff', topDark: PALETTE.t,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: PALETTE.u, blockLight: PALETTE.y, blockDark: PALETTE.U,
  },
  swamp: {
    top: PALETTE.T, topLight: PALETTE.l, topDark: PALETTE.n,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.T,
    block: PALETTE.U, blockLight: PALETTE.u, blockDark: PALETTE.k,
  },
  canopy: {
    top: PALETTE.t, topLight: PALETTE.l, topDark: PALETTE.T,
    fill: PALETTE.u, fillDark: PALETTE.U, fillLight: '#a8714a',
    block: PALETTE.T, blockLight: PALETTE.t, blockDark: PALETTE.n,
  },
  hollow: {
    top: PALETTE.T, topLight: PALETTE.l, topDark: PALETTE.k,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.d,
    block: PALETTE.d, blockLight: PALETTE.T, blockDark: PALETTE.k,
  },
  grove: {
    top: PALETTE.l, topLight: PALETTE.y, topDark: PALETTE.t,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: PALETTE.t, blockLight: PALETTE.l, blockDark: PALETTE.T,
  },
  // Mundo 7: Fortaleza Mecânica
  gearworks: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: PALETTE.G, fillDark: PALETTE.d, fillLight: PALETTE.g,
    block: PALETTE.d, blockLight: PALETTE.G, blockDark: PALETTE.k,
  },
  pipeline: {
    top: PALETTE.T, topLight: PALETTE.c, topDark: PALETTE.n,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.T, blockLight: PALETTE.t, blockDark: PALETTE.k,
  },
  assembly: {
    top: PALETTE.o, topLight: PALETTE.y, topDark: PALETTE.r,
    fill: PALETTE.G, fillDark: PALETTE.d, fillLight: PALETTE.g,
    block: PALETTE.r, blockLight: PALETTE.o, blockDark: PALETTE.p,
  },
  circuit: {
    top: PALETTE.l, topLight: PALETTE.w, topDark: PALETTE.t,
    fill: PALETTE.n, fillDark: PALETTE.k, fillLight: PALETTE.b,
    block: PALETTE.b, blockLight: PALETTE.c, blockDark: PALETTE.n,
  },
  bastion: {
    top: PALETTE.g, topLight: PALETTE.w, topDark: PALETTE.G,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.p, blockLight: PALETTE.r, blockDark: PALETTE.k,
  },
  // Mundo 8: Areias Douradas
  dunes: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: '#e8b07a', fillDark: PALETTE.u, fillLight: PALETTE.y,
    block: '#c99a5a', blockLight: PALETTE.y, blockDark: PALETTE.u,
  },
  oasis: {
    top: PALETTE.t, topLight: PALETTE.l, topDark: PALETTE.T,
    fill: '#e8b07a', fillDark: PALETTE.u, fillLight: PALETTE.y,
    block: '#c99a5a', blockLight: PALETTE.y, blockDark: PALETTE.u,
  },
  pyramid: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: '#c99a5a', fillDark: PALETTE.U, fillLight: '#e8b07a',
    block: PALETTE.o, blockLight: PALETTE.y, blockDark: PALETTE.U,
  },
  tomb: {
    top: '#c99a5a', topLight: PALETTE.y, topDark: PALETTE.U,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: PALETTE.u, blockLight: '#c99a5a', blockDark: PALETTE.k,
  },
  sanctum: {
    top: PALETTE.y, topLight: PALETTE.w, topDark: PALETTE.o,
    fill: PALETTE.p, fillDark: PALETTE.k, fillLight: '#7b3f7b',
    block: PALETTE.o, blockLight: PALETTE.y, blockDark: PALETTE.r,
  },
  // Mundo 9: Vale Assombrado
  graveyard: {
    top: '#4a6b4f', topLight: '#6f8f6a', topDark: PALETTE.T,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.d,
  },
  manor: {
    top: PALETTE.p, topLight: '#7b3f7b', topDark: PALETTE.k,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: PALETTE.u, blockLight: '#c99a5a', blockDark: PALETTE.U,
  },
  marsh: {
    top: PALETTE.T, topLight: PALETTE.t, topDark: PALETTE.n,
    fill: PALETTE.n, fillDark: PALETTE.k, fillLight: PALETTE.T,
    block: PALETTE.G, blockLight: PALETTE.g, blockDark: PALETTE.n,
  },
  catacomb: {
    top: PALETTE.g, topLight: PALETTE.w, topDark: PALETTE.G,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: PALETTE.G,
    block: '#c2c3c7', blockLight: PALETTE.w, blockDark: PALETTE.G,
  },
  belfry: {
    top: PALETTE.G, topLight: PALETTE.g, topDark: PALETTE.d,
    fill: PALETTE.n, fillDark: PALETTE.k, fillLight: PALETTE.p,
    block: PALETTE.p, blockLight: '#7b3f7b', blockDark: PALETTE.k,
  },
  // Mundo 10: Reino Doce (cobertura colorida em cima, bolo/biscoito embaixo)
  sweets: {
    top: '#ff9ecb', topLight: PALETTE.w, topDark: PALETTE.r,
    fill: '#e8b07a', fillDark: PALETTE.u, fillLight: PALETTE.y,
    block: '#ff9ecb', blockLight: PALETTE.w, blockDark: PALETTE.r,
  },
  cocoa: {
    top: PALETTE.u, topLight: '#c99a5a', topDark: PALETTE.U,
    fill: PALETTE.U, fillDark: PALETTE.k, fillLight: PALETTE.u,
    block: '#ff9ecb', blockLight: PALETTE.w, blockDark: PALETTE.r,
  },
  jelly: {
    top: PALETTE.l, topLight: PALETTE.w, topDark: PALETTE.t,
    fill: '#e8b07a', fillDark: PALETTE.u, fillLight: PALETTE.y,
    block: PALETTE.B, blockLight: PALETTE.c, blockDark: PALETTE.b,
  },
  caramel: {
    top: PALETTE.o, topLight: PALETTE.y, topDark: PALETTE.r,
    fill: PALETTE.u, fillDark: PALETTE.U, fillLight: PALETTE.o,
    block: PALETTE.y, blockLight: PALETTE.w, blockDark: PALETTE.o,
  },
  palace: {
    top: PALETTE.w, topLight: PALETTE.w, topDark: '#ff9ecb',
    fill: '#ff9ecb', fillDark: PALETTE.r, fillLight: PALETTE.w,
    block: PALETTE.c, blockLight: PALETTE.w, blockDark: PALETTE.B,
  },
  // Mundo 11: Ilha da Névoa (pedra lilás e musgo, sob a névoa)
  mistshore: {
    top: '#c9bde6', topLight: PALETTE.w, topDark: '#8f80b8',
    fill: '#5e5384', fillDark: PALETTE.k, fillLight: '#8f80b8',
    block: '#8f80b8', blockLight: '#c9bde6', blockDark: '#5e5384',
  },
  menhir: {
    top: '#6fae8a', topLight: PALETTE.l, topDark: PALETTE.T,
    fill: '#5e5384', fillDark: PALETTE.k, fillLight: '#8f80b8',
    block: PALETTE.g, blockLight: PALETTE.w, blockDark: PALETTE.G,
  },
  fogwood: {
    top: PALETTE.T, topLight: '#6fae8a', topDark: PALETTE.n,
    fill: PALETTE.d, fillDark: PALETTE.k, fillLight: '#5e5384',
    block: '#8f80b8', blockLight: '#c9bde6', blockDark: '#5e5384',
  },
  echo: {
    top: '#8f80b8', topLight: '#c9bde6', topDark: '#5e5384',
    fill: '#2e2648', fillDark: PALETTE.k, fillLight: '#5e5384',
    block: PALETTE.n, blockLight: PALETTE.b, blockDark: PALETTE.k,
  },
  summit: {
    top: PALETTE.w, topLight: PALETTE.w, topDark: '#c9bde6',
    fill: '#8f80b8', fillDark: '#5e5384', fillLight: '#c9bde6',
    block: '#5e5384', blockLight: '#8f80b8', blockDark: '#2e2648',
  },
};

function px(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawFill(ctx: CanvasRenderingContext2D, ox: number, c: TileColors, rand: () => number): void {
  px(ctx, c.fill, ox, 0, TILE_SIZE, TILE_SIZE);
  for (let i = 0; i < 10; i++) {
    const x = ox + Math.floor(rand() * 15);
    const y = Math.floor(rand() * 15);
    px(ctx, rand() > 0.5 ? c.fillDark : c.fillLight, x, y, rand() > 0.6 ? 2 : 1, 1);
  }
}

/** Tileset com 6 tiles: topo, preenchimento, bloco, plataforma atravessável, gelo e bloco rachado. */
export function createTileset(scene: Phaser.Scene, theme: ThemeKey): string {
  const key = `tiles-${theme}`;
  const c = TILE_COLORS[theme];
  const rand = seededRandom(theme.length * 977);
  createCanvasTexture(scene, key, TILE_SIZE * 7, TILE_SIZE, (ctx) => {
    // 0: topo (superfície)
    drawFill(ctx, 0, c, rand);
    px(ctx, c.top, 0, 0, 16, 5);
    px(ctx, c.topLight, 0, 0, 16, 1);
    px(ctx, c.topDark, 0, 5, 16, 1);
    for (let x = 0; x < 16; x += 3) {
      const h = 1 + Math.floor(rand() * 2);
      px(ctx, c.top, x, 5, 2, h);
      px(ctx, c.topDark, x, 5 + h, 2, 1);
    }
    if (theme === 'factory') {
      for (let x = 0; x < 16; x += 4) px(ctx, PALETTE.k, x, 1, 2, 3);
    }
    if (theme === 'cave') {
      px(ctx, PALETTE.w, 3, 1, 1, 1);
      px(ctx, PALETTE.w, 11, 2, 1, 1);
    }

    // 1: preenchimento
    drawFill(ctx, 16, c, rand);
    if (theme === 'factory') {
      px(ctx, c.fillLight, 16, 0, 16, 1);
      px(ctx, c.fillDark, 16, 15, 16, 1);
      px(ctx, PALETTE.g, 18, 2);
      px(ctx, PALETTE.g, 29, 2);
      px(ctx, PALETTE.g, 18, 13);
      px(ctx, PALETTE.g, 29, 13);
    }

    // 2: bloco sólido (tijolo)
    const bx = 32;
    px(ctx, c.block, bx, 0, 16, 16);
    px(ctx, c.blockLight, bx, 0, 16, 1);
    px(ctx, c.blockLight, bx, 0, 1, 16);
    px(ctx, c.blockDark, bx, 15, 16, 1);
    px(ctx, c.blockDark, bx + 15, 0, 1, 16);
    px(ctx, c.blockDark, bx, 7, 16, 1);
    px(ctx, c.blockDark, bx + 7, 0, 1, 7);
    px(ctx, c.blockDark, bx + 3, 8, 1, 7);
    px(ctx, c.blockDark, bx + 11, 8, 1, 7);
    px(ctx, c.blockLight, bx + 8, 1, 6, 1);
    px(ctx, c.blockLight, bx + 1, 8, 2, 1);

    // 3: plataforma atravessável (prancha fina)
    const pxo = 48;
    px(ctx, PALETTE.k, pxo, 0, 16, 7);
    px(ctx, c.blockLight, pxo, 1, 16, 4);
    px(ctx, c.block, pxo, 3, 16, 2);
    px(ctx, c.blockDark, pxo, 5, 16, 1);
    px(ctx, PALETTE.k, pxo + 4, 1, 1, 4);
    px(ctx, PALETTE.k, pxo + 12, 1, 1, 4);

    // 4: gelo (escorregadio)
    const ix = 64;
    px(ctx, PALETTE.c, ix, 0, 16, 16);
    px(ctx, PALETTE.w, ix, 0, 16, 2);
    px(ctx, PALETTE.B, ix, 14, 16, 2);
    px(ctx, PALETTE.B, ix + 15, 0, 1, 16);
    px(ctx, PALETTE.w, ix + 2, 4, 1, 4);
    px(ctx, PALETTE.w, ix + 3, 3, 3, 1);
    px(ctx, PALETTE.w, ix + 9, 9, 4, 1);
    px(ctx, PALETTE.w, ix + 12, 6, 1, 3);
    px(ctx, PALETTE.b, ix + 6, 11, 2, 1);

    // 5: bloco rachado (quebra com a investida)
    const qx = 80;
    px(ctx, c.block, qx, 0, 16, 16);
    px(ctx, c.blockLight, qx, 0, 16, 1);
    px(ctx, c.blockDark, qx, 15, 16, 1);
    px(ctx, c.blockDark, qx + 15, 0, 1, 16);
    px(ctx, PALETTE.k, qx + 7, 1, 1, 3);
    px(ctx, PALETTE.k, qx + 6, 4, 1, 3);
    px(ctx, PALETTE.k, qx + 8, 6, 3, 1);
    px(ctx, PALETTE.k, qx + 10, 7, 1, 4);
    px(ctx, PALETTE.k, qx + 5, 7, 1, 3);
    px(ctx, PALETTE.k, qx + 3, 10, 2, 1);
    px(ctx, PALETTE.k, qx + 11, 11, 2, 1);
    px(ctx, PALETTE.r, qx + 2, 2, 2, 2);
    px(ctx, PALETTE.r, qx + 12, 13, 2, 1);

    // 6: pedra rachada (quebra só com o pisão): laje pesada com uma seta para baixo.
    const zx = 96;
    px(ctx, PALETTE.k, zx, 0, 16, 16);
    px(ctx, PALETTE.g, zx + 1, 1, 14, 14);
    px(ctx, '#c4cfdb', zx + 1, 1, 14, 1);
    px(ctx, '#c4cfdb', zx + 1, 1, 1, 14);
    px(ctx, PALETTE.G, zx + 1, 14, 14, 1);
    px(ctx, PALETTE.G, zx + 14, 1, 1, 14);
    // Seta dourada apontando para baixo.
    px(ctx, PALETTE.y, zx + 7, 3, 2, 5);
    px(ctx, PALETTE.y, zx + 5, 7, 6, 1);
    px(ctx, PALETTE.y, zx + 6, 8, 4, 1);
    px(ctx, PALETTE.y, zx + 7, 9, 2, 1);
    px(ctx, PALETTE.o, zx + 7, 10, 2, 1);
    // Rachaduras.
    px(ctx, PALETTE.d, zx + 3, 4, 1, 3);
    px(ctx, PALETTE.d, zx + 2, 7, 1, 2);
    px(ctx, PALETTE.d, zx + 11, 10, 1, 3);
    px(ctx, PALETTE.d, zx + 12, 12, 2, 1);
    px(ctx, PALETTE.d, zx + 4, 12, 3, 1);
  });
  return key;
}

/** Textura da plataforma móvel com a largura pedida, em tiles. */
export function createMoverTexture(scene: Phaser.Scene, theme: ThemeKey, widthTiles: number): string {
  const key = `mover-${theme}-${widthTiles}`;
  const c = TILE_COLORS[theme];
  const w = widthTiles * TILE_SIZE;
  createCanvasTexture(scene, key, w, 10, (ctx) => {
    px(ctx, PALETTE.k, 0, 0, w, 10);
    px(ctx, c.blockLight, 1, 1, w - 2, 2);
    px(ctx, c.block, 1, 3, w - 2, 4);
    px(ctx, c.blockDark, 1, 7, w - 2, 2);
    for (let x = 6; x < w - 4; x += 8) {
      px(ctx, PALETTE.y, x, 4, 2, 2);
    }
  });
  return key;
}

// ---------------------------------------------------------------------------
// Fundos (céu em faixas + duas camadas de silhuetas para parallax)
// ---------------------------------------------------------------------------

function lerpColor(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(ca, cb, 100, Math.round(t * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

export function createSkyTexture(scene: Phaser.Scene, theme: LevelTheme): string {
  const key = `sky-${theme.key}`;
  createCanvasTexture(scene, key, 4, GAME_HEIGHT, (ctx) => {
    const bands = 10;
    const bandH = Math.ceil(GAME_HEIGHT / bands);
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = hex(lerpColor(theme.skyTop, theme.skyBottom, i / (bands - 1)));
      ctx.fillRect(0, i * bandH, 4, bandH);
    }
  });
  return key;
}

type SilhouetteStyle = 'round' | 'peaks' | 'blocks' | 'towers' | 'stalactites';

const STYLE_BY_THEME: Record<ThemeKey, [SilhouetteStyle, SilhouetteStyle]> = {
  grass: ['round', 'round'],
  cave: ['stalactites', 'peaks'],
  factory: ['blocks', 'towers'],
  ice: ['peaks', 'peaks'],
  castle: ['towers', 'blocks'],
  frost: ['peaks', 'round'],
  reef: ['round', 'stalactites'],
  ruins: ['towers', 'round'],
  sky: ['round', 'round'],
  storm: ['peaks', 'towers'],
  moon: ['round', 'peaks'],
  station: ['blocks', 'towers'],
  nebula: ['stalactites', 'peaks'],
  belt: ['peaks', 'round'],
  citadel: ['towers', 'towers'],
  ash: ['peaks', 'round'],
  forge: ['blocks', 'towers'],
  magma: ['peaks', 'stalactites'],
  obsidian: ['stalactites', 'peaks'],
  caldera: ['peaks', 'peaks'],
  yard: ['blocks', 'round'],
  ship: ['towers', 'blocks'],
  geode: ['stalactites', 'peaks'],
  lake: ['stalactites', 'round'],
  mine: ['blocks', 'stalactites'],
  prism: ['peaks', 'stalactites'],
  abyss: ['stalactites', 'stalactites'],
  forest: ['round', 'towers'],
  swamp: ['round', 'round'],
  canopy: ['towers', 'round'],
  hollow: ['stalactites', 'towers'],
  grove: ['round', 'peaks'],
  gearworks: ['blocks', 'towers'],
  pipeline: ['towers', 'blocks'],
  assembly: ['blocks', 'blocks'],
  circuit: ['towers', 'towers'],
  bastion: ['towers', 'blocks'],
  dunes: ['round', 'round'],
  oasis: ['round', 'peaks'],
  pyramid: ['peaks', 'peaks'],
  tomb: ['blocks', 'stalactites'],
  sanctum: ['peaks', 'towers'],
  graveyard: ['round', 'towers'],
  manor: ['towers', 'towers'],
  marsh: ['round', 'round'],
  catacomb: ['blocks', 'stalactites'],
  belfry: ['peaks', 'towers'],
  sweets: ['round', 'round'],
  cocoa: ['round', 'peaks'],
  jelly: ['round', 'round'],
  caramel: ['blocks', 'stalactites'],
  palace: ['towers', 'towers'],
  mistshore: ['round', 'peaks'],
  menhir: ['blocks', 'round'],
  fogwood: ['round', 'round'],
  echo: ['stalactites', 'blocks'],
  summit: ['peaks', 'peaks'],
};

function drawSilhouette(
  ctx: CanvasRenderingContext2D,
  style: SilhouetteStyle,
  color: string,
  width: number,
  height: number,
  base: number,
  amplitude: number,
  rand: () => number,
  snow?: string,
): void {
  ctx.fillStyle = color;
  if (style === 'round') {
    const f1 = (Math.PI * 2 * (1 + Math.floor(rand() * 2))) / width;
    const f2 = (Math.PI * 2 * (3 + Math.floor(rand() * 2))) / width;
    for (let x = 0; x < width; x += 2) {
      const y = base - amplitude * (0.6 * Math.sin(x * f1) + 0.4 * Math.sin(x * f2 + 1.3)) - amplitude;
      ctx.fillRect(x, Math.round(y), 2, height - Math.round(y));
    }
  } else if (style === 'peaks') {
    const peaks = 5 + Math.floor(rand() * 3);
    const step = width / peaks;
    for (let x = 0; x < width; x++) {
      const local = (x % step) / step;
      const tri = 1 - Math.abs(local - 0.5) * 2;
      const peakIndex = Math.floor(x / step);
      const peakH = amplitude * (0.7 + 0.3 * Math.sin(peakIndex * 2.1));
      const y = Math.round(base - tri * peakH * 2);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, height - y);
      if (snow && tri > 0.75) {
        ctx.fillStyle = snow;
        ctx.fillRect(x, y, 1, Math.max(1, Math.round((tri - 0.75) * 24)));
      }
    }
  } else if (style === 'blocks' || style === 'towers') {
    let x = 0;
    while (x < width) {
      const w = style === 'towers' ? 14 + Math.floor(rand() * 18) : 24 + Math.floor(rand() * 40);
      const h = amplitude * (0.6 + rand() * 1.4);
      const top = Math.round(base - h);
      ctx.fillStyle = color;
      ctx.fillRect(x, top, w, height - top);
      if (style === 'towers') {
        for (let bx = x; bx < x + w; bx += 4) ctx.fillRect(bx, top - 4, 2, 4);
      } else if (rand() > 0.5) {
        ctx.fillRect(x + Math.floor(w / 3), top - 14, 5, 14);
      }
      x += w + (style === 'towers' ? 6 + Math.floor(rand() * 20) : 0);
    }
  } else if (style === 'stalactites') {
    for (let x = 0; x < width; x += 6) {
      const h = Math.round(10 + rand() * amplitude * 1.5);
      for (let i = 0; i < h; i++) {
        const half = Math.max(0, Math.round(3 * (1 - i / h)));
        ctx.fillRect(x + 3 - half, i, half * 2, 1);
      }
    }
    const f = (Math.PI * 4) / width;
    for (let x = 0; x < width; x += 2) {
      const y = Math.round(base - amplitude * 0.5 * (1 + Math.sin(x * f)));
      ctx.fillRect(x, y, 2, height - y);
    }
  }
}

export interface BackgroundKeys {
  sky: string;
  far: string;
  near: string;
}

export function createBackgroundTextures(scene: Phaser.Scene, theme: LevelTheme): BackgroundKeys {
  const [farStyle, nearStyle] = STYLE_BY_THEME[theme.key];
  const sky = createSkyTexture(scene, theme);
  const far = `bg-far-${theme.key}`;
  const near = `bg-near-${theme.key}`;
  const snow = theme.key === 'ice' ? PALETTE.w : undefined;
  createCanvasTexture(scene, far, GAME_WIDTH, GAME_HEIGHT, (ctx) => {
    drawSilhouette(ctx, farStyle, hex(theme.farHills), GAME_WIDTH, GAME_HEIGHT, 170, 30, seededRandom(11), snow);
  });
  createCanvasTexture(scene, near, GAME_WIDTH, GAME_HEIGHT, (ctx) => {
    drawSilhouette(ctx, nearStyle, hex(theme.nearHills), GAME_WIDTH, GAME_HEIGHT, 215, 22, seededRandom(23));
  });
  return { sky, far, near };
}
