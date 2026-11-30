/**
 * Mecânicas do Mundo 9 (Vale Assombrado). Módulo puro (testado).
 *
 * - Blocos que trocam a cada pulo: com um número par de pulos os roxos (fase 0) estão
 *   sólidos e os verdes (fase 1) vazados; cada pulo inverte.
 * - Fantasminha: flutua de um lado para o outro atravessando paredes, balançando.
 */
import type { SwitchBlockData } from '../levels/types';

/** Estado atual da troca (0 ou 1) depois de N pulos. */
export function switchState(jumps: number): 0 | 1 {
  return (Math.abs(Math.floor(jumps)) % 2) as 0 | 1;
}

/** O bloco está sólido neste estado? */
export function switchSolid(block: Pick<SwitchBlockData, 'phase'>, state: 0 | 1): boolean {
  return block.phase === state;
}

/** Quantos tiles o fantasminha anda para cada lado e quanto tempo leva uma ida e volta. */
export const WISP_RANGE = 4;
export const WISP_PERIOD_MS = 4200;

/** Deslocamento do fantasminha (em pixels) em relação ao ponto de origem. */
export function wispOffset(timeMs: number, phase = 0): { dx: number; dy: number; facing: 1 | -1 } {
  const a = ((timeMs / WISP_PERIOD_MS) * Math.PI * 2) + phase;
  return { dx: Math.sin(a) * WISP_RANGE * 16, dy: Math.sin(a * 3) * 5, facing: Math.cos(a) >= 0 ? 1 : -1 };
}
