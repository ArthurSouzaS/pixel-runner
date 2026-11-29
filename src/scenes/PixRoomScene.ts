import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { CENTER_X, GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t, tk } from '../i18n';
import { findSkin } from '../logic/shop';
import { TROPHIES, type Trophy, earnedTrophies } from '../logic/trophies';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';

const SLOT_W = 34;
const SHELF_X = CENTER_X + 138;
const SHELF_Y = [86, 136];
const PER_SHELF = 6;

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
    this.drawRoom();

    // Prateleiras e troféus
    TROPHIES.forEach((trophy, i) => this.drawTrophy(trophy, i));
    this.cursor = this.add.rectangle(0, 0, SLOT_W - 4, 30).setStrokeStyle(2, COLORS.yellow).setDepth(5);
    this.tweens.add({ targets: this.cursor, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });

    // Pix no quarto
    const skin = findSkin(save.equippedSkin);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    this.add.sprite(CENTER_X + 96, 222, key, 0).setScale(2).setOrigin(0.5, 1).play(`${key}-idle`).setDepth(4);

    // Textos
    this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.75).setOrigin(0).setDepth(10);
    pixelText(this, 8, 6, t('room.title'), { size: 8, color: COLORS.yellow }).setDepth(11);
    pixelText(this, GAME_WIDTH - 8, 6, t('room.count', { n: this.earned.size, total: TROPHIES.length }), { size: 8, color: COLORS.cyan }).setOrigin(1, 0).setDepth(11);
    this.add.rectangle(0, GAME_HEIGHT - 40, GAME_WIDTH, 40, COLORS.ink, 0.85).setOrigin(0).setDepth(10);
    this.infoName = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 33, '', { size: 8, color: COLORS.yellow }).setOrigin(0.5, 0).setDepth(11);
    this.info = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 20, '', { size: 8, color: COLORS.white, align: 'center', wrap: GAME_WIDTH - 140 }).setOrigin(0.5, 0).setDepth(11);
    const back = pixelText(this, 8, GAME_HEIGHT - 26, tk('room.back'), { size: 8, color: COLORS.gray }).setDepth(11).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => this.leave());
    if (this.earned.size === 0) pixelText(this, SHELF_X + (SLOT_W * PER_SHELF) / 2, 160, t('room.empty'), { size: 8, color: COLORS.white, align: 'center', wrap: 200 }).setOrigin(0.5, 0).setDepth(6);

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
    // Pôster do jogo
    g.fillStyle(0x1a1c2c).fillRect(CENTER_X + 418, 34, 50, 40);
    g.fillStyle(0x41a6f6).fillRect(CENTER_X + 420, 36, 46, 36);
    g.fillStyle(0x38b764).fillRect(CENTER_X + 436, 48, 14, 14);
    g.fillStyle(0x73eff7).fillRect(CENTER_X + 438, 52, 10, 3);
    g.fillStyle(0xef7d57).fillRect(CENTER_X + 432, 58, 22, 2);
    // Escrivaninha com abajur
    const dx = CENTER_X + 392;
    g.fillStyle(0x5e3a28).fillRect(dx, 180, 76, 6).fillRect(dx + 4, 186, 6, 30).fillRect(dx + 66, 186, 6, 30);
    g.fillStyle(0x566c86).fillRect(dx + 54, 166, 3, 14);
    g.fillStyle(0xffcd75).fillTriangle(dx + 46, 168, dx + 64, 168, dx + 55, 158);
    g.fillStyle(0xf4f4f4).fillRect(dx + 12, 174, 22, 6);
    // Prateleiras
    for (const y of SHELF_Y) {
      g.fillStyle(0x5e3a28).fillRect(SHELF_X - 6, y + 15, SLOT_W * PER_SHELF + 12, 5);
      g.fillStyle(0x3d2418).fillRect(SHELF_X - 2, y + 20, 4, 6).fillRect(SHELF_X + SLOT_W * PER_SHELF - 2, y + 20, 4, 6);
    }
  }

  private drawTrophy(trophy: Trophy, i: number): void {
    const { x, y } = this.slotPos(i);
    const has = this.earned.has(trophy.id);
    const hit = this.add.zone(x, y, SLOT_W, 34).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.select(i));
    if (!has) {
      // Lugar vazio: só a sombra do troféu.
      const g = this.add.graphics().setAlpha(0.25);
      g.fillStyle(0x1a1c2c).fillRect(x - 7, y - 10, 14, 10).fillRect(x - 2, y, 4, 6).fillRect(x - 6, y + 6, 12, 4);
      return;
    }
    // Pedestal
    const g = this.add.graphics();
    g.fillStyle(0x1a1c2c).fillRect(x - 8, y + 8, 16, 7);
    g.fillStyle(0x566c86).fillRect(x - 7, y + 9, 14, 5);
    if ('cup' in trophy.icon) {
      const c = trophy.icon.cup;
      g.fillStyle(0x1a1c2c).fillRect(x - 8, y - 12, 16, 12).fillRect(x - 3, y - 1, 6, 6).fillRect(x - 6, y + 4, 12, 5);
      g.fillStyle(c).fillRect(x - 7, y - 11, 14, 10).fillRect(x - 2, y - 1, 4, 6).fillRect(x - 5, y + 5, 10, 3);
      g.fillStyle(0xf4f4f4, 0.7).fillRect(x - 5, y - 10, 2, 7);
      g.fillStyle(c).fillRect(x - 11, y - 9, 3, 2).fillRect(x - 11, y - 9, 2, 6).fillRect(x + 8, y - 9, 3, 2).fillRect(x + 9, y - 9, 2, 6);
    } else {
      this.add.image(x, y - 2, trophy.icon.texture, trophy.icon.frame ?? 0).setScale(trophy.icon.scale ?? 1);
    }
    // Brilho de vez em quando
    const shine = this.add.rectangle(x + 4, y - 8, 2, 2, 0xffffff).setAlpha(0);
    this.tweens.add({ targets: shine, alpha: 1, duration: 200, yoyo: true, repeat: -1, repeatDelay: 1800 + i * 150 });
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
    this.cursor.setPosition(x, y);
    const has = this.earned.has(trophy.id);
    this.infoName.setText(has ? t(`trophy.${trophy.id}.name`) : t('room.locked'));
    this.info.setText(t(`trophy.${trophy.id}.desc`));
  }

  private leave(): void {
    this.cameras.main.fadeOut(250, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Hub'));
  }
}
