/**
 * Clipes das fases: regras puras (formato do vídeo, nome do arquivo e quanto da fase fica
 * guardado). A gravação em si fica em `systems/clip`.
 */

/** Formatos em ordem de preferência: MP4 abre em qualquer celular e no WhatsApp; WebM é o reserva. */
export const CLIP_TYPES: readonly string[] = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

/** Primeiro formato que o navegador sabe gravar, ou null (sem clipes). */
export function pickClipType(isSupported: (type: string) => boolean): string | null {
  for (const type of CLIP_TYPES) {
    try {
      if (isSupported(type)) return type;
    } catch {
      // Navegadores antigos jogam erro em vez de responder "não".
    }
  }
  return null;
}

/** Extensão do arquivo para o formato gravado. */
export function clipExtension(type: string): 'mp4' | 'webm' {
  return type.startsWith('video/mp4') ? 'mp4' : 'webm';
}

/** Nome do arquivo: "pixel-runner-fase-12.mp4" (ou o nome da fase do editor, sem acentos). */
export function clipFileName(label: string, type: string): string {
  const slug = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `pixel-runner${slug ? `-${slug}` : ''}.${clipExtension(type)}`;
}

/**
 * Gravação em trechos: a cada `segmentMs` começa um trecho novo e o mais velho sai quando
 * passam a existir três. O clipe é o trecho mais antigo que sobrou: entre um e dois trechos
 * do fim da fase (ou a fase inteira, se ela for curta). Assim a memória não cresce sem fim.
 */
export const CLIP_SEGMENT_MS = 60_000;
export const CLIP_MAX_SEGMENTS = 2;

/** Clipe curto demais não vale a pena (ex.: terminou logo depois de reiniciar). */
export const CLIP_MIN_MS = 1500;

export interface SegmentPlan {
  /** Começar um trecho novo agora. */
  start: boolean;
  /** Quantos trechos antigos descartar (do mais velho para o mais novo). */
  drop: number;
}

/** O que fazer com os trechos, dadas as durações (do mais velho para o mais novo). */
export function planSegments(durations: readonly number[], segmentMs = CLIP_SEGMENT_MS, max = CLIP_MAX_SEGMENTS): SegmentPlan {
  const newest = durations[durations.length - 1];
  const start = newest === undefined || newest >= segmentMs;
  const count = durations.length + (start ? 1 : 0);
  return { start, drop: Math.max(0, count - max) };
}
