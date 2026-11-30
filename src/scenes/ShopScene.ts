import Phaser from 'phaser';
import { t, tk, tOr } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { GAME_HEIGHT, GAME_WIDTH, CENTER_X } from '../gfx/textures';
import { SHOP_CATEGORIES, type ShopCategory, type TrailItem, catalog, findSkin, findTrail, isEquipped, isOwned } from '../logic/shop';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { PixelButton, addBackButton } from '../ui/Button';
import { shopItemName, skinName, trailName } from '../i18n/data';
import { createMenuBackdrop } from './menuBackdrop';
import { TrailFx } from '../gfx/trails';
import { Cosmetics } from '../gfx/cosmetics';

const TAB_KEYS: Record<ShopCategory, string> = { skin: 'shop.skins', trail: 'shop.trails', hat: 'shop.hats', effect: 'shop.effects', pet: 'shop.pets' };
const EQUIPPED_KEY = { skin: 'equippedSkin', trail: 'equippedTrail', hat: 'equippedHat', effect: 'equippedEffect', pet: 'equippedPet' } as const;

type ExtraInfo = { exclusive?: boolean; boss?: string; id?: string; stars?: number; hard?: boolean };

/** Loja: troca as moedas por skins de cor, rastros, chapéus, efeitos de pulo e bichinhos. */
/** Altura dos pés da vitrine. */
const PREVIEW_Y = 156;

export class ShopScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private category: ShopCategory = 'skin';
  private index = 0;
  private rows: Phaser.GameObjects.Text[] = [];
  private walletText!: Phaser.GameObjects.Text;
  private tabs: Phaser.GameObjects.Text[] = [];
  private preview!: Phaser.GameObjects.Sprite;
  private trail: TrailFx | null = null;
  private cosmetics: Cosmetics | null = null;
  private cosmeticKey = '';
  private tabLine!: Phaser.GameObjects.Rectangle;
  private lastPreview = { x: 0, y: 0 };
  private infoText!: Phaser.GameObjects.Text;
  /** Botão de ação da vitrine: comprar, equipar ou o estado do item. */
  private actionBtn!: PixelButton;
  private coinIcon!: Phaser.GameObjects.Image;

  constructor() {
    super('Shop');
  }

  private from = 'Menu';

  create(data: { from?: string } = {}): void {
    this.from = data.from ?? 'Menu';
    this.tick = createMenuBackdrop(this, 0);
    this.rows = [];
    this.tabs = [];
    this.trail = null;
    this.cosmetics = null;
    this.cosmeticKey = '';
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.6).setOrigin(0);
    pixelText(this, 20, 14, t('shop.title'), { size: 16, color: COLORS.yellow });
    // Topo direito: moedas e "< Voltar" lado a lado, acima da vitrine (antes o botão cobria o quadro).
    const back = addBackButton(this, () => this.scene.start(this.from), 18);
    this.walletText = pixelText(this, GAME_WIDTH - 10 - back.buttonWidth - 14, 18, '', { size: 10, color: COLORS.yellow }).setOrigin(1, 0.5);
    this.coinIcon = this.add.image(0, 18, 'coin', 0);

    // Cinco abas espalhadas pela largura (lista + vitrine), com folga igual entre elas.
    const tabs = SHOP_CATEGORIES.map((cat) => {
      const tab = pixelText(this, 0, 44, t(TAB_KEYS[cat]), { size: 8 }).setOrigin(0.5, 0.5);
      tab.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-6, -6, tab.width + 12, tab.height + 12), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
      tab.on('pointerdown', () => this.setCategory(cat));
      return tab;
    });
    const left = CENTER_X + 24;
    const span = 440 - 24;
    const gap = (span - tabs.reduce((sum, tab) => sum + tab.width, 0)) / (tabs.length - 1);
    let x = left;
    for (const tab of tabs) {
      tab.setX(Math.round(x + tab.width / 2));
      x += tab.width + gap;
    }
    this.tabs = tabs;
    this.tabLine = this.add.rectangle(0, 51, 10, 2, COLORS.yellow).setOrigin(0.5);

    // Vitrine
    this.add.rectangle(CENTER_X + 340, 130, 200, 150, COLORS.ink, 0.6).setStrokeStyle(2, COLORS.white, 0.3);
    this.add.rectangle(CENTER_X + 340, 180, 180, 4, COLORS.green);
    this.preview = this.add.sprite(CENTER_X + 340, PREVIEW_Y, 'pix', 0).setScale(3).setDepth(5);
    this.tweens.add({ targets: this.preview, y: PREVIEW_Y - 22, duration: 260, ease: 'Quad.easeOut', yoyo: true, repeat: -1, repeatDelay: 700 });
    this.tweens.add({ targets: this.preview, x: { from: CENTER_X + 290, to: CENTER_X + 390 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: () => this.preview.setFlipX(true), onRepeat: () => this.preview.setFlipX(false) });
    // Comprar/equipar com um toque só (antes era preciso tocar duas vezes no item).
    this.actionBtn = new PixelButton(this, CENTER_X + 340, 194, '', () => this.activate(), { variant: 'primary', padY: 3 }).setDepth(6);
    // Mesmo tamanho para todos os rótulos (comprar/equipar/bloqueado...): mede o mais largo.
    const maxPrice = Math.max(...SHOP_CATEGORIES.flatMap((c) => catalog(c).map((i) => i.price)));
    const labels = [t('shop.btn.buy', { n: maxPrice }), t('shop.btn.equip'), t('shop.btn.equipped'), t('shop.btn.locked'), t('shop.btn.short', { n: maxPrice })];
    this.actionBtn.setMinWidth(Math.max(...labels.map((l) => this.actionBtn.setLabel(l).buttonWidth)));
    this.infoText = pixelText(this, CENTER_X + 340, 212, '', { size: 8, align: 'center', color: COLORS.cyan, wrap: 196 }).setOrigin(0.5, 0);

    pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 12, tk('shop.hint'), { size: 8, color: COLORS.gray }).setOrigin(0.5);

    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.move(-1));
    kb?.on('keydown-W', () => this.move(-1));
    kb?.on('keydown-DOWN', () => this.move(1));
    kb?.on('keydown-S', () => this.move(1));
    kb?.on('keydown-LEFT', () => this.cycleCategory(-1));
    kb?.on('keydown-A', () => this.cycleCategory(-1));
    kb?.on('keydown-RIGHT', () => this.cycleCategory(1));
    kb?.on('keydown-D', () => this.cycleCategory(1));
    kb?.on('keydown-ENTER', () => this.activate());
    kb?.on('keydown-SPACE', () => this.activate());
    kb?.on('keydown-ESC', () => this.scene.start(this.from));

    this.setCategory('skin');
  }

  private cycleCategory(dir: number): void {
    const i = SHOP_CATEGORIES.indexOf(this.category);
    this.setCategory(SHOP_CATEGORIES[Phaser.Math.Wrap(i + dir, 0, SHOP_CATEGORIES.length)]);
  }

  private setCategory(category: ShopCategory): void {
    if (this.category !== category) sfx.play('select');
    this.category = category;
    const save = saveManager.get();
    const items = catalog(category);
    const equipped = save[EQUIPPED_KEY[category]];
    this.index = Math.max(0, items.findIndex((i) => i.id === equipped));
    this.rows.forEach((r) => r.destroy());
    // Espaço entre linhas encolhe quando a lista cresce (14 skins cabem acima da dica).
    const rowH = Math.min(15, Math.floor((GAME_HEIGHT - 24 - 66) / items.length));
    this.rows = items.map((_item, i) => {
      const row = pixelText(this, CENTER_X + 30, 66 + i * rowH, '', { size: 8 }).setInteractive({ useHandCursor: true });
      row.on('pointerdown', () => {
        if (this.index === i) this.activate();
        else {
          this.index = i;
          sfx.play('select');
          this.refresh();
        }
      });
      return row;
    });
    this.tabs.forEach((tab, i) => tab.setColor(hex(SHOP_CATEGORIES[i] === category ? COLORS.yellow : COLORS.gray)));
    const active = this.tabs[SHOP_CATEGORIES.indexOf(category)];
    this.tabLine.setPosition(active.x, 51).setSize(active.width, 2);
    this.refresh();
  }

  private move(dir: number): void {
    this.index = Phaser.Math.Wrap(this.index + dir, 0, this.rows.length);
    sfx.play('select');
    this.refresh();
  }

  private activate(): void {
    sfx.unlock();
    const item = catalog(this.category)[this.index];
    const save = saveManager.get();
    if (isOwned(save, this.category, item.id)) {
      saveManager.equipItem(this.category, item.id);
      sfx.play('confirm');
    } else {
      const result = saveManager.buyItem(this.category, item.id);
      if (result === 'ok') {
        sfx.play('extraLife');
        this.cameras.main.flash(200, 255, 205, 117);
      } else {
        sfx.play('hurt');
        this.cameras.main.shake(150, 0.006);
        this.infoText.setText(result === 'exclusive' ? this.exclusiveText(item as ExtraInfo) : t('shop.noFunds')).setColor(hex(COLORS.red));
        return;
      }
    }
    this.refresh();
  }

  private refresh(): void {
    const save = saveManager.get();
    this.walletText.setText(String(save.wallet));
    this.coinIcon.setX(this.walletText.x - this.walletText.width - 10);
    const items = catalog(this.category);
    items.forEach((item, i) => {
      const owned = isOwned(save, this.category, item.id);
      const equipped = isEquipped(save, this.category, item.id);
      const info = item as ExtraInfo;
      const status = equipped
        ? t('shop.equipped')
        : owned
          ? t('shop.owned')
          : info.boss
            ? t('shop.boss')
            : info.stars
              ? t('shop.starsLock')
              : info.hard
                ? t('shop.hardLock')
                : info.exclusive
                  ? t('shop.mission')
                  : t('shop.price', { n: item.price });
      const selected = i === this.index;
      this.rows[i]
        .setText(`${selected ? '>' : ' '} ${this.itemName(item.id, item.name).padEnd(11, ' ')} ${status}`)
        .setColor(hex(selected ? COLORS.yellow : equipped ? COLORS.lightGreen : owned ? COLORS.white : COLORS.gray));
    });

    // Vitrine: mostra a skin selecionada (ou a equipada, na aba de rastros) com o rastro.
    const selected = items[this.index];
    const skin = this.category === 'skin' ? findSkin(selected.id) : findSkin(save.equippedSkin);
    const trail = this.category === 'trail' ? findTrail(selected.id) : findTrail(save.equippedTrail);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    this.preview.setTexture(key).play(`${key}-run`, true);
    this.setTrail(trail);
    const pick = (c: 'hat' | 'effect' | 'pet'): string => (this.category === c ? selected.id : save[EQUIPPED_KEY[c]]);
    this.setCosmetics({ hat: pick('hat'), effect: pick('effect'), pet: pick('pet') });
    const owned = isOwned(save, this.category, selected.id);
    this.infoText
      .setText(
        // O botão já diz comprar/equipar; aqui fica só como ganhar os itens que não são vendidos.
        !owned && (selected as ExtraInfo).exclusive ? this.exclusiveText(selected as ExtraInfo) : '',
      )
      .setColor(hex(owned || save.wallet >= selected.price ? COLORS.cyan : COLORS.red));

    const equipped = isEquipped(save, this.category, selected.id);
    const exclusive = (selected as { exclusive?: boolean }).exclusive;
    if (equipped) this.actionBtn.setLabel(t('shop.btn.equipped')).setVariant('secondary').setEnabled(false);
    else if (owned) this.actionBtn.setLabel(t('shop.btn.equip')).setVariant('primary').setEnabled(true);
    else if (exclusive) this.actionBtn.setLabel(t('shop.btn.locked')).setVariant('secondary').setEnabled(false);
    else if (save.wallet < selected.price) this.actionBtn.setLabel(t('shop.btn.short', { n: selected.price - save.wallet })).setVariant('danger').setEnabled(false);
    else this.actionBtn.setLabel(t('shop.btn.buy', { n: selected.price })).setVariant('accent').setEnabled(true);
  }

  /** Como ganhar um item que não é vendido: missão ou chefe secreto. */
  private exclusiveText(item: ExtraInfo): string {
    // Itens de chefe secreto: só uma pista misteriosa (não entrega onde conseguir).
    if (item.boss) return tOr(`shop.secret.${item.id}`, t('shop.secretHint'));
    if (item.stars) return t('shop.unlock.stars', { n: item.stars });
    if (item.hard) return t('shop.unlock.hard');
    return t('shop.missionReward');
  }

  private itemName(id: string, fallback: string): string {
    if (this.category === 'skin') return skinName(id, fallback);
    if (this.category === 'trail') return trailName(id, fallback);
    return shopItemName(this.category, id, fallback);
  }

  /** Chapéu, efeito de pulo e bichinho na vitrine (o item escolhido na aba, ou o equipado). */
  private setCosmetics(set: { hat: string; effect: string; pet: string }): void {
    const key = `${set.hat}|${set.effect}|${set.pet}`;
    if (key === this.cosmeticKey) return;
    this.cosmeticKey = key;
    this.cosmetics?.destroy();
    this.cosmetics = new Cosmetics(this, set, this.preview, 4, 3);
  }

  private setTrail(trail: TrailItem): void {
    this.trail?.destroy();
    this.trail = new TrailFx(this, trail, this.preview, 4, 2.5);
  }

  update(_time: number, delta: number): void {
    this.tick();
    // A vitrine corre e pula: dá para ver o rastro e os efeitos de pulo e pouso.
    const p = this.preview;
    const k = 1000 / Math.max(1, delta);
    const body = { x: p.x, y: p.y, visible: true, onFloor: p.y >= PREVIEW_Y - 0.5, vx: (p.x - this.lastPreview.x) * k, vy: (p.y - this.lastPreview.y) * k, dashing: false };
    this.trail?.update(body);
    this.cosmetics?.update(body, delta);
    this.lastPreview = { x: p.x, y: p.y };
  }
}
