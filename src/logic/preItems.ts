/**
 * Itens comprados com moedas antes de uma fase (no mapa): escudo, ímã e vida extra. Valem só
 * para aquela tentativa. Não existem no modo difícil e, se usados, a fase não dá a estrela de
 * tempo (o tempo-alvo é para quem joga sem ajuda). Módulo puro.
 */
import { STAR_TIME } from './stars';

export type PreItemId = 'shield' | 'magnet' | 'life';

export interface PreItem {
  id: PreItemId;
  price: number;
  color: number;
}

export const PRE_ITEMS: readonly PreItem[] = [
  { id: 'shield', price: 40, color: 0x41a6f6 },
  { id: 'magnet', price: 25, color: 0xb13e53 },
  { id: 'life', price: 60, color: 0xef7d57 },
];

export function preItemsCost(ids: readonly PreItemId[]): number {
  return PRE_ITEMS.filter((i) => ids.includes(i.id)).reduce((s, i) => s + i.price, 0);
}

/** Liga/desliga um item da seleção (sem passar do que a carteira paga). */
export function togglePreItem(selected: readonly PreItemId[], id: PreItemId, wallet: number): PreItemId[] {
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  const next = [...selected, id];
  return preItemsCost(next) <= wallet ? next : [...selected];
}

/** Estrelas da fase com itens: tira a de tempo. */
export function starsWithItems(mask: number, usedItems: boolean): number {
  return usedItems ? mask & ~STAR_TIME : mask;
}
