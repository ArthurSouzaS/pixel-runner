import Phaser from 'phaser';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, CENTER_X } from '../gfx/textures';
import { t } from '../i18n';
import { dailySeed, todayString } from '../logic/daily';
import { createRun, formatTimePrecise } from '../logic/score';
import { addShareButton } from '../systems/share';
import { saveManager } from '../systems/saveManager';
import { MenuList } from '../ui/MenuList';
import { pixelText } from '../ui/text';
import { addBackButton, drawPanel } from '../ui/Button';
import { createMenuBackdrop } from './menuBackdrop';

export interface DailySceneData {
  result?: { cleared: boolean; time: number; rank: number };
}

/** Desafio diário: a fase do dia, o placar local do dia e o histórico. */
export class DailyScene extends Phaser.Scene {
  private tick: () => void = () => {};

  constructor() {
    super('Daily');
  }

  create(data: DailySceneData = {}): void {
    const date = todayString();
    const state = saveManager.dailyToday(date);
    this.tick = createMenuBackdrop(this, 7);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.65).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    pixelText(this, cx, 18, t('daily.heading'), { size: 14, color: COLORS.yellow }).setOrigin(0.5);
    pixelText(this, cx, 36, t('daily.info', { date, seed: dailySeed(date), attempts: state.attempts }), { size: 8, color: COLORS.cyan }).setOrigin(0.5);

    if (data.result) {
      const r = data.result;
      const msg = r.cleared ? t('daily.yourTime', { time: formatTimePrecise(r.time) }) + (r.rank >= 0 ? `  ${t('daily.rank', { n: r.rank + 1 })}` : '') : t('daily.failed');
      pixelText(this, cx, 52, msg, { size: 8, color: r.cleared ? COLORS.lightGreen : COLORS.red }).setOrigin(0.5);
      if (r.cleared) {
        const time = formatTimePrecise(r.time);
        addShareButton(this, () => ({
          headline: r.rank === 0 ? t('share.head.record') : t('share.head.done'),
          detail: t('share.detail.daily', { date }),
          value: time,
          feat: t('share.feat.daily', { date, time }),
          color: '#a7f070',
        }));
      }
    }

    // Dois painéis com moldura: placar do dia e dias anteriores.
    const panels = this.add.graphics();
    drawPanel(panels, CENTER_X + 14, 62, 272, 120, 0x1a1c2c, 0.7, 0x566c86);
    drawPanel(panels, CENTER_X + 294, 62, 172, 120, 0x1a1c2c, 0.7, 0x566c86);
    pixelText(this, CENTER_X + 24, 69, t('daily.board'), { size: 8, color: COLORS.yellow });
    if (state.entries.length === 0) pixelText(this, CENTER_X + 24, 86, t('daily.noEntries'), { size: 8, color: COLORS.gray, wrap: 250 });
    state.entries.slice(0, 7).forEach((e, i) => {
      const highlight = data.result?.rank === i;
      const row = pixelText(this, CENTER_X + 24, 84 + i * 13, `${String(i + 1).padStart(2, ' ')}. ${e.name.padEnd(8, ' ')} ${formatTimePrecise(e.time)}`, {
        size: 8,
        color: highlight ? COLORS.lightGreen : COLORS.white,
      });
      // Moedas com o ícone (antes era um "12c" sem explicação).
      this.add.image(row.x + row.width + 12, row.y + 4, 'coin', 0);
      pixelText(this, row.x + row.width + 20, row.y, String(e.coins ?? 0), { size: 8, color: COLORS.yellow });
    });
    // Histórico
    pixelText(this, CENTER_X + 304, 69, t('daily.history'), { size: 8, color: COLORS.yellow });
    if (state.history.length === 0) pixelText(this, CENTER_X + 304, 86, '-', { size: 8, color: COLORS.gray });
    state.history.slice(0, 7).forEach((h, i) => pixelText(this, CENTER_X + 304, 84 + i * 13, `${h.date.slice(5)}  ${formatTimePrecise(h.time)}`, { size: 8, color: COLORS.gray }));

    new MenuList(this, cx, 200, [
      { label: t('daily.play'), action: () => this.scene.start('Level', { levelIndex: 0, run: createRun(0), infinite: { seed: dailySeed(date), room: 0, powerup: null, daily: date } }), variant: 'primary' },
      {
        label: () => t('daily.name', { name: saveManager.get().playerName }),
        action: () => {
          const name = window.prompt(t('daily.namePrompt'), saveManager.get().playerName);
          if (name) saveManager.setPlayerName(name);
        },
      },
    ], 17, 8);
    addBackButton(this, () => this.scene.start('Modes'));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Modes'));
  }

  update(): void {
    this.tick();
  }
}
