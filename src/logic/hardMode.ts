/**
 * Modo difícil (liberado ao zerar o jogo): inimigos mais rápidos, começa com menos vidas,
 * sem escudos extras nas lutas e chefes com armadura (precisam de 50% mais pisões).
 * Módulo puro.
 */

export const HARD = {
  /** Multiplica a dificuldade dos inimigos (velocidade/agressividade). */
  enemyScale: 1.3,
  /** Vidas ao entrar numa fase pelo mapa (o normal é 5). */
  startLives: 3,
} as const;

export interface HardState {
  /** Ligado no mapa (vale para as próximas fases da história). */
  on: boolean;
  /** Fases já concluídas no modo difícil. */
  levels: number[];
}

export function emptyHard(): HardState {
  return { on: false, levels: [] };
}

/** Liberado depois de concluir a última fase da história. */
export function hardUnlocked(bestTimes: Record<number, number>, totalLevels: number): boolean {
  return bestTimes[totalLevels - 1] !== undefined;
}

export function addHardClear(state: HardState, levelIndex: number): HardState {
  if (state.levels.includes(levelIndex)) return state;
  return { ...state, levels: [...state.levels, levelIndex].sort((a, b) => a - b) };
}

export function hardComplete(state: HardState, totalLevels: number): boolean {
  return state.levels.length >= totalLevels;
}

/**
 * Armadura dos chefes no modo difícil: a cada três pisões, o primeiro só quebra a armadura
 * (sem tirar vida) e os dois seguintes ferem. Resultado: 50% mais pisões para vencer.
 */
export class BossArmor {
  private count = 0;

  /** Registra um pisão: 'armor' = quebrou a armadura (sem dano), 'hit' = dano normal. */
  stomp(): 'armor' | 'hit' {
    const result = this.count % 3 === 0 ? 'armor' : 'hit';
    this.count++;
    return result;
  }

  /** Há armadura agora (o próximo pisão não fere)? */
  get up(): boolean {
    return this.count % 3 === 0;
  }

  reset(): void {
    this.count = 0;
  }
}

export function sanitizeHard(raw: unknown, totalLevels: number): HardState {
  const out = emptyHard();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { on?: unknown; levels?: unknown };
  out.on = r.on === true;
  if (Array.isArray(r.levels)) out.levels = [...new Set(r.levels.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < totalLevels))].sort((a, b) => a - b);
  return out;
}
