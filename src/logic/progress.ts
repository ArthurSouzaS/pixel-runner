/**
 * Regras de progressão entre fases (desbloqueio e sequência).
 * Módulo puro, sem dependência do Phaser.
 */

/** Quantidade de fases desbloqueadas (mínimo 1, máximo total). */
export function clampUnlocked(unlocked: number, totalLevels: number): number {
  if (!Number.isFinite(unlocked)) return 1;
  return Math.max(1, Math.min(totalLevels, Math.floor(unlocked)));
}

export function isLevelUnlocked(levelIndex: number, unlocked: number): boolean {
  return levelIndex >= 0 && levelIndex < unlocked;
}

/** Retorna quantas fases ficam desbloqueadas após concluir `clearedIndex`. */
export function unlockAfterClear(unlocked: number, clearedIndex: number, totalLevels: number): number {
  const next = clearedIndex + 2; // índice base 0 -> contagem base 1, mais a próxima fase
  return clampUnlocked(Math.max(unlocked, next), totalLevels);
}

/** Próxima fase, ou `null` se a fase concluída foi a última. */
export function nextLevelIndex(clearedIndex: number, totalLevels: number): number | null {
  const next = clearedIndex + 1;
  return next < totalLevels ? next : null;
}

export function isFinalLevel(levelIndex: number, totalLevels: number): boolean {
  return levelIndex === totalLevels - 1;
}

/**
 * Próxima fase "pendente" a partir da escolhida (dando a volta): primeiro as liberadas ainda
 * não concluídas; se todas já foram concluídas, as que ainda não têm as 3 estrelas.
 * `null` quando não falta nada (ou só falta a própria fase escolhida).
 */
export function nextPendingLevel(current: number, playable: number, cleared: (i: number) => boolean, stars: (i: number) => number): number | null {
  const n = Math.max(0, playable);
  const pick = (want: (i: number) => boolean): number | null => {
    for (let k = 1; k <= n; k++) {
      const i = (current + k) % n;
      if (want(i)) return i === current ? null : i;
    }
    return null;
  };
  const anyUncleared = Array.from({ length: n }, (_, i) => i).some((i) => !cleared(i));
  return anyUncleared ? pick((i) => !cleared(i)) : pick((i) => stars(i) < 3);
}
