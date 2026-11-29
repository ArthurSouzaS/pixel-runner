import Phaser from 'phaser';
import { t, tk } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, CENTER_X } from '../gfx/textures';
import { ACHIEVEMENTS, achievementProgress } from '../logic/achievements';
import { STAT_LABELS, formatStat } from '../logic/stats';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { achievementDesc, achievementName, statLabel } from '../i18n/data';
import { createMenuBackdrop } from './menuBackdrop';

type Tab = 'achievements' | 'stats';

const COLS = 2;
/** Conquistas por página (2 colunas x 5 linhas). */
const ACH_PER_PAGE = 10;
/** Estatísticas por página (uma coluna larga: nomes longos não encostam no valor). */
const STATS_PER_PAGE = 10;
const CARD_W = 214;
const GAP = 12;
const LEFT = CENTER_X + (480 - (CARD_W * 2 + GAP)) / 2;
const TOP = 50;

/**
 * Conquistas e estatísticas em páginas: cartões espaçados com ícone e nome, e um painel
 * embaixo com o nome em destaque e a descrição da conquista escolhida.
 */
export class AchievementsScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private tab: Tab = 'achievements';
  private page = 0;
  /** Índice dentro da página. */
  private index = 0;
  private content!: Phaser.GameObjects.Container;
  private tabs: Phaser.GameObjects.Text[] = [];
  private cards: { box: Phaser.GameObjects.Rectangle; name: Phaser.GameObjects.Text; id: number }[] = [];
  private pageText!: Phaser.GameObjects.Text;
  private descName!: Phaser.GameObjects.Text;
  private descText!: Phaser.GameObjects.Text;

  constructor() {
    super('Achievements');
  }

  create(): void {
    saveManager.flush();
    this.tick = createMenuBackdrop(this, 4);
    this.tabs = [];
    this.tab = 'achievements';
    this.page = 0;
    this.index = 0;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.78).setOrigin(0);
    this.add.rectangle(0, 0, GAME_WIDTH, 24, COLORS.ink, 0.9).setOrigin(0);
    [t('ach.tab.ach'), t('ach.tab.stats')].forEach((label, i) => {
      const tab = pixelText(this, 14 + i * 150, 7, label, { size: 10 }).setInteractive({ useHandCursor: true });
      tab.on('pointerdown', () => this.setTab(i === 0 ? 'achievements' : 'stats'));
      this.tabs.push(tab);
    });
    pixelText(this, GAME_WIDTH - 10, 8, t('common.backTag'), { size: 8, color: COLORS.gray })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.scene.start('Menu'));

    // Troca de página (tocável)
    const navX = CENTER_X + 480 - 20;
    const arrow = (x: number, label: string, dir: number) =>
      pixelText(this, x, 36, label, { size: 10, color: COLORS.white })
        .setOrigin(0.5)
        .setPadding(4, 2, 4, 2)
        .setBackgroundColor('#333c57')
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.turn(dir));
    arrow(navX - 70, '<', -1);
    this.pageText = pixelText(this, navX - 35, 36, '', { size: 8, color: COLORS.white }).setOrigin(0.5);
    arrow(navX, '>', 1);

    this.content = this.add.container(0, 0);
    // Painel de baixo: nome em destaque e descrição
    this.add.rectangle(0, GAME_HEIGHT - 50, GAME_WIDTH, 50, COLORS.ink, 0.92).setOrigin(0).setStrokeStyle(1, COLORS.darkGray);
    this.descName = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 42, '', { size: 10, color: COLORS.yellow }).setOrigin(0.5, 0);
    this.descText = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 26, '', { size: 8, color: COLORS.cyan, align: 'center', wrap: GAME_WIDTH - 40 }).setOrigin(0.5, 0);

    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => this.move(-1, 0));
    kb?.on('keydown-RIGHT', () => this.move(1, 0));
    kb?.on('keydown-UP', () => this.move(0, -1));
    kb?.on('keydown-DOWN', () => this.move(0, 1));
    kb?.on('keydown-PAGE_UP', () => this.turn(-1));
    kb?.on('keydown-PAGE_DOWN', () => this.turn(1));
    kb?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.setTab(this.tab === 'achievements' ? 'stats' : 'achievements');
    });
    kb?.on('keydown-Q', () => this.setTab('achievements'));
    kb?.on('keydown-E', () => this.setTab('stats'));
    kb?.on('keydown-ESC', () => this.scene.start('Menu'));
    kb?.on('keydown-ENTER', () => this.setTab(this.tab === 'achievements' ? 'stats' : 'achievements'));
    this.setTab('achievements', true);
  }

  private get perPage(): number {
    return this.tab === 'achievements' ? ACH_PER_PAGE : STATS_PER_PAGE;
  }

  private get total(): number {
    return this.tab === 'achievements' ? ACHIEVEMENTS.length : STAT_LABELS.length;
  }

  private get pages(): number {
    return Math.max(1, Math.ceil(this.total / this.perPage));
  }

  private setTab(tab: Tab, force = false): void {
    if (tab === this.tab && !force) return;
    if (!force) sfx.play('select');
    this.tab = tab;
    this.page = 0;
    this.index = 0;
    this.tabs.forEach((t, i) => t.setColor(hex((i === 0) === (tab === 'achievements') ? COLORS.yellow : COLORS.gray)));
    this.build();
  }

  private turn(dir: number): void {
    const next = Phaser.Math.Wrap(this.page + dir, 0, this.pages);
    if (next === this.page) return;
    this.page = next;
    this.index = Math.min(this.index, this.itemsOnPage() - 1);
    sfx.play('select');
    this.build();
  }

  private itemsOnPage(): number {
    return Math.min(this.perPage, this.total - this.page * this.perPage);
  }

  private build(): void {
    this.content.removeAll(true);
    this.cards = [];
    this.pageText.setText(`${this.page + 1}/${this.pages}`);
    const save = saveManager.get();
    if (this.tab === 'achievements') {
      const { done, total } = achievementProgress(save.achievements);
      this.content.add(pixelText(this, LEFT, 31, t('ach.unlocked', { done, total }), { size: 8, color: COLORS.lightGreen }));
      // Barra de progresso
      const barW = 150;
      this.content.add(this.add.rectangle(LEFT, 43, barW, 4, COLORS.darkGray).setOrigin(0, 0.5));
      this.content.add(this.add.rectangle(LEFT, 43, Math.round((barW * done) / Math.max(1, total)), 4, COLORS.lightGreen).setOrigin(0, 0.5));
      for (let k = 0; k < this.itemsOnPage(); k++) {
        const id = this.page * ACH_PER_PAGE + k;
        const a = ACHIEVEMENTS[id];
        const unlocked = save.achievements.includes(a.id);
        const x = LEFT + (k % COLS) * (CARD_W + GAP);
        const y = TOP + 6 + Math.floor(k / COLS) * 32;
        const box = this.add.rectangle(x, y, CARD_W, 27, unlocked ? 0x257179 : COLORS.darkGray, unlocked ? 0.55 : 0.45).setOrigin(0).setStrokeStyle(1, unlocked ? COLORS.lightGreen : COLORS.gray, 0.6);
        box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.pick(k));
        const icon = this.add.image(x + 14, y + 13, unlocked ? 'star' : 'lock').setScale(2);
        const name = pixelText(this, x + 30, y + 9, unlocked ? achievementName(a.id, a.name) : '???', { size: 8, color: unlocked ? COLORS.white : COLORS.gray });
        this.content.add([box, icon, name]);
        this.cards.push({ box, name, id });
      }
    } else {
      this.content.add(pixelText(this, LEFT, 31, t('ach.summary', { score: save.highScore, wallet: save.wallet }), { size: 8, color: COLORS.lightGreen }));
      for (let k = 0; k < this.itemsOnPage(); k++) {
        const [key, rawLabel] = STAT_LABELS[this.page * STATS_PER_PAGE + k];
        const w = CARD_W * 2 + GAP;
        const y = TOP + 4 + k * 16;
        this.content.add(this.add.rectangle(LEFT, y, w, 14, k % 2 ? 0x29366f : 0x333c57, 0.6).setOrigin(0));
        this.content.add(pixelText(this, LEFT + 8, y + 3, statLabel(key, rawLabel), { size: 8, color: COLORS.white }));
        this.content.add(pixelText(this, LEFT + w - 8, y + 2, formatStat(key, save.stats[key]), { size: 10, color: COLORS.yellow }).setOrigin(1, 0));
      }
    }
    this.refresh();
  }

  private pick(k: number): void {
    if (this.index !== k) sfx.play('select');
    this.index = k;
    this.refresh();
  }

  /** Setas: andam pela grade; passando da borda esquerda/direita, troca de página. */
  private move(dx: number, dy: number): void {
    if (this.tab === 'stats') {
      if (dx !== 0) this.turn(dx);
      return;
    }
    const n = this.itemsOnPage();
    const col = this.index % COLS;
    if (dx < 0 && col === 0) {
      this.turn(-1);
      return;
    }
    if (dx > 0 && (col === COLS - 1 || this.index + 1 >= n)) {
      this.turn(1);
      return;
    }
    const next = this.index + dx + dy * COLS;
    if (next < 0 || next >= n) return;
    this.pick(next);
  }

  private refresh(): void {
    if (this.tab !== 'achievements') {
      this.descName.setText(t('ach.tab.stats'));
      this.descText.setText(tk('ach.statsHint'));
      return;
    }
    const save = saveManager.get();
    this.cards.forEach((c, k) => {
      const unlocked = save.achievements.includes(ACHIEVEMENTS[c.id].id);
      const selected = k === this.index;
      c.box.setStrokeStyle(selected ? 2 : 1, selected ? COLORS.yellow : unlocked ? COLORS.lightGreen : COLORS.gray, selected ? 1 : 0.6);
      c.name.setColor(hex(selected ? COLORS.yellow : unlocked ? COLORS.white : COLORS.gray));
    });
    const card = this.cards[this.index];
    if (!card) return;
    const a = ACHIEVEMENTS[card.id];
    const unlocked = save.achievements.includes(a.id);
    this.descName.setText(unlocked ? achievementName(a.id, a.name) : t('ach.locked'));
    this.descText.setText(achievementDesc(a.id, a.description));
  }

  update(): void {
    this.tick();
  }
}
