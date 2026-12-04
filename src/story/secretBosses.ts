/**
 * Portais do planeta secreto: cada um levará a uma luta contra um chefe novo.
 * Portais 1 e 2: Orelha, o Guardião e Capitão Vulto. O 3º ainda aparece com "Em breve".
 *
 * Para ativar um chefe no futuro:
 *  1. crie o chefe em `src/objects/` (implementando `BossLike`) e o tipo em `BossKind`;
 *  2. crie a fase da arena (um `LevelData` com `boss` e, se quiser, `bossAssist`);
 *  3. aqui, troque `status` para `'ready'` e preencha `level`.
 * A cena do planeta já leva o jogador para a luta e o traz de volta ao terminar.
 */
import { magmaArena } from '../levels/optional/magma';
import { orelhaArena } from '../levels/secret/orelha';
import { vultoArena } from '../levels/secret/vulto';
import type { LevelData } from '../levels/types';

export type SecretBossStatus = 'soon' | 'ready';

export interface SecretBossSlot {
  id: string;
  /** Chave de tradução do nome do portal. */
  nameKey: string;
  /** Cor do portal e do brilho em volta dele. */
  color: number;
  status: SecretBossStatus;
  /** Fase da luta, quando o chefe existir. */
  level?: LevelData;
  /** Skin exclusiva ganha ao vencer este chefe (ver `SKINS`). */
  skin?: string;
}

export const SECRET_BOSSES: readonly SecretBossSlot[] = [
  { id: 'orelha', nameKey: 'secret.portal.orelha', color: 0xef7d57, status: 'ready', level: orelhaArena, skin: 'orelha' },
  { id: 'vulto', nameKey: 'secret.portal.vulto', color: 0x73eff7, status: 'ready', level: vultoArena, skin: 'voidking' },
  { id: 'guardian-void', nameKey: 'secret.portal.void', color: 0xb13e53, status: 'soon' },
];

/** O portal já leva a uma luta? */
export function secretBossReady(slot: SecretBossSlot): slot is SecretBossSlot & { level: LevelData } {
  return slot.status === 'ready' && !!slot.level;
}

/**
 * Chefe opcional do Vale Vulcânico (Salamandra de Magma): não fica no planeta secreto. Abre
 * no mapa, no lago de lava, depois de vencer a fase 20; usa o mesmo caminho das lutas
 * secretas (marca `secret-cleared:magma` e skin exclusiva) e volta para o mapa no fim.
 */
export const VOLCANO_BOSS = { id: 'magma', level: magmaArena, skin: 'magma', afterLevel: 19 } as const;
