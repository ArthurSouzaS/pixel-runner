import { describe, expect, it } from 'vitest';
import { preItemsCost, starsWithItems, togglePreItem } from '../src/logic/preItems';
import { STAR_CLEAR, STAR_TIME } from '../src/logic/stars';

describe('itens antes da fase', () => {
  it('soma o preço e liga/desliga', () => {
    expect(preItemsCost(['shield', 'life'])).toBe(100);
    expect(togglePreItem([], 'shield', 500)).toEqual(['shield']);
    expect(togglePreItem(['shield'], 'shield', 500)).toEqual([]);
  });
  it('não escolhe o que a carteira não paga', () => {
    expect(togglePreItem(['shield'], 'life', 70)).toEqual(['shield']);
    expect(togglePreItem([], 'magnet', 10)).toEqual([]);
  });
  it('com itens a estrela de tempo não vem', () => {
    expect(starsWithItems(STAR_CLEAR | STAR_TIME, true)).toBe(STAR_CLEAR);
    expect(starsWithItems(STAR_CLEAR | STAR_TIME, false)).toBe(STAR_CLEAR | STAR_TIME);
  });
});
