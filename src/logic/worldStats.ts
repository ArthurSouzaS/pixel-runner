/**
 * Estatísticas por mundo (tempo jogado, mortes, moedas e fases concluídas), para os
 * gráficos de barras da tela de estatísticas. Módulo puro.
 */

export interface WorldStat {
  /** Segundos jogados nas fases do mundo. */
  time: number;
  deaths: number;
  coins: number;
  clears: number;
}

export type WorldStatKey = keyof WorldStat;
export const WORLD_STAT_KEYS: readonly WorldStatKey[] = ['time', 'deaths', 'coins', 'clears'];

/** Por id do mundo (1 a 10). */
export type WorldStats = Record<number, WorldStat>;

export function emptyWorldStat(): WorldStat {
  return { time: 0, deaths: 0, coins: 0, clears: 0 };
}

export function addWorldStat(stats: WorldStats, world: number, key: WorldStatKey, amount = 1): WorldStats {
  if (!Number.isInteger(world) || world < 1 || !(amount > 0)) return stats;
  const cur = stats[world] ?? emptyWorldStat();
  return { ...stats, [world]: { ...cur, [key]: cur[key] + amount } };
}

export function worldStat(stats: WorldStats, world: number): WorldStat {
  return stats[world] ?? emptyWorldStat();
}

/** Tamanho de cada barra (0 a 1) em relação ao maior valor entre os mundos. */
export function barFractions(values: readonly number[]): number[] {
  const max = Math.max(0, ...values);
  return values.map((v) => (max > 0 ? Math.max(0, v) / max : 0));
}

export function sanitizeWorldStats(raw: unknown, worlds: number): WorldStats {
  const out: WorldStats = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const w = Number(key);
    if (!Number.isInteger(w) || w < 1 || w > worlds || !value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const stat = emptyWorldStat();
    for (const k of WORLD_STAT_KEYS) {
      const n = v[k];
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) stat[k] = k === 'time' ? n : Math.floor(n);
    }
    out[w] = stat;
  }
  return out;
}
