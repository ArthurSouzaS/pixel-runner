import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t, tk } from '../i18n';
import { MISSIONS, type Mission, missionStatus, objectiveTarget } from '../logic/missions';
import { NPCS } from '../story/story';
import { saveManager } from '../systems/saveManager';
import { claimableCount } from '../logic/quests';
import { pixelText } from '../ui/text';
import { PixelButton } from '../ui/Button';

/** Altura da linha (encolhe se um dia houver missões demais para caber acima da caixa). */
const ROW_H = Math.min(13, Math.floor((186 - 6 - 40) / Math.max(1, MISSIONS.length)));
const LIST_Y = 40;
const BOX_Y = 186;

/** Cor da linha: concluídas em verde-escuro, prontas para entregar em roxo, o resto em preto. */
function rowColor(status: string): number {
  return status === 'claimed' ? 0x257179 : status === 'done' ? COLORS.purple : COLORS.ink;
}

/**
 * Quadro de missões: uma linha por missão (título e recompensa) e, embaixo, os detalhes
 * da missão escolhida — tudo em tamanho de leitura (antes o status vinha em letra miúda).
 */
export class MissionLogScene extends Phaser.Scene {
  private rows: Phaser.GameObjects.Text[] = [];
  private missions: Mission[] = [];
  private index = 0;
  private detail!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private cursor!: Phaser.GameObjects.Text;

  constructor() {
    super('MissionLog');
  }

  create(data: { from?: string } = {}): void {
    const back = data.from ?? 'Hub';
    saveManager.quests();
    const save = saveManager.get();
    this.rows = [];
    this.index = 0;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x5e3a28).setOrigin(0);
    this.add.rectangle(8, 8, GAME_WIDTH - 16, GAME_HEIGHT - 16, 0xffcd75).setOrigin(0).setStrokeStyle(3, COLORS.ink);
    pixelText(this, GAME_WIDTH / 2, 22, t('mission.log.title'), { size: 14, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5);
    // Diárias e semanais (com "!" quando há prêmio para pegar).
    const ready = claimableCount(saveManager.quests(), saveManager.get().stats);
    new PixelButton(this, GAME_WIDTH - 16, 22, `${ready > 0 ? '! ' : ''}${t('quests.button')}`, () => this.scene.start('Quests', { from: back }), { anchor: [1, 0.5], size: 8, padY: 2, variant: ready > 0 ? 'accent' : 'secondary' });
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.scene.start('Quests', { from: back });
    });

    // Ordem: pronta para entregar, em andamento, disponível e, por último, as já concluídas.
    const order: Record<string, number> = { done: 0, active: 1, available: 2, claimed: 3 };
    this.missions = MISSIONS.filter((m) => missionStatus(save.missions, m, save.unlockedLevels) !== 'locked')
      .map((m, i) => ({ m, i, rank: order[missionStatus(save.missions, m, save.unlockedLevels)] ?? 2 }))
      .sort((a, b) => a.rank - b.rank || a.i - b.i)
      .map((e) => e.m);
    if (this.missions.length === 0) {
      pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, t('mission.log.empty'), { size: 8, color: COLORS.ink, strokeThickness: 0, wrap: 400, align: 'center' }).setOrigin(0.5);
    }
    this.cursor = pixelText(this, 16, 0, '>', { size: 8, color: COLORS.red, strokeThickness: 0 }).setVisible(this.missions.length > 0);
    this.missions.forEach((m, i) => {
      const y = LIST_Y + i * ROW_H;
      const status = missionStatus(save.missions, m, save.unlockedLevels);
      const mark = status === 'claimed' ? '+' : status === 'done' ? '!' : m.type === 'main' ? '*' : '-';
      // Concluídas ficam no fim da lista, em verde, com "(concluída)".
      const title = status === 'claimed' ? `${t(`mission.${m.id}.title`)} ${t('mission.log.claimedTag')}` : t(`mission.${m.id}.title`);
      const row = pixelText(this, 28, y, `${mark} ${title}`, { size: 8, color: rowColor(status), strokeThickness: 0 }).setInteractive({ useHandCursor: true });
      row.setData('status', status);
      row.on('pointerdown', () => this.select(i));
      this.rows.push(row);
      const reward = t('mission.rewardShort', { coins: m.reward.coins }) + (m.reward.skin ? ' + skin' : '');
      pixelText(this, GAME_WIDTH - 20, y, reward, { size: 8, color: rowColor(status), strokeThickness: 0 }).setOrigin(1, 0);
    });

    // Caixa de detalhes da missão escolhida.
    this.add.rectangle(16, BOX_Y, GAME_WIDTH - 32, 58, 0xf4f4f4, 0.55).setOrigin(0).setStrokeStyle(1, COLORS.ink);
    this.status = pixelText(this, 22, BOX_Y + 5, '', { size: 8, color: COLORS.purple, strokeThickness: 0 });
    this.detail = pixelText(this, 22, BOX_Y + 19, '', { size: 8, color: COLORS.ink, strokeThickness: 0, wrap: GAME_WIDTH - 48 }).setLineSpacing(3);

    pixelText(this, GAME_WIDTH - 20, GAME_HEIGHT - 16, tk('mission.hint'), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(1, 0.5);
    const leave = (): void => {
      this.scene.start(back);
    };
    new PixelButton(this, 18, GAME_HEIGHT - 16, t('common.backButton'), leave, { anchor: [0, 0.5], padY: 2 });
    const kb = this.input.keyboard;
    kb?.on('keydown-ESC', leave);
    kb?.on('keydown-ENTER', leave);
    for (const k of ['keydown-UP', 'keydown-W']) kb?.on(k, () => this.select(this.index - 1));
    for (const k of ['keydown-DOWN', 'keydown-S']) kb?.on(k, () => this.select(this.index + 1));
    this.refresh();
  }

  private select(i: number): void {
    if (this.missions.length === 0) return;
    const next = Phaser.Math.Clamp(i, 0, this.missions.length - 1);
    if (next === this.index) return;
    this.index = next;
    sfx.play('select');
    this.refresh();
  }

  private refresh(): void {
    const m = this.missions[this.index];
    if (!m) return;
    const save = saveManager.get();
    const status = missionStatus(save.missions, m, save.unlockedLevels);
    const npc = t(NPCS[m.giver].nameKey);
    this.rows.forEach((r, i) => r.setColor(hex(i === this.index ? COLORS.red : rowColor(r.getData('status') as string))));
    this.cursor.setY(LIST_Y + this.index * ROW_H);
    const kind = m.type === 'main' ? t('mission.log.main') : t('mission.log.side');
    let line = t(`mission.status.${status}`, { npc });
    if (status === 'active') line = `${t('mission.status.active')} ${save.missions.missions[m.id].progress}/${objectiveTarget(m.objective)}`;
    this.status.setText(`${kind}  ·  ${line}`);
    this.detail.setText(t(`mission.${m.id}.offer`));
  }
}
