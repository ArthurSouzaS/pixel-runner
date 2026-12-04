import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { LEVELS } from '../levels';
import { RUSH_MIN_BOSSES, rushOrder } from '../logic/bossRush';
import { formatTimePrecise } from '../logic/score';
import { addShareButton } from '../systems/share';
import { saveManager } from '../systems/saveManager';
import { PixelButton, addBackButton, drawPanel } from '../ui/Button';
import { pixelText } from '../ui/text';
import type { LevelSceneData } from './LevelScene';
import { createMenuBackdrop } from './menuBackdrop';

type RushResult = { cleared: true; total: number; count: number; isPb: boolean } | { cleared: false; reached: number; count: number };

/** Arena dos Chefes: os chefes já vencidos, em sequência e contra o relógio. */
export class BossRushScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private order: number[] = [];

  constructor() {
    super('BossRush');
  }

  create(data: { result?: RushResult } = {}): void {
    this.tick = createMenuBackdrop(this, 13);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.7).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    const save = saveManager.get();
    this.order = rushOrder(LEVELS, save.bestTimes);
    const ready = this.order.length >= RUSH_MIN_BOSSES;
    pixelText(this, cx, 26, t('rush.title'), { size: 16, color: COLORS.yellow }).setOrigin(0.5);
    addBackButton(this, () => this.scene.start('Modes'));

    // Fileira de chefes: os vencidos com o rosto; os outros, um "?" apagado.
    const bosses = LEVELS.map((l, i) => ({ boss: l.boss, i })).filter((b) => b.boss);
    const panelW = Math.min(GAME_WIDTH - 24, 440);
    const g = this.add.graphics();
    drawPanel(g, cx - panelW / 2, 46, panelW, 44, COLORS.ink, 0.85, 0x566c86, 1);
    const step = Math.min(44, (panelW - 20) / bosses.length);
    bosses.forEach((b, k) => {
      const x = cx + (k - (bosses.length - 1) / 2) * step;
      const open = this.order.includes(b.i);
      if (open) this.add.image(x, 68, `boss-icon-${b.boss}`);
      else pixelText(this, x, 68, '?', { size: 12, color: COLORS.darkGray }).setOrigin(0.5);
    });

    const desc = pixelText(this, cx, 102, t('rush.desc'), { size: 8, color: COLORS.cyan, align: 'center', wrap: panelW - 10 }).setOrigin(0.5, 0).setLineSpacing(3);
    const best = save.bossRush[this.order.length];
    const recordY = desc.y + desc.height + 12;
    pixelText(this, cx, recordY, ready ? (best ? t('rush.best', { n: this.order.length, time: formatTimePrecise(best) }) : t('rush.noBest')) : t('rush.locked', { n: RUSH_MIN_BOSSES }), { size: 8, color: ready ? COLORS.white : COLORS.gray }).setOrigin(0.5);
    if (data.result) {
      const r = data.result;
      const text = r.cleared ? `${r.isPb ? t('rush.newPb') : t('rush.done')}  ${formatTimePrecise(r.total)}` : t('rush.reached', { n: r.reached + 1, total: r.count });
      pixelText(this, cx, recordY + 18, text, { size: 8, color: r.cleared ? (r.isPb ? COLORS.lightGreen : COLORS.yellow) : COLORS.orange }).setOrigin(0.5);
      if (r.cleared) {
        const time = formatTimePrecise(r.total);
        addShareButton(this, () => ({
          headline: t(r.isPb ? 'share.head.record' : 'share.head.done'),
          detail: t('share.detail.rush', { n: r.count }),
          value: time,
          feat: t('share.feat.rush', { n: r.count, time }),
          color: '#ffcd75',
        }), cx, recordY + 38, [0.5, 0.5]);
      }
    }

    const start = new PixelButton(this, cx, GAME_HEIGHT - 40, ready ? t('rush.start') : t('map.lockedTag'), () => this.start(), { variant: ready ? 'primary' : 'secondary', size: 10, padY: 5, minWidth: 120 });
    start.setEnabled(ready);
    this.input.keyboard?.on('keydown-ENTER', () => this.start());
    this.input.keyboard?.on('keydown-SPACE', () => this.start());
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Modes'));
    this.cameras.main.fadeIn(250, 26, 28, 44);
  }

  private start(): void {
    if (this.order.length < RUSH_MIN_BOSSES) return;
    sfx.unlock();
    sfx.play('confirm');
    this.cameras.main.fadeOut(300, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('Level', { levelIndex: this.order[0], mode: 'single', rush: { order: this.order, position: 0, segments: [] } } satisfies LevelSceneData),
    );
  }

  update(): void {
    this.tick();
  }
}
