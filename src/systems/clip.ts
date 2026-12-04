import { sfx } from '../audio/Sfx';
import { t } from '../i18n';
import { CLIP_MIN_MS, clipFileName, pickClipType, planSegments } from '../logic/clip';
import { gameLink, shareMessage } from '../logic/share';

interface Segment {
  rec: MediaRecorder;
  chunks: Blob[];
  ms: number;
}

export interface Clip {
  blob: Blob;
  type: string;
  ms: number;
}

const FPS = 30;
const TICK_MS = 500;

/**
 * Grava a tela do jogo (com o som) enquanto a fase roda, para salvar ou compartilhar um
 * clipe no fim. Guarda só o final da fase (veja `planSegments`).
 */
class ClipRecorder {
  private type: string | null | undefined;
  private stream: MediaStream | null = null;
  private segments: Segment[] = [];
  private timer: number | null = null;
  private paused = false;
  private finishing: Promise<Clip | null> | null = null;

  /** O navegador sabe gravar a tela do jogo. */
  get supported(): boolean {
    if (this.type === undefined) {
      const ok = typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
      this.type = ok ? pickClipType((tp) => MediaRecorder.isTypeSupported(tp)) : null;
    }
    return this.type !== null;
  }

  /** Começa a gravar do zero (descarta o que havia). */
  start(canvas: HTMLCanvasElement): void {
    this.discard();
    if (!this.supported) return;
    try {
      const stream = canvas.captureStream(FPS);
      const audio = sfx.recordingTrack();
      if (audio) stream.addTrack(audio);
      this.stream = stream;
      this.paused = false;
      this.newSegment();
      this.timer = window.setInterval(() => this.tick(), TICK_MS);
    } catch {
      this.discard();
    }
  }

  pause(): void {
    if (!this.stream || this.paused) return;
    this.paused = true;
    for (const s of this.segments) if (s.rec.state === 'recording') s.rec.pause();
  }

  resume(): void {
    if (!this.stream || !this.paused) return;
    this.paused = false;
    for (const s of this.segments) if (s.rec.state === 'paused') s.rec.resume();
  }

  /** Está gravando (dá para pedir o clipe no fim). */
  get active(): boolean {
    return this.stream !== null && this.segments.length > 0;
  }

  /** Para a gravação e devolve o clipe (o trecho mais antigo que sobrou). */
  finish(): Promise<Clip | null> {
    if (this.finishing) return this.finishing;
    const type = this.type;
    const keep = this.segments[0];
    if (!this.stream || !keep || !type) return Promise.resolve(null);
    this.stopTimer();
    for (const s of this.segments.slice(1)) this.stopSegment(s);
    this.segments = [];
    const ms = keep.ms;
    this.finishing = new Promise<Clip | null>((resolve) => {
      keep.rec.onstop = () => {
        const blob = new Blob(keep.chunks, { type: type.split(';')[0] });
        resolve(ms >= CLIP_MIN_MS && blob.size > 0 ? { blob, type, ms } : null);
      };
      try {
        if (keep.rec.state !== 'inactive') keep.rec.stop();
        else resolve(null);
      } catch {
        resolve(null);
      }
    }).finally(() => this.releaseStream());
    return this.finishing;
  }

  /** Joga fora a gravação (saiu da fase, reiniciou, perdeu). */
  discard(): void {
    this.stopTimer();
    for (const s of this.segments) this.stopSegment(s);
    this.segments = [];
    this.finishing = null;
    this.releaseStream();
  }

  private newSegment(): void {
    if (!this.stream || !this.type) return;
    const rec = new MediaRecorder(this.stream, { mimeType: this.type, videoBitsPerSecond: 1_500_000, audioBitsPerSecond: 96_000 });
    const seg: Segment = { rec, chunks: [], ms: 0 };
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) seg.chunks.push(e.data);
    };
    rec.start(1000);
    if (this.paused) rec.pause();
    this.segments.push(seg);
  }

  private tick(): void {
    if (this.paused || !this.stream) return;
    for (const s of this.segments) s.ms += TICK_MS;
    const plan = planSegments(this.segments.map((s) => s.ms));
    if (plan.start) this.newSegment();
    for (let i = 0; i < plan.drop; i++) {
      const old = this.segments.shift();
      if (old) this.stopSegment(old);
    }
  }

  private stopSegment(s: Segment): void {
    s.rec.ondataavailable = null;
    s.rec.onstop = null;
    try {
      if (s.rec.state !== 'inactive') s.rec.stop();
    } catch {
      // Já parado.
    }
    s.chunks = [];
  }

  private stopTimer(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private releaseStream(): void {
    // Só a imagem é encerrada: a faixa de som é do jogo e serve para o próximo clipe.
    for (const track of this.stream?.getVideoTracks() ?? []) track.stop();
    this.stream = null;
  }
}

export const clipRecorder = new ClipRecorder();

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Baixa o clipe para o aparelho. */
export function saveClip(clip: Clip, label: string): void {
  download(clip.blob, clipFileName(label, clip.type));
}

/**
 * Compartilha o clipe com a mensagem que convida a jogar (e o link). No celular abre o
 * compartilhar do sistema; sem isso, baixa o vídeo e copia a mensagem.
 */
export async function shareClip(clip: Clip, label: string, feat: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const link = gameLink(typeof location !== 'undefined' ? location.href : undefined);
  const message = shareMessage(feat, t('share.invite'), link);
  const name = clipFileName(label, clip.type);
  const file = new File([clip.blob], name, { type: clip.blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text: message, title: 'Pixel Runner' });
      return 'shared';
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
  }
  download(clip.blob, name);
  await navigator.clipboard?.writeText(message).catch(() => undefined);
  return 'downloaded';
}
