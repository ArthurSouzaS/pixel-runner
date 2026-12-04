/**
 * Portais do planeta secreto: cada um levará a uma luta contra um chefe novo.
 * Portais 1, 2 e 3: Orelha, o Guardião, Capitão Vulto e o Reflexo (este só abre depois do Mundo 11).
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
import { reflexoArena } from '../levels/secret/reflexo';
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
  /** Marca da história que abre o portal (sem ela, fica trancado com o aviso `lockedKey`). */
  requires?: string;
  lockedKey?: string;
}

export const SECRET_BOSSES: readonly SecretBossSlot[] = [
  { id: 'orelha', nameKey: 'secret.portal.orelha', color: 0xef7d57, status: 'ready', level: orelhaArena, skin: 'orelha' },
  { id: 'vulto', nameKey: 'secret.portal.vulto', color: 0x73eff7, status: 'ready', level: vultoArena, skin: 'voidking' },
  { id: 'reflexo', nameKey: 'secret.portal.reflexo', color: 0xb13e53, status: 'ready', level: reflexoArena, skin: 'mirror', requires: 'world11', lockedKey: 'secret.lockedWorld11' },
];

/** O portal já leva a uma luta? */
export function secretBossReady(slot: SecretBossSlot, storySeen: readonly string[] = []): slot is SecretBossSlot & { level: LevelData } {
  return slot.status === 'ready' && !!slot.level && (!slot.requires || storySeen.includes(slot.requires));
}

/**
 * Chefe opcional do Vale Vulcânico (Salamandra de Magma): não fica no planeta secreto. Abre
 * no mapa, no lago de lava, depois de vencer a fase 20; usa o mesmo caminho das lutas
 * secretas (marca `secret-cleared:magma` e skin exclusiva) e volta para o mapa no fim.
 */
export const VOLCANO_BOSS = { id: 'magma', level: magmaArena, skin: 'magma', afterLevel: 19 } as const;
