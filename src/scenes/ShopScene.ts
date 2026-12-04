import Phaser from 'phaser';
import { DAYS_AFTER, DAYS_BEFORE, eventDate, isEventId } from '../logic/events';
import { t, tk, tOr } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { SHOP_CATEGORIES, type ShopCategory, type TrailItem, catalog, findEffect, findSkin, findTrail, isEquipped, isOwned } from '../logic/shop';
import { saveManager } from '../systems/saveManager';
import { usingTouch } from '../input/touchState';
import { pixelText } from '../ui/text';
import { PixelButton, addBackButton, drawPanel } from '../ui/Button';
import { onTap } from '../ui/tap';
import { shopItemName, skinName, trailName } from '../i18n/data';
import { createMenuBackdrop } from './menuBackdrop';
import { TrailFx } from '../gfx/trails';
import { Cosmetics, createCosmeticTextures } from '../gfx/cosmetics';

const TAB_KEYS: Record<ShopCategory, string> = { skin: 'shop.skins', trail: 'shop.trails', hat: 'shop.hats', effect: 'shop.effects', pet: 'shop.pets' };
const EQUIPPED_KEY = { skin: 'equippedSkin', trail: 'equippedTrail', hat: 'equippedHat', effect: 'equippedEffect', pet: 'equippedPet' } as const;
/** Cor de cada categoria (aba, moldura da lista e da vitrine). */
const CAT_COLORS: Record<ShopCategory, number> = { skin: COLORS.lightGreen, trail: COLORS.cyan, hat: COLORS.yellow, effect: COLORS.orange, pet: 0xd9a0ff };

type ExtraInfo = { exclusive?: boolean; boss?: string; id?: string; stars?: number; hard?: boolean; event?: string };
type AnyItem = ReturnType<typeof catalog>[number];

const ROW_H = 17;

interface RowView {
  g: Phaser.GameObjects.Graphics;
  icon: Phaser.GameObjects.Container;
  name: Phaser.GameObjects.Text;
  status: Phaser.GameObjects.Text;
  coin: Phaser.GameObjects.Image;
  hit: Phaser.GameObjects.Zone;
}

/**
 * Loja no estilo das outras telas: abas coloridas por categoria, lista em painel (cada item
 * com ícone, nome e preço/selo, rolando quando não cabe) e a vitrine com o Pix correndo
 * e pulando com o item escolhido, o nome em destaque e o botão de comprar/equipar.
 */
export class ShopScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private category: ShopCategory = 'skin';
  private index = 0;
  /** Primeira linha visível da lista (rola quando há mais itens que linhas). */
  private scroll = 0;
  private visible = 8;
  private rows: RowView[] = [];
  private tabs: { cat: ShopCategory; g: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; x: number; w: number }[] = [];
  private walletText!: Phaser.GameObjects.Text;
  private preview!: Phaser.GameObjects.Sprite;
  private previewY = 0;
  private trail: TrailFx | null = null;
  private cosmetics: Cosmetics | null = null;
  private cosmeticKey = '';
  private lastPreview = { x: 0, y: 0 };
  private infoText!: Phaser.GameObjects.Text;
  private itemTitle!: Phaser.GameObjects.Text;
  private actionBtn!: PixelButton;
  private frames!: Phaser.GameObjects.Graphics;
  private upArrow!: Phaser.GameObjects.Container;
  private downArrow!: Phaser.GameObjects.Container;
  private listBox = { x: 0, y: 0, w: 0, h: 0 };
  private showBox = { x: 0, y: 0, w: 0, h: 0 };
  private from = 'Menu';

  constructor() {
    super('Shop');
  }

  create(data: { from?: string } = {}): void {
    this.from = data.from ?? 'Menu';
    this.tick = createMenuBackdrop(this, 0);
    this.rows = [];
    this.tabs = [];
    this.trail = null;
    this.cosmetics = null;
    this.cosmeticKey = '';
    this.scroll = 0;
    this.listHeader = null;
    createCosmeticTextures(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.6).setOrigin(0);

    const totalW = Math.min(GAME_WIDTH - 24, 560);
    const left = Math.round((GAME_WIDTH - totalW) / 2);
    const title = pixelText(this, left + 2, 18, t('shop.title'), { size: 16, color: COLORS.yellow }).setOrigin(0, 0.5);
    title.setShadow(2, 2, '#5d275d', 0, true, true);
    // Moedas num selo ao lado do "< Voltar".
    const back = addBackButton(this, () => this.scene.start(this.from), 18);
    const chipRight = GAME_WIDTH - 10 - back.buttonWidth - 10;
    // O selo é desenhado antes do número e da moeda (por cima, escondia o valor).
    const chip = this.add.graphics();
    this.walletText = pixelText(this, chipRight - 8, 18, '', { size: 10, color: COLORS.yellow }).setOrigin(1, 0.5);
    const coin = this.add.image(0, 18, 'coin', 0).setScale(1.2);
    const drawChip = (): void => {
      const w = this.walletText.width + 30;
      chip.clear();
      drawPanel(chip, chipRight - w, 8, w, 20, COLORS.ink, 0.9, COLORS.yellow, 1);
      coin.setX(chipRight - w + 11);
    };
    this.events.on('wallet', drawChip);

    // Abas: botões do mesmo tamanho, cada categoria com sua cor.
    const tabY = 36;
    const tabGap = 4;
    const tabW = Math.floor((totalW - tabGap * (SHOP_CATEGORIES.length - 1)) / SHOP_CATEGORIES.length);
    SHOP_CATEGORIES.forEach((cat, i) => {
      const x = left + i * (tabW + tabGap);
      const g = this.add.graphics();
      const label = pixelText(this, x + tabW / 2, tabY + 8, t(TAB_KEYS[cat]), { size: 8 }).setOrigin(0.5);
      const hit = this.add.zone(x, tabY - 2, tabW, 20).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.setCategory(cat));
      this.tabs.push({ cat, g, label, x, w: tabW });
    });

    // Painéis: lista (esquerda) e vitrine (direita).
    const top = 60;
    const bottom = GAME_HEIGHT - 22;
    const gap = 8;
    const showW = Math.min(220, Math.round(totalW * 0.44));
    this.listBox = { x: left, y: top, w: totalW - showW - gap, h: bottom - top };
    this.showBox = { x: left + totalW - showW, y: top, w: showW, h: bottom - top };
    this.frames = this.add.graphics();
    this.visible = Math.max(4, Math.floor((this.listBox.h - 24) / ROW_H));

    // Linhas da lista (reaproveitadas ao rolar ou trocar de aba).
    for (let k = 0; k < this.visible; k++) this.rows.push(this.buildRow(k));
    // Setas de rolagem no canto do painel da lista.
    const lb = this.listBox;
    // Setinhas desenhadas (a fonte não tem ▲▼), com área de toque maior que o desenho.
    const arrow = (x: number, up: boolean, d: number): Phaser.GameObjects.Container => {
      const c = this.add.container(x, lb.y + 9);
      const g = this.add.graphics().fillStyle(COLORS.white);
      if (up) g.fillTriangle(-4, 2, 4, 2, 0, -3);
      else g.fillTriangle(-4, -2, 4, -2, 0, 3);
      c.add(g);
      c.setSize(18, 16).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.scrollBy(d));
      return c;
    };
    this.upArrow = arrow(lb.x + lb.w - 30, true, -3);
    this.downArrow = arrow(lb.x + lb.w - 12, false, 3);
    // Rolagem com a roda do mouse em cima da lista.
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.scrollBy(dy > 0 ? 2 : -2));

    // Vitrine: palco com chão e o Pix correndo/pulando.
    const sb = this.showBox;
    this.itemTitle = pixelText(this, sb.x + sb.w / 2, sb.y + 9, '', { size: 8, color: COLORS.white }).setOrigin(0.5);
    this.previewY = sb.y + 92;
    const cx = sb.x + sb.w / 2;
    const run = Math.min(52, sb.w / 2 - 34);
    this.preview = this.add.sprite(cx, this.previewY, 'pix', 0).setScale(3).setDepth(5);
    this.tweens.add({ targets: this.preview, y: this.previewY - 22, duration: 260, ease: 'Quad.easeOut', yoyo: true, repeat: -1, repeatDelay: 700 });
    this.tweens.add({ targets: this.preview, x: { from: cx - run, to: cx + run }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: () => this.preview.setFlipX(true), onRepeat: () => this.preview.setFlipX(false) });
    this.actionBtn = new PixelButton(this, cx, sb.y + sb.h - 16, '', () => this.activate(), { variant: 'primary', padY: 3 }).setDepth(6);
    // Mesmo tamanho para todos os rótulos (comprar/equipar/bloqueado...): mede o mais largo.
    const maxPrice = Math.max(...SHOP_CATEGORIES.flatMap((c) => catalog(c).map((i) => i.price)));
    const labels = [t('shop.btn.buy', { n: maxPrice }), t('shop.btn.equip'), t('shop.btn.equipped'), t('shop.btn.locked'), t('shop.btn.short', { n: maxPrice })];
    this.actionBtn.setMinWidth(Math.min(sb.w - 12, Math.max(...labels.map((l) => this.actionBtn.setLabel(l).buttonWidth))));
    this.infoText = pixelText(this, cx, this.previewY + 30, '', { size: 8, align: 'center', color: COLORS.cyan, wrap: sb.w - 16 }).setOrigin(0.5, 0).setLineSpacing(2);

    pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 10, tk('shop.hint'), { size: 8, color: COLORS.gray }).setOrigin(0.5);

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

    this.category = 'skin';
    this.setCategory('skin', true);
  }

  private buildRow(k: number): RowView {
    const lb = this.listBox;
    const y = lb.y + 20 + k * ROW_H;
    const g = this.add.graphics();
    const icon = this.add.container(lb.x + 16, y + (ROW_H - 2) / 2);
    const name = pixelText(this, lb.x + 30, y + (ROW_H - 2) / 2, '', { size: 8, color: COLORS.white }).setOrigin(0, 0.5);
    const status = pixelText(this, lb.x + lb.w - 10, y + (ROW_H - 2) / 2, '', { size: 8, color: COLORS.yellow }).setOrigin(1, 0.5);
    const coin = this.add.image(0, y + (ROW_H - 2) / 2, 'coin', 0).setVisible(false);
    const hit = this.add.zone(lb.x + 4, y, lb.w - 8, ROW_H - 2).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(hit, () => {
      const i = this.scroll + k;
      if (i >= catalog(this.category).length) return;
      // Tocar no item escolhido compra/equipa; em outro, só escolhe (mostra na vitrine).
      if (this.index === i) this.activate();
      else {
        this.index = i;
        sfx.play('select');
        this.refresh();
      }
    });
    return { g, icon, name, status, coin, hit };
  }

  private cycleCategory(dir: number): void {
    const i = SHOP_CATEGORIES.indexOf(this.category);
    this.setCategory(SHOP_CATEGORIES[Phaser.Math.Wrap(i + dir, 0, SHOP_CATEGORIES.length)]);
  }

  private setCategory(category: ShopCategory, force = false): void {
    if (this.category === category && !force) return;
    if (!force) sfx.play('select');
    this.category = category;
    const save = saveManager.get();
    const items = catalog(category);
    this.index = Math.max(0, items.findIndex((i) => i.id === save[EQUIPPED_KEY[category]]));
    this.scroll = Phaser.Math.Clamp(this.index - Math.floor(this.visible / 2), 0, Math.max(0, items.length - this.visible));
    // Abas: a ativa fica preenchida com a cor da categoria.
    for (const tab of this.tabs) {
      const on = tab.cat === category;
      const color = CAT_COLORS[tab.cat];
      tab.g.clear();
      drawPanel(tab.g, tab.x, 34, tab.w, 20, on ? 0x29366f : COLORS.ink, on ? 0.95 : 0.75, on ? color : 0x566c86, on ? 2 : 1);
      if (on) tab.g.fillStyle(color, 0.3).fillRect(tab.x + 2, 36, tab.w - 4, 3);
      tab.label.setColor(hex(on ? color : COLORS.gray));
    }
    // Molduras dos painéis na cor da categoria.
    const color = CAT_COLORS[category];
    const f = this.frames.clear();
    for (const box of [this.listBox, this.showBox]) {
      drawPanel(f, box.x, box.y, box.w, box.h, COLORS.ink, 0.84, color, 1);
      f.fillStyle(color, 0.18).fillRect(box.x + 2, box.y + 2, box.w - 4, 14);
    }
    // Palco da vitrine: céu escuro em faixas, chão de grama e sombra.
    const sb = this.showBox;
    const stageTop = sb.y + 18;
    const stageBottom = this.previewY + 24;
    for (let k = 0; k < 6; k++) f.fillStyle(0x29366f, 0.15 + k * 0.05).fillRect(sb.x + 4, stageTop + ((stageBottom - stageTop) * k) / 6, sb.w - 8, (stageBottom - stageTop) / 6 + 1);
    f.fillStyle(COLORS.green).fillRect(sb.x + 4, stageBottom, sb.w - 8, 4);
    f.fillStyle(0x257179).fillRect(sb.x + 4, stageBottom + 4, sb.w - 8, 3);
    this.refresh();
  }

  private move(dir: number): void {
    const n = catalog(this.category).length;
    this.index = Phaser.Math.Wrap(this.index + dir, 0, n);
    sfx.play('select');
    this.refresh();
  }

  private scrollBy(d: number): void {
    const n = catalog(this.category).length;
    const max = Math.max(0, n - this.visible);
    const next = Phaser.Math.Clamp(this.scroll + d, 0, max);
    if (next === this.scroll) return;
    this.scroll = next;
    this.refresh(false);
  }

  private activate(): void {
    sfx.unlock();
    const item = catalog(this.category)[this.index];
    if (isOwned(saveManager.shopView(), this.category, item.id)) {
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

  /** Status do item na lista: preço (com moeda), selo de equipado/comprado ou como ganhar. */
  private status(item: AnyItem): { text: string; color: number; coin: boolean } {
    const save = saveManager.get();
    const info = item as ExtraInfo;
    if (isEquipped(save, this.category, item.id)) return { text: t('shop.equipped'), color: COLORS.lightGreen, coin: false };
    if (isOwned(saveManager.shopView(), this.category, item.id)) return { text: t('shop.owned'), color: COLORS.white, coin: false };
    if (info.boss) return { text: t('shop.boss'), color: 0xd9a0ff, coin: false };
    if (info.stars) return { text: t('shop.starsLock'), color: COLORS.yellow, coin: false };
    if (info.hard) return { text: t('shop.hardLock'), color: COLORS.red, coin: false };
    if (info.event) return { text: t('shop.eventLock'), color: COLORS.orange, coin: false };
    if (info.exclusive) return { text: t('shop.mission'), color: COLORS.cyan, coin: false };
    return { text: String(item.price), color: save.wallet >= item.price ? COLORS.yellow : COLORS.gray, coin: true };
  }

  /** Ícone pequeno do item: a skin, as cores do rastro, o chapéu, a partícula ou o bichinho. */
  private drawIcon(c: Phaser.GameObjects.Container, item: AnyItem): void {
    c.removeAll(true);
    if (item.id === 'none') {
      c.add(this.add.circle(0, 0, 4).setStrokeStyle(1, 0x94b0c2));
      return;
    }
    switch (this.category) {
      case 'skin': {
        const skin = findSkin(item.id);
        c.add(this.add.image(0, 0, ensurePixSkin(this, skin.id, skin.colors), 0).setScale(0.8));
        break;
      }
      case 'trail': {
        const tints = (item as TrailItem).tints;
        tints.slice(0, 3).forEach((tint, k) => c.add(this.add.rectangle((k - 1) * 4, (k % 2) * 2 - 1, 3, 3, tint)));
        break;
      }
      case 'hat':
        c.add(this.add.image(0, 2, `hat-${item.id}`).setScale(0.8));
        break;
      case 'effect': {
        const fx = findEffect(item.id);
        c.add(this.add.image(0, 0, fx.texture).setTint(fx.tints[0] ?? 0xffffff).setScale(fx.texture === 'px4' ? 1.5 : 1.2));
        break;
      }
      case 'pet':
        c.add(this.add.image(0, 0, `pet-${item.id}`, 0).setScale(0.9));
        break;
    }
  }

  private refresh(follow = true): void {
    const save = saveManager.get();
    this.walletText.setText(String(save.wallet));
    this.events.emit('wallet');
    const items = catalog(this.category);
    // Mantém o item escolhido à vista.
    if (follow) {
      if (this.index < this.scroll) this.scroll = this.index;
      if (this.index >= this.scroll + this.visible) this.scroll = this.index - this.visible + 1;
    }
    const touch = usingTouch();
    const lb = this.listBox;
    const color = CAT_COLORS[this.category];
    this.rows.forEach((r, k) => {
      const i = this.scroll + k;
      const item = items[i];
      const show = !!item;
      r.g.clear();
      r.icon.setVisible(show);
      r.name.setVisible(show);
      r.status.setVisible(show);
      r.coin.setVisible(false);
      r.hit.input!.enabled = show;
      if (!item) return;
      const selected = i === this.index;
      const y = lb.y + 20 + k * ROW_H;
      const equipped = isEquipped(save, this.category, item.id);
      r.g.fillStyle(selected ? 0x29366f : 0x333c57, selected ? 0.95 : 0.5).fillRect(lb.x + 4, y, lb.w - 8, ROW_H - 2);
      if (selected) {
        r.g.lineStyle(1, touch ? color : COLORS.yellow, 1).strokeRect(lb.x + 4.5, y + 0.5, lb.w - 9, ROW_H - 3);
        r.g.fillStyle(touch ? color : COLORS.yellow).fillRect(lb.x + 4, y, 2, ROW_H - 2);
      }
      if (equipped) r.g.fillStyle(COLORS.lightGreen, 0.15).fillRect(lb.x + 6, y, lb.w - 12, ROW_H - 2);
      this.drawIcon(r.icon, item);
      r.name.setText(this.itemName(item.id, item.name)).setColor(hex(selected ? COLORS.yellow : equipped ? COLORS.lightGreen : COLORS.white));
      const st = this.status(item);
      r.status.setText(st.text).setColor(hex(st.color));
      if (st.coin) r.coin.setVisible(true).setX(r.status.x - r.status.width - 8);
    });
    // Setas de rolagem: só quando há mais itens que linhas.
    const scrollable = items.length > this.visible;
    this.upArrow.setVisible(scrollable).setAlpha(this.scroll > 0 ? 1 : 0.3);
    this.downArrow.setVisible(scrollable).setAlpha(this.scroll + this.visible < items.length ? 1 : 0.3);
    const header = `${t(TAB_KEYS[this.category])}  ${Math.min(items.length, this.scroll + 1)}-${Math.min(items.length, this.scroll + this.visible)}/${items.length}`;
    this.listHeader ??= pixelText(this, lb.x + 8, lb.y + 9, '', { size: 8 }).setOrigin(0, 0.5);
    this.listHeader.setText(scrollable ? header : t(TAB_KEYS[this.category])).setColor(hex(color));

    // Vitrine: mostra a skin selecionada (ou a equipada nas outras abas) com rastro, chapéu, efeito e bichinho.
    const selected = items[this.index];
    this.itemTitle.setText(this.itemName(selected.id, selected.name)).setColor(hex(color));
    const skin = this.category === 'skin' ? findSkin(selected.id) : findSkin(save.equippedSkin);
    const trail = this.category === 'trail' ? findTrail(selected.id) : findTrail(save.equippedTrail);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    this.preview.setTexture(key).play(`${key}-run`, true);
    this.setTrail(trail);
    const pick = (c: 'hat' | 'effect' | 'pet'): string => (this.category === c ? selected.id : save[EQUIPPED_KEY[c]]);
    this.setCosmetics({ hat: pick('hat'), effect: pick('effect'), pet: pick('pet') });
    const owned = isOwned(saveManager.shopView(), this.category, selected.id);
    this.infoText
      // O botão já diz comprar/equipar; aqui fica só como ganhar os itens que não são vendidos.
      .setText(!owned && (selected as ExtraInfo).exclusive ? this.exclusiveText(selected as ExtraInfo) : '')
      .setColor(hex(COLORS.cyan));

    const equipped = isEquipped(save, this.category, selected.id);
    const exclusive = (selected as { exclusive?: boolean }).exclusive;
    if (equipped) this.actionBtn.setLabel(t('shop.btn.equipped')).setVariant('secondary').setEnabled(false);
    else if (owned) this.actionBtn.setLabel(t('shop.btn.equip')).setVariant('primary').setEnabled(true);
    else if (exclusive) this.actionBtn.setLabel(t('shop.btn.locked')).setVariant('secondary').setEnabled(false);
    else if (save.wallet < selected.price) this.actionBtn.setLabel(t('shop.btn.short', { n: selected.price - save.wallet })).setVariant('danger').setEnabled(false);
    else this.actionBtn.setLabel(t('shop.btn.buy', { n: selected.price })).setVariant('accent').setEnabled(true);
  }

  private listHeader: Phaser.GameObjects.Text | null = null;

  /** Como ganhar um item que não é vendido: missão, chefe secreto, estrelas ou modo difícil. */
  private exclusiveText(item: ExtraInfo): string {
    // Itens de chefe secreto: só uma pista misteriosa (não entrega onde conseguir).
    if (item.boss) return tOr(`shop.secret.${item.id}`, t('shop.secretHint'));
    if (item.stars) return t('shop.unlock.stars', { n: item.stars });
    if (item.hard) return t('shop.unlock.hard');
    if (item.event && isEventId(item.event)) {
      // Próxima janela do evento (de 14 dias antes a 7 depois da data).
      const now = new Date();
      let date = eventDate(item.event, now.getFullYear());
      const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + DAYS_AFTER);
      if (end < now) date = eventDate(item.event, now.getFullYear() + 1);
      const fmt = (d: Date): string => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const from = new Date(date.getFullYear(), date.getMonth(), date.getDate() - DAYS_BEFORE);
      const to = new Date(date.getFullYear(), date.getMonth(), date.getDate() + DAYS_AFTER);
      return t('shop.unlock.event', { name: t(`event.${item.event}.name`), from: fmt(from), to: fmt(to) });
    }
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
    const body = { x: p.x, y: p.y, visible: true, onFloor: p.y >= this.previewY - 0.5, vx: (p.x - this.lastPreview.x) * k, vy: (p.y - this.lastPreview.y) * k, dashing: false };
    this.trail?.update(body);
    this.cosmetics?.update(body, delta);
    this.lastPreview = { x: p.x, y: p.y };
  }
}
