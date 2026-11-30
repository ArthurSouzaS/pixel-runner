/**
 * Missões diárias e semanais: três de cada, sorteadas pela data (iguais para todo mundo
 * no mesmo dia/semana), medidas pelas estatísticas do save a partir do momento do sorteio.
 * Concluídas, dão moedas ao tocar em "Pegar". Módulo puro.
 */
import { hashString, mulberry32 } from './procgen';
import type { PlayerStats, StatKey } from './stats';

export type QuestPeriod = 'daily' | 'weekly';

interface QuestTemplate {
  id: string;
  stat: StatKey;
  daily: number;
  weekly: number;
}

/** Modelos: o alvo semanal é bem maior que o diário. */
export const QUEST_POOL: readonly QuestTemplate[] = [
  { id: 'coins', stat: 'coins', daily: 80, weekly: 500 },
  { id: 'enemies', stat: 'enemies', daily: 15, weekly: 100 },
  { id: 'levels', stat: 'levelsCleared', daily: 3, weekly: 15 },
  { id: 'jumps', stat: 'jumps', daily: 150, weekly: 1000 },
  { id: 'doubleJumps', stat: 'doubleJumps', daily: 25, weekly: 150 },
  { id: 'dashes', stat: 'dashes', daily: 25, weekly: 150 },
  { id: 'perfect', stat: 'perfectLevels', daily: 1, weekly: 5 },
  { id: 'flawless', stat: 'flawlessLevels', daily: 2, weekly: 8 },
];

/** Moedas por missão (semanais valem mais). */
export const QUEST_REWARD: Record<QuestPeriod, number> = { daily: 60, weekly: 250 };
export const QUESTS_PER_PERIOD = 3;

export interface Quest {
  id: string;
  stat: StatKey;
  target: number;
  /** Valor da estatística quando a missão foi sorteada. */
  base: number;
  reward: number;
  claimed: boolean;
}

export interface QuestState {
  day: string;
  week: string;
  daily: Quest[];
  weekly: Quest[];
}

export function emptyQuests(): QuestState {
  return { day: '', week: '', daily: [], weekly: [] };
}

/** Semana ISO da data ("2026-W48"). */
export function weekKey(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // segunda = 0
  d.setUTCDate(d.getUTCDate() - day + 3); // quinta da mesma semana
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function pick(seed: string, period: QuestPeriod, stats: PlayerStats): Quest[] {
  const random = mulberry32(hashString(`quests:${period}:${seed}`));
  const pool = [...QUEST_POOL];
  const out: Quest[] = [];
  while (out.length < QUESTS_PER_PERIOD && pool.length > 0) {
    const t = pool.splice(Math.floor(random() * pool.length), 1)[0];
    out.push({ id: t.id, stat: t.stat, target: t[period], base: stats[t.stat] ?? 0, reward: QUEST_REWARD[period], claimed: false });
  }
  return out;
}

/** Sorteia de novo o que venceu (dia ou semana diferente); o resto fica como está. */
export function rollQuests(state: QuestState, stats: PlayerStats, today: string): QuestState {
  const week = weekKey(today);
  let next = state;
  if (state.day !== today) next = { ...next, day: today, daily: pick(today, 'daily', stats) };
  if (state.week !== week) next = { ...next, week, weekly: pick(week, 'weekly', stats) };
  return next;
}

export function questProgress(q: Quest, stats: PlayerStats): number {
  return Math.max(0, Math.min(q.target, Math.floor((stats[q.stat] ?? 0) - q.base)));
}

export function questDone(q: Quest, stats: PlayerStats): boolean {
  return questProgress(q, stats) >= q.target;
}

/** Marca como pega; devolve as moedas (0 se não dá para pegar). */
export function claimQuest(state: QuestState, period: QuestPeriod, index: number, stats: PlayerStats): { state: QuestState; coins: number } {
  const q = state[period][index];
  if (!q || q.claimed || !questDone(q, stats)) return { state, coins: 0 };
  const list = state[period].map((item, i) => (i === index ? { ...item, claimed: true } : item));
  return { state: { ...state, [period]: list }, coins: q.reward };
}

/** Missões prontas para pegar (para o "!" do quadro da vila). */
export function claimableCount(state: QuestState, stats: PlayerStats): number {
  return [...state.daily, ...state.weekly].filter((q) => !q.claimed && questDone(q, stats)).length;
}

/** Tempo até as próximas diárias (meia-noite UTC, quando a data muda). */
export function msToNextDay(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}

function sanitizeList(raw: unknown): Quest[] {
  if (!Array.isArray(raw)) return [];
  const out: Quest[] = [];
  for (const item of raw.slice(0, QUESTS_PER_PERIOD)) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Record<string, unknown>;
    const t = QUEST_POOL.find((p) => p.id === q.id);
    if (!t) continue;
    const num = (v: unknown, min: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= min ? v : min);
    out.push({ id: t.id, stat: t.stat, target: Math.max(1, Math.floor(num(q.target, 1))), base: num(q.base, 0), reward: Math.floor(num(q.reward, 0)), claimed: q.claimed === true });
  }
  return out;
}

export function sanitizeQuests(raw: unknown): QuestState {
  if (!raw || typeof raw !== 'object') return emptyQuests();
  const r = raw as Record<string, unknown>;
  return {
    day: typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : '',
    week: typeof r.week === 'string' && /^\d{4}-W\d{2}$/.test(r.week) ? r.week : '',
    daily: sanitizeList(r.daily),
    weekly: sanitizeList(r.weekly),
  };
}
