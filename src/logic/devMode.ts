/**
 * Modo desenvolvedor (escondido): para testar fases e gravar demonstrações. Fica no
 * aparelho, fora do save (não viaja com a transferência de save e não é progresso).
 * Módulo puro.
 */

export interface DevSettings {
  /** Menu "Desenvolvedor" visível nas Opções. */
  enabled: boolean;
  /** Entrar em qualquer fase pelo mapa (sem ganhar o progresso das fases puladas). */
  allLevels: boolean;
}

export function defaultDev(): DevSettings {
  return { enabled: false, allLevels: false };
}

export function sanitizeDev(raw: unknown): DevSettings {
  if (!raw || typeof raw !== 'object') return defaultDev();
  const r = raw as Record<string, unknown>;
  const enabled = r.enabled === true;
  return { enabled, allLevels: enabled && r.allLevels === true };
}

/** Fases que podem ser abertas: todas no modo dev, senão as liberadas de verdade. */
export function playableLevels(realUnlocked: number, dev: DevSettings, total: number): number {
  return dev.enabled && dev.allLevels ? total : realUnlocked;
}

/**
 * Fase aberta só por causa do modo dev (além do progresso real): concluir não salva
 * progresso (não libera fases, não dá estrelas, moedas nem estatísticas).
 */
export function isDevOnlyLevel(levelIndex: number, realUnlocked: number, dev: DevSettings): boolean {
  return dev.enabled && dev.allLevels && levelIndex >= realUnlocked;
}

/** Toques seguidos no título das Opções para revelar o menu (como no Android). */
export const DEV_TAPS = 7;
/** Tempo máximo entre um toque e o próximo. */
export const DEV_TAP_GAP_MS = 700;

export class DevTapCounter {
  private count = 0;
  private last = -Infinity;

  /** Registra um toque; devolve true no toque que completa a sequência. */
  tap(now: number): boolean {
    this.count = now - this.last <= DEV_TAP_GAP_MS ? this.count + 1 : 1;
    this.last = now;
    if (this.count >= DEV_TAPS) {
      this.count = 0;
      this.last = -Infinity;
      return true;
    }
    return false;
  }
}
