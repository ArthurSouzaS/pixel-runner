/**
 * Dados do modo história: personagens, cenas entre os mundos e falas na vila.
 * Os textos ficam nos dicionários de idioma (chaves `story.*`).
 */

export type NpcId = 'elder' | 'lumi' | 'captain' | 'astro';
/** `vulto`: o Capitão Vulto, que só fala ao fim da luta no planeta secreto. */
export type Speaker = NpcId | 'pix' | 'vulto' | 'baron' | 'pudding' | 'sentinel' | 'reflexo';

/** Cores do retrato do Capitão Vulto (feito a partir do desenho do Pix). */
export const VULTO_PORTRAIT_COLORS: Record<string, string> = { l: 'T', t: 'T', T: 'd', o: 'p', G: 'd' };
/** Reflexo: o Pix em cores de espelho escuro (capacete roxo, cachecol ciano). */
export const REFLEXO_COLORS: Record<string, string> = { l: 'p', t: 'p', T: 'k', o: 'c', G: 'k' };

export interface DialogueLine {
  speaker: Speaker;
  /** Chave de tradução do texto. */
  key: string;
  /** Valores para os marcadores `{nome}` do texto. */
  params?: Record<string, string | number>;
}

export interface NpcInfo {
  id: NpcId;
  /** Chave de tradução do nome. */
  nameKey: string;
  texture: string;
}

export const NPCS: Record<NpcId, NpcInfo> = {
  elder: { id: 'elder', nameKey: 'npc.elder', texture: 'npc-elder' },
  lumi: { id: 'lumi', nameKey: 'npc.lumi', texture: 'npc-lumi' },
  captain: { id: 'captain', nameKey: 'npc.captain', texture: 'npc-captain' },
  astro: { id: 'astro', nameKey: 'npc.astro', texture: 'npc-astro' },
};

export type CutsceneId = 'intro' | 'world1' | 'world2' | 'world3' | 'world4' | 'abyss' | 'world5' | 'forest' | 'world6' | 'fortress' | 'world7' | 'desert' | 'world8' | 'haunted' | 'world9' | 'sweets' | 'world10' | 'mist' | 'world11';

export interface Cutscene {
  id: CutsceneId;
  /** Índice da fase cujo tema serve de cenário. */
  backdrop: number;
  /** Personagens em cena (da esquerda para a direita). */
  cast: Speaker[];
  lines: DialogueLine[];
}

const line = (speaker: Speaker, key: string): DialogueLine => ({ speaker, key });

export const CUTSCENES: Record<CutsceneId, Cutscene> = {
  intro: {
    id: 'intro',
    backdrop: 0,
    cast: ['pix', 'elder', 'lumi'],
    lines: [
      line('elder', 'story.intro.1'),
      line('lumi', 'story.intro.2'),
      line('elder', 'story.intro.3'),
      line('pix', 'story.intro.4'),
      line('lumi', 'story.intro.5'),
    ],
  },
  world1: {
    id: 'world1',
    backdrop: 5,
    cast: ['pix', 'captain', 'lumi'],
    lines: [
      line('captain', 'story.world1.1'),
      line('lumi', 'story.world1.2'),
      line('captain', 'story.world1.3'),
      line('pix', 'story.world1.4'),
    ],
  },
  world2: {
    id: 'world2',
    backdrop: 10,
    cast: ['pix', 'astro', 'captain'],
    lines: [
      line('astro', 'story.world2.1'),
      line('captain', 'story.world2.2'),
      line('astro', 'story.world2.3'),
      line('pix', 'story.world2.4'),
      line('astro', 'story.world2.5'),
    ],
  },
  // Depois do final da história (Eclipse vencido): o vulcão acorda e o Mundo 4 se abre.
  world3: {
    id: 'world3',
    backdrop: 15,
    cast: ['pix', 'elder', 'captain', 'astro'],
    lines: [
      line('elder', 'story.world3.1'),
      line('captain', 'story.world3.2'),
      line('astro', 'story.world3.3'),
      line('pix', 'story.world3.4'),
      line('elder', 'story.world3.5'),
    ],
  },
  // Fim do Mundo 4: a pista do planeta secreto.
  world4: {
    id: 'world4',
    backdrop: 19,
    cast: ['pix', 'astro', 'elder'],
    lines: [
      line('astro', 'story.world4.1'),
      line('elder', 'story.world4.2'),
      line('astro', 'story.world4.3'),
      line('astro', 'story.world4.4'),
      line('pix', 'story.world4.5'),
    ],
  },
  // Depois do Mundo 4: um tremor abre o chão da vila e revela o Abismo de Cristal.
  abyss: {
    id: 'abyss',
    backdrop: 20,
    cast: ['pix', 'elder', 'lumi', 'captain'],
    lines: [
      line('lumi', 'story.abyss.1'),
      line('elder', 'story.abyss.2'),
      line('captain', 'story.abyss.3'),
      line('pix', 'story.abyss.4'),
      line('elder', 'story.abyss.5'),
    ],
  },
  // Fim do Mundo 5: o Colosso vencido e um sinal da nave do Capitão Vulto.
  world5: {
    id: 'world5',
    backdrop: 24,
    cast: ['pix', 'astro', 'elder', 'lumi'],
    lines: [
      line('elder', 'story.world5.1'),
      line('lumi', 'story.world5.2'),
      line('astro', 'story.world5.3'),
      line('pix', 'story.world5.4'),
      line('astro', 'story.world5.5'),
    ],
  },
  // Depois do Mundo 5: a floresta acorda furiosa e o Mundo 6 se abre.
  forest: {
    id: 'forest',
    backdrop: 25,
    cast: ['pix', 'astro', 'lumi', 'elder'],
    lines: [
      line('astro', 'story.forest.1'),
      line('lumi', 'story.forest.2'),
      line('elder', 'story.forest.3'),
      line('pix', 'story.forest.4'),
      line('elder', 'story.forest.5'),
    ],
  },
  // Fim do Mundo 6: a Árvore Anciã volta ao normal e uma pista do Capitão Vulto.
  world6: {
    id: 'world6',
    backdrop: 29,
    cast: ['pix', 'elder', 'lumi', 'astro'],
    lines: [
      line('elder', 'story.world6.1'),
      line('lumi', 'story.world6.2'),
      line('astro', 'story.world6.3'),
      line('pix', 'story.world6.4'),
      line('astro', 'story.world6.5'),
    ],
  },
  // Depois do Mundo 6: a peça de metal leva até a fortaleza do Capitão Vulto.
  fortress: {
    id: 'fortress',
    backdrop: 30,
    cast: ['pix', 'captain', 'astro', 'elder'],
    lines: [
      line('captain', 'story.fortress.1'),
      line('astro', 'story.fortress.2'),
      line('elder', 'story.fortress.3'),
      line('pix', 'story.fortress.4'),
      line('captain', 'story.fortress.5'),
    ],
  },
  // Fim do Mundo 7: o Titã cai e o Vulto foge outra vez.
  world7: {
    id: 'world7',
    backdrop: 34,
    cast: ['pix', 'astro', 'captain', 'elder'],
    lines: [
      line('captain', 'story.world7.1'),
      line('astro', 'story.world7.2'),
      line('pix', 'story.world7.3'),
      line('elder', 'story.world7.4'),
      line('astro', 'story.world7.5'),
    ],
  },
  // Depois do Mundo 7: a cápsula do Vulto caiu num deserto com uma pirâmide antiga.
  desert: {
    id: 'desert',
    backdrop: 35,
    cast: ['pix', 'astro', 'captain', 'lumi'],
    lines: [
      line('astro', 'story.desert.1'),
      line('captain', 'story.desert.2'),
      line('lumi', 'story.desert.3'),
      line('pix', 'story.desert.4'),
      line('astro', 'story.desert.5'),
    ],
  },
  // Fim do Mundo 8: o mapa estelar da pirâmide aponta para o terceiro portal secreto.
  world8: {
    id: 'world8',
    backdrop: 39,
    cast: ['pix', 'astro', 'elder', 'captain'],
    lines: [
      line('elder', 'story.world8.1'),
      line('astro', 'story.world8.2'),
      line('captain', 'story.world8.3'),
      line('pix', 'story.world8.4'),
      line('astro', 'story.world8.5'),
    ],
  },
  // Depois do Mundo 8: o Portal do Vazio pulsou e uma névoa cobriu o vale ao norte.
  haunted: {
    id: 'haunted',
    backdrop: 40,
    cast: ['pix', 'astro', 'captain', 'lumi', 'elder'],
    lines: [
      line('astro', 'story.haunted.1'),
      line('captain', 'story.haunted.2'),
      line('lumi', 'story.haunted.3'),
      line('pix', 'story.haunted.4'),
      line('elder', 'story.haunted.5'),
    ],
  },
  // Fim do Mundo 9: o Barão Espectral entrega a chave do Portal do Vazio.
  world9: {
    id: 'world9',
    backdrop: 44,
    cast: ['pix', 'elder', 'astro', 'captain', 'lumi'],
    lines: [
      line('elder', 'story.world9.1'),
      line('astro', 'story.world9.2'),
      line('captain', 'story.world9.3'),
      line('pix', 'story.world9.4'),
      line('lumi', 'story.world9.5'),
    ],
  },
  // Depois do Mundo 9: o Vulto rouba a chave e foge para o Reino Doce.
  sweets: {
    id: 'sweets',
    backdrop: 45,
    cast: ['pix', 'lumi', 'astro', 'captain', 'elder'],
    lines: [
      line('lumi', 'story.sweets.1'),
      line('astro', 'story.sweets.2'),
      line('captain', 'story.sweets.3'),
      line('pix', 'story.sweets.4'),
      line('elder', 'story.sweets.5'),
    ],
  },
  // Fim do Mundo 10: a chave volta para o Pix.
  world10: {
    id: 'world10',
    backdrop: 49,
    cast: ['pix', 'elder', 'lumi', 'astro', 'captain'],
    lines: [
      line('elder', 'story.world10.1'),
      line('lumi', 'story.world10.2'),
      line('astro', 'story.world10.3'),
      line('pix', 'story.world10.4'),
      line('captain', 'story.world10.5'),
    ],
  },
  // Depois do Mundo 10: a Ilha da Névoa surge no mapa.
  mist: {
    id: 'mist',
    backdrop: 50,
    cast: ['pix', 'astro', 'elder', 'captain', 'lumi'],
    lines: [
      line('astro', 'story.mist.1'),
      line('elder', 'story.mist.2'),
      line('captain', 'story.mist.3'),
      line('pix', 'story.mist.4'),
      line('lumi', 'story.mist.5'),
    ],
  },
  // Fim do Mundo 11: o Sentinela se acalma e o terceiro portal secreto acorda.
  world11: {
    id: 'world11',
    backdrop: 54,
    cast: ['pix', 'elder', 'astro', 'captain', 'lumi'],
    lines: [
      line('elder', 'story.world11.1'),
      line('astro', 'story.world11.2'),
      line('captain', 'story.world11.3'),
      line('pix', 'story.world11.4'),
      line('lumi', 'story.world11.5'),
    ],
  },
};

// (mais cenas abaixo: abertura e final do Mundo 5)

/** Cena que acontece depois de concluir a fase `levelIndex` (fim de mundo), se houver. */
export function cutsceneAfterLevel(levelIndex: number): CutsceneId | null {
  if (levelIndex === 4) return 'world1';
  if (levelIndex === 9) return 'world2';
  if (levelIndex === 19) return 'world4';
  if (levelIndex === 24) return 'world5';
  if (levelIndex === 29) return 'world6';
  if (levelIndex === 34) return 'world7';
  if (levelIndex === 39) return 'world8';
  if (levelIndex === 44) return 'world9';
  if (levelIndex === 49) return 'world10';
  if (levelIndex === 54) return 'world11';
  return null;
}

/**
 * Fala de um NPC na vila conforme o progresso (fases liberadas).
 * Cada NPC tem falas por etapa: antes do Mundo 2, antes do Mundo 3 e depois.
 */
export function hubChatter(npc: NpcId, unlockedLevels: number, finished: boolean, volcanoDone = false, abyssDone = false, forestDone = false, fortressDone = false, desertDone = false, hauntedDone = false, sweetsDone = false, mistDone = false): DialogueLine[] {
  // Estágio 4: depois do Mundo 4 os NPCs dão pistas do planeta secreto. Estágio 5: depois do Mundo 5.
  const stage = mistDone ? 11 : sweetsDone ? 10 : hauntedDone ? 9 : desertDone ? 8 : fortressDone ? 7 : forestDone ? 6 : abyssDone ? 5 : volcanoDone ? 4 : finished ? 3 : unlockedLevels > 10 ? 2 : unlockedLevels > 5 ? 1 : 0;
  return [line(npc, `story.hub.${npc}.${stage}`)];
}

/** Todas as chaves de texto usadas pela história (para conferir traduções). */
export function allStoryKeys(): string[] {
  const keys = new Set<string>();
  for (const c of Object.values(CUTSCENES)) c.lines.forEach((l) => keys.add(l.key));
  for (const npc of Object.keys(NPCS) as NpcId[]) {
    keys.add(NPCS[npc].nameKey);
    for (let stage = 0; stage <= 11; stage++) keys.add(`story.hub.${npc}.${stage}`);
  }
  return [...keys];
}
