/**
 * Casa do Pix decorável: móveis e enfeites comprados com moedas e colocados em lugares
 * fixos do quarto (teto, cama, escrivaninha e quatro pontos do chão). Módulo puro.
 */

export type DecorKind = 'ceiling' | 'bed' | 'desk' | 'floor';

export interface DecorItem {
  id: string;
  name: string;
  price: number;
  kind: DecorKind;
}

export const DECOR_ITEMS: readonly DecorItem[] = [
  { id: 'bunting', name: 'Bandeirinhas', price: 100, kind: 'ceiling' },
  { id: 'lights', name: 'Pisca-pisca', price: 200, kind: 'ceiling' },
  { id: 'teddy', name: 'Ursinho', price: 90, kind: 'bed' },
  { id: 'catpillow', name: 'Almofada gato', price: 120, kind: 'bed' },
  { id: 'plushpix', name: 'Pelúcia do Pix', price: 150, kind: 'bed' },
  { id: 'cactus', name: 'Cacto', price: 60, kind: 'desk' },
  { id: 'radio', name: 'Rádio', price: 100, kind: 'desk' },
  { id: 'fishbowl', name: 'Aquário', price: 120, kind: 'desk' },
  { id: 'computer', name: 'Computador', price: 260, kind: 'desk' },
  { id: 'plant', name: 'Vaso', price: 80, kind: 'floor' },
  { id: 'globe', name: 'Globo', price: 150, kind: 'floor' },
  { id: 'beanbag', name: 'Pufe', price: 180, kind: 'floor' },
  { id: 'robot', name: 'Robô', price: 220, kind: 'floor' },
  { id: 'rocket', name: 'Foguete', price: 250, kind: 'floor' },
  { id: 'arcade', name: 'Fliperama', price: 400, kind: 'floor' },
];

export interface DecorSlot {
  id: string;
  kind: DecorKind;
}

export const DECOR_SLOTS: readonly DecorSlot[] = [
  { id: 'ceiling', kind: 'ceiling' },
  { id: 'bed', kind: 'bed' },
  { id: 'floor1', kind: 'floor' },
  { id: 'floor2', kind: 'floor' },
  { id: 'floor3', kind: 'floor' },
  { id: 'floor4', kind: 'floor' },
  { id: 'desk', kind: 'desk' },
];

export interface DecorState {
  owned: string[];
  /** Item colocado em cada lugar (por id do lugar). */
  placed: Record<string, string>;
}

export function emptyDecor(): DecorState {
  return { owned: [], placed: {} };
}

export function findDecor(id: string): DecorItem | undefined {
  return DECOR_ITEMS.find((d) => d.id === id);
}

export function findSlot(id: string): DecorSlot | undefined {
  return DECOR_SLOTS.find((s) => s.id === id);
}

/** Opções de um lugar: vazio (null) e os itens do mesmo tipo. */
export function slotOptions(slot: DecorSlot): (DecorItem | null)[] {
  return [null, ...DECOR_ITEMS.filter((d) => d.kind === slot.kind)];
}

export type DecorBuy = { ok: true; state: DecorState; wallet: number } | { ok: false; reason: 'unknown' | 'owned' | 'funds' };

export function buyDecor(state: DecorState, wallet: number, id: string): DecorBuy {
  const item = findDecor(id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (state.owned.includes(id)) return { ok: false, reason: 'owned' };
  if (wallet < item.price) return { ok: false, reason: 'funds' };
  return { ok: true, state: { ...state, owned: [...state.owned, id] }, wallet: wallet - item.price };
}

/**
 * Coloca (ou tira, com `null`) um item num lugar. Só itens comprados e do tipo do lugar;
 * um mesmo item só fica num lugar (colocar em outro tira do anterior).
 */
export function placeDecor(state: DecorState, slotId: string, id: string | null): DecorState {
  const slot = findSlot(slotId);
  if (!slot) return state;
  const placed = { ...state.placed };
  if (id === null) {
    delete placed[slotId];
    return { ...state, placed };
  }
  const item = findDecor(id);
  if (!item || item.kind !== slot.kind || !state.owned.includes(id)) return state;
  for (const [k, v] of Object.entries(placed)) if (v === id) delete placed[k];
  placed[slotId] = id;
  return { ...state, placed };
}

export function sanitizeDecor(raw: unknown): DecorState {
  const out = emptyDecor();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { owned?: unknown; placed?: unknown };
  if (Array.isArray(r.owned)) out.owned = [...new Set(r.owned.filter((v): v is string => typeof v === 'string' && !!findDecor(v)))];
  if (r.placed && typeof r.placed === 'object') {
    let state = out;
    for (const [slot, id] of Object.entries(r.placed as Record<string, unknown>)) if (typeof id === 'string') state = placeDecor(state, slot, id);
    out.placed = state.placed;
  }
  return out;
}
