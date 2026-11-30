import Phaser from 'phaser';
import { t, tOr } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, createBackgroundTextures } from '../gfx/textures';
import { LEVELS, WORLDS } from '../levels';
import { ensurePixSkin } from '../gfx/skins';
import { findSkin } from '../logic/shop';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';

/** Uma linha dos créditos. */
type Line =
  | { kind: 'title' }
  | { kind: 'header'; key: string }
  | { kind: 'text'; text: string; color?: number }
  | { kind: 'icons'; textures: string[] }
  | { kind: 'gap'; h: number };

const header = (key: string): Line => ({ kind: 'header', key });
const text = (s: string, color?: number): Line => ({ kind: 'text', text: s, color });
const gap = (h = 18): Line => ({ kind: 'gap', h });

const BOSSES: [string, string][] = [
  ['core', 'NÚCLEO ANCESTRAL'],
  ['storm', 'TEMPESTADE RUBRA'],
  ['eclipse', 'O ECLIPSE'],
  ['colossus', 'COLOSSO DE CRISTAL'],
  ['tree', 'ÁRVORE ANCIÃ'],
  ['titan', 'TITÃ DE AÇO'],
  ['scarab', 'ESCARAVELHO DOURADO'],
  ['baron', 'BARÃO ESPECTRAL'],
  ['pudding', 'REI PUDIM'],
];

function creditLines(): Line[] {
  const worlds = WORLDS.length;
  return [
    { kind: 'title' },
    text(t('credits.subtitle'), COLORS.gray),
    gap(40),
    header('credits.creation'),
    text('Arthur Souza Soares'),
    gap(),
    header('credits.cast'),
    text(`Pix · ${t('npc.elder')} · ${t('npc.lumi')}`),
    text(`${t('npc.captain')} · ${t('npc.astro')}`),
    text(t('npc.vulto'), COLORS.red),
    gap(),
    header('credits.bosses'),
    { kind: 'icons', textures: BOSSES.map(([id]) => `boss-icon-${id}`) },
    ...BOSSES.map(([id, name]) => text(id === 'eclipse' ? t('boss.eclipse') : tOr(`boss.${id}`, name), COLORS.white)),
    text(`${tOr('boss.orelha', 'ORELHA, O GUARDIÃO')} · ${tOr('boss.vulto', 'CAPITÃO VULTO')}`, COLORS.yellow),
    gap(),
    header('credits.worlds'),
    ...WORLDS.map((w, i) => text(`${i + 1}. ${tOr(`world.${w.id}`, w.name)}`, i % 2 ? COLORS.white : COLORS.lightGreen)),
    gap(),
    header('credits.levels'),
    text(t('credits.levelsText', { levels: LEVELS.length, worlds })),
    text(t('credits.modesText')),
    gap(),
    header('credits.art'),
    text(t('credits.artText')),
    gap(),
    header('credits.music'),
    text(t('credits.musicText')),
    gap(),
    header('credits.tech'),
    text('Phaser 3 · TypeScript · Vite · Vitest'),
    gap(),
    header('credits.font'),
    text('Press Start 2P (SIL Open Font License)'),
    gap(50),
    text(t('credits.thanks'), COLORS.yellow),
    gap(30),
  ];
}

/** Altura (px) que cada tipo de linha ocupa. */
function lineHeight(l: Line): number {
  switch (l.kind) {
    case 'title':
      return 40;
    case 'header':
      return 16;
    case 'text':
      return 13;
    case 'icons':
      return 30;
    case 'gap':
      return l.h;
  }
}

/** Faixas de cinema (em cima e embaixo). */
const BAR = 24;
/** Velocidade da rolagem (px por segundo). */
const SPEED = 22;
/** Tempo de cada cenário de fundo antes do próximo (ms). */
const BACKDROP_MS = 5200;

/**
 * Créditos como fim de filme: faixas pretas de cinema, o fundo passando pelos cenários dos
 * mundos, os textos surgindo e sumindo perto das faixas e, no fim, o Pix com os amigos.
 * Qualquer tecla ou toque volta ao menu.
 */
export class CreditsScene extends Phaser.Scene {
  private roll!: Phaser.GameObjects.Container;
  private rollHeight = 0;
  private layers: { far: Phaser.GameObjects.TileSprite; near: Phaser.GameObjects.TileSprite; sky: Phaser.GameObjects.Image }[] = [];
  private backdropIndex = 0;
  private backdropTimer = 0;
  private scroll = 0;
  private finale = false;

  constructor() {
    super('Credits');
  }

  create(): void {
    this.layers = [];
    this.backdropIndex = 0;
    this.backdropTimer = 0;
    // O título já começa entrando (não espera a tela vazia rolar).
    this.scroll = 70;
    this.finale = false;
    sfx.playMusic('credits');
    this.cameras.main.setBackgroundColor(0x1a1c2c);
    this.showBackdrop(0, true);
    // Vinheta escura nas bordas para o texto se destacar.
    const shade = this.add.graphics().setDepth(5);
    shade.fillStyle(0x1a1c2c, 0.4).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    // Faixa central mais escura em degradê (sem bordas duras).
    for (let i = 0; i < 8; i++) {
      const w = 320 - i * 28;
      shade.fillStyle(0x1a1c2c, 0.06).fillRect(GAME_WIDTH / 2 - w / 2, 0, w, GAME_HEIGHT);
    }

    // Rolo dos créditos
    this.roll = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT).setDepth(10);
    let y = 0;
    for (const line of creditLines()) {
      if (line.kind === 'title') {
        const title = pixelText(this, 0, y, 'PIXEL RUNNER', { size: 24, color: COLORS.yellow, strokeThickness: 5 }).setOrigin(0.5, 0);
        title.setShadow(2, 2, '#5d275d', 0, true, true);
        this.roll.add(title);
      } else if (line.kind === 'header') {
        this.roll.add(pixelText(this, 0, y, t(line.key), { size: 8, color: COLORS.cyan }).setOrigin(0.5, 0));
        // Fio decorativo abaixo do título da seção.
        this.roll.add(this.add.rectangle(0, y + 12, 60, 1, COLORS.cyan, 0.5));
      } else if (line.kind === 'text') {
        this.roll.add(pixelText(this, 0, y, line.text, { size: 8, color: line.color ?? COLORS.white, align: 'center' }).setOrigin(0.5, 0));
      } else if (line.kind === 'icons') {
        const n = line.textures.length;
        line.textures.forEach((tex, i) => this.roll.add(this.add.image((i - (n - 1) / 2) * 26, y + 12, tex).setScale(1.5)));
      }
      y += lineHeight(line);
    }
    this.rollHeight = y;

    // Faixas de cinema entrando
    const top = this.add.rectangle(0, 0, GAME_WIDTH, BAR, 0x000000).setOrigin(0).setDepth(20).setScale(1, 0);
    const bottom = this.add.rectangle(0, GAME_HEIGHT, GAME_WIDTH, BAR, 0x000000).setOrigin(0, 1).setDepth(20).setScale(1, 0);
    this.tweens.add({ targets: [top, bottom], scaleY: 1, duration: 900, ease: 'Quad.easeOut' });
    const hint = pixelText(this, GAME_WIDTH - 8, GAME_HEIGHT - BAR / 2, t('credits.skip'), { size: 8, color: COLORS.gray }).setOrigin(1, 0.5).setDepth(21).setAlpha(0);
    this.tweens.add({ targets: hint, alpha: 0.8, delay: 1500, duration: 600 });
    this.cameras.main.fadeIn(800, 0, 0, 0);

    const back = (): void => {
      sfx.stopMusic();
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Menu'));
    };
    this.time.delayedCall(500, () => {
      this.input.keyboard?.once('keydown', back);
      this.input.once('pointerdown', back);
    });
  }

  /** Cenário de um mundo (céu + duas camadas de morros) entrando por cima do anterior. */
  private showBackdrop(index: number, instant = false): void {
    const world = WORLDS[index % WORLDS.length];
    const theme = LEVELS[world.firstLevel].theme;
    const keys = createBackgroundTextures(this, theme);
    const sky = this.add.image(0, 0, keys.sky).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(-3);
    const far = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.far).setOrigin(0).setDepth(-2);
    const near = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.near).setOrigin(0).setDepth(-1);
    const set = { sky, far, near };
    const old = this.layers.slice();
    this.layers.push(set);
    if (instant) return;
    for (const o of [sky, far, near]) o.setAlpha(0);
    this.tweens.add({ targets: [sky, far, near], alpha: 1, duration: 1400, ease: 'Sine.easeInOut' });
    // As camadas novas ficam por cima: o cenário antigo some depois do cruzamento.
    for (const o of [sky, far, near]) o.setDepth(o.depth + 0.5);
    this.time.delayedCall(1500, () => {
      for (const s of old) {
        s.sky.destroy();
        s.far.destroy();
        s.near.destroy();
        this.layers.splice(this.layers.indexOf(s), 1);
      }
      for (const o of [sky, far, near]) o.setDepth(o.depth - 0.5);
    });
  }

  /** Final: Pix e os amigos atravessam a tela, e o "obrigado" fica no centro. */
  private startFinale(): void {
    this.finale = true;
    const skin = findSkin(saveManager.get().equippedSkin);
    const pixKey = ensurePixSkin(this, skin.id, skin.colors);
    const groundY = GAME_HEIGHT - BAR - 2;
    const cast: [string, string | null][] = [
      [pixKey, `${pixKey}-run`],
      ['npc-lumi', 'npc-lumi-idle'],
      ['npc-captain', 'npc-captain-idle'],
      ['npc-astro', 'npc-astro-idle'],
      ['npc-elder', 'npc-elder-idle'],
    ];
    cast.forEach(([tex, anim], i) => {
      const s = this.add.sprite(-30 - i * 34, groundY, tex, 0).setOrigin(0.5, 1).setScale(2).setDepth(15);
      if (anim && this.anims.exists(anim)) s.play(anim);
      if (tex !== pixKey) s.setFlipX(true);
      this.tweens.add({ targets: s, x: GAME_WIDTH / 2 + 70 - i * 34, duration: 3200, ease: 'Sine.easeOut' });
      // Pulinhos de comemoração depois de chegar.
      this.tweens.add({ targets: s, y: groundY - 8, duration: 220, yoyo: true, repeat: -1, repeatDelay: 600 + i * 90, delay: 3300 + i * 120, ease: 'Quad.easeOut' });
    });
  }

  update(_time: number, delta: number): void {
    // Morros andando devagar, como numa câmera passando.
    for (const l of this.layers) {
      l.far.tilePositionX += delta * 0.006;
      l.near.tilePositionX += delta * 0.016;
    }
    this.backdropTimer += delta;
    if (this.backdropTimer >= BACKDROP_MS) {
      this.backdropTimer = 0;
      this.backdropIndex++;
      this.showBackdrop(this.backdropIndex);
    }

    // Rolagem até o "obrigado" chegar ao centro da tela.
    const stop = GAME_HEIGHT / 2 - this.rollHeight + 30;
    const target = GAME_HEIGHT - this.scroll;
    if (target > stop) this.scroll += (delta / 1000) * SPEED;
    else if (!this.finale) this.startFinale();
    this.roll.y = Math.max(stop, GAME_HEIGHT - this.scroll);

    // Cada linha surge ao sair da faixa de baixo e some ao chegar na de cima.
    for (const obj of this.roll.list as unknown as (Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.Components.Transform)[]) {
      const sy = this.roll.y + obj.y;
      const fadeIn = Phaser.Math.Clamp((GAME_HEIGHT - BAR - sy) / 24, 0, 1);
      const fadeOut = Phaser.Math.Clamp((sy - BAR) / 24, 0, 1);
      obj.setAlpha(Math.min(fadeIn, fadeOut));
    }
  }
}
