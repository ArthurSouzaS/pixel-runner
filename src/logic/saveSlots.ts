/**
 * Vários saves no mesmo aparelho (3 espaços) e transferência de save entre aparelhos por
 * código ou arquivo. Módulo puro (o armazenamento entra como parâmetro).
 */
import { type SaveData, SAVE_KEY, type StorageLike, defaultSave, sanitizeSave } from './save';
import { totalStars } from './stars';

export const SLOT_COUNT = 3;
/** Qual espaço está em uso. */
export const ACTIVE_SLOT_KEY = 'pixel-runner:slot';

/** O espaço 1 usa a chave antiga do save (saves de antes continuam no lugar). */
export function slotKey(slot: number): string {
  return slot === 0 ? SAVE_KEY : `${SAVE_KEY}:${slot + 1}`;
}

export function readActiveSlot(storage: StorageLike | null | undefined): number {
  try {
    const n = Number(storage?.getItem(ACTIVE_SLOT_KEY));
    return Number.isInteger(n) && n >= 0 && n < SLOT_COUNT ? n : 0;
  } catch {
    return 0;
  }
}

export interface SlotSummary {
  empty: boolean;
  name: string;
  levels: number;
  stars: number;
  coins: number;
  playSeconds: number;
  achievements: number;
}

/** Resumo de um espaço para a tela de saves (vazio se não houver nada guardado). */
export function summarizeSlot(text: string | null, totalLevels: number): SlotSummary {
  if (!text) return { empty: true, name: '', levels: 0, stars: 0, coins: 0, playSeconds: 0, achievements: 0 };
  let save: SaveData;
  try {
    save = sanitizeSave(JSON.parse(text), totalLevels);
  } catch {
    return { empty: true, name: '', levels: 0, stars: 0, coins: 0, playSeconds: 0, achievements: 0 };
  }
  return {
    empty: false,
    name: save.playerName,
    levels: Object.keys(save.bestTimes).length,
    stars: totalStars(save.stars),
    coins: save.wallet,
    playSeconds: save.stats.playSeconds,
    achievements: save.achievements.length,
  };
}

/** Jogo novo que mantém as configurações do aparelho (idioma, volumes, acessibilidade). */
export function freshSave(current: SaveData): SaveData {
  return {
    ...defaultSave(),
    lang: current.lang,
    muted: current.muted,
    volumes: { ...current.volumes },
    access: { ...current.access },
    // A dica de instalar já foi vista neste aparelho.
    storySeen: current.storySeen.filter((s) => s.startsWith('tip-')),
  };
}

// ---------------------------------------------------------------------------
// Código de transferência ("PRS1-...")
// ---------------------------------------------------------------------------

export const SAVE_CODE_PREFIX = 'PRS1-';
/** Mesmo formato, com os dados comprimidos (código bem menor). */
export const SAVE_CODE_PREFIX_Z = 'PRS1Z-';

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array | null {
  try {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Três caracteres de conferência (pega código cortado ou alterado). */
function checksum(text: string): string {
  let h = 17;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 46656;
  return h.toString(36).padStart(3, '0');
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const canCompress = (): boolean => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

/** Código de texto com o save inteiro (comprimido quando o navegador permite). */
export async function encodeSaveCode(save: SaveData): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(save));
  if (canCompress()) {
    try {
      const payload = toBase64Url(await pipe(raw, new CompressionStream('deflate-raw')));
      return `${SAVE_CODE_PREFIX_Z}${checksum(payload)}${payload}`;
    } catch {
      // Cai no formato sem compressão.
    }
  }
  const payload = toBase64Url(raw);
  return `${SAVE_CODE_PREFIX}${checksum(payload)}${payload}`;
}

export type SaveImport = { ok: true; save: SaveData } | { ok: false; error: 'format' | 'checksum' | 'unsupported' };

/** Lê um código de transferência ou o conteúdo de um arquivo de save (JSON). */
export async function decodeSaveCode(text: string, totalLevels: number): Promise<SaveImport> {
  const clean = text.trim();
  // Arquivo de save (JSON puro).
  if (clean.startsWith('{')) {
    try {
      const raw = JSON.parse(clean) as unknown;
      if (!raw || typeof raw !== 'object' || !('unlockedLevels' in raw)) return { ok: false, error: 'format' };
      return { ok: true, save: sanitizeSave(raw, totalLevels) };
    } catch {
      return { ok: false, error: 'format' };
    }
  }
  const code = clean.replace(/\s+/g, '');
  const zipped = code.startsWith(SAVE_CODE_PREFIX_Z);
  if (!zipped && !code.startsWith(SAVE_CODE_PREFIX)) return { ok: false, error: 'format' };
  const rest = code.slice((zipped ? SAVE_CODE_PREFIX_Z : SAVE_CODE_PREFIX).length);
  const sum = rest.slice(0, 3);
  const payload = rest.slice(3);
  if (!payload || checksum(payload) !== sum) return { ok: false, error: 'checksum' };
  let bytes = fromBase64Url(payload);
  if (!bytes) return { ok: false, error: 'format' };
  if (zipped) {
    if (!canCompress()) return { ok: false, error: 'unsupported' };
    try {
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    } catch {
      return { ok: false, error: 'format' };
    }
  }
  try {
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    if (!raw || typeof raw !== 'object' || !('unlockedLevels' in raw)) return { ok: false, error: 'format' };
    return { ok: true, save: sanitizeSave(raw, totalLevels) };
  } catch {
    return { ok: false, error: 'format' };
  }
}
