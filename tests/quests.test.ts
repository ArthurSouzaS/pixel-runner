import { describe, expect, it } from 'vitest';
import { QUESTS_PER_PERIOD, claimQuest, claimableCount, emptyQuests, msToNextDay, questProgress, rollQuests, sanitizeQuests, weekKey } from '../src/logic/quests';
import { emptyStats } from '../src/logic/stats';
import { sanitizeSave } from '../src/logic/save';

describe('missões diárias e semanais', () => {
  it('semana ISO', () => {
    expect(weekKey('2026-11-30')).toBe('2026-W49');
    expect(weekKey('2026-01-01')).toBe('2026-W01');
    expect(weekKey('2027-01-01')).toBe('2026-W53');
  });

  it('sorteia 3 diferentes de cada, iguais para a mesma data, e mede a partir do sorteio', () => {
    const stats = { ...emptyStats(), coins: 500 };
    const a = rollQuests(emptyQuests(), stats, '2026-11-30');
    const b = rollQuests(emptyQuests(), emptyStats(), '2026-11-30');
    expect(a.daily).toHaveLength(QUESTS_PER_PERIOD);
    expect(a.weekly).toHaveLength(QUESTS_PER_PERIOD);
    expect(new Set(a.daily.map((q) => q.id)).size).toBe(QUESTS_PER_PERIOD);
    expect(a.daily.map((q) => q.id)).toEqual(b.daily.map((q) => q.id));
    expect(rollQuests(a, stats, '2026-11-30')).toBe(a);
    const coins = a.daily.find((q) => q.stat === 'coins');
    if (coins) expect(questProgress(coins, stats)).toBe(0);
  });

  it('dia novo troca só as diárias', () => {
    const a = rollQuests(emptyQuests(), emptyStats(), '2026-11-30');
    const b = rollQuests(a, emptyStats(), '2026-12-01');
    expect(b.weekly).toBe(a.weekly);
    expect(b.day).toBe('2026-12-01');
  });

  it('pegar o prêmio só uma vez e só quando concluída', () => {
    let s = rollQuests(emptyQuests(), emptyStats(), '2026-11-30');
    const q = s.daily[0];
    const stats = { ...emptyStats(), [q.stat]: q.target };
    expect(claimQuest(s, 'daily', 0, emptyStats()).coins).toBe(0);
    expect(claimableCount(s, stats)).toBeGreaterThanOrEqual(1);
    const r = claimQuest(s, 'daily', 0, stats);
    expect(r.coins).toBe(q.reward);
    s = r.state;
    expect(claimQuest(s, 'daily', 0, stats).coins).toBe(0);
  });

  it('meia-noite UTC e save', () => {
    expect(msToNextDay(new Date('2026-11-30T23:00:00Z'))).toBe(3600000);
    expect(sanitizeSave({}, 50).quests).toEqual(emptyQuests());
    expect(sanitizeQuests({ day: 'x', daily: [{ id: 'nope' }, { id: 'coins', target: 5, base: 2, reward: 60, claimed: true }] }).daily).toEqual([{ id: 'coins', stat: 'coins', target: 5, base: 2, reward: 60, claimed: true }]);
  });
});
