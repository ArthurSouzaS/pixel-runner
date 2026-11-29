/**
 * Mecânicas do Mundo 5 (Abismo de Cristal), sem Phaser — cobertas por testes.
 */
import type { CrystalData } from '../levels/types';

/** Quanto tempo (ms) a plataforma pisca antes de sumir. */
export const CRYSTAL_WARN_MS = 600;

export interface CrystalState {
  solid: boolean;
  /** Ainda sólida, mas prestes a sumir (pisca). */
  warning: boolean;
}

/** Estado de uma plataforma de cristal no instante `timeMs`. */
export function crystalStateAt(c: CrystalData, timeMs: number): CrystalState {
  const half = c.period / 2;
  const t = (((timeMs + c.offset) % c.period) + c.period) % c.period;
  const solid = t < half;
  return { solid, warning: solid && t >= half - CRYSTAL_WARN_MS };
}

/** Distância horizontal (px) que dispara a estalactite. */
export const STALACTITE_TRIGGER_X = 22;

/** Alguém passou embaixo da estalactite (perto na horizontal e abaixo dela)? */
export function stalactiteTriggered(sx: number, sy: number, px: number, py: number): boolean {
  return Math.abs(px - sx) < STALACTITE_TRIGGER_X && py > sy && py - sy < 15 * 16;
}
