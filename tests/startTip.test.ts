import { describe, expect, it } from 'vitest';
import { deviceKindFrom, installStepsKey, startTipDuration, startTipFor } from '../src/logic/startTip';

describe('dica ao abrir o jogo', () => {
  it('reconhece o aparelho', () => {
    expect(deviceKindFrom('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone', 5)).toBe('ios');
    expect(deviceKindFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5)).toBe('ios');
    expect(deviceKindFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0)).toBe('desktop');
    expect(deviceKindFrom('Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile', 'Linux armv8l', 5)).toBe('android');
    expect(deviceKindFrom('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 10)).toBe('desktop');
  });

  it('computador: tela cheia; celular: instalar; nada se já estiver assim', () => {
    expect(startTipFor('desktop', false, false)).toBe('fullscreen');
    expect(startTipFor('desktop', false, true)).toBeNull();
    expect(startTipFor('android', false, false)).toBe('install');
    expect(startTipFor('ios', true, false)).toBeNull();
  });

  it('é rápida (poucos segundos)', () => {
    expect(startTipDuration('fullscreen')).toBeLessThanOrEqual(5000);
    expect(startTipDuration('install')).toBeLessThanOrEqual(6500);
  });

  it('passo a passo certo para cada aparelho', () => {
    expect(installStepsKey('ios', false)).toBe('tip.install.ios');
    expect(installStepsKey('android', false)).toBe('tip.install.android');
    expect(installStepsKey('android', true)).toBe('tip.install.prompt');
  });
});
