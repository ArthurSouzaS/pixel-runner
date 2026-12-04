import type { LevelData } from '../types';

/**
 * Arena do terceiro chefe secreto: o Salão dos Espelhos, atrás do Portal do Vazio.
 * Plataformas em dois andares deixam o Pix dar a volta no Reflexo (que refaz o caminho dele)
 * para pisar na cabeça da cópia.
 */
export const reflexoArena: LevelData = {
  id: 0,
  world: 0,
  name: 'Reflexo',
  subtitle: 'O salão dos espelhos',
  nameKey: 'secret.level.reflexo.name',
  subtitleKey: 'secret.level.reflexo.subtitle',
  par: 120,
  bossAssist: { spots: [{ x: 20, y: 9 }, { x: 43, y: 9 }, { x: 31, y: 5 }] },
  boss: 'reflexo',
  theme: { key: 'echo', skyTop: 0x1a1c2c, skyBottom: 0x3d1f45, farHills: 0x29366f, nearHills: 0x5d275d },
  // prettier-ignore
  map: [
    '.................................................X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|.........------....------.........X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|...-----..............-----.......X',
    '..............|..................................X',
    '..............|..................................X',
    '..............|.............B....................X',
    '..........P...|...............................G..X',
    '##################################################',
    '##################################################',
  ],
};
