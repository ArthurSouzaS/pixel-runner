import { LEVELS } from './index';
import type { LevelTheme, ThemeKey } from './types';

/** Temas disponíveis (na ordem em que aparecem no jogo) e seus nomes. */
export const THEME_KEYS: readonly ThemeKey[] = ['grass', 'cave', 'factory', 'ice', 'castle', 'frost', 'reef', 'ruins', 'sky', 'storm', 'moon', 'station', 'nebula', 'belt', 'citadel', 'ash', 'forge', 'magma', 'obsidian', 'caldera', 'geode', 'lake', 'mine', 'prism', 'abyss', 'forest', 'swamp', 'canopy', 'hollow', 'grove', 'gearworks', 'pipeline', 'assembly', 'circuit', 'bastion', 'dunes', 'oasis', 'pyramid', 'tomb', 'sanctum', 'graveyard', 'manor', 'marsh', 'catacomb', 'belfry', 'sweets', 'cocoa', 'jelly', 'caramel', 'palace', 'mistshore', 'menhir', 'fogwood', 'echo', 'summit'];

export const THEME_NAMES: Record<ThemeKey, string> = {
  grass: 'Campos',
  cave: 'Caverna',
  factory: 'Fábrica',
  ice: 'Picos',
  castle: 'Fortaleza',
  frost: 'Lago gelado',
  reef: 'Recife',
  ruins: 'Ruínas',
  sky: 'Penhasco',
  storm: 'Tempestade',
  moon: 'Lua',
  station: 'Estação',
  nebula: 'Nebulosa',
  belt: 'Asteroides',
  citadel: 'Cidadela',
  ash: 'Cinzas',
  forge: 'Forja',
  magma: 'Magma',
  obsidian: 'Obsidiana',
  caldera: 'Caldeira',
  yard: 'Quintal',
  ship: 'Nave',
  geode: 'Geodo',
  lake: 'Lago subterrâneo',
  mine: 'Mina',
  prism: 'Prisma',
  abyss: 'Abismo',
  forest: 'Bosque',
  swamp: 'Pântano',
  canopy: 'Copas',
  hollow: 'Toca',
  grove: 'Clareira',
  gearworks: 'Engrenagens',
  pipeline: 'Tubulações',
  assembly: 'Linha de montagem',
  circuit: 'Circuito',
  bastion: 'Bastião',
  dunes: 'Dunas',
  oasis: 'Oásis',
  pyramid: 'Pirâmide',
  tomb: 'Tumba',
  sanctum: 'Santuário',
  graveyard: 'Cemitério',
  manor: 'Mansão',
  marsh: 'Pântano sombrio',
  catacomb: 'Catacumbas',
  belfry: 'Torre do relógio',
  sweets: 'Campos de açúcar',
  cocoa: 'Chocolate',
  jelly: 'Gelatina',
  caramel: 'Caramelo',
  palace: 'Palácio doce',
  mistshore: 'Praia da névoa',
  menhir: 'Campo de menires',
  fogwood: 'Bosque nublado',
  echo: 'Caverna dos ecos',
  summit: 'Cume do Sentinela',
};

/** Paleta completa de um tema, reaproveitando as cores das fases oficiais. */
export function themeByKey(key: ThemeKey): LevelTheme {
  const found = LEVELS.find((l) => l.theme.key === key);
  return found ? found.theme : LEVELS[0].theme;
}

export function isThemeKey(value: unknown): value is ThemeKey {
  return typeof value === 'string' && (THEME_KEYS as readonly string[]).includes(value);
}
