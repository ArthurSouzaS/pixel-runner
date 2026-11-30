import { describe, expect, it } from 'vitest';
import { STAR_CLEAR, STAR_PERFECT, STAR_REWARDS, STAR_TIME, addStars, countStars, dueRewards, emptyStars, nextReward, sanitizeStars, starsFor, totalStars } from '../src/logic/stars';
import { sanitizeSave } from '../src/logic/save';

const base = { coinsTotal: 10, coinsCollected: 3, enemiesTotal: 4, enemiesDefeated: 1, deaths: 2, seconds: 90, parSeconds: 60 };

describe('estrelas', () => {
  it('concluir sempre dá a primeira', () => {
    expect(starsFor(base)).toBe(STAR_CLEAR);
  });

  it('perfeita com todas as moedas ou todos os inimigos', () => {
    expect(starsFor({ ...base, coinsCollected: 10 }) & STAR_PERFECT).toBeTruthy();
    expect(starsFor({ ...base, enemiesDefeated: 4 }) & STAR_PERFECT).toBeTruthy();
  });

  it('arena sem moedas nem inimigos: perfeita é vencer sem morrer', () => {
    const arena = { ...base, coinsTotal: 0, coinsCollected: 0, enemiesTotal: 0, enemiesDefeated: 0 };
    expect(starsFor(arena) & STAR_PERFECT).toBe(0);
    expect(starsFor({ ...arena, deaths: 0 }) & STAR_PERFECT).toBeTruthy();
  });

  it('tempo-alvo', () => {
    expect(starsFor({ ...base, seconds: 60 }) & STAR_TIME).toBeTruthy();
    expect(starsFor({ ...base, seconds: 61 }) & STAR_TIME).toBe(0);
  });

  it('junta estrelas sem perder as antigas e diz quais são novas', () => {
    let s = addStars(emptyStars(), 3, STAR_CLEAR | STAR_TIME).state;
    const r = addStars(s, 3, STAR_CLEAR | STAR_PERFECT);
    s = r.state;
    expect(r.gained).toBe(STAR_PERFECT);
    expect(countStars(s.levels[3])).toBe(3);
    expect(totalStars(s)).toBe(3);
    expect(addStars(s, 3, STAR_CLEAR).gained).toBe(0);
  });

  it('prêmios em ordem, entregues uma vez', () => {
    const levels: Record<number, number> = {};
    for (let i = 0; i < 9; i++) levels[i] = 7; // 27 estrelas
    expect(dueRewards({ levels, claimed: 0 }).map((r) => r.stars)).toEqual([10, 25]);
    expect(dueRewards({ levels, claimed: 2 })).toEqual([]);
    expect(nextReward({ levels, claimed: 2 })?.stars).toBe(45);
    expect(STAR_REWARDS[STAR_REWARDS.length - 1].stars).toBe(150);
  });

  it('save antigo começa sem estrelas; dados inválidos são descartados', () => {
    expect(sanitizeSave({}, 50).stars).toEqual(emptyStars());
    expect(sanitizeStars({ levels: { 0: 7, 1: 9, 70: 3, x: 1, 2: -1 }, claimed: 99 }, 50)).toEqual({ levels: { 0: 7, 1: 1 }, claimed: STAR_REWARDS.length });
  });
});

describe('modo difícil', async () => {
  const { BossArmor, addHardClear, emptyHard, hardComplete, hardUnlocked, sanitizeHard } = await import('../src/logic/hardMode');
  it('libera depois da última fase', () => {
    expect(hardUnlocked({ 48: 10 }, 50)).toBe(false);
    expect(hardUnlocked({ 49: 10 }, 50)).toBe(true);
  });
  it('armadura: um pisão em cada três não fere (50% a mais)', () => {
    const a = new BossArmor();
    expect([a.stomp(), a.stomp(), a.stomp(), a.stomp()]).toEqual(['armor', 'hit', 'hit', 'armor']);
    a.reset();
    expect(a.up).toBe(true);
  });
  it('conta fases concluídas e valida o save', () => {
    let h = addHardClear(emptyHard(), 3);
    h = addHardClear(h, 1);
    expect(addHardClear(h, 3)).toBe(h);
    expect(h.levels).toEqual([1, 3]);
    expect(hardComplete({ on: true, levels: [0, 1] }, 2)).toBe(true);
    expect(sanitizeHard({ on: 'x', levels: [1, 1, -2, 99, 2] }, 50)).toEqual({ on: false, levels: [1, 2] });
  });
});

describe('arena dos chefes', async () => {
  const { offerRushTime, rushOrder, sanitizeRush } = await import('../src/logic/bossRush');
  it('só os chefes já vencidos, em ordem', () => {
    const levels = [{}, { boss: 'a' }, {}, { boss: 'b' }, { boss: 'c' }];
    expect(rushOrder(levels, { 1: 30, 4: 20, 2: 5 })).toEqual([1, 4]);
  });
  it('recorde por quantidade de chefes', () => {
    let r = offerRushTime({}, 2, 100);
    expect(r.isPb).toBe(true);
    expect(offerRushTime(r.records, 2, 120).isPb).toBe(false);
    r = offerRushTime(r.records, 2, 90);
    expect(r.records).toEqual({ 2: 90 });
    expect(sanitizeRush({ 2: 90, 0: 5, x: 1, 3: -1 })).toEqual({ 2: 90 });
  });
});
