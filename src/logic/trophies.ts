import { allBonusCleared } from '../story/bonusLevels';
/**
 * Troféus da prateleira do quarto do Pix: feitos importantes do save.
 * Começa vazia e vai enchendo. Módulo puro (coberto por testes).
 */
import type { PlayerStats } from './stats';

export interface TrophyContext {
  stats: PlayerStats;
  unlockedLevels: number;
  abilities: readonly string[];
  storySeen: readonly string[];
  achievements: readonly string[];
}

export interface Trophy {
  id: string;
  /** Desenho: troféu (taça) com a cor dada, ou uma textura do jogo. */
  icon: { cup: number } | { texture: string; frame?: number; scale?: number };
  check: (c: TrophyContext) => boolean;
  /** Reservado para uma próxima atualização. */
  soon?: boolean;
}

/** Um lugar reservado na prateleira para um troféu que chega numa próxima atualização. */

/**
 * Três prateleiras de 10: mundos, chefes e feitos especiais. Os lugares `soon` ficam
 * reservados (aparecem como "Em breve") para os próximos mundos e chefes.
 */
export const TROPHIES: readonly Trophy[] = [
  // Prateleira 1: mundos
  { id: 'world1', icon: { cup: 0x38b764 }, check: (c) => c.unlockedLevels > 5 },
  { id: 'world2', icon: { cup: 0x73eff7 }, check: (c) => c.unlockedLevels > 10 },
  { id: 'world3', icon: { cup: 0x5d275d }, check: (c) => c.stats.bossEclipse > 0 },
  { id: 'world4', icon: { cup: 0xef7d57 }, check: (c) => c.storySeen.includes('world4') },
  { id: 'world5', icon: { cup: 0xd9a0ff }, check: (c) => c.storySeen.includes('world5') },
  { id: 'world6', icon: { cup: 0xa7f070 }, check: (c) => c.storySeen.includes('world6') },
  { id: 'world7', icon: { cup: 0x94b0c2 }, check: (c) => c.storySeen.includes('world7') },
  { id: 'world8', icon: { cup: 0xffcd75 }, check: (c) => c.storySeen.includes('world8') },
  { id: 'world9', icon: { cup: 0x9aa7ff }, check: (c) => c.storySeen.includes('world9') },
  { id: 'world10', icon: { cup: 0xff9ecb }, check: (c) => c.storySeen.includes('world10') },
  // Prateleira 2: chefes
  { id: 'core', icon: { texture: 'boss-icon-core' }, check: (c) => c.stats.bossCore > 0 },
  { id: 'storm', icon: { texture: 'boss-icon-storm' }, check: (c) => c.stats.bossStorm > 0 },
  { id: 'eclipse', icon: { texture: 'boss-icon-eclipse' }, check: (c) => c.stats.bossEclipse > 0 },
  { id: 'colossus', icon: { texture: 'boss-icon-colossus' }, check: (c) => c.storySeen.includes('world5') },
  { id: 'tree', icon: { texture: 'boss-icon-tree' }, check: (c) => c.storySeen.includes('world6') },
  { id: 'titan', icon: { texture: 'boss-icon-titan' }, check: (c) => c.storySeen.includes('world7') },
  { id: 'scarab', icon: { texture: 'boss-icon-scarab' }, check: (c) => c.storySeen.includes('world8') },
  { id: 'baron', icon: { texture: 'boss-icon-baron' }, check: (c) => c.storySeen.includes('world9') },
  { id: 'pudding', icon: { texture: 'boss-icon-pudding' }, check: (c) => c.storySeen.includes('world10') },
  { id: 'sentinel', icon: { texture: 'boss-icon-sentinel' }, check: (c) => c.storySeen.includes('world11') },
  // Prateleira 3: chefes secretos e feitos especiais
  { id: 'orelha', icon: { texture: 'bone', scale: 2 }, check: (c) => c.storySeen.includes('secret-cleared:orelha') },
  { id: 'vulto', icon: { texture: 'knife', scale: 2 }, check: (c) => c.storySeen.includes('secret-cleared:vulto') },
  { id: 'reflexo', icon: { texture: 'mirror-shard', scale: 2 }, check: (c) => c.storySeen.includes('secret-cleared:reflexo') },
  { id: 'abilities', icon: { texture: 'orb', scale: 1 }, check: (c) => c.abilities.length >= 3 },
  { id: 'achievements', icon: { texture: 'star', scale: 2 }, check: (c) => c.achievements.length >= 20 },
  { id: 'hard', icon: { texture: 'hat-crown', scale: 2 }, check: (c) => c.storySeen.includes('hard-complete') },
  { id: 'stars', icon: { texture: 'star-big', scale: 2 }, check: (c) => c.storySeen.includes('stars-all') },
  { id: 'rush', icon: { cup: 0xb13e53 }, check: (c) => c.storySeen.includes('rush-cleared') },
  { id: 'magma', icon: { texture: 'boss-icon-magma' }, check: (c) => c.storySeen.includes('secret-cleared:magma') },
  { id: 'bonus', icon: { texture: 'star', scale: 2 }, check: (c) => allBonusCleared(c.storySeen) },
];

/** Troféus já conquistados neste save. */
export function earnedTrophies(c: TrophyContext): string[] {
  return TROPHIES.filter((t) => t.check(c)).map((t) => t.id);
}

/** Troféus que já existem no jogo (sem contar os lugares reservados). */
export const AVAILABLE_TROPHIES = TROPHIES.filter((t) => !t.soon);
