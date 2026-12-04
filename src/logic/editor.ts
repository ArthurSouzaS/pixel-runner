/**
 * Lógica do editor de fases: criar, editar, validar, serializar e guardar.
 * Módulo puro (sem Phaser), coberto por testes.
 */
import type { LevelData, ThemeKey } from '../levels/types';
import { isThemeKey, themeByKey } from '../levels/themes';
import { parseLevel, validateLevel } from './levelParser';
import type { StorageLike } from './save';
import { t } from '../i18n';

export const EDITOR_FORMAT = 'pixel-runner-level';
export const EDITOR_VERSION = 1;
export const EDITOR_HEIGHT = 17;
export const EDITOR_MIN_WIDTH = 30;
export const EDITOR_MAX_WIDTH = 200;
export const EDITOR_DEFAULT_WIDTH = 60;
export const EDITOR_SLOTS = 3;
export const EDITOR_STORAGE_KEY = 'pixel-runner:editor';
export const MAX_NAME_LENGTH = 24;

/** Fase criada pelo jogador. */
export interface CustomLevel {
  name: string;
  theme: ThemeKey;
  /** 17 linhas com a mesma largura, no formato ASCII das fases oficiais. */
  map: string[];
  /**
   * Camada de água por baixo das peças (`~` = água, `.` = seco), do mesmo tamanho do mapa.
   * Separada do mapa para dar para colocar inimigos, moedas etc. dentro da água.
   * Ausente quando a fase não tem água.
   */
  water?: string[];
}

/** Tem água nesta célula? */
export function hasWater(level: CustomLevel, x: number, y: number): boolean {
  return level.water?.[y]?.[x] === '~';
}

/** Liga/desliga a água de uma célula (sem mexer na peça que está nela). */
export function setWater(level: CustomLevel, x: number, y: number, on: boolean): CustomLevel {
  const width = levelWidth(level);
  if (x < 0 || y < 0 || x >= width || y >= level.map.length || hasWater(level, x, y) === on) return level;
  const base = level.water ?? level.map.map(() => '.'.repeat(width));
  const water = base.map((row, ry) => (ry === y ? row.slice(0, x) + (on ? '~' : '.') + row.slice(x + 1) : row));
  return { ...level, water: water.some((row) => row.includes('~')) ? water : undefined };
}

/**
 * Passa a água escrita no mapa (`~`, versão anterior do editor) para a camada de água,
 * e descarta uma camada vazia ou com tamanho errado.
 */
export function normalizeWater(level: CustomLevel): CustomLevel {
  const width = levelWidth(level);
  const okLayer = level.water && level.water.length === level.map.length && level.water.every((row) => row.length === width && /^[.~]*$/.test(row));
  let water = okLayer ? level.water! : undefined;
  if (level.map.some((row) => row.includes('~'))) {
    const base = water ?? level.map.map(() => '.'.repeat(width));
    water = base.map((row, y) => [...row].map((c, x) => (level.map[y][x] === '~' ? '~' : c)).join(''));
  }
  const map = level.map.map((row) => row.replace(/~/g, '.'));
  return { name: level.name, theme: level.theme, map, ...(water?.some((row) => row.includes('~')) ? { water } : {}) };
}

export type ToolCategory = 'terreno' | 'objetos' | 'inimigos' | 'mecanicas' | 'especial';

/** Abas da paleta, na ordem em que aparecem. */
export const TOOL_CATEGORIES: readonly ToolCategory[] = ['terreno', 'objetos', 'inimigos', 'mecanicas', 'especial'];

export interface EditorTool {
  char: string;
  label: string;
  category: ToolCategory;
}

/**
 * Ferramentas da paleta do editor. O caractere é o mesmo do formato das fases; os de
 * mecânicas (água, esteiras, portais...) só existem no editor e viram os dados extras da
 * fase em {@link toLevelData}.
 */
export const EDITOR_TOOLS: readonly EditorTool[] = [
  { char: '#', label: 'Chão', category: 'terreno' },
  { char: 'X', label: 'Bloco', category: 'terreno' },
  { char: '-', label: 'Plataforma', category: 'terreno' },
  { char: 'I', label: 'Gelo', category: 'terreno' },
  { char: 'Q', label: 'Bloco rachado', category: 'terreno' },
  { char: 'Z', label: 'Pedra pesada', category: 'terreno' },
  { char: 'L', label: 'Lava', category: 'terreno' },
  { char: '~', label: 'Água', category: 'terreno' },
  { char: 'R', label: 'Areia movediça', category: 'terreno' },
  { char: 'J', label: 'Gelatina', category: 'terreno' },
  { char: 'N', label: 'Névoa', category: 'terreno' },
  { char: '^', label: 'Espinhos', category: 'objetos' },
  { char: 'o', label: 'Moeda', category: 'objetos' },
  { char: 'K', label: 'Checkpoint', category: 'objetos' },
  { char: 'S', label: 'Mola', category: 'objetos' },
  { char: 'F', label: 'Plataforma que cai', category: 'objetos' },
  { char: 'Y', label: 'Estalactite', category: 'objetos' },
  { char: 'V', label: 'Inversor de gravidade', category: 'objetos' },
  { char: 'w', label: 'Gosma', category: 'inimigos' },
  { char: 'h', label: 'Saltador', category: 'inimigos' },
  { char: 'b', label: 'Morcego', category: 'inimigos' },
  { char: 't', label: 'Torreta', category: 'inimigos' },
  { char: 'a', label: 'Blindado', category: 'inimigos' },
  { char: 'f', label: 'Peixe', category: 'inimigos' },
  { char: 'd', label: 'Drone', category: 'inimigos' },
  { char: 'e', label: 'Brasa', category: 'inimigos' },
  { char: 'c', label: 'Planta', category: 'inimigos' },
  { char: 'g', label: 'Fogo-fátuo', category: 'inimigos' },
  { char: '=', label: 'Plataforma móvel', category: 'mecanicas' },
  { char: 'C', label: 'Cristal piscante', category: 'mecanicas' },
  { char: 'O', label: 'Bloco azul', category: 'mecanicas' },
  { char: 'E', label: 'Bloco laranja', category: 'mecanicas' },
  { char: '>', label: 'Esteira (direita)', category: 'mecanicas' },
  { char: '<', label: 'Esteira (esquerda)', category: 'mecanicas' },
  { char: 'U', label: 'Gêiser', category: 'mecanicas' },
  { char: 'M', label: 'Prensa', category: 'mecanicas' },
  { char: '!', label: 'Laser', category: 'mecanicas' },
  { char: '*', label: 'Serra', category: 'mecanicas' },
  { char: '@', label: 'Portal', category: 'mecanicas' },
  { char: 'W', label: 'Corrente de ar', category: 'mecanicas' },
  { char: 'P', label: 'Início', category: 'especial' },
  { char: 'G', label: 'Chegada', category: 'especial' },
  { char: '.', label: 'Apagar', category: 'especial' },
];

/** Caracteres que só existem no editor: viram dados extras e somem do mapa jogado. */
export const EDITOR_ONLY_CHARS = '~RJN=COE><UM!*@W';
/** Caracteres que contam como chão firme (para prensas e lasers acharem onde param). */
const SOLID_CHARS = '#XIQZ-OEJ';

const VALID_CHARS = new Set(EDITOR_TOOLS.map((t) => t.char));
/** Caracteres que só podem aparecer uma vez. */
const UNIQUE_CHARS = ['P', 'G'];

export function createCustomLevel(width = EDITOR_DEFAULT_WIDTH, name = t('editor.defaultName'), theme: ThemeKey = 'grass'): CustomLevel {
  const w = clampWidth(width);
  const map: string[] = [];
  for (let y = 0; y < EDITOR_HEIGHT; y++) map.push((y >= EDITOR_HEIGHT - 2 ? '#' : '.').repeat(w));
  let level: CustomLevel = { name, theme, map };
  level = setCell(level, 2, EDITOR_HEIGHT - 3, 'P');
  level = setCell(level, w - 3, EDITOR_HEIGHT - 3, 'G');
  return level;
}

export function clampWidth(width: number): number {
  if (!Number.isFinite(width)) return EDITOR_DEFAULT_WIDTH;
  return Math.max(EDITOR_MIN_WIDTH, Math.min(EDITOR_MAX_WIDTH, Math.round(width)));
}

export function levelWidth(level: CustomLevel): number {
  return level.map[0]?.length ?? 0;
}

export function getCell(level: CustomLevel, x: number, y: number): string {
  return level.map[y]?.[x] ?? '.';
}

/** Coloca um caractere numa célula. Início e chegada são únicos: o anterior é removido. */
export function setCell(level: CustomLevel, x: number, y: number, ch: string): CustomLevel {
  const width = levelWidth(level);
  if (x < 0 || y < 0 || x >= width || y >= level.map.length) return level;
  // Água fica na camada de baixo; apagar tira primeiro a peça e, numa célula vazia, a água.
  if (ch === '~') return setWater(level, x, y, true);
  if (ch === '.' && getCell(level, x, y) === '.') return setWater(level, x, y, false);
  if (!VALID_CHARS.has(ch) || getCell(level, x, y) === ch) return level;
  let map = level.map;
  if (UNIQUE_CHARS.includes(ch)) map = map.map((row) => row.split(ch).join('.'));
  map = map.map((row, ry) => (ry === y ? row.slice(0, x) + ch + row.slice(x + 1) : row));
  return { ...level, map };
}

/** Muda a largura, cortando ou completando à direita (o chão das duas últimas linhas é estendido). */
export function resizeLevel(level: CustomLevel, width: number): CustomLevel {
  const w = clampWidth(width);
  const current = levelWidth(level);
  const map = level.map.map((row, y) => {
    if (w <= current) return row.slice(0, w);
    const fill = y >= EDITOR_HEIGHT - 2 ? '#' : '.';
    return row + fill.repeat(w - current);
  });
  const water = level.water?.map((row) => (w <= current ? row.slice(0, w) : row + '.'.repeat(w - current)));
  let resized: CustomLevel = { ...level, map, water: water?.some((row) => row.includes('~')) ? water : undefined };
  // Se a chegada ficou de fora, recoloca no fim.
  if (!map.some((row) => row.includes('G'))) resized = setCell(resized, w - 3, EDITOR_HEIGHT - 3, 'G');
  if (!map.some((row) => row.includes('P'))) resized = setCell(resized, 2, EDITOR_HEIGHT - 3, 'P');
  return resized;
}

export function countChar(level: CustomLevel, ch: string): number {
  return level.map.reduce((n, row) => n + row.split(ch).length - 1, 0);
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/** Confere se a fase pode ser jogada e salva. */
export function validateCustomLevel(level: CustomLevel): ValidationResult {
  const errors: string[] = [];
  if (!level.name.trim()) errors.push(t('editor.err.name'));
  if (level.name.length > MAX_NAME_LENGTH) errors.push(t('editor.err.nameLong', { n: MAX_NAME_LENGTH }));
  if (!isThemeKey(level.theme)) errors.push(t('editor.err.theme'));
  if (level.map.length !== EDITOR_HEIGHT) errors.push(t('editor.err.rows', { n: EDITOR_HEIGHT }));
  const width = levelWidth(level);
  if (width < EDITOR_MIN_WIDTH || width > EDITOR_MAX_WIDTH) errors.push(t('editor.err.width', { min: EDITOR_MIN_WIDTH, max: EDITOR_MAX_WIDTH }));
  if (level.map.some((row) => row.length !== width)) errors.push(t('editor.err.ragged'));
  if (level.map.some((row) => [...row].some((ch) => !VALID_CHARS.has(ch)))) errors.push(t('editor.err.chars'));
  if (level.water && (level.water.length !== level.map.length || level.water.some((row) => row.length !== width || !/^[.~]*$/.test(row)))) errors.push(t('editor.err.ragged'));
  for (const ch of UNIQUE_CHARS) {
    const n = countChar(level, ch);
    const which = ch === 'P' ? 'Start' : 'Goal';
    if (n === 0) errors.push(t(`editor.err.missing${which}`));
    if (n > 1) errors.push(t(`editor.err.many${which}`));
  }
  if (countChar(level, '@') % 2 === 1) errors.push(t('editor.err.portals'));
  if (errors.length === 0) {
    const parsed = parseLevel(level.map);
    for (const e of validateLevel(parsed)) {
      if (e.includes('chão')) errors.push(t('editor.err.ground'));
      else if (e.includes('antes')) errors.push(t('editor.err.order'));
    }
  }
  return { valid: errors.length === 0, errors };
}

interface Run {
  x: number;
  y: number;
  w: number;
}

/** Faixas horizontais contínuas de um caractere. */
export function runsOf(map: readonly string[], ch: string): Run[] {
  const runs: Run[] = [];
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== ch) continue;
      let w = 1;
      while (row[x + w] === ch) w++;
      runs.push({ x, y, w });
      x += w - 1;
    }
  });
  return runs;
}

/** Retângulos: faixas iguais em linhas seguidas viram um retângulo só (água, areia...). */
export function rectsOf(map: readonly string[], ch: string): { x: number; y: number; w: number; h: number }[] {
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  for (const r of runsOf(map, ch)) {
    const above = rects.find((q) => q.x === r.x && q.w === r.w && q.y + q.h === r.y);
    if (above) above.h++;
    else rects.push({ ...r, h: 1 });
  }
  return rects;
}

/** Primeira linha com chão firme abaixo de (x, y), em qualquer coluna de x até x + w - 1. */
function solidBelow(map: readonly string[], x: number, y: number, w = 1): number {
  for (let yy = y + 1; yy < map.length; yy++) {
    for (let xx = x; xx < x + w; xx++) if (SOLID_CHARS.includes(map[yy][xx] ?? '.')) return yy;
  }
  return map.length;
}

/** Converte para o formato usado pela cena da fase (mecânicas do editor viram dados extras). */
export function toLevelData(level: CustomLevel): LevelData {
  const width = levelWidth(level);
  const m = level.map;
  const cells = (ch: string): { x: number; y: number }[] => runsOf(m, ch).flatMap((r) => Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y: r.y })));
  const data: LevelData = {
    id: 0,
    world: 0,
    name: level.name,
    subtitle: 'Fase criada no editor',
    par: Math.max(30, Math.round(width * 0.8)),
    theme: themeByKey(level.theme),
    map: m.map((row) => [...row].map((c) => (EDITOR_ONLY_CHARS.includes(c) ? '.' : c)).join('')),
  };
  const put = <K extends keyof LevelData>(key: K, list: LevelData[K] & unknown[]): void => {
    if (list.length > 0) data[key] = list;
  };
  // Água: a camada de baixo mais algum `~` antigo que tenha sobrado no mapa.
  const waterMask = m.map((row, y) => [...row].map((c, x) => (c === '~' || level.water?.[y]?.[x] === '~' ? '~' : '.')).join(''));
  put('water', rectsOf(waterMask, '~'));
  put('quicksand', rectsOf(m, 'R'));
  put('jellies', rectsOf(m, 'J'));
  put('mistBlocks', rectsOf(m, 'N'));
  put('winds', rectsOf(m, 'W').map((r) => ({ ...r, vx: 0, vy: -1300 })));
  put('movers', runsOf(m, '=').map((r) => ({ x: r.x, y: r.y, width: r.w, dx: 3, dy: 0, period: 4 })));
  put('crystals', runsOf(m, 'C').map((r, i) => ({ x: r.x, y: r.y, width: r.w, period: 3000, offset: (i % 2) * 1500 })));
  put('switchBlocks', [...runsOf(m, 'O').map((r) => ({ x: r.x, y: r.y, width: r.w, phase: 0 as const })), ...runsOf(m, 'E').map((r) => ({ x: r.x, y: r.y, width: r.w, phase: 1 as const }))]);
  put('conveyors', [...runsOf(m, '>').map((r) => ({ x: r.x, y: r.y, width: r.w, speed: 60 })), ...runsOf(m, '<').map((r) => ({ x: r.x, y: r.y, width: r.w, speed: -60 }))]);
  put('geysers', cells('U').map((c, i) => ({ ...c, height: 5, on: 1000, off: 1700, offset: (i % 2) * 800 })));
  put('crushers', runsOf(m, 'M').map((r, i) => ({ x: r.x, y: r.y, width: r.w, drop: Math.max(1, solidBelow(m, r.x, r.y, r.w) - r.y - 1), period: 3000, offset: (i % 2) * 1500 })));
  put('lasers', cells('!').map((c, i) => ({ ...c, length: Math.max(1, solidBelow(m, c.x, c.y) - c.y), vertical: true, on: 1200, off: 1500, offset: (i % 2) * 700 })));
  put('asteroids', cells('*').map((c) => ({ ...c, dx: 3, dy: 0, period: 3, size: 1, saw: true })));
  // Portais em pares, da esquerda para a direita.
  const gates = cells('@').sort((a, b) => a.x - b.x || a.y - b.y);
  const portals = [];
  for (let i = 0; i + 1 < gates.length; i += 2) portals.push({ ax: gates[i].x, ay: gates[i].y, bx: gates[i + 1].x, by: gates[i + 1].y });
  put('portals', portals);
  return data;
}

// ---------------------------------------------------------------------------
// JSON (exportar / importar)
// ---------------------------------------------------------------------------

export function serializeCustomLevel(level: CustomLevel): string {
  return JSON.stringify({ format: EDITOR_FORMAT, version: EDITOR_VERSION, name: level.name, theme: level.theme, map: level.map, ...(level.water ? { water: level.water } : {}) }, null, 2);
}

export type ImportResult = { ok: true; level: CustomLevel } | { ok: false; error: string };

export function deserializeCustomLevel(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: t('editor.err.json') };
  }
  const level = sanitizeCustomLevel(raw);
  if (!level) return { ok: false, error: t('editor.err.format') };
  const result = validateCustomLevel(level);
  if (!result.valid) return { ok: false, error: result.errors[0] };
  return { ok: true, level };
}

/** Lê um objeto qualquer e devolve uma fase, ou null se o formato não bate. */
export function sanitizeCustomLevel(raw: unknown): CustomLevel | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.format !== undefined && data.format !== EDITOR_FORMAT) return null;
  if (typeof data.version === 'number' && data.version > EDITOR_VERSION) return null;
  if (!Array.isArray(data.map) || !data.map.every((row) => typeof row === 'string')) return null;
  const name = typeof data.name === 'string' ? data.name.slice(0, MAX_NAME_LENGTH) : t('editor.importedName');
  const theme = isThemeKey(data.theme) ? data.theme : 'grass';
  const water = Array.isArray(data.water) && data.water.every((row) => typeof row === 'string') ? [...(data.water as string[])] : undefined;
  return normalizeWater({ name, theme, map: [...(data.map as string[])], water });
}

// ---------------------------------------------------------------------------
// Slots no localStorage
// ---------------------------------------------------------------------------

export type EditorSlots = (CustomLevel | null)[];

export function loadEditorSlots(storage: StorageLike | null | undefined): EditorSlots {
  const empty: EditorSlots = Array.from({ length: EDITOR_SLOTS }, () => null);
  if (!storage) return empty;
  try {
    const text = storage.getItem(EDITOR_STORAGE_KEY);
    if (!text) return empty;
    const raw = JSON.parse(text);
    if (!Array.isArray(raw)) return empty;
    return empty.map((_, i) => {
      const level = sanitizeCustomLevel(raw[i]);
      return level && validateCustomLevel(level).valid ? level : null;
    });
  } catch {
    return empty;
  }
}

export function saveEditorSlot(storage: StorageLike | null | undefined, slots: EditorSlots, index: number, level: CustomLevel): EditorSlots {
  if (index < 0 || index >= EDITOR_SLOTS) return slots;
  const next = slots.map((s, i) => (i === index ? level : s));
  if (storage) {
    try {
      storage.setItem(EDITOR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Armazenamento indisponível: a fase continua na memória.
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Código de compartilhamento ("PR1-...")
// ---------------------------------------------------------------------------

export const SHARE_PREFIX = 'PR1-';

/** Compressão simples: repetições viram "número + caractere" (o mapa é quase todo "."). */
export function rleEncode(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; ) {
    let j = i;
    while (j < text.length && text[j] === text[i]) j++;
    const n = j - i;
    out += (n > 1 ? String(n) : '') + text[i];
    i = j;
  }
  return out;
}

export function rleDecode(text: string): string | null {
  let out = '';
  let num = '';
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      num += ch;
      continue;
    }
    const n = num ? Number(num) : 1;
    if (n > 10000 || out.length + n > 20000) return null;
    out += ch.repeat(n);
    num = '';
  }
  return num ? null : out;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string | null {
  try {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** Dois caracteres de conferência (pega código cortado ou digitado errado). */
function checksum(text: string): string {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 1296;
  return h.toString(36).padStart(2, '0');
}

/**
 * Código curto para mandar a fase por mensagem: nome, tema e mapa (com as linhas
 * comprimidas), em base64 de URL, com prefixo de versão e conferência.
 */
export function encodeShareCode(level: CustomLevel): string {
  const parts = [level.name.replace(/[|\n]/g, ' '), level.theme, String(levelWidth(level)), rleEncode(level.map.join(''))];
  // A água vai numa quinta parte opcional (códigos sem água continuam iguais aos antigos).
  if (level.water) parts.push(rleEncode(level.water.join('')));
  const body = parts.join('|');
  const payload = toBase64Url(body);
  return `${SHARE_PREFIX}${checksum(payload)}${payload}`;
}

export function decodeShareCode(code: string): ImportResult {
  const clean = code.replace(/\s+/g, '');
  if (!clean.startsWith(SHARE_PREFIX)) return { ok: false, error: t('editor.err.code') };
  const sum = clean.slice(SHARE_PREFIX.length, SHARE_PREFIX.length + 2);
  const payload = clean.slice(SHARE_PREFIX.length + 2);
  if (!payload || checksum(payload) !== sum) return { ok: false, error: t('editor.err.code') };
  const body = fromBase64Url(payload);
  const parts = body?.split('|');
  if (!parts || (parts.length !== 4 && parts.length !== 5)) return { ok: false, error: t('editor.err.code') };
  const [name, theme, widthText, rle, waterRle] = parts;
  const width = Number(widthText);
  const flat = rleDecode(rle);
  if (!Number.isInteger(width) || width < EDITOR_MIN_WIDTH || width > EDITOR_MAX_WIDTH || !flat || flat.length !== width * EDITOR_HEIGHT) return { ok: false, error: t('editor.err.code') };
  const rows = (text: string): string[] => Array.from({ length: EDITOR_HEIGHT }, (_, r) => text.slice(r * width, (r + 1) * width));
  const map = rows(flat);
  let water: string[] | undefined;
  if (waterRle !== undefined) {
    const wflat = rleDecode(waterRle);
    if (!wflat || wflat.length !== width * EDITOR_HEIGHT) return { ok: false, error: t('editor.err.code') };
    water = rows(wflat);
  }
  const level = sanitizeCustomLevel({ name, theme, map, water });
  if (!level) return { ok: false, error: t('editor.err.code') };
  const result = validateCustomLevel(level);
  if (!result.valid) return { ok: false, error: result.errors[0] };
  return { ok: true, level };
}
