import Phaser from 'phaser';
import { screenPoint } from '../gfx/renderScale';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { gamepads } from '../input/gamepad';
import { usingTouch } from '../input/touchState';
import { type VolumeChannel, volumeBar } from '../logic/audioSettings';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { addBackButton } from '../ui/Button';
import { PERF_MODES } from '../logic/performance';
import { perfMode, setPerfMode } from '../systems/performance';
import { t, tk } from '../i18n';
import { deviceKind, installPrompt, isStandalone, promptInstall } from '../systems/install';
import { createMenuBackdrop } from './menuBackdrop';
import { DevTapCounter } from '../logic/devMode';
import { devSettings, setDev } from '../systems/devMode';

interface Row {
  label: () => string;
  /** Setas esquerda/direita (volume). */
  adjust?: (dir: 1 | -1) => void;
  activate?: () => void;
}

/** Opções: volume geral, música e efeitos, som ligado/desligado e controles. */
export class OptionsScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private rows: Row[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private index = 0;
  private controls!: Phaser.GameObjects.Container;
  private padText!: Phaser.GameObjects.Text;
  private padFrame = 0;

  constructor() {
    super('Options');
  }

  create(): void {
    this.tick = createMenuBackdrop(this, 5);
    this.index = 0;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.6).setOrigin(0);
    const title = pixelText(this, GAME_WIDTH / 2, 26, t('options.title'), { size: 16, color: COLORS.yellow }).setOrigin(0.5);
    // Escondido: 7 toques seguidos no título revelam o menu do desenvolvedor.
    const taps = new DevTapCounter();
    title.setInteractive().on('pointerdown', () => {
      if (!taps.tap(this.time.now) || devSettings().enabled) return;
      setDev({ enabled: true });
      sfx.play('extraLife');
      const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
      toast?.notify?.(t('dev.title'), t('dev.unlocked'), 'star');
      this.scene.restart();
    });

    const volumeRow = (channel: VolumeChannel, name: string): Row => ({
      label: () => `${name.padEnd(13, ' ')} < ${volumeBar(saveManager.get().volumes[channel])} >`,
      adjust: (dir) => {
        saveManager.changeVolume(channel, dir);
        sfx.play(channel === 'music' ? 'select' : 'coin');
      },
    });
    this.rows = [
      volumeRow('master', t('options.master')),
      volumeRow('music', t('options.music')),
      volumeRow('sfx', t('options.sfx')),
      { label: () => t('common.sound', { state: sfx.isMuted() ? t('common.off') : t('common.on') }), activate: () => saveManager.toggleMute(), adjust: () => saveManager.toggleMute() },
      {
        // Desempenho: automático (decide pelo aparelho), leve (celulares simples) ou bonito.
        label: () => t('options.perf', { mode: t(`options.perf.${perfMode()}`) }),
        adjust: (dir) => this.cyclePerf(dir),
        activate: () => this.cyclePerf(1),
      },
      { label: () => t('options.access'), activate: () => this.scene.start('Accessibility') },
      // Instalar: o convite do navegador quando houver; senão, o passo a passo do aparelho.
      ...(!isStandalone() && (installPrompt.event || deviceKind() !== 'desktop')
        ? [{ label: () => t('options.installShortcut'), activate: () => (installPrompt.event ? void promptInstall().then(() => this.scene.restart()) : this.scene.start('StartTip', { manual: true, tip: 'install' })) }]
        : []),
      { label: () => t('options.gamepad'), activate: () => this.scene.start('Gamepad', { back: 'Options' }) },
      { label: () => t('options.controls'), activate: () => this.toggleControls(true) },
      { label: () => t('options.saves'), activate: () => this.scene.start('SaveSlots', { from: 'Options' }) },
      ...(devSettings().enabled ? [{ label: () => t('dev.menu'), activate: () => this.scene.start('Dev') }] : []),
    ];
    // Com mais opções as linhas ficam mais juntas (sem passar do aviso do controle embaixo).
    const gap = Math.min(22, Math.floor((GAME_HEIGHT - 40 - 56) / (this.rows.length - 1)));
    this.texts = this.rows.map((row, i) => {
      const t = pixelText(this, GAME_WIDTH / 2, 56 + i * gap, '', { size: 10 }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        this.index = i;
        if (row.adjust && !row.activate) row.adjust(screenPoint(pointer).x < t.x ? -1 : 1);
        else row.activate?.();
        this.refresh();
      });
      return t;
    });
    addBackButton(this, () => this.scene.start('Menu'));
    pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 14, tk('options.hint'), { size: 8, color: COLORS.gray }).setOrigin(0.5);
    // Status do controle: os navegadores só mostram o controle ao jogo depois que um botão é apertado.
    this.padText = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 30, '', { size: 8, color: COLORS.lightGreen }).setOrigin(0.5);
    this.padFrame = 0;
    this.updatePadText();

    this.controls = this.buildControlsPanel();
    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.move(-1));
    kb?.on('keydown-W', () => this.move(-1));
    kb?.on('keydown-DOWN', () => this.move(1));
    kb?.on('keydown-S', () => this.move(1));
    kb?.on('keydown-LEFT', () => this.adjust(-1));
    kb?.on('keydown-A', () => this.adjust(-1));
    kb?.on('keydown-RIGHT', () => this.adjust(1));
    kb?.on('keydown-D', () => this.adjust(1));
    kb?.on('keydown-ENTER', () => this.activate());
    kb?.on('keydown-SPACE', () => this.activate());
    kb?.on('keydown-ESC', () => (this.controls.visible ? this.toggleControls(false) : this.scene.start('Menu')));
    this.refresh();
  }

  private move(dir: number): void {
    if (this.controls.visible) return;
    this.index = Phaser.Math.Wrap(this.index + dir, 0, this.rows.length);
    sfx.play('select');
    this.refresh();
  }

  private adjust(dir: 1 | -1): void {
    if (this.controls.visible) return;
    this.rows[this.index].adjust?.(dir);
    this.refresh();
  }

  private activate(): void {
    if (this.controls.visible) {
      this.toggleControls(false);
      return;
    }
    const row = this.rows[this.index];
    if (row.activate) row.activate();
    else row.adjust?.(1);
    this.refresh();
  }

  private cyclePerf(dir: 1 | -1): void {
    const i = PERF_MODES.indexOf(perfMode());
    const mode = PERF_MODES[Phaser.Math.Wrap(i + dir, 0, PERF_MODES.length)];
    saveManager.setAccess({ perf: mode });
    saveManager.flush();
    setPerfMode(this.game, mode);
    sfx.play('select');
  }

  private refresh(): void {
    // No toque não há linha "escolhida" (tocar já ativa); o destaque é para teclado e controle.
    const touch = usingTouch();
    this.texts.forEach((t, i) => t.setText(this.rows[i].label()).setColor(hex(i === this.index && !touch ? COLORS.yellow : COLORS.white)));
  }

  private buildControlsPanel(): Phaser.GameObjects.Container {
    const cx = GAME_WIDTH / 2;
    const c = this.add.container(0, 0).setDepth(20).setVisible(false);
    c.add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.94).setOrigin(0).setInteractive());
    c.add(pixelText(this, cx, 18, t('controls.title'), { size: 14, color: COLORS.yellow }).setOrigin(0.5));
    const solo = usingTouch() ? t('controls.touch') : t('controls.keyboard');
    c.add(pixelText(this, 24, 40, solo, { size: 8 }).setLineSpacing(6));
    c.add(pixelText(this, 24, 182, tk('controls.two'), { size: 8, color: COLORS.cyan }).setLineSpacing(4));
    c.add(pixelText(this, 24, 226, t('controls.pad'), { size: 8, color: COLORS.lightGreen }).setLineSpacing(4));
    c.add(pixelText(this, GAME_WIDTH - 10, 18, t('controls.note'), { size: 8, color: COLORS.gray }).setOrigin(1, 0.5));
    c.list[0].on('pointerdown', () => this.toggleControls(false));
    return c;
  }

  private toggleControls(show: boolean): void {
    this.time.delayedCall(50, () => this.controls.setVisible(show));
  }

  private updatePadText(): void {
    const names = gamepads.names;
    const text = names.length > 0 ? t('options.pad', { name: names.join(', ').slice(0, 44) }) : t('options.padNone');
    if (this.padText.text !== text) this.padText.setText(text).setColor(hex(names.length > 0 ? COLORS.lightGreen : COLORS.gray));
  }

  update(): void {
    this.tick();
    if (++this.padFrame % 30 === 0) this.updatePadText();
  }
}
