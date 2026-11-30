import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { type Quest, type QuestPeriod, msToNextDay, questDone, questProgress } from '../logic/quests';
import { saveManager } from '../systems/saveManager';
import { PixelButton } from '../ui/Button';
import { pixelText } from '../ui/text';

const ROW_H = 22;

/**
 * Missões diárias e semanais, no mesmo quadro de papel das missões da vila: descrição,
 * barra de progresso e botão de pegar o prêmio.
 */
export class QuestsScene extends Phaser.Scene {
  private from = 'Hub';
  private content!: Phaser.GameObjects.Container;
  private wallet!: Phaser.GameObjects.Text;

  constructor() {
    super('Quests');
  }

  create(data: { from?: string } = {}): void {
    this.from = data.from ?? 'Hub';
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x5e3a28).setOrigin(0);
    this.add.rectangle(8, 8, GAME_WIDTH - 16, GAME_HEIGHT - 16, 0xffcd75).setOrigin(0).setStrokeStyle(3, COLORS.ink);
    pixelText(this, GAME_WIDTH / 2, 22, t('quests.title'), { size: 14, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5);
    this.add.image(GAME_WIDTH - 66, 22, 'coin', 0);
    this.wallet = pixelText(this, GAME_WIDTH - 58, 22, '', { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0, 0.5);
    this.content = this.add.container(0, 0);
    const leave = (): void => {
      this.scene.start('MissionLog', { from: this.from });
    };
    new PixelButton(this, 18, GAME_HEIGHT - 16, t('common.backButton'), leave, { anchor: [0, 0.5], padY: 2 });
    this.input.keyboard?.on('keydown-ESC', leave);
    this.build();
    // Contagem até as próximas diárias.
    this.time.addEvent({ delay: 30000, loop: true, callback: () => this.build() });
  }

  private build(): void {
    this.content.removeAll(true);
    const q = saveManager.quests();
    const stats = saveManager.get().stats;
    this.wallet.setText(String(saveManager.get().wallet));
    const left = 20;
    const right = GAME_WIDTH - 20;
    const section = (y: number, period: QuestPeriod, list: Quest[]): number => {
      this.content.add(pixelText(this, left, y, t(`quests.${period}`), { size: 10, color: COLORS.red, strokeThickness: 0 }));
      if (period === 'daily') {
        const ms = msToNextDay(new Date());
        const h = Math.floor(ms / 3600000);
        const m = Math.floor((ms % 3600000) / 60000);
        this.content.add(pixelText(this, right, y + 2, t('quests.next', { h, m: String(m).padStart(2, '0') }), { size: 8, color: COLORS.purple, strokeThickness: 0 }).setOrigin(1, 0));
      }
      y += 16;
      list.forEach((quest, i) => {
        const ry = y + i * ROW_H;
        const done = questDone(quest, stats);
        const prog = questProgress(quest, stats);
        this.content.add(this.add.rectangle(left - 4, ry - 2, right - left + 8, ROW_H - 3, quest.claimed ? 0x257179 : 0xf4f4f4, quest.claimed ? 0.35 : 0.5).setOrigin(0));
        const textColor = quest.claimed ? 0x257179 : COLORS.ink;
        this.content.add(pixelText(this, left, ry + (ROW_H - 3) / 2 - 2, t(`quest.${quest.id}`, { n: quest.target }), { size: 8, color: textColor, strokeThickness: 0 }).setOrigin(0, 0.5));
        // Barra e números à direita, antes do botão.
        const btnW = 92;
        // Telas largas ganham barra maior; na de 480 o texto precisa do espaço.
        const barW = GAME_WIDTH >= 560 ? 90 : 50;
        const barX = right - btnW - 10 - barW;
        const barY = ry + (ROW_H - 3) / 2 - 2;
        this.content.add(this.add.rectangle(barX, barY, barW, 6, COLORS.ink, 0.25).setOrigin(0, 0.5));
        this.content.add(this.add.rectangle(barX, barY, Math.round((barW * prog) / quest.target), 6, done ? COLORS.green : COLORS.orange).setOrigin(0, 0.5));
        this.content.add(pixelText(this, barX - 6, barY, `${prog}/${quest.target}`, { size: 8, color: textColor, strokeThickness: 0 }).setOrigin(1, 0.5));
        const label = quest.claimed ? t('quests.claimed') : t('quests.claim', { n: quest.reward });
        const btn = new PixelButton(this, right, barY, label, () => this.claim(period, i), { anchor: [1, 0.5], size: 8, padY: 1, minWidth: btnW, variant: done && !quest.claimed ? 'accent' : 'secondary' });
        btn.setEnabled(done && !quest.claimed);
        this.content.add(btn);
      });
      return y + list.length * ROW_H + 6;
    };
    let y = 40;
    y = section(y, 'daily', q.daily);
    section(y, 'weekly', q.weekly);
  }

  private claim(period: QuestPeriod, index: number): void {
    const coins = saveManager.claimQuest(period, index);
    if (!coins) return;
    sfx.play('extraLife');
    this.cameras.main.flash(180, 255, 205, 117);
    this.build();
  }
}
