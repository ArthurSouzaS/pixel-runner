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
import { onTap } from '../ui/tap';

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
    this.drawBookcase();
    this.drawJukebox();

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
    // Entre a jukebox (à esquerda) e a escrivaninha.
    const floor: Record<string, number> = { floor1: 192, floor2: 246, floor3: 300, floor4: 354 };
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
    (this.lamp.getData('glow') as Phaser.GameObjects.Ellipse | undefined)?.setVisible(!placed.desk);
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
    this.info.setWordWrapWidth(on ? 150 : GAME_WIDTH - 140, this.info.style.wordWrapUseAdvanced);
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
    const cx = CENTER_X;
    // Parede: papel listrado com faixa de flores pequenas no alto e lambri de madeira embaixo.
    g.fillStyle(0xe8b07a).fillRect(0, 20, W, 196);
    g.fillStyle(0xdda06a);
    for (let x = 0; x < W; x += 16) g.fillRect(x, 20, 6, 152);
    g.fillStyle(0xc98a55).fillRect(0, 20, W, 3);
    g.fillStyle(0xf4d3a0, 0.5);
    for (let x = 4; x < W; x += 16) g.fillRect(x, 27, 2, 2);
    // Lambri (painéis com moldura) e rodapé
    g.fillStyle(0xa8714a).fillRect(0, 172, W, 34);
    g.fillStyle(0x5e3a28).fillRect(0, 172, W, 2);
    g.fillStyle(0xc4895a).fillRect(0, 174, W, 1);
    for (let x = 4; x < W; x += 32) {
      g.fillStyle(0x8b5a3c).fillRect(x, 179, 26, 23);
      g.fillStyle(0x9c6a45).fillRect(x + 2, 181, 22, 19);
      g.fillStyle(0xb98256).fillRect(x + 2, 181, 22, 1);
    }
    g.fillStyle(0x5e3a28).fillRect(0, 204, W, 12);
    g.fillStyle(0x8b5a3c).fillRect(0, 205, W, 2);
    // Piso de tábuas com veios e brilho
    g.fillStyle(0x8b5a3c).fillRect(0, 216, W, GAME_HEIGHT - 216);
    for (let y = 216, row = 0; y < GAME_HEIGHT; y += 8, row++) {
      g.fillStyle(0x5e3a28).fillRect(0, y, W, 1);
      g.fillStyle(0x9c6a45).fillRect(0, y + 1, W, 1);
      for (let x = (row % 2) * 24; x < W; x += 48) {
        g.fillStyle(0x5e3a28).fillRect(x, y, 1, 8);
        g.fillStyle(0x7a4e33).fillRect(x + 10, y + 4, 8, 1);
      }
    }
    // Tapete redondo com borda e listras
    const rx = cx + 262;
    g.fillStyle(0x1a1c2c, 0.35).fillEllipse(rx, 229, 150, 20);
    g.fillStyle(0x29366f).fillEllipse(rx, 227, 146, 18);
    g.fillStyle(0x3b5dc9).fillEllipse(rx, 227, 132, 14);
    g.fillStyle(0x41a6f6).fillEllipse(rx, 227, 104, 10);
    g.fillStyle(0x73eff7).fillEllipse(rx, 227, 60, 5);
    this.drawWindow(g, cx + 20, 36);
    this.drawBed(g, cx + 14);
    this.drawPainting(g, cx + 443, 98);
    // Escrivaninha com gaveta, caneca, livro e abajur
    const dx = cx + 392;
    g.fillStyle(0x1a1c2c, 0.3).fillRect(dx + 2, 214, 74, 3);
    g.fillStyle(0x1a1c2c).fillRect(dx - 1, 179, 78, 8);
    g.fillStyle(0xa8714a).fillRect(dx, 180, 76, 6);
    g.fillStyle(0xc4895a).fillRect(dx, 180, 76, 1);
    g.fillStyle(0x1a1c2c).fillRect(dx + 3, 186, 8, 30).fillRect(dx + 65, 186, 8, 30).fillRect(dx + 40, 186, 26, 14);
    g.fillStyle(0x8b5a3c).fillRect(dx + 4, 186, 6, 30).fillRect(dx + 66, 186, 6, 30).fillRect(dx + 41, 186, 24, 12);
    g.fillStyle(0xffcd75).fillRect(dx + 50, 191, 4, 2);
    // Folhas e caneca (o enfeite da mesa fica do lado direito, no lugar do abajur)
    g.fillStyle(0xf4f4f4).fillRect(dx + 12, 175, 22, 5);
    g.fillStyle(0x94b0c2).fillRect(dx + 14, 177, 16, 1);
    g.fillStyle(0x1a1c2c).fillRect(dx + 37, 171, 8, 9);
    g.fillStyle(0xb13e53).fillRect(dx + 38, 172, 6, 7);
    g.fillStyle(0x1a1c2c).fillRect(dx + 45, 173, 2, 4);
    // Abajur: some quando há um enfeite na mesa (ele fica no mesmo canto, longe da prateleira).
    this.lamp = this.add.graphics();
    const glow = this.add.ellipse(dx + 55, 172, 40, 26, 0xffcd75, 0.16);
    this.tweens.add({ targets: glow, alpha: 0.08, duration: 1600, yoyo: true, repeat: -1 });
    this.lamp.fillStyle(0x1a1c2c).fillRect(dx + 49, 177, 13, 3).fillRect(dx + 53, 164, 4, 14);
    this.lamp.fillStyle(0x566c86).fillRect(dx + 50, 178, 11, 1).fillRect(dx + 54, 165, 2, 12);
    this.lamp.fillStyle(0x1a1c2c).fillTriangle(dx + 44, 169, dx + 66, 169, dx + 55, 156);
    this.lamp.fillStyle(0xffcd75).fillTriangle(dx + 46, 168, dx + 64, 168, dx + 55, 158);
    this.lamp.fillStyle(0xfff3c4).fillRect(dx + 52, 162, 2, 5);
    this.lamp.setData('glow', glow);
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

  /** Janela com céu noturno, lua, estrelas piscando, cortinas e parapeito. */
  private drawWindow(g: Phaser.GameObjects.Graphics, wx: number, wy: number): void {
    const w = 84;
    const h = 60;
    g.fillStyle(0x1a1c2c).fillRect(wx - 5, wy - 4, w + 10, h + 8);
    g.fillStyle(0x8b5a3c).fillRect(wx - 4, wy - 3, w + 8, h + 6);
    // Céu em faixas (mais claro perto do horizonte) e morros ao longe
    const bands = [0x1a1c2c, 0x29366f, 0x333c57, 0x3b5dc9];
    bands.forEach((c, i) => g.fillStyle(c).fillRect(wx, wy + (i * h) / 4, w, h / 4 + 1));
    g.fillStyle(0x29366f).fillEllipse(wx + 18, wy + h, 50, 22).fillEllipse(wx + 66, wy + h, 60, 16);
    g.fillStyle(0x1a1c2c).fillEllipse(wx + 40, wy + h + 2, 70, 12);
    // Lua cheia com crateras
    g.fillStyle(0xfff3c4, 0.25).fillCircle(wx + 62, wy + 16, 10);
    g.fillStyle(0xffcd75).fillCircle(wx + 62, wy + 16, 7);
    g.fillStyle(0xef7d57, 0.35).fillCircle(wx + 60, wy + 14, 2).fillCircle(wx + 65, wy + 19, 1.5);
    for (const [sx, sy] of [[8, 8], [26, 18], [44, 6], [14, 30], [74, 34], [34, 36]]) {
      const star = this.add.rectangle(wx + sx, wy + sy, 1, 1, 0xf4f4f4);
      this.tweens.add({ targets: star, alpha: 0.2, duration: 700 + sx * 20, yoyo: true, repeat: -1, delay: sy * 30 });
    }
    // Esquadrias e reflexo no vidro
    g.fillStyle(0x8b5a3c).fillRect(wx + w / 2 - 2, wy, 4, h).fillRect(wx, wy + h / 2 - 2, w, 4);
    g.fillStyle(0xf4f4f4, 0.18).fillTriangle(wx + 2, wy + 2, wx + 14, wy + 2, wx + 2, wy + 14);
    // Parapeito com vasinho
    g.fillStyle(0x1a1c2c).fillRect(wx - 8, wy + h + 3, w + 16, 6);
    g.fillStyle(0xa8714a).fillRect(wx - 7, wy + h + 4, w + 14, 4);
    g.fillStyle(0xc4895a).fillRect(wx - 7, wy + h + 4, w + 14, 1);
    g.fillStyle(0x1a1c2c).fillRect(wx + 8, wy + h - 5, 10, 9);
    g.fillStyle(0xef7d57).fillRect(wx + 9, wy + h - 4, 8, 7);
    g.fillStyle(0x38b764).fillCircle(wx + 11, wy + h - 8, 3).fillCircle(wx + 16, wy + h - 9, 3);
    g.fillStyle(0xb13e53).fillCircle(wx + 14, wy + h - 11, 2);
    // Cortinas presas dos lados, com varão
    g.fillStyle(0x1a1c2c).fillRect(wx - 12, wy - 9, w + 24, 3);
    g.fillStyle(0xffcd75).fillRect(wx - 13, wy - 10, 3, 5).fillRect(wx + w + 10, wy - 10, 3, 5);
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? wx - 11 : wx + w + 1;
      g.fillStyle(0x5d275d).fillRect(x0, wy - 6, 10, h + 10);
      g.fillStyle(0xb13e53).fillRect(x0 + 1, wy - 6, 8, h + 9);
      g.fillStyle(0xd9637a).fillRect(x0 + (side < 0 ? 2 : 5), wy - 6, 2, h + 9);
      g.fillStyle(0xffcd75).fillRect(x0, wy + 26, 10, 3);
    }
  }

  /** Cama com cabeceira, travesseiro, cobertor xadrez dobrado e pés. */
  private drawBed(g: Phaser.GameObjects.Graphics, bx: number): void {
    g.fillStyle(0x1a1c2c, 0.3).fillRect(bx, 214, 110, 3);
    // Cabeceira e pezeira
    g.fillStyle(0x1a1c2c).fillRect(bx - 5, 148, 12, 68).fillRect(bx + 100, 176, 9, 40);
    g.fillStyle(0x8b5a3c).fillRect(bx - 4, 149, 10, 67).fillRect(bx + 101, 177, 7, 39);
    g.fillStyle(0xa8714a).fillRect(bx - 4, 149, 10, 2).fillRect(bx + 101, 177, 7, 2);
    g.fillStyle(0xffcd75).fillCircle(bx + 1, 147, 2.5).fillCircle(bx + 104.5, 175, 2);
    // Estrado e colchão
    g.fillStyle(0x1a1c2c).fillRect(bx + 4, 192, 98, 18);
    g.fillStyle(0x5e3a28).fillRect(bx + 5, 193, 96, 16);
    g.fillStyle(0x1a1c2c).fillRect(bx + 4, 170, 98, 23);
    g.fillStyle(0xf4f4f4).fillRect(bx + 5, 171, 96, 21);
    // Travesseiro
    g.fillStyle(0x1a1c2c).fillRect(bx + 6, 164, 28, 13);
    g.fillStyle(0xf4f4f4).fillRect(bx + 7, 165, 26, 11);
    g.fillStyle(0xc4cfdb).fillRect(bx + 7, 173, 26, 3);
    // Cobertor verde xadrez com dobra
    g.fillStyle(0x1a1c2c).fillRect(bx + 30, 172, 72, 24);
    g.fillStyle(0x38b764).fillRect(bx + 31, 173, 70, 22);
    g.fillStyle(0x257179);
    for (let x = bx + 37; x < bx + 100; x += 10) g.fillRect(x, 177, 2, 18);
    g.fillRect(bx + 31, 186, 70, 2);
    g.fillStyle(0xa7f070).fillRect(bx + 31, 173, 70, 4);
    g.fillStyle(0xef7d57).fillRect(bx + 31, 177, 70, 2);
  }

  /** Quadro na parede: moldura dourada com Pix numa colina ao pôr do sol. */
  private drawPainting(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const w = 32;
    const h = 40;
    g.fillStyle(0x000000, 0.15).fillRect(x + 2, y + 2, w, h);
    // Fio e prego
    g.lineStyle(1, 0x1a1c2c).lineBetween(x + 4, y + 1, x + w / 2, y - 6).lineBetween(x + w - 4, y + 1, x + w / 2, y - 6);
    g.fillStyle(0x566c86).fillCircle(x + w / 2, y - 6, 1.5);
    // Moldura dourada com cantos
    g.fillStyle(0x1a1c2c).fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle(0xef7d57).fillRect(x, y, w, h);
    g.fillStyle(0xffcd75).fillRect(x, y, w, 2).fillRect(x, y, 2, h);
    g.fillStyle(0x1a1c2c).fillRect(x + 3, y + 3, w - 6, h - 6);
    // Céu de pôr do sol em faixas
    const ix = x + 4;
    const iy = y + 4;
    const iw = w - 8;
    const ih = h - 8;
    [0x5d275d, 0xb13e53, 0xef7d57, 0xffcd75].forEach((c, i) => g.fillStyle(c).fillRect(ix, iy + i * 5, iw, 5));
    g.fillStyle(0xfff3c4).fillCircle(ix + iw / 2, iy + 19, 4);
    // Colinas e Pix no alto
    const P = (px: number, py: number) => new Phaser.Geom.Point(ix + px, iy + py);
    g.fillStyle(0x257179).fillPoints([P(0, ih), P(0, ih - 9), P(6, ih - 12), P(13, ih - 9), P(16, ih)], true);
    g.fillStyle(0x38b764).fillPoints([P(6, ih), P(12, ih - 6), P(18, ih - 9), P(iw, ih - 5), P(iw, ih)], true);
    g.fillStyle(0xa7f070).fillRect(ix + 14, iy + ih - 9, 6, 1);
    g.fillStyle(0x1a1c2c).fillRect(ix + 15, iy + ih - 16, 6, 7);
    g.fillStyle(0x38b764).fillRect(ix + 16, iy + ih - 15, 4, 3);
    g.fillStyle(0x73eff7).fillRect(ix + 17, iy + ih - 14, 3, 1);
    g.fillStyle(0xef7d57).fillRect(ix + 16, iy + ih - 12, 6, 1);
    // Plaquinha
    g.fillStyle(0x1a1c2c).fillRect(x + w / 2 - 6, y + h - 3, 12, 4);
    g.fillStyle(0xffcd75).fillRect(x + w / 2 - 5, y + h - 2, 10, 2);
  }

  /** Estante na parede, acima da cama: livros e bonequinhos de monstros. Abre o Bestiário. */
  private drawBookcase(): void {
    const x0 = CENTER_X + 12;
    const x1 = CENTER_X + 112;
    const boardY = 136;
    const g = this.add.graphics().setDepth(1);
    // Tábua e mãos-francesas
    g.fillStyle(0x000000, 0.12).fillRect(x0 + 1, boardY + 7, x1 - x0, 3);
    g.fillStyle(0x1a1c2c).fillRect(x0 - 1, boardY, x1 - x0 + 2, 7);
    g.fillStyle(0x8b5a3c).fillRect(x0, boardY + 1, x1 - x0, 5);
    g.fillStyle(0xa8714a).fillRect(x0, boardY + 1, x1 - x0, 1);
    for (const bx of [x0 + 6, x1 - 14]) {
      g.fillStyle(0x1a1c2c).fillTriangle(bx - 1, boardY + 7, bx + 8, boardY + 7, bx - 1, boardY + 13);
      g.fillStyle(0x5e3a28).fillTriangle(bx, boardY + 7, bx + 6, boardY + 7, bx, boardY + 11);
    }
    // Livros (alturas e cores variadas; um deitado) e o livrão dos monstros
    const books: [number, number, number][] = [[6, 20, 0xb13e53], [5, 17, 0x3b5dc9], [7, 22, 0x38b764], [5, 18, 0xffcd75], [6, 21, 0x5d275d]];
    let bx = x0 + 4;
    for (const [w, h, c] of books) {
      g.fillStyle(0x1a1c2c).fillRect(bx, boardY - h, w, h);
      g.fillStyle(c).fillRect(bx + 1, boardY - h + 1, w - 2, h - 1);
      g.fillStyle(0xffffff, 0.25).fillRect(bx + 1, boardY - h + 1, 1, h - 1);
      g.fillStyle(0xffcd75, 0.8).fillRect(bx + 1, boardY - h + 4, w - 2, 1).fillRect(bx + 1, boardY - 5, w - 2, 1);
      bx += w;
    }
    // Livrão do bestiário: capa com olho de monstro
    bx += 1;
    g.fillStyle(0x1a1c2c).fillRect(bx, boardY - 26, 18, 26);
    g.fillStyle(0x8b5a3c).fillRect(bx + 1, boardY - 25, 16, 25);
    g.fillStyle(0x5e3a28).fillRect(bx + 1, boardY - 25, 3, 25);
    g.fillStyle(0xffcd75).fillRect(bx + 5, boardY - 23, 11, 1).fillRect(bx + 5, boardY - 3, 11, 1);
    g.fillStyle(0xf4f4f4).fillCircle(bx + 11, boardY - 14, 4);
    g.fillStyle(0xb13e53).fillCircle(bx + 11, boardY - 14, 2);
    g.fillStyle(0x1a1c2c).fillRect(bx + 10, boardY - 15, 2, 2);
    // Livros deitados com uma gosma em cima, e um morceguinho no fim da tábua
    const sx = bx + 22;
    g.fillStyle(0x1a1c2c).fillRect(sx, boardY - 10, 24, 10);
    g.fillStyle(0x73eff7).fillRect(sx + 1, boardY - 9, 22, 4);
    g.fillStyle(0xef7d57).fillRect(sx + 2, boardY - 4, 21, 3);
    this.add.image(sx + 12, boardY - 10, 'walker', 0).setOrigin(0.5, 1).setDepth(1);
    const bat = this.add.sprite(x1 - 12, boardY - 1, 'bat', 0).setOrigin(0.5, 1).setDepth(1);
    this.time.addEvent({ delay: 220, loop: true, callback: () => bat.setFrame(bat.frame.name === '0' ? 1 : 0) });
    // Plaquinha com o nome
    // Plaquinha com o nome em tamanho normal (meia escala ficava ilegível no celular).
    const label = pixelText(this, CENTER_X + 62, boardY + 5, t('room.bestiary'), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5).setDepth(2);
    const pw = Math.ceil(label.width) + 8;
    g.fillStyle(0x1a1c2c).fillRect(CENTER_X + 62 - pw / 2 - 1, boardY - 2, pw + 2, 14);
    g.fillStyle(0xffcd75).fillRect(CENTER_X + 62 - pw / 2, boardY - 1, pw, 12);
    g.fillStyle(0xfff3c4).fillRect(CENTER_X + 62 - pw / 2, boardY - 1, pw, 1);
    g.fillStyle(0xef7d57).fillRect(CENTER_X + 62 - pw / 2, boardY + 10, pw, 1);
    this.furniture(x0 - 2, boardY - 30, x1 - x0 + 4, 48, () => this.scene.start('Bestiary'));
  }

  /** Jukebox no chão, embaixo das prateleiras: luzes coloridas e notas subindo. Abre a Jukebox. */
  private drawJukebox(): void {
    const cxj = CENTER_X + 142;
    const top = 180;
    const bottom = 216;
    const w = 30;
    const left = cxj - w / 2;
    const g = this.add.graphics().setDepth(3);
    g.fillStyle(0x1a1c2c, 0.3).fillRect(left + 1, bottom - 2, w, 3);
    // Corpo de madeira com topo arredondado
    g.fillStyle(0x1a1c2c).fillRoundedRect(left - 1, top - 1, w + 2, bottom - top + 1, { tl: 12, tr: 12, bl: 2, br: 2 });
    g.fillStyle(0xa8714a).fillRoundedRect(left, top, w, bottom - top, { tl: 11, tr: 11, bl: 1, br: 1 });
    g.fillStyle(0x8b5a3c).fillRect(left + w - 5, top + 8, 4, bottom - top - 9);
    // Arco de luzes, letreiro, janela dos discos e grade do alto-falante
    g.fillStyle(0x1a1c2c).fillRoundedRect(left + 4, top + 4, w - 8, 12, { tl: 7, tr: 7, bl: 0, br: 0 });
    g.fillStyle(0xffcd75).fillRoundedRect(left + 5, top + 5, w - 10, 11, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xef7d57).fillRect(left + 8, top + 11, w - 16, 4);
    g.fillStyle(0x1a1c2c).fillRect(left + 5, top + 17, w - 10, 7);
    g.fillStyle(0x333c57).fillRect(left + 6, top + 18, w - 12, 5);
    g.fillStyle(0xb13e53).fillCircle(cxj, top + 20.5, 2);
    g.fillStyle(0x1a1c2c).fillRect(left + 5, top + 26, w - 10, 8);
    g.fillStyle(0x5e3a28).fillRect(left + 6, top + 27, w - 12, 6);
    g.fillStyle(0x1a1c2c);
    for (let x = left + 8; x < left + w - 7; x += 3) g.fillRect(x, top + 27, 1, 6);
    // Luzinhas que trocam de cor
    const colors = [0xb13e53, 0xffcd75, 0xa7f070, 0x73eff7, 0xd9a0ff];
    const bulbs = [-11, -9, -5, 0, 5, 9, 11].map((dx, i) => this.add.rectangle(cxj + dx, top + 4 + Math.abs(dx) * 0.55, 2, 2, colors[i % colors.length]).setDepth(4));
    let tick = 0;
    this.time.addEvent({ delay: 260, loop: true, callback: () => bulbs.forEach((b, i) => b.setFillStyle(colors[(i + ++tick) % colors.length])) });
    // Notas musicais flutuando
    this.time.addEvent({
      delay: 1100,
      loop: true,
      callback: () => {
        const note = pixelText(this, cxj + Phaser.Math.Between(-6, 6), top - 2, '♪', { size: 8, color: Phaser.Utils.Array.GetRandom([COLORS.yellow, COLORS.cyan, COLORS.white]) }).setOrigin(0.5).setDepth(4);
        this.tweens.add({ targets: note, y: top - 24, x: note.x + Phaser.Math.Between(-10, 10), alpha: 0, duration: 1600, onComplete: () => note.destroy() });
      },
    });
    this.furniture(left - 2, top - 4, w + 4, bottom - top + 4, () => this.scene.start('Jukebox'));
  }

  /** Área tocável de um móvel: contorno amarelo ao passar o mouse; abre a tela (fora da decoração). */
  private furniture(x: number, y: number, w: number, h: number, open: () => void): void {
    const outline = this.add.rectangle(x + w / 2, y + h / 2, w, h).setStrokeStyle(1, COLORS.yellow).setDepth(6).setVisible(false);
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => outline.setVisible(!this.decorMode));
    zone.on('pointerout', () => outline.setVisible(false));
    onTap(zone, () => {
      if (this.decorMode) return;
      sfx.play('confirm');
      open();
    });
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
    const colors = [0x38b764, 0x73eff7, 0xd9a0ff, 0xef7d57, 0xc4cfdb, 0xa7f070, 0x94b0c2, 0xef7d57, 0x9aa7ff, 0xff9ecb, 0xc9bde6];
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
    case 'sentinel':
      return { ...SILVER, emblem: { texture: `boss-icon-${id}` } };
    case 'orelha':
      return { ...CRYSTAL, emblem: { texture: 'bone' } };
    case 'vulto':
      return { ...CRYSTAL, emblem: { texture: 'knife' } };
    case 'reflexo':
      return { ...CRYSTAL, emblem: { texture: 'mirror-shard' } };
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
