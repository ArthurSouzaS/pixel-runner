import { describe, expect, it } from 'vitest';
import { CLIP_SEGMENT_MS, clipExtension, clipFileName, pickClipType, planSegments } from '../src/logic/clip';

describe('clipes', () => {
  it('prefere MP4 e cai para WebM; sem suporte não grava', () => {
    expect(pickClipType((t) => t.startsWith('video/mp4'))).toMatch(/^video\/mp4/);
    expect(pickClipType((t) => t === 'video/webm;codecs=vp9,opus')).toBe('video/webm;codecs=vp9,opus');
    expect(pickClipType(() => false)).toBeNull();
    expect(
      pickClipType(() => {
        throw new Error('antigo');
      }),
    ).toBeNull();
  });

  it('nome do arquivo sem acentos e com a extensão certa', () => {
    expect(clipFileName('fase 12', 'video/mp4;codecs=avc1')).toBe('pixel-runner-fase-12.mp4');
    expect(clipFileName('Ação Total!', 'video/webm')).toBe('pixel-runner-acao-total.webm');
    expect(clipFileName('', 'video/webm')).toBe('pixel-runner.webm');
    expect(clipExtension('video/webm;codecs=vp8')).toBe('webm');
  });

  it('guarda só o final da fase: no máximo dois trechos', () => {
    expect(planSegments([])).toEqual({ start: true, drop: 0 });
    expect(planSegments([10_000])).toEqual({ start: false, drop: 0 });
    expect(planSegments([CLIP_SEGMENT_MS])).toEqual({ start: true, drop: 0 });
    expect(planSegments([CLIP_SEGMENT_MS * 2, CLIP_SEGMENT_MS])).toEqual({ start: true, drop: 1 });
    // Simula 5 minutos: o trecho mais antigo nunca passa de dois trechos de duração.
    let segs: number[] = [];
    for (let ms = 0; ms <= 300_000; ms += 500) {
      segs = segs.map((s) => s + 500);
      const plan = planSegments(segs);
      if (plan.start) segs.push(0);
      segs = segs.slice(plan.drop);
      expect(segs.length).toBeLessThanOrEqual(2);
      expect(segs[0]).toBeLessThanOrEqual(CLIP_SEGMENT_MS * 2);
    }
    expect(segs[0]).toBeGreaterThanOrEqual(CLIP_SEGMENT_MS);
  });
});
