import { describe, expect, it } from 'vitest';
import { DEV_TAPS, DevTapCounter, defaultDev, isDevOnlyLevel, playableLevels, sanitizeDev } from '../src/logic/devMode';
import { SAVE_CODE_PREFIX_Z, decodeSaveCode, encodeSaveCode, freshSave, readActiveSlot, slotKey, summarizeSlot } from '../src/logic/saveSlots';
import { SAVE_KEY, defaultSave, loadSave, writeSave } from '../src/logic/save';

describe('modo desenvolvedor', () => {
  it('7 toques seguidos revelam; pausa longa recomeça a contagem', () => {
    const c = new DevTapCounter();
    let t = 0;
    for (let i = 0; i < DEV_TAPS - 1; i++) expect(c.tap((t += 300))).toBe(false);
    expect(c.tap((t += 300))).toBe(true);
    for (let i = 0; i < 3; i++) c.tap((t += 300));
    expect(c.tap((t += 2000))).toBe(false);
  });

  it('libera a entrada sem mexer no progresso real', () => {
    const on = { enabled: true, allLevels: true };
    expect(playableLevels(4, on, 50)).toBe(50);
    expect(playableLevels(4, defaultDev(), 50)).toBe(4);
    expect(isDevOnlyLevel(10, 4, on)).toBe(true);
    expect(isDevOnlyLevel(2, 4, on)).toBe(false);
    expect(isDevOnlyLevel(10, 4, { enabled: false, allLevels: true })).toBe(false);
    expect(sanitizeDev({ enabled: false, allLevels: true })).toEqual(defaultDev());
  });
});

describe('espaços de save', () => {
  const memory = (): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; data: Record<string, string> } => {
    const data: Record<string, string> = {};
    return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
  };

  it('o espaço 1 continua na chave antiga; cada espaço tem a sua', () => {
    expect(slotKey(0)).toBe(SAVE_KEY);
    expect(new Set([0, 1, 2].map(slotKey)).size).toBe(3);
    const st = memory();
    expect(readActiveSlot(st)).toBe(0);
    st.setItem('pixel-runner:slot', '2');
    expect(readActiveSlot(st)).toBe(2);
    st.setItem('pixel-runner:slot', '9');
    expect(readActiveSlot(st)).toBe(0);
    writeSave(st, { ...defaultSave(), wallet: 77 }, slotKey(1));
    expect(loadSave(st, 50, slotKey(1)).wallet).toBe(77);
    expect(loadSave(st, 50).wallet).toBe(0);
  });

  it('resumo do espaço e jogo novo com as configurações do aparelho', () => {
    expect(summarizeSlot(null, 50).empty).toBe(true);
    const s = summarizeSlot(JSON.stringify({ ...defaultSave(), bestTimes: { 0: 10, 1: 20 }, wallet: 30 }), 50);
    expect(s).toMatchObject({ empty: false, levels: 2, coins: 30 });
    const fresh = freshSave({ ...defaultSave(), lang: 'en', wallet: 999, storySeen: ['tip-install', 'world4'] });
    expect(fresh.lang).toBe('en');
    expect(fresh.wallet).toBe(0);
    expect(fresh.storySeen).toEqual(['tip-install']);
  });

  it('código de transferência ida e volta, recusando código alterado', async () => {
    const save = { ...defaultSave(), wallet: 1234, unlockedLevels: 12, playerName: 'ANA' };
    const code = await encodeSaveCode(save);
    expect(code.startsWith(SAVE_CODE_PREFIX_Z)).toBe(true);
    const back = await decodeSaveCode(`\n${code}  `, 50);
    expect(back.ok && back.save.wallet).toBe(1234);
    expect(back.ok && back.save.playerName).toBe('ANA');
    expect((await decodeSaveCode(code.slice(0, -4), 50)).ok).toBe(false);
    expect((await decodeSaveCode('oi', 50)).ok).toBe(false);
    const file = await decodeSaveCode(JSON.stringify(save), 50);
    expect(file.ok && file.save.unlockedLevels).toBe(12);
    expect((await decodeSaveCode('{"foo":1}', 50)).ok).toBe(false);
  });
});
