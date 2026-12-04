/**
 * Bestiário (casa do Pix): inimigos e chefes do jogo. Um inimigo é "descoberto" quando o
 * jogador chega à primeira fase em que ele aparece; um chefe, quando é vencido. Não precisa
 * de nada novo no save (usa fases liberadas, melhores tempos e marcas da história).
 */
import type { BossKind } from '../levels/types';
import type { EnemyKind } from './levelParser';

export interface BestiaryEntry {
  id: string;
  type: 'enemy' | 'boss';
  /** Textura (e quadro) usada no desenho. */
  texture: string;
  frame?: number;
  /** Chefe secreto: descoberto pela marca da história, não por uma fase. */
  secret?: string;
  /** Onde o chefe secreto fica (chave de tradução); padrão: o planeta secreto. */
  placeKey?: string;
}

const ENEMIES: { id: EnemyKind; texture: string }[] = (['walker', 'hopper', 'bat', 'turret', 'fish', 'armored', 'drone', 'ember', 'plant', 'wisp'] as EnemyKind[]).map((id) => ({ id, texture: id }));
const BOSSES: { id: BossKind; texture: string; secret?: string; placeKey?: string }[] = [
  { id: 'core', texture: 'boss' },
  { id: 'storm', texture: 'storm' },
  { id: 'eclipse', texture: 'eclipse' },
  { id: 'colossus', texture: 'colossus' },
  { id: 'tree', texture: 'tree' },
  { id: 'titan', texture: 'titan' },
  { id: 'scarab', texture: 'scarab' },
  { id: 'baron', texture: 'baron' },
  { id: 'pudding', texture: 'pudding' },
  { id: 'sentinel', texture: 'sentinel' },
  { id: 'orelha', texture: 'orelha', secret: 'secret-cleared:orelha' },
  { id: 'vulto', texture: 'vulto', secret: 'secret-cleared:vulto' },
  { id: 'reflexo', texture: 'pix-reflexo', secret: 'secret-cleared:reflexo' },
  { id: 'magma', texture: 'magma', secret: 'secret-cleared:magma', placeKey: 'bestiary.volcanoPlace' },
];

export const BESTIARY: BestiaryEntry[] = [
  ...ENEMIES.map((e) => ({ id: e.id, type: 'enemy' as const, texture: e.texture })),
  ...BOSSES.map((b) => ({ id: b.id, type: 'boss' as const, texture: b.texture, secret: b.secret, placeKey: b.placeKey })),
];

export interface BestiaryProgress {
  unlockedLevels: number;
  bestTimes: Record<number, number>;
  storySeen: string[];
}

/**
 * Fase (índice) em que cada entrada aparece pela primeira vez, a partir das fases do jogo:
 * `levels[i]` traz os inimigos e o chefe da fase i.
 */
export function firstAppearances(levels: { enemies: readonly string[]; boss?: string }[]): Record<string, number> {
  const first: Record<string, number> = {};
  levels.forEach((l, i) => {
    for (const e of l.enemies) if (first[e] === undefined) first[e] = i;
    if (l.boss && first[l.boss] === undefined) first[l.boss] = i;
  });
  return first;
}

export function isDiscovered(entry: BestiaryEntry, first: Record<string, number>, p: BestiaryProgress): boolean {
  if (entry.secret) return p.storySeen.includes(entry.secret);
  const at = first[entry.id];
  if (at === undefined) return false;
  return entry.type === 'boss' ? p.bestTimes[at] !== undefined : at < p.unlockedLevels;
}
