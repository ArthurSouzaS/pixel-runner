import { describe, expect, it } from 'vitest';
import { addWorldStat, barFractions, sanitizeWorldStats, worldStat } from '../src/logic/worldStats';
import { sanitizeSave } from '../src/logic/save';

describe('estatísticas por mundo', () => {
  it('soma por mundo e ignora valores inválidos', () => {
    let s = addWorldStat({}, 2, 'deaths');
    s = addWorldStat(s, 2, 'deaths', 2);
    s = addWorldStat(s, 2, 'time', 12.5);
    expect(worldStat(s, 2)).toEqual({ time: 12.5, deaths: 3, coins: 0, clears: 0 });
    expect(addWorldStat(s, 0, 'coins', 5)).toBe(s);
    expect(addWorldStat(s, 3, 'coins', 0)).toBe(s);
    expect(worldStat(s, 9).clears).toBe(0);
  });

  it('barras proporcionais ao maior valor', () => {
    expect(barFractions([10, 5, 0])).toEqual([1, 0.5, 0]);
    expect(barFractions([0, 0])).toEqual([0, 0]);
  });

  it('save antigo começa vazio; lixo é descartado', () => {
    expect(sanitizeSave({}, 50).worldStats).toEqual({});
    expect(sanitizeWorldStats({ 1: { time: 3, deaths: 2.7, coins: -1, clears: 'x' }, 0: { time: 1 }, abc: {} }, 30)).toEqual({ 1: { time: 3, deaths: 2, coins: 0, clears: 0 } });
  });
});
