/**
 * Traduções de dados do jogo (fases, conquistas, itens...). O texto em português vem
 * dos próprios dados; o inglês fica no dicionário com chaves derivadas do id.
 */
import type { LevelData } from '../levels/types';
import { tOr } from './index';

export const levelName = (l: LevelData): string => (l.nameKey ? tOr(l.nameKey, l.name) : l.id > 0 ? tOr(`level.${l.id}.name`, l.name) : l.name);
export const levelSubtitle = (l: LevelData): string => (l.subtitleKey ? tOr(l.subtitleKey, l.subtitle) : l.id > 0 ? tOr(`level.${l.id}.subtitle`, l.subtitle) : l.subtitle);
export const hintText = (l: LevelData, index: number, text: string): string => (l.id > 0 ? tOr(`level.${l.id}.hint.${index}`, text) : text);
export const hintTouchText = (l: LevelData, index: number, text: string): string => (l.id > 0 ? tOr(`level.${l.id}.hintTouch.${index}`, text) : text);
export const worldName = (id: number, fallback: string): string => tOr(`world.${id}`, fallback);
export const achievementName = (id: string, fallback: string): string => tOr(`ach.${id}.name`, fallback);
export const achievementDesc = (id: string, fallback: string): string => tOr(`ach.${id}.desc`, fallback);
export const abilityText = (id: string, field: 'name' | 'description' | 'keyboard' | 'touch', fallback: string): string => tOr(`ability.${id}.${field}`, fallback);
export const skinName = (id: string, fallback: string): string => tOr(`skin.${id}`, fallback);
export const trailName = (id: string, fallback: string): string => tOr(`trail.${id}`, fallback);
export const statLabel = (key: string, fallback: string): string => tOr(`stat.${key}`, fallback);
/** Nome da chave de tradução de uma ferramenta do editor (símbolos viram palavras). */
const TOOL_IDS: Record<string, string> = { '.': 'erase', '#': 'ground', '-': 'platform', '^': 'spikes', '~': 'water', '=': 'mover', '>': 'convR', '<': 'convL', '!': 'laser', '*': 'saw', '@': 'portal' };
export const toolKey = (char: string): string => `tool.${TOOL_IDS[char] ?? char}`;
export const toolLabel = (char: string, fallback: string): string => tOr(toolKey(char), fallback);
export const themeName = (key: string, fallback: string): string => tOr(`theme.${key}`, fallback);

/** Nome traduzido de um item da loja (chapéu, efeito, bichinho...). */
export const shopItemName = (category: string, id: string, fallback: string): string => tOr(`${category}.${id}`, fallback);

/** Nome traduzido de um enfeite do quarto. */
export const decorName = (id: string, fallback: string): string => tOr(`decor.${id}`, fallback);
