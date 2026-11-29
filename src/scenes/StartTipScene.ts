import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { type StartTip, installStepsKey, startTipDuration, startTipFor } from '../logic/startTip';
import { deviceKind, installPrompt, isFullscreen, isStandalone, promptInstall } from '../systems/install';
import { PixelButton, drawPanel } from '../ui/Button';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { createMenuBackdrop } from './menuBackdrop';

/** Marca no save: o convite de instalar já foi mostrado neste aparelho. */
const INSTALL_TIP_SEEN = 'tip-install';

interface StartTipData {
  /** Aberta pelas Opções: sem contagem e volta para lá. */
  manual?: boolean;
  tip?: StartTip;
}

/**
 * Dica rápida ao abrir o jogo (poucos segundos, some sozinha):
 * no computador, jogar em tela cheia; no celular, instalar o atalho na tela inicial
 * (com o passo a passo do aparelho e onde instalar depois, se o jogador não quiser agora).
 */
export class StartTipScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private done = false;
  private manual = false;

  constructor() {
    super('StartTip');
  }

  create(data: StartTipData = {}): void {
    this.done = false;
    this.manual = !!data.manual;
    const kind = deviceKind();
    let tip = data.tip ?? startTipFor(kind, isStandalone(), isFullscreen());
    // No celular o convite de instalar só aparece na primeira vez (depois fica nas Opções).
    if (tip === 'install' && !this.manual && saveManager.get().storySeen.includes(INSTALL_TIP_SEEN)) tip = null;
    if (!tip) {
      this.scene.start('Menu', { intro: true });
      return;
    }
    if (tip === 'install' && !this.manual) saveManager.markStory(INSTALL_TIP_SEEN);
    this.tick = createMenuBackdrop(this, 0);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.6).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    const panelW = Math.min(GAME_WIDTH - 32, 420);
    const g = this.add.graphics();
    drawPanel(g, cx - panelW / 2, 34, panelW, 190, COLORS.ink, 0.92, COLORS.yellow, 2);

    pixelText(this, cx, 48, t('tip.title'), { size: 8, color: COLORS.gray }).setOrigin(0.5);
    this.drawIcon(cx, 80, tip);
    pixelText(this, cx, 116, t(tip === 'fullscreen' ? 'tip.fullscreen.title' : 'tip.install.title'), { size: 12, color: COLORS.yellow }).setOrigin(0.5);
    pixelText(this, cx, 136, t(tip === 'fullscreen' ? 'tip.fullscreen.body' : 'tip.install.body'), { size: 8, align: 'center', wrap: panelW - 24 }).setOrigin(0.5, 0).setLineSpacing(3);

    // Passo a passo (celular) ou atalho de teclado (computador).
    const steps = pixelText(this, cx, 164, '', { size: 8, color: COLORS.cyan, align: 'center', wrap: panelW - 24 }).setOrigin(0.5, 0).setLineSpacing(3);
    if (tip === 'install' && !this.manual) pixelText(this, cx, GAME_HEIGHT - 12, t('tip.install.later'), { size: 8, color: COLORS.gray, align: 'center', wrap: GAME_WIDTH - 20 }).setOrigin(0.5);

    const primary = new PixelButton(this, cx + 6, 204, '', () => this.primary(tip), { variant: 'primary', anchor: [0, 0.5], minWidth: 96 });
    new PixelButton(this, cx - 6, 204, t(this.manual ? 'common.back' : tip === 'install' ? 'tip.close' : 'tip.notNow'), () => this.finish(), { anchor: [1, 0.5], minWidth: 96 });
    const refresh = (): void => {
      if (tip === 'fullscreen') {
        steps.setText(t('tip.fullscreen.keys'));
        primary.setLabel(t('tip.fullscreen.button'));
      } else {
        const canPrompt = !!installPrompt.event;
        steps.setText(t(installStepsKey(kind, canPrompt)));
        primary.setLabel(t(canPrompt ? 'tip.install.button' : 'tip.ok')).setVariant('primary');
      }
    };
    refresh();
    // O convite de instalação do navegador pode chegar alguns instantes depois.
    this.time.addEvent({ delay: 300, loop: true, callback: refresh });

    // Contagem (só no computador): some sozinha em poucos segundos. No celular fica até o
    // jogador escolher instalar ou fechar.
    if (!this.manual && tip === 'fullscreen') {
      const duration = startTipDuration(tip);
      const barW = panelW - 4;
      const bar = this.add.rectangle(cx - barW / 2, 222, barW, 2, COLORS.yellow).setOrigin(0, 0.5);
      this.tweens.add({ targets: bar, scaleX: 0, duration, onComplete: () => this.finish() });
    }

    this.input.keyboard?.on('keydown-ENTER', () => this.primary(tip));
    this.input.keyboard?.on('keydown-SPACE', () => this.primary(tip));
    this.input.keyboard?.on('keydown-ESC', () => this.finish());
  }

  update(): void {
    if (!this.done) this.tick();
  }

  private primary(tip: StartTip): void {
    if (this.done) return;
    sfx.play('confirm');
    if (tip === 'fullscreen') {
      // Precisa vir de um clique/tecla: o navegador só deixa entrar em tela cheia assim.
      try {
        if (!this.scale.isFullscreen) this.scale.startFullscreen();
      } catch {
        // Sem suporte: o F11 continua valendo.
      }
      this.finish();
      return;
    }
    if (installPrompt.event) void promptInstall().finally(() => this.finish());
    else this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.tweens.killAll();
    this.cameras.main.fadeOut(220, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.manual ? this.scene.start('Options') : this.scene.start('Menu', { intro: true }));
  }

  /** Ícone desenhado: monitor com setas de expandir, ou celular com o atalho do jogo. */
  private drawIcon(x: number, y: number, tip: StartTip): void {
    const g = this.add.graphics();
    if (tip === 'fullscreen') {
      g.fillStyle(COLORS.white).fillRect(x - 26, y - 18, 52, 32);
      g.fillStyle(0x29366f).fillRect(x - 23, y - 15, 46, 26);
      g.fillStyle(COLORS.white).fillRect(x - 4, y + 14, 8, 5).fillRect(x - 12, y + 19, 24, 3);
      // Quatro cantos "abrindo".
      g.fillStyle(COLORS.yellow);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = x + sx * 14;
        const cy = y - 2 + sy * 7;
        g.fillRect(cx - (sx < 0 ? 0 : 6), cy - (sy < 0 ? 0 : 1), 7, 2);
        g.fillRect(cx - (sx < 0 ? 0 : 1), cy - (sy < 0 ? 0 : 6), 2, 7);
      }
    } else {
      g.fillStyle(COLORS.white).fillRect(x - 13, y - 22, 26, 44);
      g.fillStyle(0x29366f).fillRect(x - 11, y - 18, 22, 34);
      g.fillStyle(COLORS.white).fillRect(x - 3, y + 18, 6, 2);
      // O Pix como ícone do app, com um "+" pulando.
      this.add.image(x, y - 2, 'pix', 0).setScale(1);
      const plus = pixelText(this, x + 20, y - 10, '+', { size: 12, color: COLORS.lightGreen }).setOrigin(0.5);
      this.tweens.add({ targets: plus, y: y - 14, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
}
