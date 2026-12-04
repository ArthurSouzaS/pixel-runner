/**
 * Jukebox do quarto do Pix: as músicas do jogo, liberadas conforme o jogador já as ouviu
 * (chegou ao mundo, à luta de chefe, venceu o chefe secreto...). Sem nada novo no save.
 */
export type TrackLabel = { kind: 'key'; key: string } | { kind: 'world'; world: number } | { kind: 'boss'; boss: string };

export interface Track {
  song: string;
  label: TrackLabel;
  /** Liberada? (com o progresso do jogador) */
  open: (p: JukeboxProgress) => boolean;
}

export interface JukeboxProgress {
  unlockedLevels: number;
  bestTimes: Record<number, number>;
  storySeen: string[];
}

const always = (): boolean => true;
/** Chegou à fase (índice) — já ouviu a música dela. */
const reached = (level: number) => (p: JukeboxProgress): boolean => p.unlockedLevels > level;

const BOSS_TRACKS: [string, string, number][] = [
  ['boss1', 'core', 4],
  ['boss2', 'storm', 9],
  ['boss3', 'eclipse', 14],
  ['boss5', 'colossus', 24],
  ['boss6', 'tree', 29],
  ['boss7', 'titan', 34],
  ['boss8', 'scarab', 39],
  ['boss9', 'baron', 44],
  ['boss10', 'pudding', 49],
  ['boss11', 'sentinel', 54],
];

export const TRACKS: Track[] = [
  { song: 'menu', label: { kind: 'key', key: 'jukebox.menu' }, open: always },
  { song: 'village', label: { kind: 'key', key: 'jukebox.village' }, open: always },
  { song: 'worldmap', label: { kind: 'key', key: 'jukebox.worldmap' }, open: always },
  ...Array.from({ length: 11 }, (_, i): Track => ({ song: `world${i + 1}`, label: { kind: 'world', world: i + 1 }, open: reached(i * 5) })),
  ...BOSS_TRACKS.map(([song, boss, level]): Track => ({ song, label: { kind: 'boss', boss }, open: reached(level) })),
  { song: 'bossOrelha', label: { kind: 'boss', boss: 'orelha' }, open: (p) => p.storySeen.includes('secret-cleared:orelha') },
  { song: 'bossVulto', label: { kind: 'boss', boss: 'vulto' }, open: (p) => p.storySeen.includes('secret-cleared:vulto') },
  { song: 'bossReflexo', label: { kind: 'boss', boss: 'reflexo' }, open: (p) => p.storySeen.includes('secret-cleared:reflexo') },
  { song: 'bossSecret', label: { kind: 'boss', boss: 'magma' }, open: (p) => p.storySeen.includes('secret-cleared:magma') },
  { song: 'ending', label: { kind: 'key', key: 'jukebox.ending' }, open: (p) => p.bestTimes[14] !== undefined },
  { song: 'credits', label: { kind: 'key', key: 'jukebox.credits' }, open: always },
];
