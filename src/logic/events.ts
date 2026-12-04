/**
 * Eventos por data: o jogo fica enfeitado de 14 dias antes até 7 dias depois de cada data,
 * e o jogador ganha um chapéu de presente. Datas fixas e as móveis (Páscoa e Carnaval, pelo
 * cálculo da Páscoa). Se duas janelas se cruzam, vale a data mais próxima. Módulo puro.
 */
export type EventId = 'natal' | 'halloween' | 'junina' | 'pascoa' | 'carnaval' | 'criancas';

export const EVENT_IDS: readonly EventId[] = ['natal', 'halloween', 'junina', 'pascoa', 'carnaval', 'criancas'];
export const DAYS_BEFORE = 14;
export const DAYS_AFTER = 7;

/** Chapéu de presente de cada evento. */
export const EVENT_HAT: Record<EventId, string> = {
  natal: 'santa',
  halloween: 'pumpkin',
  junina: 'straw',
  pascoa: 'bunny',
  carnaval: 'feathers',
  criancas: 'propeller',
};

/** Cor do texto de cada evento. */
export const EVENT_COLORS: Record<EventId, number> = {
  natal: 0xa7f070,
  halloween: 0xef7d57,
  junina: 0xffcd75,
  pascoa: 0xd9a0ff,
  carnaval: 0x73eff7,
  criancas: 0x41a6f6,
};

const DAY = 86_400_000;

/** Domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher). */
export function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Data do evento num ano (meia-noite local). */
export function eventDate(id: EventId, year: number): Date {
  switch (id) {
    case 'natal':
      return new Date(year, 11, 25);
    case 'halloween':
      return new Date(year, 9, 31);
    case 'junina':
      return new Date(year, 5, 24);
    case 'criancas':
      return new Date(year, 9, 12);
    case 'pascoa':
      return easter(year);
    case 'carnaval': {
      // Terça de Carnaval: 47 dias antes da Páscoa.
      const e = easter(year);
      return new Date(e.getFullYear(), e.getMonth(), e.getDate() - 47);
    }
  }
}

const dayNumber = (d: Date): number => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);

/** Evento ativo nesta data (ou null), com o início e o fim da janela. */
export function activeEvent(now: Date): { id: EventId; date: Date; start: Date; end: Date } | null {
  const today = dayNumber(now);
  let best: { id: EventId; date: Date; dist: number } | null = null;
  for (const id of EVENT_IDS) {
    // O ano anterior e o seguinte cobrem janelas na virada do ano (Natal até 1º de janeiro).
    for (const y of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
      const date = eventDate(id, y);
      const diff = today - dayNumber(date);
      if (diff < -DAYS_BEFORE || diff > DAYS_AFTER) continue;
      const dist = Math.abs(diff);
      if (!best || dist < best.dist) best = { id, date, dist };
    }
  }
  if (!best) return null;
  const d = best.date;
  return { id: best.id, date: d, start: new Date(d.getFullYear(), d.getMonth(), d.getDate() - DAYS_BEFORE), end: new Date(d.getFullYear(), d.getMonth(), d.getDate() + DAYS_AFTER) };
}

export function isEventId(v: unknown): v is EventId {
  return typeof v === 'string' && (EVENT_IDS as readonly string[]).includes(v);
}
