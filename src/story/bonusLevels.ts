/**
 * Fases bônus: cada uma é aberta por uma **saída secreta** numa fase antiga — uma caixa de
 * pedra rachada (`Z`) que só o Pisão (Mundo 11) quebra, com um portal dourado dentro.
 * Encostar no portal marca `bonus-open:<id>`; no mapa aparece uma bolha dourada ao lado da
 * fase, e vencer a fase bônus marca `secret-cleared:<id>` (o mesmo caminho das lutas secretas).
 */
import { bonus1 } from '../levels/bonus/bonus1';
import { bonus2 } from '../levels/bonus/bonus2';
import { bonus3 } from '../levels/bonus/bonus3';
import type { LevelData } from '../levels/types';

export interface BonusLevel {
  id: string;
  level: LevelData;
  /** Índice da fase que tem a saída secreta. */
  fromLevel: number;
  /** Moedas de prêmio ao vencer pela primeira vez. */
  reward: number;
}

export const BONUS_LEVELS: readonly BonusLevel[] = [
  { id: 'bonus-1', level: bonus1, fromLevel: 6, reward: 100 },
  { id: 'bonus-2', level: bonus2, fromLevel: 21, reward: 150 },
  { id: 'bonus-3', level: bonus3, fromLevel: 37, reward: 200 },
];

export const findBonus = (id: string | null | undefined): BonusLevel | undefined => BONUS_LEVELS.find((b) => b.id === id);

export const bonusOpen = (storySeen: readonly string[], id: string): boolean => storySeen.includes(`bonus-open:${id}`);
export const bonusCleared = (storySeen: readonly string[], id: string): boolean => storySeen.includes(`secret-cleared:${id}`);
export const allBonusCleared = (storySeen: readonly string[]): boolean => BONUS_LEVELS.every((b) => bonusCleared(storySeen, b.id));
