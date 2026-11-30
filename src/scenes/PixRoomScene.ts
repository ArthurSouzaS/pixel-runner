import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { createCosmeticTextures } from '../gfx/cosmetics';
import { CENTER_X, GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { findSkin } from '../logic/shop';
import { AVAILABLE_TROPHIES, TROPHIES, type Trophy, earnedTrophies } from '../logic/trophies';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { PixelButton } from '../ui/Button';

const SLOT_W = 30;
const SHELF_X = CENTER_X + 132;
const SHELF_Y = [64, 106, 148];
const PER_SHELF = 10;

/**
 * Quarto do Pix (na casa dele, na vila): cama, escrivaninha, janela e uma prateleira de
 * troféus com os feitos do save. Num jogo novo ela está vazia e vai enchendo com o tempo.
 */
export class PixRoomScene extends Phaser.Scene {
  private index = 0;
  private earned = new Set<string>();
  private cursor!: Phaser.GameObjects.Rectangle;
  private info!: Phaser.GameObjects.Text;
  private infoName!: Phaser.GameObjects.Text;

  constructor() {
    super('PixRoom');
  }

  create(): void {
    this.index = 0;
    const save = saveManager.get();
    this.earned = new Set(earnedTrophies({ stats: save.stats, unlockedLevels: save.unlockedLevels, abilities: save.abilities, storySeen: save.storySeen, achievements: save.achievements }));
    createCosmeticTextures(this);
    this.drawRoom();

    // Prateleiras e troféus
    TROPHIES.forEach((trophy, i) => this.drawTrophy(trophy, i));
    this.cursor = this.add.rectangle(0, 0, SLOT_W - 2, 38).setStrokeStyle(2, COLORS.yellow).setDepth(5);
    this.tweens.add({ targets: this.cursor, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });

    // Pix no quarto
    const skin = findSkin(save.equippedSkin);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    this.add.sprite(CENTER_X + 96, 222, key, 0).setScale(2).setOrigin(0.5, 1).play(`${key}-idle`).setDepth(4);

    // Textos
    this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.75).setOrigin(0).setDepth(10);
    pixelText(this, 8, 6, t('room.title'), { size: 8, color: COLORS.yellow }).setDepth(11);
    pixelText(this, GAME_WIDTH - 8, 6, t('room.count', { n: this.earned.size, total: AVAILABLE_TROPHIES.length }), { size: 8, color: COLORS.cyan }).setOrigin(1, 0).setDepth(11);
    this.add.rectangle(0, GAME_HEIGHT - 40, GAME_WIDTH, 40, COLORS.ink, 0.85).setOrigin(0).setDepth(10);
    this.infoName = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 33, '', { size: 8, color: COLORS.yellow }).setOrigin(0.5, 0).setDepth(11);
    this.info = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 20, '', { size: 8, color: COLORS.white, align: 'center', wrap: GAME_WIDTH - 140 }).setOrigin(0.5, 0).setDepth(11);
    new PixelButton(this, 8, GAME_HEIGHT - 20, t('room.backButton'), () => this.leave(), { anchor: [0, 0.5], padY: 3 }).setDepth(12);
    if (this.earned.size === 0) pixelText(this, SHELF_X + (SLOT_W * PER_SHELF) / 2, 184, t('room.empty'), { size: 8, color: COLORS.white, align: 'center', wrap: 200 }).setOrigin(0.5, 0).setDepth(6);

    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => this.select(this.index - 1));
    kb?.on('keydown-RIGHT', () => this.select(this.index + 1));
    kb?.on('keydown-UP', () => this.select(this.index - PER_SHELF));
    kb?.on('keydown-DOWN', () => this.select(this.index + PER_SHELF));
    kb?.on('keydown-ESC', () => this.leave());
    kb?.on('keydown-ENTER', () => this.leave());
    this.cameras.main.fadeIn(300, 26, 28, 44);
    this.refresh();
  }

  private slotPos(i: number): { x: number; y: number } {
    return { x: SHELF_X + (i % PER_SHELF) * SLOT_W + SLOT_W / 2, y: SHELF_Y[Math.floor(i / PER_SHELF)] };
  }

  private drawRoom(): void {
    const g = this.add.graphics();
    const W = GAME_WIDTH;
    // Parede com papel listrado e rodapé
    g.fillStyle(0xe8b07a).fillRect(0, 20, W, 196);
    g.fillStyle(0xd99a63);
    for (let x = 0; x < W; x += 16) g.fillRect(x, 20, 6, 196);
    g.fillStyle(0x8b5a3c).fillRect(0, 206, W, 10);
    // Piso de madeira
    g.fillStyle(0x8b5a3c).fillRect(0, 216, W, GAME_HEIGHT - 216);
    g.fillStyle(0x5e3a28);
    for (let y = 222; y < GAME_HEIGHT; y += 8) g.fillRect(0, y, W, 1);
    for (let x = 0; x < W; x += 40) g.fillRect(x + ((x / 40) % 2) * 20, 216, 1, GAME_HEIGHT - 216);
    // Tapete
    g.fillStyle(0x3b5dc9).fillEllipse(CENTER_X + 150, 226, 140, 18);
    g.fillStyle(0x41a6f6).fillEllipse(CENTER_X + 150, 226, 112, 11);
    // Janela com céu estrelado
    const wx = CENTER_X + 22;
    g.fillStyle(0x5e3a28).fillRect(wx - 4, 40, 92, 72);
    g.fillStyle(0x29366f).fillRect(wx, 44, 84, 64);
    g.fillStyle(0xf4f4f4);
    for (const [sx, sy] of [[10, 10], [30, 22], [60, 12], [74, 40], [20, 46], [48, 34]]) g.fillRect(wx + sx, 44 + sy, 1, 1);
    g.fillStyle(0xffcd75).fillCircle(wx + 66, 60, 7);
    g.fillStyle(0x29366f).fillCircle(wx + 69, 58, 6);
    g.fillStyle(0x5e3a28).fillRect(wx + 40, 44, 4, 64).fillRect(wx, 74, 84, 4);
    // Cama
    const bx = CENTER_X + 14;
    g.fillStyle(0x5e3a28).fillRect(bx, 172, 104, 40).fillRect(bx - 4, 150, 8, 66);
    g.fillStyle(0xf4f4f4).fillRect(bx + 4, 168, 26, 12);
    g.fillStyle(0x38b764).fillRect(bx + 26, 172, 78, 26);
    g.fillStyle(0xa7f070).fillRect(bx + 26, 172, 78, 4);
    g.fillStyle(0xef7d57).fillRect(bx + 26, 186, 78, 3);
    // Pôster do jogo (menor, no canto, para caber a prateleira de 10)
    g.fillStyle(0x1a1c2c).fillRect(CENTER_X + 444, 112, 30, 26);
    g.fillStyle(0x41a6f6).fillRect(CENTER_X + 445, 113, 28, 24);
    g.fillStyle(0x38b764).fillRect(CENTER_X + 454, 120, 10, 10);
    g.fillStyle(0x73eff7).fillRect(CENTER_X + 456, 123, 6, 2);
    g.fillStyle(0xef7d57).fillRect(CENTER_X + 451, 132, 16, 2);
    // Escrivaninha com abajur
    const dx = CENTER_X + 392;
    g.fillStyle(0x5e3a28).fillRect(dx, 180, 76, 6).fillRect(dx + 4, 186, 6, 30).fillRect(dx + 66, 186, 6, 30);
    g.fillStyle(0x566c86).fillRect(dx + 54, 166, 3, 14);
    g.fillStyle(0xffcd75).fillTriangle(dx + 46, 168, dx + 64, 168, dx + 55, 158);
    g.fillStyle(0xf4f4f4).fillRect(dx + 12, 174, 22, 6);
    // Prateleiras
    const sw = SLOT_W * PER_SHELF + 12;
    for (const y of SHELF_Y) {
      // Sombra na parede, tábua com veios e mãos-francesas
      g.fillStyle(0x000000, 0.12).fillRect(SHELF_X - 6, y + 21, sw, 4);
      g.fillStyle(0x1a1c2c).fillRect(SHELF_X - 7, y + 14, sw + 2, 8);
      g.fillStyle(0x8b5a3c).fillRect(SHELF_X - 6, y + 15, sw, 6);
      g.fillStyle(0xa8714a).fillRect(SHELF_X - 6, y + 15, sw, 1);
      g.fillStyle(0x5e3a28);
      for (let x = SHELF_X; x < SHELF_X + sw - 12; x += 23) g.fillRect(x, y + 18, 9, 1);
      for (const bx of [SHELF_X + 4, SHELF_X + sw - 20]) {
        g.fillStyle(0x1a1c2c).fillTriangle(bx - 1, y + 21, bx + 9, y + 21, bx - 1, y + 31);
        g.fillStyle(0x5e3a28).fillTriangle(bx, y + 21, bx + 7, y + 21, bx, y + 28);
      }
    }
  }

  private drawTrophy(trophy: Trophy, i: number): void {
    const { x, y } = this.slotPos(i);
    const base = y + 15;
    const has = this.earned.has(trophy.id);
    const hit = this.add.zone(x, y, SLOT_W, 40).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.select(i));
    const g = this.add.graphics().setDepth(3);
    const style = trophyStyle(trophy.id);
    if (trophy.soon) {
      // Reservado para uma próxima atualização: placa "EM BREVE" no lugar da taça.
      drawCup(g, x, base, { light: 0x333c57, mid: 0x29366f, dark: 0x1a1c2c }, 0.18);
      pixelText(this, x, base - 16, '...', { size: 8, color: COLORS.gray, strokeThickness: 0 }).setOrigin(0.5).setAlpha(0.5).setDepth(4);
      return;
    }
    if (!has) {
      // Lugar vazio: a sombra da taça e um "?".
      drawCup(g, x, base, { light: 0x333c57, mid: 0x29366f, dark: 0x1a1c2c }, 0.35);
      pixelText(this, x, base - 18, '?', { size: 8, color: COLORS.gray, strokeThickness: 0 }).setOrigin(0.5).setAlpha(0.6).setDepth(4);
      return;
    }
    // Brilho suave atrás da taça
    const glow = this.add.circle(x, base - 16, 15, style.mid, 0.18).setDepth(2);
    this.tweens.add({ targets: glow, alpha: 0.05, scale: 1.15, duration: 1400 + i * 60, yoyo: true, repeat: -1 });
    drawCup(g, x, base, style, 1);
    // Emblema na frente da taça
    const ey = base - 18;
    if ('number' in style.emblem) {
      g.fillStyle(0x1a1c2c).fillCircle(x, ey, 7);
      g.fillStyle(style.emblem.color).fillCircle(x, ey, 6);
      g.fillStyle(0xffffff, 0.5).fillRect(x - 4, ey - 4, 2, 2);
      pixelText(this, x, ey + 1, String(style.emblem.number), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5).setDepth(4);
    } else {
      this.add.image(x, ey, style.emblem.texture).setScale(style.emblem.scale ?? 1).setDepth(4);
    }
    // Faísca passando de vez em quando
    const shine = this.add.star(x - 5, base - 25, 4, 1, 3, 0xffffff).setAlpha(0).setDepth(5);
    this.tweens.add({ targets: shine, alpha: 1, scale: { from: 0.4, to: 1.2 }, duration: 260, yoyo: true, repeat: -1, repeatDelay: 2000 + i * 170 });
  }

  private select(i: number): void {
    const next = Phaser.Math.Clamp(i, 0, TROPHIES.length - 1);
    if (next === this.index) return;
    this.index = next;
    sfx.play('select');
    this.refresh();
  }

  private refresh(): void {
    const trophy = TROPHIES[this.index];
    const { x, y } = this.slotPos(this.index);
    this.cursor.setPosition(x, y - 2);
    const has = this.earned.has(trophy.id);
    if (trophy.soon) {
      this.infoName.setText(t('room.soon'));
      this.info.setText(t('room.soonDesc'));
      return;
    }
    this.infoName.setText(has ? t(`trophy.${trophy.id}.name`) : t('room.locked'));
    this.info.setText(t(`trophy.${trophy.id}.desc`));
  }

  private leave(): void {
    this.cameras.main.fadeOut(250, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Hub'));
  }
}

interface CupColors {
  light: number;
  mid: number;
  dark: number;
}

type Emblem = { number: number; color: number } | { texture: string; scale?: number };

const GOLD: CupColors = { light: 0xfff3c4, mid: 0xffcd75, dark: 0xef7d57 };
const SILVER: CupColors = { light: 0xffffff, mid: 0xc4cfdb, dark: 0x566c86 };
const CRYSTAL: CupColors = { light: 0xf4f4f4, mid: 0xd9a0ff, dark: 0x5d275d };
const AQUA: CupColors = { light: 0xf4f4f4, mid: 0x73eff7, dark: 0x3b5dc9 };

/** Material e emblema de cada troféu: ouro para mundos, prata para chefes, cristal para os secretos. */
function trophyStyle(id: string): CupColors & { emblem: Emblem } {
  const world = /^world(\d+)$/.exec(id);
  if (world) {
    const colors = [0x38b764, 0x73eff7, 0xd9a0ff, 0xef7d57, 0xc4cfdb, 0xa7f070, 0x94b0c2, 0xef7d57, 0x9aa7ff, 0xff9ecb];
    return { ...GOLD, emblem: { number: Number(world[1]), color: colors[Number(world[1]) - 1] ?? 0xf4f4f4 } };
  }
  switch (id) {
    case 'core':
    case 'storm':
    case 'eclipse':
    case 'colossus':
    case 'tree':
    case 'titan':
    case 'scarab':
    case 'baron':
    case 'pudding':
      return { ...SILVER, emblem: { texture: `boss-icon-${id}` } };
    case 'orelha':
      return { ...CRYSTAL, emblem: { texture: 'bone' } };
    case 'vulto':
      return { ...CRYSTAL, emblem: { texture: 'knife' } };
    case 'abilities':
      return { ...AQUA, emblem: { texture: 'orb' } };
    default:
      return { ...GOLD, emblem: { texture: 'star', scale: 2 } };
  }
}

/**
 * Taça em pixel art com contorno, brilho à esquerda, sombra à direita, alças e uma base
 * de madeira com plaquinha dourada. `base` é a linha de baixo (em cima da prateleira).
 */
function drawCup(g: Phaser.GameObjects.Graphics, x: number, base: number, c: CupColors, alpha: number): void {
  const k = 0x1a1c2c;
  // Base de madeira com plaquinha
  g.fillStyle(k, alpha).fillRect(x - 9, base - 6, 18, 6);
  g.fillStyle(0x5e3a28, alpha).fillRect(x - 8, base - 5, 16, 5);
  g.fillStyle(0xffcd75, alpha).fillRect(x - 4, base - 4, 8, 2);
  // Haste e pezinho
  g.fillStyle(k, alpha).fillRect(x - 5, base - 9, 10, 3).fillRect(x - 2, base - 13, 4, 5);
  g.fillStyle(c.dark, alpha).fillRect(x - 4, base - 8, 8, 1);
  g.fillStyle(c.mid, alpha).fillRect(x - 1, base - 12, 2, 4);
  // Alças
  g.fillStyle(k, alpha).fillRect(x - 12, base - 26, 4, 9).fillRect(x + 8, base - 26, 4, 9);
  g.fillStyle(c.mid, alpha).fillRect(x - 11, base - 25, 2, 7).fillRect(x + 9, base - 25, 2, 7);
  // Bojo da taça (mais largo em cima)
  const rows: [number, number][] = [[-27, 9], [-26, 9], [-25, 9], [-24, 9], [-23, 8], [-22, 8], [-21, 8], [-20, 7], [-19, 7], [-18, 6], [-17, 6], [-16, 5], [-15, 4], [-14, 3]];
  for (const [dy, half] of rows) {
    g.fillStyle(k, alpha).fillRect(x - half - 1, base + dy, half * 2 + 2, 1);
    g.fillStyle(c.mid, alpha).fillRect(x - half, base + dy, half * 2, 1);
    g.fillStyle(c.dark, alpha).fillRect(x + half - 2, base + dy, 2, 1);
    g.fillStyle(c.light, alpha).fillRect(x - half + 1, base + dy, 2, 1);
  }
  // Borda de cima
  g.fillStyle(k, alpha).fillRect(x - 11, base - 29, 22, 3);
  g.fillStyle(c.light, alpha).fillRect(x - 10, base - 28, 20, 1);
}
