/**
 * Loja: skins de cores do Pix, rastros de partícula, chapéus, efeitos de pulo e bichinhos,
 * comprados com moedas (alguns só se ganham: missões, chefes secretos, estrelas, modo difícil).
 * Módulo puro (sem Phaser).
 */

export type ShopCategory = 'skin' | 'trail' | 'hat' | 'effect' | 'pet';

/** Ordem das abas da loja. */
export const SHOP_CATEGORIES: readonly ShopCategory[] = ['skin', 'trail', 'hat', 'effect', 'pet'];

export interface SkinItem {
  id: string;
  name: string;
  price: number;
  /** Troca de letras da paleta do Pix: l/t/T = capacete (brilho/base/sombra), o = cachecol. */
  colors: Record<string, string>;
  /** Exclusiva: não é vendida, só ganha como recompensa de missão. */
  exclusive?: boolean;
  /** Exclusiva de chefe secreto: ganha ao derrotar o chefe deste portal do planeta secreto. */
  boss?: string;
}

export interface TrailItem {
  id: string;
  name: string;
  price: number;
  /** Cores das partículas (vazio = sem rastro). */
  tints: number[];
  texture: 'px' | 'px4' | 'star';
  /** Partícula sobe (bolhas) ou cai (fogo/folhas). */
  gravity: number;
}

/** Chapéu/acessório desenhado por cima da cabeça do Pix (arte em `gfx/cosmetics`). */
export interface HatItem {
  id: string;
  name: string;
  price: number;
  exclusive?: boolean;
  boss?: string;
  /** Ganho ao juntar este total de estrelas. */
  stars?: number;
  /** Ganho ao zerar o modo difícil. */
  hard?: boolean;
  /** Presente de um evento por data (Natal, Halloween...). */
  event?: string;
}

/** Efeito ao pular: um punhado de partículas com o desenho e as cores do efeito. */
export interface EffectItem {
  id: string;
  name: string;
  price: number;
  tints: number[];
  /** Textura das partículas (desenhos em `gfx/cosmetics`). */
  texture: string;
}

/** Bichinho que segue o Pix nas fases e na vila (arte em `gfx/cosmetics`). */
export interface PetItem {
  id: string;
  name: string;
  price: number;
  exclusive?: boolean;
  /** Ganho ao derrotar o chefe secreto deste portal. */
  boss?: string;
  /** Ganho ao juntar este total de estrelas. */
  stars?: number;
  /** Voa (segue no ar) em vez de andar no chão. */
  flies?: boolean;
}

export const HATS: readonly HatItem[] = [
  { id: 'none', name: 'Nenhum', price: 0 },
  { id: 'cap', name: 'Boné', price: 120 },
  { id: 'party', name: 'Festa', price: 150 },
  { id: 'flower', name: 'Flor', price: 140 },
  { id: 'headphones', name: 'Fones', price: 220 },
  { id: 'wizard', name: 'Mago', price: 300 },
  { id: 'viking', name: 'Viking', price: 280 },
  { id: 'tophat', name: 'Cartola', price: 350 },
  { id: 'crown', name: 'Coroa', price: 0, exclusive: true, hard: true },
  { id: 'halo', name: 'Auréola', price: 0, exclusive: true, stars: 150 },
  { id: 'santa', name: 'Gorro de Natal', price: 0, exclusive: true, event: 'natal' },
  { id: 'pumpkin', name: 'Abóbora', price: 0, exclusive: true, event: 'halloween' },
  { id: 'straw', name: 'Chapéu de palha', price: 0, exclusive: true, event: 'junina' },
  { id: 'bunny', name: 'Orelhas de coelho', price: 0, exclusive: true, event: 'pascoa' },
  { id: 'feathers', name: 'Plumas', price: 0, exclusive: true, event: 'carnaval' },
  { id: 'propeller', name: 'Boné de hélice', price: 0, exclusive: true, event: 'criancas' },
];

export const EFFECTS: readonly EffectItem[] = [
  { id: 'none', name: 'Nenhum', price: 0, tints: [], texture: 'px' },
  { id: 'hearts', name: 'Corações', price: 150, tints: [0xb13e53, 0xff9ecb], texture: 'fx-heart' },
  { id: 'notes', name: 'Notas', price: 180, tints: [0x73eff7, 0xffcd75, 0xa7f070], texture: 'fx-note' },
  { id: 'stars', name: 'Estrelas', price: 220, tints: [0xffcd75, 0xf4f4f4], texture: 'fx-star' },
  { id: 'clouds', name: 'Nuvens', price: 200, tints: [0xf4f4f4, 0x94b0c2], texture: 'fx-cloud' },
  { id: 'sparks', name: 'Faíscas', price: 260, tints: [0xef7d57, 0xffcd75, 0xb13e53], texture: 'px4' },
];

export const PETS: readonly PetItem[] = [
  { id: 'none', name: 'Nenhum', price: 0 },
  { id: 'chick', name: 'Pintinho', price: 200 },
  { id: 'cat', name: 'Gatinho', price: 300 },
  { id: 'bat', name: 'Morceguinho', price: 350, flies: true },
  { id: 'robot', name: 'Robozinho', price: 450, flies: true },
  { id: 'ghost', name: 'Fantasminha', price: 0, exclusive: true, stars: 60, flies: true },
  { id: 'pup', name: 'Mini Orelha', price: 0, exclusive: true, boss: 'orelha' },
];

export const SKINS: readonly SkinItem[] = [
  { id: 'classic', name: 'Clássico', price: 0, colors: {} },
  { id: 'ocean', name: 'Oceano', price: 120, colors: { l: 'c', t: 'B', T: 'b', o: 'w' } },
  { id: 'ruby', name: 'Rubi', price: 150, colors: { l: 'o', t: 'r', T: 'p', o: 'y' } },
  { id: 'gold', name: 'Ouro', price: 250, colors: { l: 'w', t: 'y', T: 'o', o: 'r' } },
  { id: 'shadow', name: 'Sombra', price: 200, colors: { l: 'G', t: 'd', T: 'k', o: 'r' } },
  { id: 'snow', name: 'Neve', price: 180, colors: { l: 'w', t: 'g', T: 'G', o: 'B' } },
  { id: 'lavender', name: 'Lavanda', price: 220, colors: { l: 'w', t: 'p', T: 'n', o: 'c' } },
  { id: 'mint', name: 'Menta', price: 300, colors: { l: 'w', t: 'l', T: 't', o: 'p' } },
  { id: 'lantern', name: 'Lanterna', price: 0, exclusive: true, colors: { l: 'w', t: 'y', T: 'o', o: 'B' } },
  { id: 'sailor', name: 'Marujo', price: 0, exclusive: true, colors: { l: 'w', t: 'w', T: 'g', o: 'b' } },
  { id: 'astronaut', name: 'Astronauta', price: 0, exclusive: true, colors: { l: 'w', t: 'g', T: 'G', o: 'o' } },
  { id: 'stellar', name: 'Estelar', price: 0, exclusive: true, colors: { l: 'y', t: 'p', T: 'k', o: 'y' } },
  // Formato próprio (ver SKIN_TOPS): só derrotando os chefes secretos.
  { id: 'orelha', name: 'Orelha', price: 0, exclusive: true, boss: 'orelha', colors: { l: 'd', t: 'd', T: 'u', o: 'r', G: 'u' } },
  { id: 'voidking', name: 'Rei do Vácuo', price: 0, exclusive: true, boss: 'vulto', colors: { l: 'T', t: 'T', T: 'd', o: 'p', G: 'd' } },
  // Chefe opcional do vulcão: capacete de lava com sombra de rocha.
  { id: 'magma', name: 'Magma', price: 0, exclusive: true, boss: 'magma', colors: { l: 'y', t: 'o', T: 'U', o: 'r', G: 'U' } },
  // Terceiro chefe secreto: capacete de espelho prateado.
  { id: 'mirror', name: 'Espelho', price: 0, exclusive: true, boss: 'reflexo', colors: { l: 'w', t: 'c', T: 'B', o: 'p', G: 'g' } },
];

export const TRAILS: readonly TrailItem[] = [
  { id: 'none', name: 'Nenhum', price: 0, tints: [], texture: 'px', gravity: 0 },
  { id: 'sparkle', name: 'Brilhos', price: 150, tints: [0xffcd75, 0xf4f4f4], texture: 'px', gravity: 0 },
  { id: 'fire', name: 'Fogo', price: 250, tints: [0xef7d57, 0xb13e53, 0xffcd75], texture: 'px4', gravity: -60 },
  { id: 'bubbles', name: 'Bolhas', price: 200, tints: [0x73eff7, 0x41a6f6, 0xf4f4f4], texture: 'px', gravity: -90 },
  { id: 'leaves', name: 'Folhas', price: 200, tints: [0x38b764, 0xa7f070, 0x257179], texture: 'px4', gravity: 80 },
  { id: 'stars', name: 'Estrelas', price: 350, tints: [0xffffff], texture: 'star', gravity: 0 },
  { id: 'rainbow', name: 'Arco-íris', price: 500, tints: [0xb13e53, 0xef7d57, 0xffcd75, 0x38b764, 0x41a6f6, 0x5d275d], texture: 'px4', gravity: 0 },
];

export const DEFAULT_SKIN = 'classic';
export const DEFAULT_TRAIL = 'none';
export const DEFAULT_HAT = 'none';
export const DEFAULT_EFFECT = 'none';
export const DEFAULT_PET = 'none';

export interface ShopState {
  wallet: number;
  ownedSkins: string[];
  equippedSkin: string;
  ownedTrails: string[];
  equippedTrail: string;
  ownedHats: string[];
  equippedHat: string;
  ownedEffects: string[];
  equippedEffect: string;
  ownedPets: string[];
  equippedPet: string;
}

type AnyItem = SkinItem | TrailItem | HatItem | EffectItem | PetItem;

export function defaultShopState(): ShopState {
  return {
    wallet: 0,
    ownedSkins: [DEFAULT_SKIN],
    equippedSkin: DEFAULT_SKIN,
    ownedTrails: [DEFAULT_TRAIL],
    equippedTrail: DEFAULT_TRAIL,
    ownedHats: [DEFAULT_HAT],
    equippedHat: DEFAULT_HAT,
    ownedEffects: [DEFAULT_EFFECT],
    equippedEffect: DEFAULT_EFFECT,
    ownedPets: [DEFAULT_PET],
    equippedPet: DEFAULT_PET,
  };
}

const CATALOGS: Record<ShopCategory, readonly AnyItem[]> = { skin: SKINS, trail: TRAILS, hat: HATS, effect: EFFECTS, pet: PETS };

export function catalog(category: ShopCategory): readonly AnyItem[] {
  return CATALOGS[category];
}

export function findHat(id: string): HatItem {
  return HATS.find((h) => h.id === id) ?? HATS[0];
}

export function findEffect(id: string): EffectItem {
  return EFFECTS.find((e) => e.id === id) ?? EFFECTS[0];
}

export function findPet(id: string): PetItem {
  return PETS.find((p) => p.id === id) ?? PETS[0];
}

export function findItem(category: ShopCategory, id: string): AnyItem | undefined {
  return catalog(category).find((item) => item.id === id);
}

export function findSkin(id: string): SkinItem {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function findTrail(id: string): TrailItem {
  return TRAILS.find((t) => t.id === id) ?? TRAILS[0];
}

type OwnedKey = 'ownedSkins' | 'ownedTrails' | 'ownedHats' | 'ownedEffects' | 'ownedPets';
type EquippedKey = 'equippedSkin' | 'equippedTrail' | 'equippedHat' | 'equippedEffect' | 'equippedPet';
const KEYS: Record<ShopCategory, [OwnedKey, EquippedKey, string]> = {
  skin: ['ownedSkins', 'equippedSkin', DEFAULT_SKIN],
  trail: ['ownedTrails', 'equippedTrail', DEFAULT_TRAIL],
  hat: ['ownedHats', 'equippedHat', DEFAULT_HAT],
  effect: ['ownedEffects', 'equippedEffect', DEFAULT_EFFECT],
  pet: ['ownedPets', 'equippedPet', DEFAULT_PET],
};

function ownedKey(category: ShopCategory): OwnedKey {
  return KEYS[category][0];
}

function equippedKey(category: ShopCategory): EquippedKey {
  return KEYS[category][1];
}

export function isOwned(state: ShopState, category: ShopCategory, id: string): boolean {
  return state[ownedKey(category)].includes(id);
}

export function isEquipped(state: ShopState, category: ShopCategory, id: string): boolean {
  return state[equippedKey(category)] === id;
}

/** Adiciona moedas à carteira (valores inválidos são ignorados). */
export function deposit<T extends ShopState>(state: T, coins: number): T {
  if (!Number.isFinite(coins) || coins <= 0) return state;
  return { ...state, wallet: state.wallet + Math.floor(coins) };
}

export type PurchaseResult<T> = { ok: true; state: T } | { ok: false; state: T; reason: 'unknown' | 'owned' | 'funds' | 'exclusive' };

/** Compra um item e já o equipa. */
export function buy<T extends ShopState>(state: T, category: ShopCategory, id: string): PurchaseResult<T> {
  const item = findItem(category, id);
  if (!item) return { ok: false, state, reason: 'unknown' };
  if (isOwned(state, category, id)) return { ok: false, state, reason: 'owned' };
  if ((item as SkinItem).exclusive) return { ok: false, state, reason: 'exclusive' };
  if (state.wallet < item.price) return { ok: false, state, reason: 'funds' };
  const key = ownedKey(category);
  return {
    ok: true,
    state: { ...state, wallet: state.wallet - item.price, [key]: [...state[key], id], [equippedKey(category)]: id },
  };
}

/** Dá um item de presente (recompensa de missão) e o equipa. */
export function grantItem<T extends ShopState>(state: T, category: ShopCategory, id: string): T {
  if (!findItem(category, id) || isOwned(state, category, id)) return state;
  const key = ownedKey(category);
  return { ...state, [key]: [...state[key], id], [equippedKey(category)]: id };
}

/**
 * Modo desenvolvedor: a mesma loja com todos os itens (inclusive os exclusivos) como se
 * fossem do jogador. Só para consulta: nunca é gravado no save.
 */
export function withAllItems<T extends ShopState>(state: T): T {
  const out = { ...state };
  for (const category of SHOP_CATEGORIES) (out as ShopState)[ownedKey(category)] = CATALOGS[category].map((i) => i.id);
  return out;
}

/** Tira os itens equipados que o jogador não tem (volta para o padrão de cada categoria). */
export function dropUnowned<T extends ShopState>(state: T): T {
  const out = { ...state };
  for (const category of SHOP_CATEGORIES) {
    const [owned, equipped, fallback] = KEYS[category];
    if (!out[owned].includes(out[equipped])) (out as ShopState)[equipped] = fallback;
  }
  return out;
}

/** Equipa um item já comprado. */
export function equip<T extends ShopState>(state: T, category: ShopCategory, id: string): T {
  if (!isOwned(state, category, id)) return state;
  return { ...state, [equippedKey(category)]: id };
}

/** Normaliza dados vindos do save. */
export function sanitizeShop(raw: Partial<Record<keyof ShopState, unknown>>): ShopState {
  const base = defaultShopState();
  const wallet = typeof raw.wallet === 'number' && Number.isFinite(raw.wallet) && raw.wallet > 0 ? Math.floor(raw.wallet) : 0;
  const list = (value: unknown, category: ShopCategory, fallback: string): string[] => {
    const ids = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && !!findItem(category, v)) : [];
    return [...new Set([fallback, ...ids])];
  };
  const out = { ...base, wallet } as ShopState;
  for (const category of SHOP_CATEGORIES) {
    const [owned, equipped, fallback] = KEYS[category];
    const ids = list(raw[owned], category, fallback);
    out[owned] = ids;
    const e = raw[equipped];
    out[equipped] = typeof e === 'string' && ids.includes(e) ? e : fallback;
  }
  return out;
}
