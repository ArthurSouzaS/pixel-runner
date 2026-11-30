/**
 * Arena dos Chefes: os chefes das fases já vencidas, um atrás do outro, com as mesmas
 * vidas, contra o relógio. O recorde é guardado por quantidade de chefes (quem tem mais
 * chefes liberados enfrenta uma arena mais longa). Módulo puro.
 */

/** Mínimo de chefes vencidos para abrir a arena. */
export const RUSH_MIN_BOSSES = 2;

/** Melhor tempo total (segundos) por quantidade de chefes. */
export type RushRecords = Record<number, number>;

/** Índices das fases de chefe já concluídas, na ordem da história. */
export function rushOrder(levels: readonly { boss?: string }[], bestTimes: Record<number, number>): number[] {
  const out: number[] = [];
  levels.forEach((level, i) => {
    if (level.boss && bestTimes[i] !== undefined) out.push(i);
  });
  return out;
}

/** Guarda o tempo se for recorde para essa quantidade de chefes. */
export function offerRushTime(records: RushRecords, count: number, seconds: number): { records: RushRecords; isPb: boolean } {
  const prev = records[count];
  if (!(seconds > 0) || (prev !== undefined && prev <= seconds)) return { records, isPb: false };
  return { records: { ...records, [count]: seconds }, isPb: true };
}

export function sanitizeRush(raw: unknown): RushRecords {
  const out: RushRecords = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(key);
    if (Number.isInteger(n) && n >= 1 && n <= 50 && typeof value === 'number' && Number.isFinite(value) && value > 0) out[n] = value;
  }
  return out;
}
