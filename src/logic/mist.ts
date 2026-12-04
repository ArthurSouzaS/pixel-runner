/**
 * Mecânicas do Mundo 11 (Ilha da Névoa). Módulo puro (testado).
 *
 * - Plataformas de névoa: só um contorno pontilhado. O impacto de um pisão condensa a névoa
 *   e todas viram pedra por alguns segundos; no fim elas piscam e se desfazem.
 */

/** Quanto tempo (ms) a névoa fica sólida depois de um pisão. */
export const MIST_SOLID_MS = 4200;
/** Nos últimos ms ela pisca, avisando que vai sumir. */
export const MIST_WARN_MS = 1200;

export type MistState = 'mist' | 'solid' | 'fading';

/** Estado das plataformas `sinceMs` depois do último pisão (`null` = nunca houve pisão). */
export function mistState(sinceMs: number | null): MistState {
  if (sinceMs === null || sinceMs < 0 || sinceMs >= MIST_SOLID_MS) return 'mist';
  return sinceMs >= MIST_SOLID_MS - MIST_WARN_MS ? 'fading' : 'solid';
}

/** Opacidade da pedra enquanto pisca no fim (pisca cada vez mais rápido). */
export function mistBlink(sinceMs: number): number {
  const left = MIST_SOLID_MS - sinceMs;
  if (left > MIST_WARN_MS) return 1;
  const period = left > MIST_WARN_MS / 2 ? 160 : 80;
  return Math.floor(left / period) % 2 ? 0.35 : 1;
}
