import Phaser from 'phaser';
import { screenPoint } from '../gfx/renderScale';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { gamepads } from '../input/gamepad';
import { usingTouch } from '../input/touchState';
import { type VolumeChannel } from '../logic/audioSettings';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { addBackButton, drawPanel } from '../ui/Button';
import { PERF_MODES } from '../logic/performance';
import { perfMode, setPerfMode } from '../systems/performance';
import { LANG_NAMES, getLang, nextLang, t, tk } from '../i18n';
import { deviceKind, installPrompt, isStandalone, promptInstall } from '../systems/install';
import { createMenuBackdrop } from './menuBackdrop';
import { DevTapCounter } from '../logic/devMode';
import { devSettings, setDev } from '../systems/devMode';

type Section = 'sound' | 'profile' | 'game' | 'controls';

interface Row {
  section: Section;
  name: () => string;
  /** Valor à direita (ex.: "Automático"); sem valor, mostra uma seta (abre outra tela). */
  value?: () => string;
  /** Canal de volume: desenha a barra de blocos no lugar do valor. */
  volume?: VolumeChannel;
  /** Liga/desliga: desenha a chave no lugar do valor. */
  toggle?: () => boolean;
  /** Setas esquerda/direita (volume, desempenho). */
  adjust?: (dir: 1 | -1) => void;
  activate?: () => void;
}

interface RowView {
  row: Row;
  x: number;
  y: number;
  w: number;
  g: Phaser.GameObjects.Graphics;
  name: Phaser.GameObjects.Text;
  value: Phaser.GameObjects.Text;
}

const ROW_H = 22;
const SECTION_COLORS: Record<Section, number> = { sound: COLORS.cyan, profile: 0xd9a0ff, game: COLORS.lightGreen, controls: COLORS.orange };

/**
 * Opções em painéis: Som (volumes em barras de blocos e chave de som), Jogo (desempenho,
 * acessibilidade, saves) e Controles. Cada opção é uma faixa com o nome à esquerda e o
 * valor (ou uma seta, quando abre outra tela) à direita.
 */
export class OptionsScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private rows: Row[] = [];
  private views: RowView[] = [];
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
    this.views = [];
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.62).setOrigin(0);
    const title = pixelText(this, GAME_WIDTH / 2, 22, t('options.title'), { size: 16, color: COLORS.yellow }).setOrigin(0.5);
    title.setShadow(2, 2, '#5d275d', 0, true, true);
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
      section: 'sound',
      name: () => name,
      volume: channel,
      adjust: (dir) => {
        saveManager.changeVolume(channel, dir);
        sfx.play(channel === 'music' ? 'select' : 'coin');
      },
    });
    const install = !isStandalone() && (installPrompt.event || deviceKind() !== 'desktop');
    this.rows = [
      volumeRow('master', t('options.master')),
      volumeRow('music', t('options.music')),
      volumeRow('sfx', t('options.sfx')),
      { section: 'sound', name: () => t('options.sound'), toggle: () => !sfx.isMuted(), activate: () => saveManager.toggleMute(), adjust: () => saveManager.toggleMute() },
      // Perfil: nome dos placares e idioma (o espaço embaixo do Som ficava vazio).
      { section: 'profile', name: () => t('options.name'), value: () => saveManager.get().playerName, activate: () => this.editName() },
      { section: 'profile', name: () => t('options.language'), value: () => LANG_NAMES[getLang()], adjust: (dir) => this.toggleLanguage(dir), activate: () => this.toggleLanguage(1) },
      // Desempenho: automático (decide pelo aparelho), leve (celulares simples) ou bonito.
      { section: 'game', name: () => t('options.perfShort'), value: () => t(`options.perf.${perfMode()}`), adjust: (dir) => this.cyclePerf(dir), activate: () => this.cyclePerf(1) },
      { section: 'game', name: () => t('options.access'), activate: () => this.scene.start('Accessibility') },
      { section: 'game', name: () => t('options.saves'), activate: () => this.scene.start('SaveSlots', { from: 'Options' }) },
      ...(devSettings().enabled ? [{ section: 'game' as const, name: () => t('dev.menu'), activate: () => this.scene.start('Dev') }] : []),
      { section: 'controls', name: () => t('options.gamepad'), activate: () => this.scene.start('Gamepad', { back: 'Options' }) },
      { section: 'controls', name: () => t('options.controls'), activate: () => this.toggleControls(true) },
      // Instalar: o convite do navegador quando houver; senão, o passo a passo do aparelho.
      ...(install
        ? [{ section: 'controls' as const, name: () => t('options.installShortcut'), activate: () => (installPrompt.event ? void promptInstall().then(() => this.scene.restart()) : this.scene.start('StartTip', { manual: true, tip: 'install' })) }]
        : []),
    ];
    this.buildPanels();

    addBackButton(this, () => this.scene.start('Menu'));
    pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 10, tk('options.hint'), { size: 8, color: COLORS.gray }).setOrigin(0.5);
    // Status do controle: os navegadores só mostram o controle ao jogo depois que um botão é apertado.
    this.padText = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 24, '', { size: 8, color: COLORS.lightGreen }).setOrigin(0.5);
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

  /**
   * Dois painéis lado a lado: Som à esquerda; Jogo e Controles à direita. As faixas têm
   * altura fixa e o espaço entre elas encolhe só se a tela for baixa demais.
   */
  private buildPanels(): void {
    const top = 42;
    const bottom = GAME_HEIGHT - 34;
    const gap = 10;
    const totalW = Math.min(GAME_WIDTH - 24, 520);
    const colW = Math.floor((totalW - gap) / 2);
    const leftX = Math.round((GAME_WIDTH - totalW) / 2);
    const rightX = leftX + colW + gap;
    const columns: { x: number; sections: Section[] }[] = [
      { x: leftX, sections: ['sound', 'profile'] },
      { x: rightX, sections: ['game', 'controls'] },
    ];
    // Espaço vertical: cabeçalho de seção (16) + faixas; encolhe o passo se não couber.
    const need = (secs: Section[]): number => secs.reduce((sum, sec) => sum + 22 + this.rows.filter((r) => r.section === sec).length * ROW_H, 0) + (secs.length - 1) * 8;
    const maxNeed = Math.max(...columns.map((c) => need(c.sections)));
    const scale = Math.min(1, (bottom - top) / maxNeed);
    const baseStep = Math.max(17, Math.floor(ROW_H * scale));
    const order: RowView[] = [];
    for (const col of columns) {
      // As duas colunas terminam na mesma altura: a mais curta ganha um pouco mais de espaço
      // entre as faixas e, se ainda sobrar, o último painel dela estica.
      const colRows = this.rows.filter((r) => col.sections.includes(r.section)).length;
      const missing = Math.round((maxNeed - need(col.sections)) * scale);
      const step = baseStep + Math.min(6, Math.floor(missing / Math.max(1, colRows)));
      let leftover = Math.max(0, missing - (step - baseStep) * colRows);
      let y = top;
      col.sections.forEach((sec, si) => {
        const rows = this.rows.filter((r) => r.section === sec);
        const last = si === col.sections.length - 1;
        const h = 20 + rows.length * step + 4 + (last ? leftover : 0);
        if (last) leftover = 0;
        const g = this.add.graphics();
        drawPanel(g, col.x, y, colW, h, COLORS.ink, 0.82, SECTION_COLORS[sec], 1);
        // Faixa colorida do título da seção.
        g.fillStyle(SECTION_COLORS[sec], 0.18).fillRect(col.x + 2, y + 2, colW - 4, 14);
        pixelText(this, col.x + 8, y + 9, t(`options.section.${sec}`), { size: 8, color: SECTION_COLORS[sec] }).setOrigin(0, 0.5);
        let ry = y + 20;
        for (const row of rows) {
          order.push(this.buildRow(row, col.x + 4, ry, colW - 8, Math.min(ROW_H, step) - 3));
          ry += step;
        }
        y += h + 8;
      });
    }
    // Ordem do teclado/controle: igual à lista (coluna da esquerda e depois a da direita).
    this.views = this.rows.map((r) => order.find((v) => v.row === r)!);
  }

  private buildRow(row: Row, x: number, y: number, w: number, h: number): RowView {
    const g = this.add.graphics();
    const name = pixelText(this, x + 8, y + h / 2, '', { size: 8, color: COLORS.white }).setOrigin(0, 0.5);
    const value = pixelText(this, x + w - 8, y + h / 2, '', { size: 8, color: COLORS.cyan }).setOrigin(1, 0.5);
    const hit = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    const view: RowView = { row, x, y, w, g, name, value };
    hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.index = this.rows.indexOf(row);
      // Volume: toque na metade esquerda da barra (ou na setinha da esquerda) diminui; na direita, aumenta.
      if (row.adjust && !row.activate) row.adjust(screenPoint(pointer).x < x + w - 8 - 38 ? -1 : 1);
      else row.activate?.();
      this.refresh();
    });
    return view;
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

  private editName(): void {
    const name = window.prompt(t('daily.namePrompt'), saveManager.get().playerName);
    if (name) saveManager.setPlayerName(name);
  }

  private toggleLanguage(dir: 1 | -1): void {
    saveManager.setLang(nextLang(getLang(), dir));
    sfx.play('select');
    this.time.delayedCall(80, () => this.scene.restart());
  }

  private cyclePerf(dir: 1 | -1): void {
    const i = PERF_MODES.indexOf(perfMode());
    const mode = PERF_MODES[Phaser.Math.Wrap(i + dir, 0, PERF_MODES.length)];
    saveManager.setAccess({ perf: mode });
    saveManager.flush();
    setPerfMode(this.game, mode);
    sfx.play('select');
  }

  /** Redesenha as faixas: destaque da escolhida, barras de volume e chaves. */
  private refresh(): void {
    // No toque não há linha "escolhida" (tocar já ativa); o destaque é para teclado e controle.
    const touch = usingTouch();
    this.views.forEach((v, i) => {
      const selected = i === this.index && !touch;
      const { g, x, y, w, row } = v;
      const h = v.name.y * 2 - y * 2;
      g.clear();
      g.fillStyle(selected ? 0x29366f : 0x333c57, selected ? 0.95 : 0.55).fillRect(x, y, w, h);
      if (selected) {
        g.lineStyle(1, COLORS.yellow, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        g.fillStyle(COLORS.yellow).fillRect(x, y, 2, h);
      }
      v.name.setText(row.name()).setColor(hex(selected ? COLORS.yellow : COLORS.white));
      const right = x + w - 8;
      const cy = y + h / 2;
      if (row.volume) {
        // Barra de 10 blocos com setinhas nas pontas.
        const level = Math.round(saveManager.get().volumes[row.volume] * 10);
        const bw = 5;
        const bx = right - 10 * (bw + 1) - 8;
        for (let k = 0; k < 10; k++) {
          const on = k < level;
          g.fillStyle(on ? (k < 7 ? COLORS.cyan : k < 9 ? COLORS.yellow : COLORS.orange) : 0x1a1c2c, on ? 1 : 0.9).fillRect(bx + k * (bw + 1), cy - 4, bw, 8);
        }
        g.fillStyle(selected ? COLORS.yellow : COLORS.gray).fillTriangle(bx - 7, cy, bx - 3, cy - 4, bx - 3, cy + 4).fillTriangle(right, cy, right - 4, cy - 4, right - 4, cy + 4);
        v.value.setText('');
      } else if (row.toggle) {
        // Chave liga/desliga.
        const on = row.toggle();
        const sw = 26;
        const sx = right - sw;
        g.fillStyle(0x1a1c2c).fillRect(sx - 1, cy - 6, sw + 2, 12);
        g.fillStyle(on ? COLORS.green : 0x566c86).fillRect(sx, cy - 5, sw, 10);
        g.fillStyle(COLORS.white).fillRect(on ? sx + sw - 11 : sx + 1, cy - 4, 10, 8);
        v.value.setText(on ? t('common.on') : t('common.off')).setX(sx - 6).setColor(hex(on ? COLORS.lightGreen : COLORS.gray));
      } else if (row.value) {
        // Valor entre setinhas desenhadas (o "< >" de texto encostava no nome).
        // Setinhas só quando dá para trocar com esquerda/direita (o nome abre uma caixa de texto).
        v.value.setText(row.value()).setX(row.adjust ? right - 8 : right).setColor(hex(COLORS.cyan));
        if (row.adjust) {
          const lx = v.value.x - v.value.width - 6;
          g.fillStyle(selected ? COLORS.yellow : COLORS.gray).fillTriangle(lx - 4, cy, lx, cy - 4, lx, cy + 4).fillTriangle(right, cy, right - 4, cy - 4, right - 4, cy + 4);
        }
      } else {
        v.value.setText('>').setX(right).setColor(hex(selected ? COLORS.yellow : COLORS.gray));
      }
    });
  }

  private buildControlsPanel(): Phaser.GameObjects.Container {
    const cx = GAME_WIDTH / 2;
    const c = this.add.container(0, 0).setDepth(20).setVisible(false);
    c.add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.94).setOrigin(0).setInteractive());
    c.add(pixelText(this, cx, 18, t('controls.title'), { size: 14, color: COLORS.yellow }).setOrigin(0.5));
    const solo = usingTouch() ? t('controls.touch') : t('controls.keyboard');
    c.add(pixelText(this, 24, 38, solo, { size: 8 }).setLineSpacing(3));
    c.add(pixelText(this, 24, 170, tk('controls.two'), { size: 8, color: COLORS.cyan }).setLineSpacing(4));
    c.add(pixelText(this, 24, 232, t('controls.pad'), { size: 8, color: COLORS.lightGreen }).setLineSpacing(4));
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
