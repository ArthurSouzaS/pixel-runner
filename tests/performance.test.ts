import { describe, expect, it } from 'vitest';
import { isRunningSlow, isWeakDevice, perfProfile, sanitizePerfMode } from '../src/logic/performance';

const pc = { cores: 8, memory: 16, mobile: false, autoLow: false };
const goodPhone = { cores: 8, memory: 8, mobile: true, autoLow: false };
const weakPhone = { cores: 4, memory: 2, mobile: true, autoLow: false };

describe('desempenho', () => {
  it('reconhece celular fraco (PC nunca é "fraco")', () => {
    expect(isWeakDevice(weakPhone)).toBe(true);
    expect(isWeakDevice(goodPhone)).toBe(false);
    expect(isWeakDevice({ ...pc, cores: 2 })).toBe(false);
    expect(isWeakDevice({ ...goodPhone, memory: null })).toBe(false);
  });
  it('automático: bonito em aparelho bom, leve em fraco ou depois de travar', () => {
    expect(perfProfile('auto', pc)).toEqual({ scale: 2, light: false });
    expect(perfProfile('auto', weakPhone)).toEqual({ scale: 1, light: true });
    expect(perfProfile('auto', { ...goodPhone, autoLow: true })).toEqual({ scale: 1, light: true });
  });
  it('a escolha do jogador manda', () => {
    expect(perfProfile('pretty', weakPhone)).toEqual({ scale: 2, light: false });
    expect(perfProfile('light', pc)).toEqual({ scale: 1, light: true });
  });
  it('travando = média dos últimos segundos abaixo de 45 fps', () => {
    expect(isRunningSlow([30, 30])).toBe(false);
    expect(isRunningSlow([60, 60, 60, 60, 60])).toBe(false);
    expect(isRunningSlow([60, 40, 38, 41, 39, 42])).toBe(true);
  });
  it('valor salvo inválido vira automático', () => {
    expect(sanitizePerfMode('pretty')).toBe('pretty');
    expect(sanitizePerfMode('x')).toBe('auto');
  });
});
