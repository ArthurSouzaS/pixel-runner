import { describe, expect, it } from 'vitest';
import { BESTIARY, firstAppearances, isDiscovered } from '../src/logic/bestiary';
import { LEVELS } from '../src/levels';
import { parseLevel } from '../src/logic/levelParser';

const first = firstAppearances(LEVELS.map((l) => ({ enemies: parseLevel(l.map).enemies.map((e) => e.kind), boss: l.boss })));
const entry = (id: string) => BESTIARY.find((e) => e.id === id)!;

describe('bestiário', () => {
  it('todos os inimigos e chefes da história aparecem em alguma fase', () => {
    for (const e of BESTIARY) if (!e.secret) expect(first[e.id], e.id).toBeTypeOf('number');
  });
  it('inimigo: descoberto ao chegar na fase; chefe: ao vencer', () => {
    const p = { unlockedLevels: 1, bestTimes: {}, storySeen: [] as string[] };
    expect(isDiscovered(entry('walker'), first, p)).toBe(true);
    expect(isDiscovered(entry('wisp'), first, p)).toBe(false);
    expect(isDiscovered(entry('core'), first, { ...p, unlockedLevels: 5 })).toBe(false);
    expect(isDiscovered(entry('core'), first, { ...p, unlockedLevels: 6, bestTimes: { [first.core]: 90 } })).toBe(true);
  });
  it('chefes secretos pela marca da história', () => {
    const p = { unlockedLevels: 50, bestTimes: {}, storySeen: ['secret-cleared:vulto'] };
    expect(isDiscovered(entry('vulto'), first, p)).toBe(true);
    expect(isDiscovered(entry('orelha'), first, p)).toBe(false);
  });
});
