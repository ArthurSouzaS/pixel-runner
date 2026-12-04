/**
 * Conquistas: cada uma é uma condição sobre as estatísticas e o progresso salvo.
 * Módulo puro.
 */
import type { PlayerStats } from './stats';

/** Parte do save que as conquistas consultam. */
export interface AchievementContext {
  stats: PlayerStats;
  unlockedLevels: number;
  abilities: readonly string[];
  ownedSkins: readonly string[];
  ownedTrails: readonly string[];
  /** Cenas de história vistas e segredos encontrados (opcional para testes antigos). */
  storySeen?: readonly string[];
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  check: (ctx: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first-steps', name: 'Primeiros passos', description: 'Conclua sua primeira fase.', check: (c) => c.stats.levelsCleared >= 1 },
  { id: 'coins-100', name: 'Cofrinho', description: 'Colete 100 moedas.', check: (c) => c.stats.coins >= 100 },
  { id: 'coins-500', name: 'Tesouro', description: 'Colete 500 moedas.', check: (c) => c.stats.coins >= 500 },
  { id: 'enemies-25', name: 'Caçador', description: 'Derrote 25 inimigos.', check: (c) => c.stats.enemies >= 25 },
  { id: 'enemies-150', name: 'Exterminador', description: 'Derrote 150 inimigos.', check: (c) => c.stats.enemies >= 150 },
  // O id continua 'combo-4' para não mexer em saves antigos; o requisito caiu para 3 (4 inimigos juntos eram raros).
  { id: 'combo-4', name: 'Combo triplo', description: 'Pise em 3 inimigos sem tocar o chão.', check: (c) => c.stats.maxCombo >= 3 },
  { id: 'boss-core', name: 'Núcleo desligado', description: 'Derrote o Núcleo Ancestral.', check: (c) => c.stats.bossCore >= 1 },
  { id: 'boss-storm', name: 'Céu limpo', description: 'Derrote a Tempestade Rubra.', check: (c) => c.stats.bossStorm >= 1 },
  { id: 'world-1', name: 'Terras de Pix', description: 'Conclua o Mundo 1.', check: (c) => c.unlockedLevels >= 6 },
  { id: 'world-2', name: 'Herói dos dois mundos', description: 'Conclua o Mundo 2.', check: (c) => c.stats.gameCompleted >= 1 || c.unlockedLevels >= 11 },
  { id: 'boss-eclipse', name: 'Salvador das estrelas', description: 'Derrote o Eclipse e termine o jogo.', check: (c) => c.stats.bossEclipse >= 1 },
  { id: 'world-3', name: 'Explorador estelar', description: 'Chegue à última fase do Mundo 3.', check: (c) => c.unlockedLevels >= 15 },
  { id: 'world-4', name: 'Pés de fogo', description: 'Chegue à última fase do Mundo 4.', check: (c) => c.unlockedLevels >= 20 },
  { id: 'volcano', name: 'Fuga do vulcão', description: 'Escape do Coração do Vulcão.', check: (c) => !!c.storySeen?.includes('world4') },
  { id: 'world-5', name: 'Mergulho no abismo', description: 'Chegue à última fase do Mundo 5.', check: (c) => c.unlockedLevels >= 25 },
  { id: 'boss-colossus', name: 'Quebra-cristais', description: 'Derrote o Colosso de Cristal.', check: (c) => !!c.storySeen?.includes('world5') },
  { id: 'world-6', name: 'Trilha na floresta', description: 'Chegue à última fase do Mundo 6.', check: (c) => c.unlockedLevels >= 30 },
  { id: 'boss-tree', name: 'Amigo da natureza', description: 'Acalme a Árvore Anciã.', check: (c) => !!c.storySeen?.includes('world6') },
  { id: 'world-7', name: 'Engrenagem da sorte', description: 'Chegue à última fase do Mundo 7.', check: (c) => c.unlockedLevels >= 35 },
  { id: 'boss-titan', name: 'Desmontador', description: 'Derrote o Titã de Aço.', check: (c) => !!c.storySeen?.includes('world7') },
  { id: 'world-8', name: 'Pés na areia', description: 'Chegue à última fase do Mundo 8.', check: (c) => c.unlockedLevels >= 40 },
  { id: 'boss-scarab', name: 'Caçador de tesouros', description: 'Derrote o Escaravelho Dourado.', check: (c) => !!c.storySeen?.includes('world8') },
  { id: 'world-9', name: 'Noite de arrepios', description: 'Chegue à última fase do Mundo 9.', check: (c) => c.unlockedLevels >= 45 },
  { id: 'boss-baron', name: 'Caça-fantasmas', description: 'Derrote o Barão Espectral.', check: (c) => !!c.storySeen?.includes('world9') },
  { id: 'world-10', name: 'Dente doce', description: 'Chegue à última fase do Mundo 10.', check: (c) => c.unlockedLevels >= 50 },
  { id: 'boss-pudding', name: 'Sobremesa servida', description: 'Derrote o Rei Pudim.', check: (c) => !!c.storySeen?.includes('world10') },
  { id: 'world-11', name: 'Perdido na névoa', description: 'Chegue à última fase do Mundo 11.', check: (c) => c.unlockedLevels >= 55 },
  { id: 'boss-sentinel', name: 'Frio como pedra', description: 'Derrote o Sentinela da Névoa.', check: (c) => !!c.storySeen?.includes('world11') },
  { id: 'stars-75', name: 'Céu estrelado', description: 'Junte 75 estrelas nas fases.', check: (c) => !!c.storySeen?.includes('stars-75') },
  { id: 'stars-all', name: 'Constelação completa', description: 'Junte todas as estrelas das fases.', check: (c) => !!c.storySeen?.includes('stars-all') },
  { id: 'boss-rush', name: 'Rei da arena', description: 'Vença a Arena dos Chefes.', check: (c) => !!c.storySeen?.includes('rush-cleared') },
  { id: 'hard-first', name: 'Sem moleza', description: 'Conclua uma fase no modo difícil.', check: (c) => !!c.storySeen?.includes('hard-first') },
  { id: 'hard-complete', name: 'Lenda de Pix', description: 'Conclua todas as fases no modo difícil.', check: (c) => !!c.storySeen?.includes('hard-complete') },
  { id: 'secret-planet', name: 'Sinal misterioso', description: 'Encontre o planeta secreto.', check: (c) => !!c.storySeen?.includes('secret-planet') },
  { id: 'boss-orelha', name: 'Melhor amigo', description: 'Derrote Orelha, o Guardião.', check: (c) => !!c.storySeen?.includes('secret-cleared:orelha') },
  { id: 'boss-vulto', name: 'Segredo de família', description: 'Derrote o Capitão Vulto.', check: (c) => !!c.storySeen?.includes('secret-cleared:vulto') },
  { id: 'secret-exits', name: 'Caçador de segredos', description: 'Encontre as três saídas secretas.', check: (c) => ['bonus-1', 'bonus-2', 'bonus-3'].every((id) => !!c.storySeen?.includes(`bonus-open:${id}`)) },
  { id: 'boss-reflexo', name: 'Cara a cara', description: 'Derrote o Reflexo.', check: (c) => !!c.storySeen?.includes('secret-cleared:reflexo') },
  { id: 'boss-magma', name: 'Sangue frio', description: 'Derrote a Salamandra de Magma.', check: (c) => !!c.storySeen?.includes('secret-cleared:magma') },
  { id: 'gravity', name: 'De cabeça para baixo', description: 'Use 20 inversores de gravidade.', check: (c) => c.stats.gravityFlips >= 20 },
  { id: 'warp', name: 'Teletransportado', description: 'Use 10 portais.', check: (c) => c.stats.portals >= 10 },
  { id: 'perfect', name: 'Perfeccionista', description: 'Pegue todas as moedas de uma fase.', check: (c) => c.stats.perfectLevels >= 1 },
  { id: 'flawless', name: 'Intocável', description: 'Conclua uma fase sem perder vidas.', check: (c) => c.stats.flawlessLevels >= 1 },
  { id: 'fast', name: 'Velocista', description: 'Conclua uma fase na metade do tempo de referência.', check: (c) => c.stats.fastClears >= 1 },
  { id: 'climber', name: 'Alpinista', description: 'Aprenda a escalar paredes.', check: (c) => c.abilities.includes('wallClimb') },
  { id: 'all-abilities', name: 'Mestre das habilidades', description: 'Conquiste três habilidades.', check: (c) => c.abilities.length >= 3 },
  { id: 'dashes-100', name: 'Relâmpago', description: 'Use o dash 100 vezes.', check: (c) => c.stats.dashes >= 100 },
  { id: 'jumps-500', name: 'Mola humana', description: 'Pule 500 vezes.', check: (c) => c.stats.jumps + c.stats.doubleJumps >= 500 },
  { id: 'blocks-20', name: 'Quebra-tudo', description: 'Quebre 20 blocos rachados.', check: (c) => c.stats.blocksBroken >= 20 },
  { id: 'deaths-50', name: 'Nunca desista', description: 'Perca 50 vidas e continue tentando.', check: (c) => c.stats.deaths >= 50 },
  { id: 'coop', name: 'Dupla dinâmica', description: 'Conclua uma fase no modo cooperativo.', check: (c) => c.stats.coopClears >= 1 },
  { id: 'race', name: 'Pé na tábua', description: 'Termine uma corrida.', check: (c) => c.stats.raceFinishes >= 1 },
  { id: 'editor', name: 'Arquiteto', description: 'Teste uma fase criada no editor.', check: (c) => c.stats.editorTests >= 1 },
  { id: 'shopper', name: 'Estiloso', description: 'Compre um item na loja.', check: (c) => c.ownedSkins.length + c.ownedTrails.length > 2 },
];

export function findAchievement(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

/** Retorna os ids das conquistas que passaram a valer agora (ainda não desbloqueadas). */
export function newlyUnlocked(ctx: AchievementContext, unlocked: readonly string[]): string[] {
  return ACHIEVEMENTS.filter((a) => !unlocked.includes(a.id) && a.check(ctx)).map((a) => a.id);
}

export function sanitizeAchievements(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && !!findAchievement(id)))];
}

export function achievementProgress(unlocked: readonly string[]): { done: number; total: number } {
  return { done: unlocked.filter((id) => findAchievement(id)).length, total: ACHIEVEMENTS.length };
}
