import { describe, expect, it } from 'vitest';
import { activeEvent, easter, eventDate } from '../src/logic/events';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

describe('eventos por data', () => {
  it('Páscoa e Carnaval', () => {
    expect(iso(easter(2026))).toBe('2026-04-05');
    expect(iso(easter(2027))).toBe('2027-03-28');
    expect(iso(eventDate('carnaval', 2026))).toBe('2026-02-17');
  });
  it('Natal: de 11/12 a 01/01', () => {
    expect(activeEvent(d(2026, 12, 10))).toBeNull();
    expect(activeEvent(d(2026, 12, 11))?.id).toBe('natal');
    expect(activeEvent(d(2027, 1, 1))?.id).toBe('natal');
    expect(activeEvent(d(2027, 1, 2))).toBeNull();
  });
  it('janelas que se cruzam: vale a data mais próxima', () => {
    // Dia das Crianças (12/10) e Halloween (31/10): 18/10 está a 6 dias de um e 13 do outro.
    expect(activeEvent(d(2026, 10, 18))?.id).toBe('criancas');
    expect(activeEvent(d(2026, 10, 22))?.id).toBe('halloween');
  });
  it('Festa Junina e fora de época', () => {
    expect(activeEvent(d(2026, 6, 10))?.id).toBe('junina');
    expect(activeEvent(d(2026, 8, 15))).toBeNull();
  });
});
