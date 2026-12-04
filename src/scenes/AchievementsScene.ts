import Phaser from 'phaser';
import { t, tk } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, CENTER_X } from '../gfx/textures';
import { ACHIEVEMENTS, achievementProgress } from '../logic/achievements';
import { STAT_LABELS, formatStat } from '../logic/stats';
import { barFractions, worldStat } from '../logic/worldStats';
import { countStars, totalStars } from '../logic/stars';
import { LEVELS_PER_WORLD, WORLDS } from '../levels';
import { isLevelUnlocked } from '../logic/progress';
import { addShareButton } from '../systems/share';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { PixelButton, drawPanel } from '../ui/Button';
import { achievementDesc, achievementName, statLabel, worldName } from '../i18n/data';
import { createMenuBackdrop } from './menuBackdrop';

type Tab = 'achievements' | 'stats' | 'worlds';
const TABS: Tab[] = ['achievements', 'stats', 'worlds'];

/** Métricas do gráfico de mundos (← → trocam). */
type WorldMetric = 'time' | 'deaths' | 'coins' | 'clears' | 'stars';
const METRICS: WorldMetric[] = ['time', 'deaths', 'coins', 'clears', 'stars'];
const METRIC_COLORS: Record<WorldMetric, number> = { time: COLORS.cyan, deaths: COLORS.red, coins: COLORS.yellow, clears: COLORS.lightGreen, stars: COLORS.orange };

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
  private metric = 0;
  private page = 0;
  /** Índice dentro da página. */
  private index = 0;
  private content!: Phaser.GameObjects.Container;
  private tabs: Phaser.GameObjects.Text[] = [];
  private cards: { g: Phaser.GameObjects.Graphics; x: number; y: number; name: Phaser.GameObjects.Text; id: number }[] = [];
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
    // Abas lado a lado, com a mesma folga entre elas.
    let tabX = 14;
    [t('ach.tab.ach'), t('ach.tab.stats'), t('ach.tab.worlds')].forEach((label, i) => {
      const tab = pixelText(this, tabX, 7, label, { size: 10 }).setInteractive({ useHandCursor: true });
      tab.on('pointerdown', () => this.setTab(TABS[i]));
      this.tabs.push(tab);
      tabX += tab.width + 22;
    });
    new PixelButton(this, GAME_WIDTH - 8, 12, t('common.backButton'), () => this.scene.start('Menu'), { anchor: [1, 0.5], padY: 2 });
    // Compartilhar o progresso (estrelas, conquistas e fase mais longe), à esquerda das setas de página.
    addShareButton(this, () => {
      const save = saveManager.get();
      const stars = totalStars(save.stars);
      const ach = achievementProgress(save.achievements).done;
      return {
        headline: t('share.head.progress'),
        detail: t('share.detail.progress', { ach, lv: Math.min(save.unlockedLevels, LEVELS_PER_WORLD * WORLDS.length) }),
        value: `${stars} / ${LEVELS_PER_WORLD * WORLDS.length * 3}`,
        feat: t('share.feat.progress', { stars, ach }),
        stars: 3,
        color: '#ffcd75',
      };
    }, CENTER_X + 480 - 20 - 70 - 22, 37, [1, 0.5]);

    // Troca de página (tocável)
    const navX = CENTER_X + 480 - 20;
    const arrow = (x: number, label: string, dir: number) => new PixelButton(this, x, 37, label, () => this.turn(dir), { size: 10, padX: 6, padY: 1 });
    arrow(navX - 70, '<', -1);
    this.pageText = pixelText(this, navX - 35, 36, '', { size: 8, color: COLORS.white }).setOrigin(0.5);
    arrow(navX, '>', 1);

    this.content = this.add.container(0, 0);
    // Painel de baixo: nome em destaque e descrição
    this.add.rectangle(0, GAME_HEIGHT - 50, GAME_WIDTH, 50, COLORS.ink, 0.92).setOrigin(0);
    this.add.rectangle(0, GAME_HEIGHT - 50, GAME_WIDTH, 1, 0x566c86).setOrigin(0);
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
      this.cycleTab();
    });
    kb?.on('keydown-Q', () => this.setTab('achievements'));
    kb?.on('keydown-E', () => this.setTab('stats'));
    kb?.on('keydown-R', () => this.setTab('worlds'));
    kb?.on('keydown-ESC', () => this.scene.start('Menu'));
    kb?.on('keydown-ENTER', () => this.cycleTab());
    this.setTab('achievements', true);
  }

  private cycleTab(): void {
    this.setTab(TABS[(TABS.indexOf(this.tab) + 1) % TABS.length]);
  }

  private get perPage(): number {
    return this.tab === 'achievements' ? ACH_PER_PAGE : STATS_PER_PAGE;
  }

  private get total(): number {
    if (this.tab === 'worlds') return this.perPage;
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
    this.tabs.forEach((t, i) => t.setColor(hex(TABS[i] === tab ? COLORS.yellow : COLORS.gray)));
    this.build();
  }

  private turn(dir: number): void {
    if (this.tab === 'worlds') {
      // No gráfico de mundos as setas trocam a métrica.
      this.metric = Phaser.Math.Wrap(this.metric + dir, 0, METRICS.length);
      sfx.play('select');
      this.build();
      return;
    }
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
    if (this.tab === 'worlds') {
      this.buildWorlds();
      this.refresh();
      return;
    }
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
        // Moldura desenhada com retângulos cheios: com traço de 1 px alguns lados sumiam.
        const g = this.add.graphics();
        const hit = this.add.zone(x, y, CARD_W, 27).setOrigin(0).setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => this.pick(k));
        const icon = this.add.image(x + 14, y + 13, unlocked ? 'star' : 'lock').setScale(2);
        const name = pixelText(this, x + 30, y + 9, unlocked ? achievementName(a.id, a.name) : '???', { size: 8, color: unlocked ? COLORS.white : COLORS.gray });
        this.content.add([g, hit, icon, name]);
        this.cards.push({ g, x, y, name, id });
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
    if (this.tab !== 'achievements') {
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
    if (this.tab === 'worlds') return;
    if (this.tab !== 'achievements') {
      this.descName.setText(t('ach.tab.stats'));
      this.descText.setText(tk('ach.statsHint'));
      return;
    }
    const save = saveManager.get();
    this.cards.forEach((c, k) => {
      const unlocked = save.achievements.includes(ACHIEVEMENTS[c.id].id);
      const selected = k === this.index;
      c.g.clear();
      drawPanel(c.g, c.x, c.y, CARD_W, 27, unlocked ? 0x257179 : 0x333c57, unlocked ? 0.6 : 0.55, selected ? COLORS.yellow : unlocked ? COLORS.lightGreen : 0x566c86, selected ? 2 : 1);
      c.name.setColor(hex(selected ? COLORS.yellow : unlocked ? COLORS.white : COLORS.gray));
    });
    const card = this.cards[this.index];
    if (!card) return;
    const a = ACHIEVEMENTS[card.id];
    const unlocked = save.achievements.includes(a.id);
    this.descName.setText(unlocked ? achievementName(a.id, a.name) : t('ach.locked'));
    this.descText.setText(achievementDesc(a.id, a.description));
  }

  /** Valor de uma métrica num mundo (estrelas vêm das fases do mundo). */
  private metricValue(metric: WorldMetric, world: number): number {
    const save = saveManager.get();
    if (metric === 'stars') {
      const first = WORLDS[world - 1].firstLevel;
      let n = 0;
      for (let i = first; i < first + LEVELS_PER_WORLD; i++) n += countStars(save.stars.levels[i] ?? 0);
      return n;
    }
    return worldStat(save.worldStats, world)[metric];
  }

  private formatMetric(metric: WorldMetric, value: number): string {
    if (metric === 'time') return formatStat('playSeconds', value);
    if (metric === 'clears') return String(Math.floor(value));
    if (metric === 'stars') return `${value}/${LEVELS_PER_WORLD * 3}`;
    return String(Math.floor(value));
  }

  /** Gráfico de barras: um mundo por linha, na métrica escolhida. */
  private buildWorlds(): void {
    const save = saveManager.get();
    const metric = METRICS[this.metric];
    const color = METRIC_COLORS[metric];
    this.pageText.setText(`${this.metric + 1}/${METRICS.length}`);
    this.content.add(pixelText(this, Math.round((GAME_WIDTH - Math.min(GAME_WIDTH - 24, 600)) / 2), 31, t(`ach.metric.${metric}`), { size: 8, color }));
    const values = WORLDS.map((w) => this.metricValue(metric, w.id));
    // Estrelas: barra em relação ao máximo possível (15), não ao melhor mundo.
    const fractions = metric === 'stars' ? values.map((v) => v / (LEVELS_PER_WORLD * 3)) : barFractions(values);
    // Largura toda da tela (até 600) nas telas largas; colunas medidas pelo maior nome/valor.
    const w = Math.min(GAME_WIDTH - 24, 600);
    const left = Math.round((GAME_WIDTH - w) / 2);
    const rowH = Math.min(16, Math.floor((GAME_HEIGHT - 50 - (TOP + 4) - 2) / WORLDS.length));
    const names = WORLDS.map((world) => (isLevelUnlocked(world.firstLevel, save.unlockedLevels) ? `${world.id} ${worldName(world.id, world.name)}` : `${world.id} ???`));
    const texts = values.map((v) => this.formatMetric(metric, v));
    const measure = (str: string): number => {
      const probe = pixelText(this, 0, 0, str, { size: 8 });
      const width = probe.width;
      probe.destroy();
      return width;
    };
    const labelW = Math.min(190, Math.max(...names.map(measure)) + 14);
    const valueW = Math.max(...texts.map(measure)) + 14;
    const barX = left + labelW;
    const barW = w - labelW - valueW;
    WORLDS.forEach((world, k) => {
      const y = TOP + 4 + k * rowH;
      const open = isLevelUnlocked(world.firstLevel, save.unlockedLevels);
      this.content.add(this.add.rectangle(left, y, w, rowH - 2, k % 2 ? 0x29366f : 0x333c57, 0.6).setOrigin(0));
      this.content.add(pixelText(this, left + 6, y + (rowH - 2) / 2, names[k], { size: 8, color: open ? COLORS.white : COLORS.gray }).setOrigin(0, 0.5));
      this.content.add(this.add.rectangle(barX, y + (rowH - 2) / 2, barW, 6, COLORS.ink, 0.8).setOrigin(0, 0.5));
      const fill = this.add.rectangle(barX, y + (rowH - 2) / 2, Math.max(fractions[k] > 0 ? 2 : 0, Math.round(barW * fractions[k])), 6, color).setOrigin(0, 0.5);
      this.content.add(fill);
      // As barras crescem ao abrir/trocar a métrica.
      fill.scaleX = 0;
      this.tweens.add({ targets: fill, scaleX: 1, duration: 320, delay: k * 25, ease: 'Quad.easeOut' });
      this.content.add(pixelText(this, left + w - 6, y + (rowH - 2) / 2, texts[k], { size: 8, color: values[k] > 0 ? color : COLORS.gray }).setOrigin(1, 0.5));
    });
    const total = values.reduce((a, b) => a + b, 0);
    const best = values.indexOf(Math.max(...values));
    this.descName.setText(t(`ach.metric.${metric}`));
    this.descText.setText(
      total > 0
        ? t('ach.worlds.summary', { total: this.formatMetric(metric, total).replace(`/${LEVELS_PER_WORLD * 3}`, `/${LEVELS_PER_WORLD * 3 * WORLDS.length}`), world: worldName(WORLDS[best].id, WORLDS[best].name) })
        : tk('ach.worlds.hint'),
    );
  }

  update(): void {
    this.tick();
  }
}
