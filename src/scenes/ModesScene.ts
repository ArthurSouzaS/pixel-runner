import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { type PixelArt, createSheet } from '../gfx/pixelArt';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { usingTouch } from '../input/touchState';
import { LEVELS } from '../levels';
import { RUSH_MIN_BOSSES, rushOrder } from '../logic/bossRush';
import { formatTimePrecise } from '../logic/score';
import { saveManager } from '../systems/saveManager';
import { addBackButton, drawPanel } from '../ui/Button';
import { pixelText } from '../ui/text';
import { onTap } from '../ui/tap';
import { createMenuBackdrop } from './menuBackdrop';

/** Ícones desenhados dos modos (os outros usam texturas do jogo). */
const ICONS: Record<string, PixelArt> = {
  bossRush: [
    'k............k',
    'kwk........kwk',
    '.kwk......kwk.',
    '..kwk....kwk..',
    '...kwk..kwk...',
    '....kwkkwk....',
    '.....kwwk.....',
    '.....kwwk.....',
    '....kwkkwk....',
    '.kkkwk..kwkkk.',
    '.kyyk....kyyk.',
    '.kuk......kuk.',
    'kuk........kuk',
    'kk..........kk',
  ],
  infinite: [
    '..kkkk....kkkk..',
    '.kyyyyk..kyyyyk.',
    'kyykkyykkyykkyyk',
    'kyk..kyyyyk..kyk',
    'kyk...kyyk...kyk',
    'kyk..kyyyyk..kyk',
    'kyykkyykkyykkyyk',
    '.kyyyyk..kyyyyk.',
    '..kkkk....kkkk..',
  ],
  daily: [
    '.kk..kk..kk..kk.',
    'kwwkkwwkkwwkkwwk',
    'kkkkkkkkkkkkkkkk',
    'krrrrrrrrrrrrrrk',
    'krrrrrrrrrrrrrrk',
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwwk',
    'kwgwgwgwgwgwgwwk',
    'kwwwwwwwwwwwwwwk',
    'kwgwgwgwkkkwgwwk',
    'kwwwwwwwkykwwwwk',
    'kwgwgwgwkkkwgwwk',
    'kwwwwwwwwwwwwwwk',
    'kkkkkkkkkkkkkkkk',
  ],
  speedrun: [
    '.....kkkkk....',
    '......kyk.....',
    '....kkkkkkk.k.',
    '..kkwwwwwwwkkk',
    '.kwwwwwkwwwwwk.',
    '.kwwwwwkwwwwwk.',
    'kwwwwwwkwwwwwwk',
    'kwwwwwwkkkkwwwk',
    'kwwwwwwwwwwwwwk',
    'kwwwwwwwwwwwwwk',
    '.kwwwwwwwwwwwk.',
    '.kwwwwwwwwwwwk.',
    '..kkwwwwwwwkk..',
    '....kkkkkkk....',
  ],
  editor: [
    '...........kk.',
    '..........krrk',
    '.........kyrrk',
    '........kyyyk.',
    '.......kyyyk..',
    '......kyyyk...',
    '.....kyyyk....',
    '....kyyyk.....',
    '...kyyyk......',
    '..kuyyk.......',
    '.kuuuk........',
    'kgguk.........',
    'kggk..........',
    'kkk...........',
  ],
};

interface ModeCard {
  key: string;
  scene: string;
  color: number;
  /** Linha de informação embaixo do nome (recorde, regra curta...). */
  info: () => string;
  locked?: boolean;
}

interface CardView {
  card: ModeCard;
  c: Phaser.GameObjects.Container;
  g: Phaser.GameObjects.Graphics;
  name: Phaser.GameObjects.Text;
  w: number;
  h: number;
}

/**
 * Modos de jogo em cartões (grade de 3 x 2): cada modo com ícone, cor, nome e uma linha
 * de informação (recordes quando houver). Teclado/controle andam pela grade; no toque,
 * tocar no cartão já abre o modo. A descrição do modo escolhido fica embaixo.
 */
export class ModesScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private views: CardView[] = [];
  private index = 0;
  private desc!: Phaser.GameObjects.Text;
  private cols = 3;

  constructor() {
    super('Modes');
  }

  create(): void {
    this.tick = createMenuBackdrop(this, 6);
    this.views = [];
    this.index = 0;
    for (const [key, art] of Object.entries(ICONS)) createSheet(this, `mode-${key}`, [art]);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.55).setOrigin(0);
    const title = pixelText(this, GAME_WIDTH / 2, 22, t('modes.title'), { size: 16, color: COLORS.yellow }).setOrigin(0.5);
    title.setShadow(2, 2, '#5d275d', 0, true, true);
    addBackButton(this, () => this.scene.start('Menu'));

    const save = saveManager.get();
    const rush = rushOrder(LEVELS, save.bestTimes);
    const bestRoom = save.infinite.reduce((m, e) => Math.max(m, e.rooms), 0);
    const rushBest = save.bossRush[rush.length];
    const rushLocked = rush.length < RUSH_MIN_BOSSES;
    const cards: ModeCard[] = [
      { key: 'twoPlayers', scene: 'TwoPlayer', color: COLORS.lightGreen, info: () => t('modes.info.twoPlayers') },
      { key: 'infinite', scene: 'Infinite', color: COLORS.yellow, info: () => (bestRoom > 0 ? t('modes.info.infiniteBest', { n: bestRoom }) : t('modes.info.infinite')) },
      { key: 'daily', scene: 'Daily', color: COLORS.red, info: () => t('modes.info.daily') },
      { key: 'speedrun', scene: 'Speedrun', color: COLORS.cyan, info: () => t('modes.info.speedrun') },
      {
        key: 'bossRush',
        scene: 'BossRush',
        color: COLORS.orange,
        locked: rushLocked,
        info: () => (rushLocked ? t('modes.info.rushLocked', { n: RUSH_MIN_BOSSES }) : rushBest ? t('modes.info.rushBest', { time: formatTimePrecise(rushBest) }) : t('modes.info.rush', { n: rush.length })),
      },
      { key: 'editor', scene: 'Editor', color: 0xd9a0ff, info: () => t('modes.info.editor') },
    ];

    // Grade: 3 colunas na tela larga, 2 se ficar apertado.
    const totalW = Math.min(GAME_WIDTH - 24, 520);
    this.cols = totalW >= 420 ? 3 : 2;
    const rows = Math.ceil(cards.length / this.cols);
    const gap = 8;
    const top = 42;
    const bottom = GAME_HEIGHT - 36;
    const w = Math.floor((totalW - gap * (this.cols - 1)) / this.cols);
    const h = Math.min(92, Math.floor((bottom - top - gap * (rows - 1)) / rows));
    const left = Math.round((GAME_WIDTH - totalW) / 2);
    cards.forEach((card, i) => {
      const col = i % this.cols;
      const row = Math.floor(i / this.cols);
      const x = left + col * (w + gap) + w / 2;
      const y = top + row * (h + gap) + h / 2;
      this.views.push(this.buildCard(card, x, y, w, h, i));
    });

    this.add.rectangle(0, GAME_HEIGHT - 30, GAME_WIDTH, 30, COLORS.ink, 0.8).setOrigin(0);
    this.desc = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 15, '', { size: 8, color: COLORS.cyan, align: 'center', wrap: GAME_WIDTH - 32 }).setOrigin(0.5);

    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => this.move(-1, 0));
    kb?.on('keydown-A', () => this.move(-1, 0));
    kb?.on('keydown-RIGHT', () => this.move(1, 0));
    kb?.on('keydown-D', () => this.move(1, 0));
    kb?.on('keydown-UP', () => this.move(0, -1));
    kb?.on('keydown-W', () => this.move(0, -1));
    kb?.on('keydown-DOWN', () => this.move(0, 1));
    kb?.on('keydown-S', () => this.move(0, 1));
    kb?.on('keydown-ENTER', () => this.open(this.index));
    kb?.on('keydown-SPACE', () => this.open(this.index));
    kb?.on('keydown-ESC', () => this.scene.start('Menu'));
    this.refresh();
  }

  private buildCard(card: ModeCard, x: number, y: number, w: number, h: number, i: number): CardView {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    c.add(g);
    // Ícone com uma bolinha de luz atrás, balançando de leve.
    const iconY = -h / 2 + 28;
    c.add(this.add.circle(0, iconY, 16, card.color, 0.18));
    const icons = this.iconFor(card, iconY);
    c.add(icons);
    this.tweens.add({ targets: icons, y: iconY - 3, duration: 900 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (card.locked) {
      icons.forEach((o) => o.setTint(0x566c86));
      c.add(this.add.image(14, iconY + 10, 'lock').setScale(1.5));
    }
    // Nome numa linha só: se não couber em tamanho 10, usa 8 (antes quebrava e encostava na
    // linha de baixo).
    let name = pixelText(this, 0, h / 2 - 30, t(`modes.${card.key}`), { size: 10, color: COLORS.white }).setOrigin(0.5);
    if (name.width > w - 12) {
      name.destroy();
      name = pixelText(this, 0, h / 2 - 30, t(`modes.${card.key}`), { size: 8, color: COLORS.white }).setOrigin(0.5);
    }
    const info = pixelText(this, 0, h / 2 - 13, card.info(), { size: 8, color: card.locked ? COLORS.gray : card.color }).setOrigin(0.5);
    c.add([name, info]);
    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => {
      if (usingTouch()) return;
      if (this.index !== i) sfx.play('select');
      this.index = i;
      this.refresh();
    });
    onTap(hit, () => {
      this.index = i;
      this.open(i);
    });
    c.add(hit);
    return { card, c, g, name, w, h };
  }

  /** Ícone do modo: desenhado ou uma textura do jogo (dois Pix, rosto de chefe). */
  private iconFor(card: ModeCard, y: number): Phaser.GameObjects.Image[] {
    if (card.key === 'twoPlayers') {
      return [this.add.image(-9, y, 'pix', 0).setScale(1.5), this.add.image(9, y, 'pix', 0).setScale(1.5).setTint(0x73eff7).setFlipX(true)];
    }
    return [this.add.image(0, y, `mode-${card.key}`).setScale(2)];
  }

  private move(dx: number, dy: number): void {
    const n = this.views.length;
    let next = this.index;
    if (dx !== 0) next = Phaser.Math.Wrap(this.index + dx, 0, n);
    if (dy !== 0) {
      const target = this.index + dy * this.cols;
      if (target < 0 || target >= n) return;
      next = target;
    }
    if (next === this.index) return;
    this.index = next;
    sfx.play('select');
    this.refresh();
  }

  private open(i: number): void {
    const v = this.views[i];
    if (!v) return;
    sfx.unlock();
    if (v.card.locked) {
      sfx.play('hurt');
      this.tweens.add({ targets: v.c, x: v.c.x + 4, duration: 50, yoyo: true, repeat: 2 });
      this.desc.setText(v.card.info()).setColor(hex(COLORS.orange));
      return;
    }
    sfx.play('confirm');
    this.scene.start(v.card.scene);
  }

  private refresh(): void {
    // No toque não há cartão "escolhido" (tocar já abre); o destaque é para teclado, mouse e controle.
    const touch = usingTouch();
    this.views.forEach((v, i) => {
      const selected = i === this.index && !touch;
      const { g, w, h, card } = v;
      g.clear();
      drawPanel(g, -w / 2, -h / 2, w, h, selected ? 0x29366f : COLORS.ink, selected ? 0.95 : 0.82, selected ? COLORS.yellow : card.color, selected ? 2 : 1);
      // Faixa de cor do modo no alto do cartão.
      g.fillStyle(card.locked ? 0x566c86 : card.color, selected ? 0.4 : 0.22).fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 4);
      v.name.setColor(hex(card.locked ? COLORS.gray : selected ? COLORS.yellow : COLORS.white));
      this.tweens.add({ targets: v.c, scale: selected ? 1.04 : 1, duration: 120 });
    });
    const card = this.views[this.index]?.card;
    if (card) this.desc.setText(touch ? t('modes.touchHint') : t(`modes.${card.key}.desc`)).setColor(hex(COLORS.cyan));
  }

  update(): void {
    this.tick();
  }
}
