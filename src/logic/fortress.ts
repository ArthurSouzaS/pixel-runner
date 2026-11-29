/**
 * Mecânicas do Mundo 7 (Fortaleza Mecânica), sem Phaser — cobertas por testes.
 */
import type { CrusherData } from '../levels/types';

export const CRUSHER_WARN_MS = 450;
export const CRUSHER_SLAM_MS = 160;
export const CRUSHER_HOLD_MS = 500;
export const CRUSHER_RISE_MS = 900;

export type CrusherPhase = 'up' | 'warning' | 'slam' | 'down' | 'rise';

export interface CrusherState {
  phase: CrusherPhase;
  /** Quanto a prensa desceu, de 0 (em cima) a 1 (no fim do curso). */
  drop: number;
}

/** Estado da prensa no instante `timeMs`. */
export function crusherStateAt(c: CrusherData, timeMs: number): CrusherState {
  const busy = CRUSHER_WARN_MS + CRUSHER_SLAM_MS + CRUSHER_HOLD_MS + CRUSHER_RISE_MS;
  const wait = Math.max(300, c.period - busy);
  const cycle = wait + busy;
  let t = (((timeMs + c.offset) % cycle) + cycle) % cycle;
  if (t < wait) return { phase: 'up', drop: 0 };
  t -= wait;
  if (t < CRUSHER_WARN_MS) return { phase: 'warning', drop: 0 };
  t -= CRUSHER_WARN_MS;
  if (t < CRUSHER_SLAM_MS) return { phase: 'slam', drop: (t / CRUSHER_SLAM_MS) ** 2 };
  t -= CRUSHER_SLAM_MS;
  if (t < CRUSHER_HOLD_MS) return { phase: 'down', drop: 1 };
  t -= CRUSHER_HOLD_MS;
  return { phase: 'rise', drop: 1 - t / CRUSHER_RISE_MS };
}

/** A prensa machuca enquanto desce e enquanto está embaixo (subindo, não). */
export function crusherDangerous(s: CrusherState): boolean {
  return s.phase === 'slam' || s.phase === 'down';
}
