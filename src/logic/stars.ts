/**
 * Estrelas por fase (até 3): concluir, fase perfeita e terminar dentro do tempo-alvo.
 * Juntar estrelas dá prêmios (moedas e itens exclusivos da loja). Módulo puro.
 */

export const STAR_CLEAR = 1;
export const STAR_PERFECT = 2;
export const STAR_TIME = 4;
export const STAR_BITS = [STAR_CLEAR, STAR_PERFECT, STAR_TIME] as const;

export interface StarsState {
  /** Estrelas de cada fase (máscara de bits), por índice da fase. */
  levels: Record<number, number>;
  /** Quantos prêmios de estrelas já foram entregues (em ordem). */
  claimed: number;
}

export interface StarInput {
  coinsTotal: number;
  coinsCollected: number;
  enemiesTotal: number;
  enemiesDefeated: number;
  deaths: number;
  seconds: number;
  parSeconds: number;
}

/**
 * Estrelas ganhas numa conclusão. "Perfeita" é a mesma regra do prêmio de vida: todas as
 * moedas ou todos os inimigos; em fases sem moedas e sem inimigos (arenas de chefe), vencer
 * sem morrer.
 */
export function starsFor(s: StarInput): number {
  let mask = STAR_CLEAR;
  const coins = s.coinsTotal > 0 && s.coinsCollected >= s.coinsTotal;
  const enemies = s.enemiesTotal > 0 && s.enemiesDefeated >= s.enemiesTotal;
  const arena = s.coinsTotal === 0 && s.enemiesTotal === 0 && s.deaths === 0;
  if (coins || enemies || arena) mask |= STAR_PERFECT;
  if (s.parSeconds > 0 && s.seconds > 0 && s.seconds <= s.parSeconds) mask |= STAR_TIME;
  return mask;
}

export function countStars(mask: number): number {
  return STAR_BITS.filter((b) => (mask & b) !== 0).length;
}

export function totalStars(state: StarsState): number {
  return Object.values(state.levels).reduce((sum, mask) => sum + countStars(mask), 0);
}

/** Junta as estrelas novas às que a fase já tinha. `gained` = bits que ela não tinha antes. */
export function addStars(state: StarsState, levelIndex: number, mask: number): { state: StarsState; gained: number } {
  const before = state.levels[levelIndex] ?? 0;
  const after = before | (mask & 7);
  return { state: after === before ? state : { ...state, levels: { ...state.levels, [levelIndex]: after } }, gained: after & ~before };
}

export type StarReward = { stars: number; coins: number } | { stars: number; item: { category: 'hat' | 'pet'; id: string } };

/** Prêmios por total de estrelas (os itens também aparecem na loja com "ESTRELAS"). */
export const STAR_REWARDS: readonly StarReward[] = [
  { stars: 10, coins: 150 },
  { stars: 25, coins: 300 },
  { stars: 45, coins: 500 },
  { stars: 60, item: { category: 'pet', id: 'ghost' } },
  { stars: 80, coins: 800 },
  { stars: 100, coins: 1000 },
  { stars: 125, coins: 1500 },
  { stars: 150, item: { category: 'hat', id: 'halo' } },
];

/** Prêmios que o total de estrelas já alcançou e ainda não foram entregues. */
export function dueRewards(state: StarsState): StarReward[] {
  const total = totalStars(state);
  return STAR_REWARDS.slice(state.claimed).filter((r) => r.stars <= total);
}

/** Próximo prêmio ainda não alcançado (para mostrar "faltam N estrelas"). */
export function nextReward(state: StarsState): StarReward | null {
  const total = totalStars(state);
  return STAR_REWARDS.find((r, i) => i >= state.claimed && r.stars > total) ?? null;
}

export function emptyStars(): StarsState {
  return { levels: {}, claimed: 0 };
}

export function sanitizeStars(raw: unknown, totalLevels: number): StarsState {
  const out = emptyStars();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { levels?: unknown; claimed?: unknown };
  if (r.levels && typeof r.levels === 'object') {
    for (const [key, value] of Object.entries(r.levels as Record<string, unknown>)) {
      const i = Number(key);
      if (Number.isInteger(i) && i >= 0 && i < totalLevels && typeof value === 'number' && Number.isInteger(value) && value > 0) out.levels[i] = value & 7;
    }
  }
  if (typeof r.claimed === 'number' && Number.isInteger(r.claimed)) out.claimed = Math.max(0, Math.min(STAR_REWARDS.length, r.claimed));
  return out;
}
