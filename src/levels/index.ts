import { level1 } from './level1';
import { level2 } from './level2';
import { level3 } from './level3';
import { level4 } from './level4';
import { level5 } from './level5';
import { level6 } from './level6';
import { level7 } from './level7';
import { level8 } from './level8';
import { level9 } from './level9';
import { level10 } from './level10';
import { level11 } from './level11';
import { level12 } from './level12';
import { level13 } from './level13';
import { level14 } from './level14';
import { level15 } from './level15';
import { level16 } from './level16';
import { level17 } from './level17';
import { level18 } from './level18';
import { level19 } from './level19';
import { level20 } from './level20';
import { level21 } from './level21';
import { level22 } from './level22';
import { level23 } from './level23';
import { level24 } from './level24';
import { level25 } from './level25';
import { level26 } from './level26';
import { level27 } from './level27';
import { level28 } from './level28';
import { level29 } from './level29';
import { level30 } from './level30';
import { level31 } from './level31';
import { level32 } from './level32';
import { level33 } from './level33';
import { level34 } from './level34';
import { level35 } from './level35';
import { level36 } from './level36';
import { level37 } from './level37';
import { level38 } from './level38';
import { level39 } from './level39';
import { level40 } from './level40';
import { level41 } from './level41';
import { level42 } from './level42';
import { level43 } from './level43';
import { level44 } from './level44';
import { level45 } from './level45';
import { level46 } from './level46';
import { level47 } from './level47';
import { level48 } from './level48';
import { level49 } from './level49';
import { level50 } from './level50';
import { level51 } from './level51';
import { level52 } from './level52';
import { level53 } from './level53';
import { level54 } from './level54';
import { level55 } from './level55';
import type { LevelData } from './types';

/**
 * Todas as fases, em ordem. Cada mundo tem 5 fases. Nos mundos 1 a 3 a última tem chefe
 * (a 15 é o chefe final da história); no Mundo 4 a última é a fuga da lava e no Mundo 5
 * o Colosso de Cristal; no Mundo 6, a Árvore Anciã; no Mundo 7, o Titã de Aço; no Mundo 8, o Escaravelho Dourado.
 */
export const LEVELS: readonly LevelData[] = [level1, level2, level3, level4, level5, level6, level7, level8, level9, level10, level11, level12, level13, level14, level15, level16, level17, level18, level19, level20, level21, level22, level23, level24, level25, level26, level27, level28, level29, level30, level31, level32, level33, level34, level35, level36, level37, level38, level39, level40, level41, level42, level43, level44, level45, level46, level47, level48, level49, level50, level51, level52, level53, level54, level55];

export const TOTAL_LEVELS = LEVELS.length;
/**
 * Fases da campanha principal (até o Rei Pudim). O Mundo 11 veio depois: o modo difícil
 * continua liberado para quem já tinha zerado as 50.
 */
export const MAIN_LEVELS = 50;
export const LEVELS_PER_WORLD = 5;

export interface WorldInfo {
  id: number;
  name: string;
  /** Índice (base 0) da primeira fase do mundo em LEVELS. */
  firstLevel: number;
}

export const WORLDS: readonly WorldInfo[] = [
  { id: 1, name: 'Terras de Pix', firstLevel: 0 },
  { id: 2, name: 'Arquipélago Celeste', firstLevel: 5 },
  { id: 3, name: 'Fronteira Estelar', firstLevel: 10 },
  { id: 4, name: 'Vale Vulcânico', firstLevel: 15 },
  { id: 5, name: 'Abismo de Cristal', firstLevel: 20 },
  { id: 6, name: 'Floresta Encantada', firstLevel: 25 },
  { id: 7, name: 'Fortaleza Mecânica', firstLevel: 30 },
  { id: 8, name: 'Areias Douradas', firstLevel: 35 },
  { id: 9, name: 'Vale Assombrado', firstLevel: 40 },
  { id: 10, name: 'Reino Doce', firstLevel: 45 },
  { id: 11, name: 'Ilha da Névoa', firstLevel: 50 },
];

export function worldOfLevel(levelIndex: number): WorldInfo {
  return WORLDS[Math.min(WORLDS.length - 1, Math.floor(levelIndex / LEVELS_PER_WORLD))];
}

export type { LevelData, LevelTheme, MoverData, HintData, ThemeKey, TileRect, WindZone, BossKind, PortalData, AsteroidData, LaserData, GeyserData, ConveyorData, LavaTideData, LavaChaseData } from './types';
