import { describe, expect, it } from 'vitest';
import { SHIELD_DROP_DELAY_MS, SHIELD_DROP_LIFETIME_MS, SHIELD_DROP_MAX, ShieldDropSchedule, shieldDropsEnabled } from '../src/logic/bossShieldDrop';
import { MAX_LIVES, createCoopRun, createRun, livesOf, perfectKind, perfectReward } from '../src/logic/score';

describe('fase perfeita', () => {
  const base = { coinsTotal: 10, coinsCollected: 3, enemiesTotal: 5, enemiesDefeated: 1 };
  it('todas as moedas, todos os inimigos ou os dois', () => {
    expect(perfectKind(base)).toBeNull();
    expect(perfectKind({ ...base, coinsCollected: 10 })).toBe('coins');
    expect(perfectKind({ ...base, enemiesDefeated: 5 })).toBe('enemies');
    expect(perfectKind({ ...base, coinsCollected: 10, enemiesDefeated: 5 })).toBe('both');
  });
  it('fase sem moedas nem inimigos (arena de chefe) não conta', () => {
    expect(perfectKind({ coinsTotal: 0, coinsCollected: 0, enemiesTotal: 0, enemiesDefeated: 0 })).toBeNull();
  });
  it('dá uma vida (aos dois no cooperativo), sem passar do máximo', () => {
    const r = perfectReward(createRun(0, 3), { ...base, coinsCollected: 10 });
    expect(livesOf(r.run, 0)).toBe(4);
    expect(r.lifeGained).toBe(true);
    const coop = perfectReward(createCoopRun(0, 2), { ...base, enemiesDefeated: 5 }, 2);
    expect([livesOf(coop.run, 0), livesOf(coop.run, 1)]).toEqual([3, 3]);
    const full = perfectReward(createRun(0, MAX_LIVES), { ...base, coinsCollected: 10 });
    expect(full.kind).toBe('coins');
    expect(full.lifeGained).toBe(false);
    expect(livesOf(full.run, 0)).toBe(MAX_LIVES);
  });
});

describe('escudos extras nas lutas de chefe', () => {
  it('só nos chefes secretos e a partir do Mundo 4', () => {
    expect(shieldDropsEnabled(2, false)).toBe(false);
    expect(shieldDropsEnabled(3, true)).toBe(true);
    expect(shieldDropsEnabled(4, false)).toBe(true);
  });
  it('aparece um tempo depois de perder o escudo, e some se não pegar', () => {
    const s = new ShieldDropSchedule(3, () => 0);
    expect(s.update(0, true)).toBeNull();
    s.shieldLost(1000);
    expect(s.update(1000 + SHIELD_DROP_DELAY_MS - 1, true)).toBeNull();
    expect(s.update(1000 + SHIELD_DROP_DELAY_MS, true)).toEqual({ type: 'spawn', spot: 0 });
    const t = 1000 + SHIELD_DROP_DELAY_MS + SHIELD_DROP_LIFETIME_MS;
    expect(s.update(t, true)).toEqual({ type: 'expire' });
    // Volta depois do mesmo intervalo, em outro lugar.
    expect(s.update(t + SHIELD_DROP_DELAY_MS, true)).toEqual({ type: 'spawn', spot: 1 });
  });
  it('não aparece se ninguém precisa e tem limite por luta', () => {
    const s = new ShieldDropSchedule(2, () => 0);
    s.shieldLost(0);
    expect(s.update(SHIELD_DROP_DELAY_MS, false)).toBeNull();
    let now = 0;
    for (let i = 0; i < SHIELD_DROP_MAX; i++) {
      s.shieldLost(now);
      now += SHIELD_DROP_DELAY_MS;
      expect(s.update(now, true)?.type).toBe('spawn');
      s.collected();
    }
    s.shieldLost(now);
    expect(s.update(now + SHIELD_DROP_DELAY_MS * 2, true)).toBeNull();
    s.reset();
    s.shieldLost(0);
    expect(s.update(SHIELD_DROP_DELAY_MS, true)?.type).toBe('spawn');
  });
});
