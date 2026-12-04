import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import type { GameMode } from '../input/controls';
import { createRun, formatScore } from '../logic/score';
import type { InfiniteEntry } from '../logic/powerups';
import { randomSeed } from '../logic/procgen';
import { t } from '../i18n';
import { addShareButton } from '../systems/share';
import { saveManager } from '../systems/saveManager';
import { MenuList } from '../ui/MenuList';
import { drawPanel } from '../ui/Button';
import { pixelText } from '../ui/text';
import { createMenuBackdrop } from './menuBackdrop';

export interface GameOverData {
  victory: boolean;
  score: number;
  levelIndex: number;
  isNewRecord: boolean;
  mode?: GameMode;
  /** Corrida: jogador vencedor (1 ou 2) e a textura dele. */
  winner?: number;
  winnerTexture?: string;
  /** Resultado de uma corrida do Infinito. */
  infinite?: InfiniteEntry & { rank: number };
}

/** Tela de fim de jogo (derrota ou vitória). */
export class GameOverScene extends Phaser.Scene {
  private tick: () => void = () => {};

  constructor() {
    super('GameOver');
  }

  create(data: GameOverData): void {
    const cx = GAME_WIDTH / 2;
    if (data.mode === 'race') {
      this.createRaceResult(data);
      return;
    }
    if (data.infinite) {
      this.createInfiniteResult(data.infinite);
      return;
    }
    this.tick = createMenuBackdrop(this, data.victory ? 0 : 4);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, data.victory ? 0.35 : 0.6).setOrigin(0);
    this.cameras.main.fadeIn(400, 26, 28, 44);

    if (data.victory) {
      sfx.play('victory');
      const confetti = this.add.particles(0, -10, 'px4', {
        x: { min: 0, max: GAME_WIDTH },
        lifespan: 4000,
        speedY: { min: 30, max: 80 },
        speedX: { min: -20, max: 20 },
        rotate: { min: 0, max: 360 },
        frequency: 60,
        tint: [0xffcd75, 0x38b764, 0x41a6f6, 0xb13e53, 0xf4f4f4],
      });
      confetti.setDepth(5);
      // Ao lado dos botões (no meio, pulando, cobria o último).
      const pix = this.add.sprite(cx - 150, GAME_HEIGHT - 40, 'pix').setScale(2);
      this.tweens.add({ targets: pix, y: pix.y - 24, duration: 350, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    }

    const title = pixelText(this, cx, 52, data.victory ? t('over.victory') : t('over.gameOver'), {
      size: 26,
      color: data.victory ? COLORS.yellow : COLORS.red,
      strokeThickness: 6,
    }).setOrigin(0.5);
    title.setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.easeOut' });

    // Vitória depois do Mundo 4 (cooperativo) ou do final da história (Eclipse).
    const subtitle = data.victory ? t(data.levelIndex >= 19 ? 'over.savedAll' : 'over.saved') : t('over.reached', { n: data.levelIndex + 1 });
    pixelText(this, cx, 84, subtitle, { size: 8 }).setOrigin(0.5);
    // Cartão com os pontos (antes eram textos soltos sobre o cenário).
    drawPanel(this.add.graphics(), cx - 118, 96, 236, data.isNewRecord ? 54 : 38, COLORS.ink, 0.72, 0x566c86);
    pixelText(this, cx, 106, t('over.points', { score: formatScore(data.score) }), { size: 10 }).setOrigin(0.5);
    pixelText(this, cx, 122, t('over.record', { score: formatScore(saveManager.get().highScore) }), { size: 10, color: COLORS.cyan }).setOrigin(0.5);

    if (data.isNewRecord) {
      const record = pixelText(this, cx, 140, t('common.newRecord'), { size: 10, color: COLORS.lightGreen }).setOrigin(0.5);
      this.tweens.add({ targets: record, alpha: 0.2, duration: 300, yoyo: true, repeat: -1 });
    }
    if (data.isNewRecord || data.victory) {
      addShareButton(this, () => ({
        headline: t(data.isNewRecord ? 'share.head.record' : 'share.head.done'),
        detail: t('share.detail.score'),
        value: formatScore(data.score),
        feat: t('share.feat.score', { score: formatScore(data.score) }),
        color: '#a7f070',
      }));
    }

    const retryLevel = data.victory ? 0 : data.levelIndex;
    new MenuList(this, cx, 170, [
      { label: data.victory ? t('over.playAgain') : t('over.retry'), action: () => this.scene.start('Level', { levelIndex: retryLevel, mode: data.mode ?? 'single' }), variant: 'primary' },
      { label: t('over.map'), action: () => this.scene.start('WorldMap') },
      { label: t('over.menu'), action: () => this.scene.start('Menu') },
    ]);
  }

  private createInfiniteResult(e: InfiniteEntry & { rank: number }): void {
    const cx = GAME_WIDTH / 2;
    this.tick = createMenuBackdrop(this, 12);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.6).setOrigin(0);
    sfx.play('gameOver');
    pixelText(this, cx, 40, t('infinite.result'), { size: 18, color: COLORS.yellow, strokeThickness: 5 }).setOrigin(0.5);
    drawPanel(this.add.graphics(), cx - 118, 64, 236, 78, COLORS.ink, 0.72, 0x566c86);
    pixelText(this, cx, 76, t('infinite.resultRooms', { n: e.rooms }), { size: 10 }).setOrigin(0.5);
    pixelText(this, cx, 94, `${formatScore(e.score)}`, { size: 10, color: COLORS.cyan }).setOrigin(0.5);
    if (e.rank >= 0) pixelText(this, cx, 112, t('infinite.rank', { n: e.rank + 1 }), { size: 8, color: COLORS.lightGreen }).setOrigin(0.5);
    const share = pixelText(this, cx, 132, t('infinite.share', { seed: e.seed }), { size: 8, color: COLORS.white }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    share.on('pointerdown', () => navigator.clipboard?.writeText(e.seed).catch(() => undefined));
    addShareButton(this, () => ({
      headline: e.rank === 0 ? t('share.head.record') : t('infinite.result'),
      detail: t('share.detail.infinite', { n: e.rooms }),
      value: formatScore(e.score),
      feat: t('share.feat.infinite', { n: e.rooms, score: formatScore(e.score) }),
      color: '#ffcd75',
    }));
    new MenuList(this, cx, 170, [
      { label: t('infinite.retry'), action: () => this.scene.start('Level', { levelIndex: 0, run: createRun(0), infinite: { seed: e.seed, room: 0, powerup: null } }), variant: 'primary' },
      { label: t('infinite.newRun'), action: () => this.scene.start('Level', { levelIndex: 0, run: createRun(0), infinite: { seed: randomSeed(), room: 0, powerup: null } }) },
      { label: t('over.menu'), action: () => this.scene.start('Menu') },
    ]);
  }

  private createRaceResult(data: GameOverData): void {
    const cx = GAME_WIDTH / 2;
    this.tick = createMenuBackdrop(this, 0);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.45).setOrigin(0);
    sfx.play('victory');
    const color = data.winner === 1 ? COLORS.lightGreen : COLORS.cyan;
    const title = pixelText(this, cx, 60, t('level.winner', { n: data.winner ?? 1 }), { size: 18, color, strokeThickness: 5 }).setOrigin(0.5);
    title.setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.easeOut' });
    const key = data.winnerTexture ?? 'pix';
    const pix = this.add.sprite(cx, 112, this.textures.exists(key) ? key : 'pix', 0).setScale(3);
    this.tweens.add({ targets: pix, y: 100, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    const next = Math.min(data.levelIndex + 1, saveManager.get().unlockedLevels - 1);
    new MenuList(this, cx, 170, [
      { label: t('over.rematch'), action: () => this.scene.start('Level', { levelIndex: data.levelIndex, mode: 'race' }), variant: 'primary' },
      { label: t('over.nextLevel'), action: () => this.scene.start('Level', { levelIndex: next, mode: 'race' }), enabled: () => next !== data.levelIndex },
      { label: t('over.menu'), action: () => this.scene.start('Menu') },
    ]);
  }

  update(): void {
    this.tick();
  }
}
