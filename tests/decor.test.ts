import { describe, expect, it } from 'vitest';
import { DECOR_SLOTS, buyDecor, emptyDecor, placeDecor, sanitizeDecor, slotOptions } from '../src/logic/decor';
import { sanitizeSave } from '../src/logic/save';

describe('casa do Pix decorável', () => {
  it('compra com moedas, uma vez', () => {
    const r = buyDecor(emptyDecor(), 100, 'plant');
    expect(r.ok && r.wallet).toBe(20);
    if (!r.ok) return;
    expect(buyDecor(r.state, 500, 'plant')).toEqual({ ok: false, reason: 'owned' });
    expect(buyDecor(emptyDecor(), 10, 'arcade')).toEqual({ ok: false, reason: 'funds' });
  });

  it('só coloca itens comprados e do tipo do lugar; um item fica num lugar só', () => {
    let s = { owned: ['plant', 'teddy'], placed: {} };
    expect(placeDecor(s, 'floor1', 'globe')).toBe(s);
    expect(placeDecor(s, 'bed', 'plant')).toBe(s);
    s = placeDecor(s, 'floor1', 'plant');
    s = placeDecor(s, 'floor3', 'plant');
    expect(s.placed).toEqual({ floor3: 'plant' });
    s = placeDecor(s, 'floor3', null);
    expect(s.placed).toEqual({});
  });

  it('opções de cada lugar começam pelo vazio', () => {
    for (const slot of DECOR_SLOTS) {
      const opts = slotOptions(slot);
      expect(opts[0]).toBeNull();
      expect(opts.slice(1).every((o) => o?.kind === slot.kind)).toBe(true);
    }
  });

  it('save antigo começa sem enfeites; lixo é descartado', () => {
    expect(sanitizeSave({}, 50).decor).toEqual(emptyDecor());
    expect(sanitizeDecor({ owned: ['plant', 'xyz', 'plant'], placed: { floor1: 'plant', bed: 'plant', desk: 'radio' } })).toEqual({ owned: ['plant'], placed: { floor1: 'plant' } });
  });
});
