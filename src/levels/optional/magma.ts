import type { LevelData } from '../types';

/**
 * Arena da Salamandra de Magma (chefe opcional do Vale Vulcânico): uma caverna sob o lago de
 * lava. As plataformas baixas (linha 12) são o refúgio quando a lava sobe; o teto é de blocos
 * porque a salamandra anda por ele.
 */
export const magmaArena: LevelData = {
  id: 0,
  world: 4,
  name: 'Salamandra de Magma',
  subtitle: 'O lago de lava',
  nameKey: 'optional.level.magma.name',
  subtitleKey: 'optional.level.magma.subtitle',
  par: 120,
  // Orbes de energia nas plataformas altas (um por vez), como nas outras lutas de chefe.
  bossAssist: { spots: [{ x: 22, y: 8 }, { x: 37, y: 8 }] },
  boss: 'magma',
  theme: { key: 'caldera', skyTop: 0x1a1c2c, skyBottom: 0xb13e53, farHills: 0x5d275d, nearHills: 0x333c57 },
  // prettier-ignore
  map: [
    'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|......---............---......X',
    '..............|..............................X',
    '..............|..............................X',
    '..............|..----...----....----...----..X',
    '..............|.....................B........X',
    '..........P...|...........................G..X',
    '##############################################',
    '##############################################',
  ],
};
