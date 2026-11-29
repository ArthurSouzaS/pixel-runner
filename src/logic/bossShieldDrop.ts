/**
 * Escudos extras nas lutas de chefe (chefes secretos e a partir do Mundo 4): depois que o
 * jogador perde o escudo, passa um tempo e aparece outro no chão ou numa plataforma da arena.
 * Para a luta não ficar fácil: só aparece um por vez, demora a vir, some se não for pego
 * e há um limite de escudos pegos por luta. Módulo puro (testado).
 */
export const SHIELD_DROP_DELAY_MS = 14000;
export const SHIELD_DROP_LIFETIME_MS = 9000;
export const SHIELD_DROP_MAX = 2;

/** Mundos a partir dos quais os chefes deixam escudos extras (os secretos sempre). */
export const SHIELD_DROP_FROM_WORLD = 4;

export function shieldDropsEnabled(worldId: number, secret: boolean): boolean {
  return secret || worldId >= SHIELD_DROP_FROM_WORLD;
}

export type ShieldDropEvent = { type: 'spawn'; spot: number } | { type: 'expire' } | null;

export class ShieldDropSchedule {
  /** Lugar do escudo no chão agora (null = nenhum). */
  active: number | null = null;
  collectedCount = 0;
  private pendingAt = Number.POSITIVE_INFINITY;
  private expiresAt = Number.POSITIVE_INFINITY;
  private last = -1;

  constructor(
    private readonly spots: number,
    private readonly random: () => number = Math.random,
    private readonly delay = SHIELD_DROP_DELAY_MS,
    private readonly lifetime = SHIELD_DROP_LIFETIME_MS,
    private readonly max = SHIELD_DROP_MAX,
  ) {}

  get pending(): boolean {
    return Number.isFinite(this.pendingAt);
  }

  /** Um jogador perdeu o escudo: agenda o próximo (se ainda houver escudos nesta luta). */
  shieldLost(now: number): void {
    if (this.collectedCount >= this.max || this.active !== null || this.pending || this.spots === 0) return;
    this.pendingAt = now + this.delay;
  }

  /** A cada quadro. `needed` = algum jogador vivo está sem escudo. */
  update(now: number, needed: boolean): ShieldDropEvent {
    if (this.active !== null && now >= this.expiresAt) {
      this.active = null;
      this.expiresAt = Number.POSITIVE_INFINITY;
      // Não pegou a tempo: tenta de novo depois do mesmo intervalo.
      if (needed && this.collectedCount < this.max) this.pendingAt = now + this.delay;
      return { type: 'expire' };
    }
    if (this.active === null && now >= this.pendingAt) {
      this.pendingAt = Number.POSITIVE_INFINITY;
      if (!needed) return null;
      let spot = Math.floor(this.random() * this.spots) % this.spots;
      if (this.spots > 1 && spot === this.last) spot = (spot + 1) % this.spots;
      this.active = spot;
      this.last = spot;
      this.expiresAt = now + this.lifetime;
      return { type: 'spawn', spot };
    }
    return null;
  }

  /** Alguém pegou o escudo do chão. */
  collected(): void {
    this.active = null;
    this.expiresAt = Number.POSITIVE_INFINITY;
    this.collectedCount++;
  }

  /** Luta reiniciada ou vencida. */
  reset(): void {
    this.active = null;
    this.collectedCount = 0;
    this.pendingAt = this.expiresAt = Number.POSITIVE_INFINITY;
  }
}
