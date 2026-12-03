/**
 * Dificuldade dos inimigos nas fases da história (multiplica velocidade, saltos e ritmo
 * de tiro). Antes era 1 + 0,12 por fase, sem limite: com 50 fases os inimigos dos últimos
 * mundos ficavam mais de 6x mais rápidos (gosmas correndo, saltadores dando pulos enormes).
 * Agora sobe um pouco dentro de cada mundo e um pouco de mundo para mundo, com teto.
 * Módulo puro.
 */

export const LEVELS_PER_WORLD_DIFF = 5;
/** Quanto sobe a cada fase dentro do mundo e a cada mundo. */
export const STEP_IN_WORLD = 0.08;
export const STEP_PER_WORLD = 0.08;
/** Nunca passa disso (o modo difícil ainda multiplica por cima). */
export const MAX_DIFFICULTY = 2;

export function storyDifficulty(levelIndex: number): number {
  const i = Math.max(0, Math.floor(levelIndex));
  const inWorld = i % LEVELS_PER_WORLD_DIFF;
  const world = Math.floor(i / LEVELS_PER_WORLD_DIFF);
  return Math.min(MAX_DIFFICULTY, 1 + inWorld * STEP_IN_WORLD + Math.min(world, 9) * STEP_PER_WORLD);
}
