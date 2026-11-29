import { describe, expect, it } from 'vitest';
import { CRYSTAL_WARN_MS, crystalStateAt, stalactiteTriggered } from '../src/logic/crystal';
import { parseLevel } from '../src/logic/levelParser';

describe('plataformas de cristal', () => {
  const c = { x: 0, y: 10, width: 3, period: 4000, offset: 0 };
  it('ficam sólidas na primeira metade do ciclo e somem na segunda', () => {
    expect(crystalStateAt(c, 0).solid).toBe(true);
    expect(crystalStateAt(c, 1999).solid).toBe(true);
    expect(crystalStateAt(c, 2000).solid).toBe(false);
    expect(crystalStateAt(c, 4100).solid).toBe(true);
  });
  it('piscam antes de sumir', () => {
    expect(crystalStateAt(c, 2000 - CRYSTAL_WARN_MS - 1).warning).toBe(false);
    expect(crystalStateAt(c, 2000 - CRYSTAL_WARN_MS + 1).warning).toBe(true);
    expect(crystalStateAt(c, 2500).warning).toBe(false);
  });
  it('com meio período de atraso, duas fileiras se alternam', () => {
    const other = { ...c, offset: 2000 };
    for (const t of [0, 1000, 2500, 3900]) expect(crystalStateAt(c, t).solid).toBe(!crystalStateAt(other, t).solid);
  });
});

describe('estalactites', () => {
  it('caem só quando alguém passa embaixo', () => {
    expect(stalactiteTriggered(100, 20, 110, 200)).toBe(true);
    expect(stalactiteTriggered(100, 20, 160, 200)).toBe(false);
    expect(stalactiteTriggered(100, 20, 100, 10)).toBe(false);
  });
  it('o mapa reconhece `Y`', () => {
    expect(parseLevel(['..Y..', '.....', '#####']).stalactites).toEqual([{ x: 2, y: 0 }]);
  });
});
