/**
 * Arranjo dinâmico: transforma um passo da música em notas a tocar, de acordo com o "clima"
 * do jogo naquele momento. A mesma trilha soa mais vazia quando o jogador está parado,
 * cheia quando ele corre, ganha segunda voz, chimbal acelerado e viradas de bateria quando
 * há perigo por perto, e fica no máximo (melodia dobrada, pratos, viradas a cada 2 compassos)
 * na reta final de um chefe. Com uma vida só, entra uma batida de coração por baixo.
 *
 * Módulo puro (sem Web Audio), coberto por testes. O `Sfx` só toca os eventos.
 */
import { type Pattern, STEPS_PER_BAR, type Song, chordNotes, noteLength, noteNumber } from './songs';

/** 0 = calmo (parado), 1 = normal, 2 = ação (perigo perto), 3 = clímax (fim de chefe, fuga). */
export type Intensity = 0 | 1 | 2 | 3;

export interface MusicMood {
  intensity: Intensity;
  /** Última vida: batida de coração por baixo da música. */
  danger: boolean;
}

export const DEFAULT_MOOD: MusicMood = { intensity: 1, danger: false };

export type Voice = 'lead' | 'harmony' | 'double' | 'bass' | 'arp' | 'pad' | 'kick' | 'snare' | 'hat' | 'openHat' | 'crash' | 'heart';

export interface MusicEvent {
  voice: Voice;
  /** Notas (vazio para bateria). */
  notes: string[];
  /** Duração em passos (colcheias). */
  steps: number;
  /** Deslocamento dentro do passo (0 ou 0,5 = semicolcheia). */
  offset: number;
  /** Multiplicador de volume em relação ao padrão da voz. */
  gain: number;
}

/** Compassos de uma frase musical: pratos no começo e virada no fim. */
export const PHRASE_BARS = 4;

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

/** Duração total da música em passos (o maior padrão manda). */
export function songLength(song: Song): number {
  return Math.max(song.lead.length, song.bass.length, song.arp?.length ?? 0, song.pad?.length ?? 0, song.kick?.length ?? 0);
}

/** Acorde do compasso em que está o passo (se a música tiver acordes). */
export function chordAt(song: Song, step: number): string | undefined {
  if (!song.chords || song.chords.length === 0) return undefined;
  const bar = Math.floor((step % songLength(song)) / STEPS_PER_BAR);
  return song.chords[bar % song.chords.length];
}

/**
 * Segunda voz: a nota do acorde mais alta que fique pelo menos uma terça abaixo da melodia.
 * Como sai das notas do acorde do compasso, sempre combina com o resto.
 */
export function harmonyNote(lead: string, chord: string): string {
  const top = noteNumber(lead) - 3;
  const pcs = chordNotes(chord, 4).map((n) => noteNumber(n) % 12);
  for (let m = top; m > top - 12; m--) if (pcs.includes(((m % 12) + 12) % 12)) return nameOf(m);
  return nameOf(noteNumber(lead) - 12);
}

const at = <T>(p: readonly T[] | undefined, step: number): T | undefined => (p && p.length ? p[step % p.length] : undefined);
const isNote = (s: string | null | undefined): s is string => !!s && s !== '-';

/** Eventos de um passo da música no clima pedido. */
export function arrangeStep(song: Song, step: number, mood: MusicMood): MusicEvent[] {
  const out: MusicEvent[] = [];
  const add = (voice: Voice, notes: string[], steps = 1, gain = 1, offset = 0): void => {
    out.push({ voice, notes, steps, offset, gain });
  };
  const level = mood.intensity;
  const total = songLength(song);
  const pos = step % total;
  const inBar = pos % STEPS_PER_BAR;
  const bar = Math.floor(pos / STEPS_PER_BAR);
  const loop = Math.floor(step / total);
  const phraseEnd = bar % PHRASE_BARS === PHRASE_BARS - 1;
  const chord = chordAt(song, step);
  const len = (p: Pattern) => noteLength(p, pos % p.length);

  // Melodia: mais baixa no calmo; dobrada uma oitava acima no clímax.
  const lead = at(song.lead, pos);
  if (isNote(lead)) {
    const steps = len(song.lead);
    add('lead', [lead], steps, level === 0 ? 0.65 : 1);
    if (level >= 2 && chord) add('harmony', [harmonyNote(lead, chord)], steps, level === 3 ? 1 : 0.8);
    if (level === 3) add('double', [nameOf(noteNumber(lead) + 12)], steps, 1);
  }

  // Baixo: no calmo só nos tempos fortes; na ação, preenche pausas com a oitava (baixo "andando").
  const bass = at(song.bass, pos);
  if (isNote(bass)) {
    if (level > 0 || inBar % 4 === 0) add('bass', [bass], level === 0 ? Math.max(len(song.bass), 2) : len(song.bass));
  } else if (bass === null && level >= 2 && inBar % 2 === 1) {
    // Última nota tocada no compasso, uma oitava acima.
    for (let k = 1; k <= inBar; k++) {
      const prev = at(song.bass, pos - k);
      if (isNote(prev)) {
        add('bass', [nameOf(noteNumber(prev) + 12)], 1, 0.7);
        break;
      }
    }
  }

  // Arpejo: em voltas ímpares da música desce em vez de subir (variação sem mudar a harmonia).
  if (song.arp) {
    const barStart = pos - inBar;
    const barSteps = song.arp.slice(barStart % song.arp.length, (barStart % song.arp.length) + STEPS_PER_BAR);
    const mirror = loop % 2 === 1 && barSteps.length === STEPS_PER_BAR && barSteps.every((s) => s !== '-');
    const idx = mirror ? barStart + (STEPS_PER_BAR - 1 - inBar) : pos;
    const arp = at(song.arp, idx);
    if (isNote(arp)) add('arp', [arp], mirror ? 1 : len(song.arp), level === 0 ? 0.8 : 1);
  }

  // Acordes de fundo: os da música ou, no calmo, gerados pelos acordes (deixa o silêncio "morno").
  const pad = at(song.pad, pos);
  if (isNote(pad)) add('pad', pad.split('+'), len(song.pad!), level === 0 ? 1.4 : 1);
  else if (!song.pad && level === 0 && chord && inBar === 0) add('pad', chordNotes(chord, 3), STEPS_PER_BAR, 1.2);

  // Bateria.
  if (level === 0) {
    if (inBar === 0) add('kick', [], 1, 0.6);
    if (inBar === 4 && at(song.hat, pos)) add('hat', [], 1, 0.6);
  } else {
    let kick = !!at(song.kick, pos);
    let snare = !!at(song.snare, pos);
    if (level >= 2 && inBar === 4 && !snare) kick = true;
    // Virada no fim da frase (a cada 2 compassos no clímax).
    const fill = (phraseEnd || (level === 3 && bar % 2 === 1)) && inBar >= (level >= 2 ? 4 : 6);
    if (fill) {
      snare = true;
      kick = inBar === 4;
      if (level >= 2 && inBar >= 6) add('snare', [], 1, 0.7, 0.5);
    }
    if (kick) add('kick', []);
    if (snare) add('snare', [], 1, fill ? 0.85 + inBar * 0.03 : 1);
    // Pratos no começo de cada frase (a cada 2 compassos no clímax).
    if (inBar === 0 && (bar % PHRASE_BARS === 0 || (level === 3 && bar % 2 === 0))) add('crash', [], 1, level >= 2 ? 1 : 0.7);
    const hat = song.hat ? !!at(song.hat, pos) : inBar % 4 === 2;
    if (level >= 2) {
      // Chimbal em toda colcheia, aberto nos contratempos; semicolcheias no clímax.
      if (inBar % 2 === 1) add('openHat', [], 1, 0.8);
      else add('hat', []);
      if (level === 3) add('hat', [], 1, 0.6, 0.5);
    } else if (hat) add('hat', []);
  }

  // Coração: "tum-tum" no começo de cada compasso.
  if (mood.danger && inBar === 0) {
    add('heart', []);
    add('heart', [], 1, 0.7, 0.5);
  }
  return out;
}

/** Aceleração da música na luta contra o chefe, conforme a vida que resta (0 a 1). */
export function bossTempo(hpRatio: number): number {
  if (hpRatio <= 1 / 3) return 1.08;
  if (hpRatio <= 2 / 3) return 1.04;
  return 1;
}

/** Intensidade na luta contra o chefe: ação, e clímax no último terço da vida dele. */
export function bossIntensity(hpRatio: number): Intensity {
  return hpRatio <= 1 / 3 ? 3 : 2;
}
