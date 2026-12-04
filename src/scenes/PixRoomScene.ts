import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { Cosmetics, createCosmeticTextures, equippedCosmetics } from '../gfx/cosmetics';
import { createDecorTextures } from '../gfx/decorArt';
import { DECOR_SLOTS, slotOptions } from '../logic/decor';
import { decorName } from '../i18n/data';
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
  private countText!: Phaser.GameObjects.Text;
  private lamp!: Phaser.GameObjects.Graphics;
  private pix!: Phaser.GameObjects.Sprite;
  private cosmetics: Cosmetics | null = null;
  private decorImages = new Map<string, Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite>();
  private decorMode = false;
  private slotIndex = 0;
  private optionIndex = 0;
  private markers: Phaser.GameObjects.Rectangle[] = [];
  private backBtn!: PixelButton;
  private actionBtn!: PixelButton;
  private prevBtn!: PixelButton;
  private nextBtn!: PixelButton;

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
    // Centro do sprite (os cosméticos se posicionam pelo centro): pés no piso (y 222).
    this.pix = this.add.sprite(CENTER_X + 96, 222 - 16, key, 0).setScale(2).play(`${key}-idle`).setDepth(4);
    this.cosmetics = new Cosmetics(this, equippedCosmetics(save), this.pix, 4, 2);

    // Enfeites do quarto
    createDecorTextures(this);
    this.decorImages = new Map();
    this.decorMode = false;
    this.slotIndex = 0;
    this.markers = [];
    this.renderDecor();
    // Pisca-pisca: alterna as lâmpadas.
    this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        const c = this.decorImages.get('ceiling');
        if (c instanceof Phaser.GameObjects.TileSprite && c.texture.key === 'decor-lights') c.setFrame(c.frame.name === '0' ? 1 : 0);
      },
    });

    // Textos
    this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.75).setOrigin(0).setDepth(10);
    pixelText(this, 8, 6, t('room.title'), { size: 8, color: COLORS.yellow }).setDepth(11);
    this.countText = pixelText(this, GAME_WIDTH - 8, 6, t('room.count', { n: this.earned.size, total: AVAILABLE_TROPHIES.length }), { size: 8, color: COLORS.cyan }).setOrigin(1, 0).setDepth(11);
    // Bestiário e Jukebox, no meio da barra de cima.
    new PixelButton(this, GAME_WIDTH / 2 - 3, 10, t('room.bestiary'), () => !this.decorMode && this.scene.start('Bestiary'), { anchor: [1, 0.5], padY: 1, padX: 6, variant: 'accent' }).setDepth(12);
    new PixelButton(this, GAME_WIDTH / 2 + 3, 10, t('room.jukebox'), () => !this.decorMode && this.scene.start('Jukebox'), { anchor: [0, 0.5], padY: 1, padX: 6, variant: 'accent' }).setDepth(12);
    this.add.rectangle(0, GAME_HEIGHT - 40, GAME_WIDTH, 40, COLORS.ink, 0.85).setOrigin(0).setDepth(10);
    this.infoName = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 33, '', { size: 8, color: COLORS.yellow }).setOrigin(0.5, 0).setDepth(11);
    this.info = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 20, '', { size: 8, color: COLORS.white, align: 'center', wrap: GAME_WIDTH - 140 }).setOrigin(0.5, 0).setDepth(11);
    this.backBtn = new PixelButton(this, 8, GAME_HEIGHT - 20, t('room.backButton'), () => (this.decorMode ? this.setDecorMode(false) : this.leave()), { anchor: [0, 0.5], padY: 3 }).setDepth(12);
    // "Decorar" (e, decorando, o botão de comprar/colocar/tirar), do outro lado.
    this.actionBtn = new PixelButton(this, GAME_WIDTH - 8, GAME_HEIGHT - 20, t('room.decorate'), () => (this.decorMode ? this.decorAction() : this.setDecorMode(true)), { anchor: [1, 0.5], padY: 3, variant: 'accent' }).setDepth(12);
    // Trocar o enfeite do lugar escolhido (só decorando).
    this.prevBtn = new PixelButton(this, GAME_WIDTH / 2 - 92, GAME_HEIGHT - 27, '<', () => this.cycleOption(-1), { size: 10, padX: 6, padY: 1 }).setDepth(12).setVisible(false);
    this.nextBtn = new PixelButton(this, GAME_WIDTH / 2 + 92, GAME_HEIGHT - 27, '>', () => this.cycleOption(1), { size: 10, padX: 6, padY: 1 }).setDepth(12).setVisible(false);
    // Acima da primeira prateleira (embaixo ficam os enfeites do chão).
    if (this.earned.size === 0) pixelText(this, SHELF_X + (SLOT_W * PER_SHELF) / 2, 26, t('room.empty'), { size: 8, color: COLORS.white, align: 'center', wrap: 260 }).setOrigin(0.5, 0).setDepth(6);

    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => (this.decorMode ? this.selectSlot(this.slotIndex - 1) : this.select(this.index - 1)));
    kb?.on('keydown-RIGHT', () => (this.decorMode ? this.selectSlot(this.slotIndex + 1) : this.select(this.index + 1)));
    kb?.on('keydown-UP', () => (this.decorMode ? this.cycleOption(-1) : this.select(this.index - PER_SHELF)));
    kb?.on('keydown-DOWN', () => (this.decorMode ? this.cycleOption(1) : this.select(this.index + PER_SHELF)));
    kb?.on('keydown-ESC', () => (this.decorMode ? this.setDecorMode(false) : this.leave()));
    kb?.on('keydown-ENTER', () => (this.decorMode ? this.decorAction() : this.leave()));
    kb?.on('keydown-D', () => !this.decorMode && this.setDecorMode(true));
    kb?.on('keydown-B', () => !this.decorMode && this.scene.start('Bestiary'));
    kb?.on('keydown-J', () => !this.decorMode && this.scene.start('Jukebox'));
    this.cameras.main.fadeIn(300, 26, 28, 44);
    this.refresh();
  }

  update(_t: number, delta: number): void {
    const p = this.pix;
    this.cosmetics?.update({ x: p.x, y: p.y, visible: true, onFloor: true, vx: 0, vy: 0, dashing: false }, delta);
  }

  // -------------------------------------------------------------------------
  // Decoração
  // -------------------------------------------------------------------------

  /** Onde fica cada lugar de enfeite (x do centro, y da base). */
  private decorPos(slot: string): { x: number; y: number } {
    const floor: Record<string, number> = { floor1: 152, floor2: 218, floor3: 284, floor4: 350 };
    if (slot in floor) return { x: CENTER_X + floor[slot], y: 217 };
    if (slot === 'bed') return { x: CENTER_X + 52, y: 174 };
    // À esquerda do abajur (o papel da mesa fica embaixo do enfeite).
    if (slot === 'desk') return { x: CENTER_X + 453, y: 181 };
    return { x: GAME_WIDTH / 2, y: 21 };
  }

  /** Desenha os enfeites colocados (e, decorando, a prévia do escolhido no lugar da vez). */
  private renderDecor(preview?: { slot: string; id: string | null; owned: boolean }): void {
    const placed = { ...saveManager.get().decor.placed };
    if (preview) {
      if (preview.id) placed[preview.slot] = preview.id;
      else delete placed[preview.slot];
    }
    for (const img of this.decorImages.values()) img.destroy();
    this.decorImages.clear();
    for (const slot of DECOR_SLOTS) {
      const id = placed[slot.id];
      if (!id) continue;
      const ghost = preview && preview.slot === slot.id && !preview.owned;
      let obj: Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite;
      if (slot.kind === 'ceiling') {
        // Mesma escala do Pix no quarto (2x).
        obj = this.add.tileSprite(0, 20, GAME_WIDTH, this.textures.getFrame(`decor-${id}`).height * 2, `decor-${id}`, 0).setOrigin(0).setTileScale(2).setDepth(9);
      } else {
        const { x, y } = this.decorPos(slot.id);
        obj = this.add.image(x, y, `decor-${id}`).setOrigin(0.5, 1).setScale(2).setDepth(slot.kind === 'floor' ? 3 : 2);
      }
      if (ghost) obj.setAlpha(0.55);
      this.decorImages.set(slot.id, obj);
    }
    this.lamp.setVisible(!placed.desk);
  }

  private setDecorMode(on: boolean): void {
    this.decorMode = on;
    sfx.play(on ? 'confirm' : 'select');
    this.cursor.setVisible(!on);
    this.markers.forEach((m) => m.destroy());
    this.markers = [];
    this.prevBtn.setVisible(on);
    this.nextBtn.setVisible(on);
    this.backBtn.setLabel(on ? t('room.done') : t('room.backButton'));
    this.info.setWordWrapWidth(on ? 150 : GAME_WIDTH - 140);
    if (on) {
      // Moldura tracejada em cada lugar (tocável).
      DECOR_SLOTS.forEach((slot, i) => {
        const { x, y } = this.decorPos(slot.id);
        const size = slot.kind === 'ceiling' ? { w: GAME_WIDTH - 24, h: 16 } : slot.kind === 'floor' ? { w: 40, h: 40 } : { w: 30, h: 26 };
        const cy = slot.kind === 'ceiling' ? y + 9 : y - size.h / 2;
        const m = this.add.rectangle(x, cy, size.w, size.h).setStrokeStyle(1, COLORS.white, 0.7).setDepth(8).setInteractive({ useHandCursor: true });
        m.on('pointerdown', () => this.selectSlot(i));
        this.markers.push(m);
      });
      this.selectSlot(this.slotIndex, true);
    } else {
      this.renderDecor();
      this.countText.setText(t('room.count', { n: this.earned.size, total: AVAILABLE_TROPHIES.length })).setColor('#73eff7');
      this.actionBtn.setLabel(t('room.decorate')).setVariant('accent').setEnabled(true);
      this.refresh();
    }
  }

  private selectSlot(i: number, force = false): void {
    const next = Phaser.Math.Wrap(i, 0, DECOR_SLOTS.length);
    if (next === this.slotIndex && !force) return;
    if (!force) sfx.play('select');
    this.slotIndex = next;
    const slot = DECOR_SLOTS[next];
    const placed = saveManager.get().decor.placed[slot.id] ?? null;
    this.optionIndex = Math.max(0, slotOptions(slot).findIndex((o) => (o?.id ?? null) === placed));
    this.refreshDecor();
  }

  private cycleOption(dir: number): void {
    if (!this.decorMode) return;
    const options = slotOptions(DECOR_SLOTS[this.slotIndex]);
    this.optionIndex = Phaser.Math.Wrap(this.optionIndex + dir, 0, options.length);
    sfx.play('select');
    this.refreshDecor();
  }

  private refreshDecor(): void {
    const save = saveManager.get();
    const slot = DECOR_SLOTS[this.slotIndex];
    const option = slotOptions(slot)[this.optionIndex];
    const owned = !option || save.decor.owned.includes(option.id);
    const placedHere = (save.decor.placed[slot.id] ?? null) === (option?.id ?? null);
    this.markers.forEach((m, i) => m.setStrokeStyle(i === this.slotIndex ? 2 : 1, i === this.slotIndex ? COLORS.yellow : COLORS.white, i === this.slotIndex ? 1 : 0.5));
    this.renderDecor({ slot: slot.id, id: option?.id ?? null, owned });
    this.countText.setText(`${t('room.wallet', { n: save.wallet })}`).setColor('#ffcd75');
    this.infoName.setText(`${t(`room.slot.${slot.kind}`)}: ${option ? decorName(option.id, option.name) : t('room.emptySlot')}`);
    let info = '';
    if (!option) info = placedHere ? '' : t('room.removeHint');
    else if (!owned) info = t('room.price', { n: option.price });
    else info = placedHere ? t('room.placed') : t('room.owned');
    this.info.setText(info);
    if (!option) this.actionBtn.setLabel(t('room.remove')).setVariant('secondary').setEnabled(!placedHere);
    else if (!owned) this.actionBtn.setLabel(t('room.buy', { n: option.price })).setVariant(save.wallet >= option.price ? 'accent' : 'danger').setEnabled(save.wallet >= option.price);
    else this.actionBtn.setLabel(placedHere ? t('room.placedBtn') : t('room.place')).setVariant(placedHere ? 'secondary' : 'primary').setEnabled(!placedHere);
  }

  /** Comprar (e já colocar), colocar ou tirar o enfeite escolhido. */
  private decorAction(): void {
    const slot = DECOR_SLOTS[this.slotIndex];
    const option = slotOptions(slot)[this.optionIndex];
    const save = saveManager.get();
    if (option && !save.decor.owned.includes(option.id)) {
      if (saveManager.buyDecor(option.id) !== 'ok') {
        sfx.play('hurt');
        this.cameras.main.shake(120, 0.004);
        return;
      }
      sfx.play('extraLife');
      this.cameras.main.flash(160, 255, 205, 117);
    } else sfx.play('confirm');
    saveManager.placeDecor(slot.id, option?.id ?? null);
    const { x, y } = this.decorPos(slot.id);
    if (option) this.add.particles(x, y - 12, 'px4', { speed: { min: 20, max: 60 }, lifespan: 500, quantity: 10, emitting: false, tint: [0xffcd75, 0xf4f4f4] }).setDepth(9).explode(10);
    this.refreshDecor();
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
    // Abajur: some quando há um enfeite na mesa (ele fica no mesmo canto, longe da prateleira).
    this.lamp = this.add.graphics();
    this.lamp.fillStyle(0x566c86).fillRect(dx + 54, 166, 3, 14);
    this.lamp.fillStyle(0xffcd75).fillTriangle(dx + 46, 168, dx + 64, 168, dx + 55, 158);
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
    case 'hard':
      return { ...GOLD, emblem: { texture: 'hat-crown' } };
    case 'stars':
      return { ...AQUA, emblem: { texture: 'star-big' } };
    case 'rush':
      return { ...SILVER, emblem: { texture: 'boss-icon-eclipse' } };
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
