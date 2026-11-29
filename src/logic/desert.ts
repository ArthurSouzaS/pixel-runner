/**
 * Mecânicas do Mundo 8 (Areias Douradas), sem Phaser — cobertas por testes.
 */
import type { SandstormData } from '../levels/types';

/** Quanto tempo antes a tempestade avisa (vento fraco e areia começando a voar). */
export const SANDSTORM_WARN_MS = 1400;

export type SandstormPhase = 'calm' | 'warning' | 'blowing';

/** Fase da tempestade e a força do vento (px/s) no instante `timeMs`. */
export function sandstormAt(s: SandstormData, timeMs: number): { phase: SandstormPhase; wind: number } {
  const t = (((timeMs + (s.offset ?? 0)) % s.period) + s.period) % s.period;
  const start = s.period - s.on;
  if (t >= start) return { phase: 'blowing', wind: s.strength };
  if (t >= start - SANDSTORM_WARN_MS) return { phase: 'warning', wind: s.strength * 0.15 };
  return { phase: 'calm', wind: 0 };
}
