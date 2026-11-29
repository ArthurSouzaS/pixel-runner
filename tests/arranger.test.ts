import { describe, expect, it } from 'vitest';
import { arrangeStep, bossIntensity, bossTempo, chordAt, harmonyNote, songLength, type MusicEvent } from '../src/audio/arranger';
import { WORLD_SONGS, chordNotes, noteNumber } from '../src/audio/songs';

const voices = (events: MusicEvent[]) => events.map((e) => e.voice);
const song = WORLD_SONGS.world1;
const allSteps = (intensity: 0 | 1 | 2 | 3, danger = false) => Array.from({ length: songLength(song) }, (_, i) => arrangeStep(song, i, { intensity, danger })).flat();

describe('arranjo dinâmico', () => {
  it('a segunda voz é nota do acorde e fica abaixo da melodia', () => {
    for (const [lead, chord] of [['E5', 'C'], ['C6', 'Am'], ['G5', 'G'], ['A5', 'F']] as const) {
      const h = harmonyNote(lead, chord);
      const pcs = chordNotes(chord, 4).map((n) => noteNumber(n) % 12);
      expect(pcs).toContain(noteNumber(h) % 12);
      expect(noteNumber(lead) - noteNumber(h)).toBeGreaterThanOrEqual(3);
      expect(noteNumber(lead) - noteNumber(h)).toBeLessThan(15);
    }
  });

  it('todas as músicas compostas guardam os acordes', () => {
    for (const [key, s] of Object.entries(WORLD_SONGS)) {
      expect(s.chords?.length, key).toBeGreaterThan(0);
      expect(chordAt(s, 0)).toBe(s.chords![0]);
    }
  });

  it('calmo é mais vazio que normal, que é mais vazio que ação e clímax', () => {
    const counts = ([0, 1, 2, 3] as const).map((i) => allSteps(i).length);
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[1]).toBeLessThan(counts[2]);
    expect(counts[2]).toBeLessThan(counts[3]);
  });

  it('calmo não tem caixa; ação tem segunda voz e chimbal aberto; clímax dobra a melodia', () => {
    expect(voices(allSteps(0))).not.toContain('snare');
    expect(voices(allSteps(1))).not.toContain('harmony');
    expect(voices(allSteps(2))).toEqual(expect.arrayContaining(['harmony', 'openHat', 'crash']));
    expect(voices(allSteps(2))).not.toContain('double');
    expect(voices(allSteps(3))).toContain('double');
  });

  it('virada de bateria no fim de cada frase de 4 compassos', () => {
    const snaresAt = (bar: number) => Array.from({ length: 8 }, (_, i) => arrangeStep(song, bar * 8 + i, { intensity: 1, danger: false })).flat().filter((e) => e.voice === 'snare').length;
    expect(snaresAt(3)).toBeGreaterThan(snaresAt(1));
  });

  it('última vida: batida de coração em todo compasso', () => {
    const hearts = allSteps(1, true).filter((e) => e.voice === 'heart');
    expect(hearts.length).toBe((songLength(song) / 8) * 2);
    expect(allSteps(1).some((e) => e.voice === 'heart')).toBe(false);
  });

  it('a melodia é a mesma em todos os climas (só o arranjo muda)', () => {
    const leads = (i: 0 | 1 | 2 | 3) => allSteps(i).filter((e) => e.voice === 'lead').map((e) => e.notes[0]);
    expect(leads(0)).toEqual(leads(1));
    expect(leads(3)).toEqual(leads(1));
  });

  it('chefe acelera e chega ao clímax no último terço da vida', () => {
    expect(bossTempo(1)).toBe(1);
    expect(bossTempo(0.5)).toBeGreaterThan(1);
    expect(bossTempo(0.2)).toBeGreaterThan(bossTempo(0.5));
    expect(bossIntensity(0.9)).toBe(2);
    expect(bossIntensity(0.3)).toBe(3);
  });

  it('nenhum evento com nota inválida em nenhuma música e clima', () => {
    // Cada música uma vez (vários temas apontam para a mesma trilha); uma volta inteira mais
    // um pedaço da segunda, onde o arpejo é espelhado.
    for (const s of new Set(Object.values(WORLD_SONGS)))
      for (const intensity of [0, 1, 2, 3] as const)
        for (let i = 0; i < songLength(s) + 16; i++)
          for (const e of arrangeStep(s, i, { intensity, danger: true })) {
            for (const n of e.notes) expect(() => noteNumber(n)).not.toThrow();
            expect(e.steps).toBeGreaterThan(0);
          }
  }, 20000);
});
